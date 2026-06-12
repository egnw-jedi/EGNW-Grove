# EGNW-Grove — Project Plan

**Evergreen Goodwill Intranet · SharePoint Replacement**

EGNW-Grove is an internal intranet that gives every department its own section
(landing page + library), embeds read-only content from Notion so non-Notion
users can read it, lets managers post announcements and link OneDrive files,
and is reachable only from inside the Evergreen Goodwill network.

---

## 1. Goals & Non-Goals

### Goals
- Department "sections" with their own pages, posts, and document libraries.
- Embed the *content* of Notion pages (not iframes of Notion itself) so anyone
  on the network can read them without a Notion account.
- Managers (department editors) can post announcements and link OneDrive files.
- Searchable catalogue/library of linked Notion pages per department.
- Access restricted to the Evergreen Goodwill domain and network — invisible
  from the public internet.
- Admin panel for creating sections and managing who can edit what.

### Non-Goals (for v1)
- Editing Notion content from the intranet (Notion stays the authoring tool).
- Replacing OneDrive/file storage (we link to OneDrive, we don't re-host files).
- External/public-facing pages of any kind.

---

## 2. Architecture Overview

```
                         Corporate network / VPN only
┌─────────────┐   Entra ID SSO   ┌──────────────────────────────┐
│  Employee    │ ───────────────▶ │  EGNW-Grove Web App           │
│  browser     │                  │  (Next.js on Azure App Svc)   │
└─────────────┘                  │                               │
                                  │  • Department sections        │
                                  │  • Rendered Notion content    │
                                  │  • Posts & OneDrive links     │
                                  │  • Admin + permissions panels │
                                  └──────┬───────────┬───────────┘
                                         │           │
                              ┌──────────▼───┐   ┌───▼──────────────┐
                              │ Azure         │   │ Notion API        │
                              │ PostgreSQL    │   │ (internal         │
                              │ (sections,    │   │  integration —    │
                              │  pages, perms,│   │  server-side      │
                              │  search index,│   │  only, token      │
                              │  cached blocks│   │  never leaves     │
                              │  + images)    │   │  the backend)     │
                              └──────────────┘   └──────────────────┘
```

**Key idea:** the browser never talks to Notion. The Grove backend fetches
Notion page blocks server-side with a private integration token, renders them
to HTML, caches the result (including images), and serves that to
authenticated, on-network users. Notion pages themselves are never shared
publicly.

### Recommended stack
| Layer | Choice | Why |
|---|---|---|
| Web framework | **Next.js (App Router, TypeScript)** | Server-side rendering for cached Notion content; one codebase for site + admin panel; the official Notion SDK is JavaScript-first. |
| Auth | **Microsoft Entra ID** via Auth.js (MSAL under the hood) | EGNW is already a Microsoft 365 shop; single sign-on, tenant-locked. |
| Database | **Azure Database for PostgreSQL (Flexible Server)** | Sections, permissions, posts, cached Notion blocks, and built-in full-text search (no extra search service needed for v1). |
| Notion sync | **Notion API internal integration** + scheduled sync worker | Pull page content on a schedule + on-demand refresh. |
| File links | **OneDrive/SharePoint share links** (optionally Microsoft Graph picker) | Files stay in OneDrive where they're already governed. |
| Image/file cache | **Azure Blob Storage** | Notion image URLs are short-lived signed URLs — they must be re-hosted (see §7). |

---

## 3. Hosting

**Recommendation: Azure App Service (Linux) + Azure Database for PostgreSQL,
inside a VNet.**

Why Azure rather than Vercel/AWS/on-prem:
- EGNW already lives in Microsoft 365 / Entra ID — identity, Conditional
  Access, and OneDrive integration are native.
- App Service supports **Private Endpoints** and **VNet integration**, which is
  exactly how we lock the site to the internal network (§4).
- Likely covered under the org's existing Microsoft nonprofit licensing/credits.

Proposed resources (one resource group, e.g. `rg-egnw-grove-prod`):
| Resource | SKU (starting point) | Purpose |
|---|---|---|
| App Service Plan | P0v3 or P1v3 (needed for Private Endpoint support) | Runs the Next.js app |
| Azure PostgreSQL Flexible Server | B2s burstable to start | App database |
| Azure Blob Storage | Standard LRS | Cached Notion images/files |
| Key Vault | Standard | Notion token, DB creds, OAuth secrets |
| Application Insights | — | Logging/monitoring |

Environments: `dev` (can be public-ish behind Entra auth for early testing)
and `prod` (fully locked down). Deploy via GitHub Actions from this repo.

> Cost ballpark: roughly $150–250/mo for prod at these SKUs; can start smaller
> in dev. Far below SharePoint customization/consulting costs, but worth
> confirming against the org's Azure nonprofit grant.

---

## 4. Locking Access to the Internal Network

Two independent layers — both, not either/or:

### Layer 1 — Network: Private Endpoint (no public internet route at all)
- Put the App Service behind a **Private Endpoint** in the corporate Azure
  VNet and **disable public network access** on the app.
- Publish an internal DNS record (e.g. `grove.evergreengoodwill.org` or
  `grove.internal.egnw.org`) in the corporate DNS / Azure Private DNS zone
  pointing at the private endpoint.
- Result: the hostname only resolves and routes for devices on the corporate
  network or VPN. From outside, the site simply doesn't exist.
- Remote workers reach it through the existing VPN (or see the alternative
  below).

*Simpler fallback if VNet/DNS work is too heavy for v1:* App Service
**access restrictions** allowlisting the office egress IPs + VPN ranges.
Less elegant (the app keeps a public IP that drops non-allowed traffic) but a
one-afternoon setup.

*Modern alternative if VPN coverage is spotty:* **Microsoft Entra Private
Access** (or Application Proxy) publishes the internal app to managed devices
without classic VPN. Worth evaluating with IT in phase 2.

### Layer 2 — Identity: Entra ID tenant lock
- The app requires sign-in via the **EGNW Entra ID tenant only**
  (single-tenant app registration — no Microsoft personal accounts, no other
  orgs).
- Reject any token whose `tid` isn't EGNW's tenant ID; optionally also check
  the UPN domain (`@evergreengoodwill.org`).
- Apply **Conditional Access** to the app registration: require
  compliant/hybrid-joined devices and/or trusted locations, MFA per org policy.
- Inside the app, the Entra `oid` (object ID) is the user identity that the
  permissions system (§6) keys off.

Defense in depth: even if someone got a network path, they still need an EGNW
account; even with a stolen account, Conditional Access blocks off-network or
unmanaged devices.

---

## 5. Admin Panel — Sections (Departments)

Route: `/admin` (visible only to users with the **Site Admin** role).

Capabilities:
- **Create / edit / archive sections** — name, slug (`/d/human-resources`),
  description, icon/banner color, display order, optional parent section
  (e.g. "Retail Operations" → "E-Commerce").
- Per-section settings: whether all staff can view it or only a named group
  (most sections will be all-staff readable; HR/Finance may want restricted
  sub-pages later).
- **Site-wide settings**: homepage layout, global announcements, branding.
- **Audit log**: who created/changed sections, granted permissions, linked or
  unlinked Notion pages.

Data model sketch:

```
sections      id, slug, name, description, parent_id, sort_order,
              visibility (all_staff | restricted), archived_at
pages         id, section_id, title, slug, type (notion | post | link_board)
posts         id, section_id, author_id, title, body (rich text),
              pinned, published_at
resource_links id, section_id, title, url (OneDrive/SharePoint/other),
              description, added_by
```

---

## 6. Permissions Panel

Route: `/admin/permissions` (Site Admins) plus a scoped version per section
(`/d/{section}/settings/editors`) so a department's editors can be managed
without full admin rights.

### Roles
| Role | Scope | Can do |
|---|---|---|
| **Viewer** | global (default for every authenticated employee) | Read everything not restricted |
| **Section Editor** | per section | Create/edit posts, link/unlink Notion pages, manage OneDrive links, curate the section library |
| **Section Owner** | per section | Everything Editor can + grant/revoke Editor for that section |
| **Site Admin** | global | Everything: sections, all permissions, settings, audit log |

### How grants work
- **Individual grants:** look up a user via Microsoft Graph people search
  (type a name, pick the person) and assign a role on a section. Stored as
  `permission_grants (user_oid, section_id, role, granted_by, granted_at)`.
- **Group grants (recommended where possible):** assign a role to an **Entra
  ID security group** (e.g. `SG-HR-Managers` → Editor on the HR section). The
  app reads group membership from the token's group claims / Graph, so when HR
  managers change, IT's existing group management keeps Grove permissions
  current automatically. This is the big maintainability win over SharePoint's
  per-site permission sprawl.
- Everyone authenticated is implicitly a Viewer — no grant needed to read.

UI: a table per section of current grants (user/group, role, who granted,
when), with add/remove. Global view for admins showing all grants across the
site, filterable by person ("what can Dustin edit?").

---

## 7. Notion Integration — Embedding, Catalogue & Search

### Linking a page
1. IT creates one **Notion internal integration** for the workspace; its
   secret lives in Azure Key Vault and is only ever used server-side.
2. In Notion, a manager shares the relevant page (or a parent page/database)
   **with the integration** — *not* "Share to web". This is the explicit
   opt-in: Grove can only see pages deliberately connected to it.
3. In Grove, an editor clicks **"Link a Notion page"** in their section and
   either pastes the Notion URL or picks from a list of pages the integration
   can see (Notion `search` API). Grove stores the page ID, title, and section.

```
notion_pages  id, section_id, notion_page_id, title, icon,
              last_synced_at, sync_status, added_by
notion_blocks notion_page_id, rendered_html, raw_blocks_json,
              search_vector (tsvector), synced_at
```

### Rendering & caching (the core mechanism)
- A **sync worker** fetches page blocks via the Notion API and renders them to
  sanitized HTML server-side (headings, lists, tables, toggles, callouts,
  images, embeds-as-links). Start with the official SDK + a block-to-HTML
  renderer; handle unsupported block types gracefully ("view in Notion" note).
- **Images must be re-hosted:** Notion serves images via signed URLs that
  expire in ~1 hour. The sync worker downloads each image to Azure Blob
  Storage and rewrites the HTML to point at our copy. (This is the most
  commonly missed gotcha in Notion-embedding projects.)
- **Freshness:** re-sync every page on a schedule (e.g. every 30–60 min),
  plus a "Refresh now" button for editors, plus re-sync on view if the cache
  is older than a threshold. The Notion API has no granular content webhooks,
  so polling is the reliable approach; show "Last updated from Notion: …" on
  every embedded page.
- Rendered pages display inside the Grove layout with the department's
  branding — readers may not even realize the source is Notion.

### Catalogue / library & search
- Each section gets a **Library** tab: every linked Notion page + OneDrive
  link + post, as a browsable, filterable catalogue (by type, tag, date).
  Editors can add tags and short descriptions to catalogue entries.
- **Search** runs against the cached content in Postgres using full-text
  search (`tsvector` over rendered text + titles + tags):
  - per-section search box scoped to that department's library, and
  - a global search across all sections the user can view.
- Postgres FTS is plenty for v1 (thousands of pages). If we later want
  semantic/natural-language search, swap in Azure AI Search behind the same
  search endpoint without changing the UI.

---

## 8. Keeping Notion Content Private (read-only inside the network)

This falls out of the architecture, but stating the guarantees explicitly:

1. **Notion pages are never made public.** No "Share to web" anywhere. The
   only external party with access is our internal integration, which is
   read-scoped (no insert/update capabilities granted).
2. **The integration token never leaves the backend.** Browsers receive only
   rendered HTML from Grove; there are no client-side Notion API calls, no
   token in any frontend bundle.
3. **Rendered content sits behind both locks from §4** — you must be on the
   network *and* signed in with an EGNW account to read it. Cached HTML and
   images in Blob Storage are private containers served only through the
   authenticated app, never via direct public blob URLs.
4. **Read-only by construction.** Grove only ever calls Notion read endpoints;
   there is no write path from the intranet back into Notion. Editing happens
   in Notion by Notion users, exactly as today.
5. **Per-page opt-in.** Only pages explicitly shared with the integration are
   reachable at all — there's no risk of accidentally exposing the whole
   workspace.

---

## 9. Manager Posting & OneDrive

- **Posts:** Section Editors get a simple rich-text composer (headings, lists,
  links, images) for announcements/news on their department page. Posts can be
  pinned; the homepage aggregates recent posts across sections the viewer can
  see — this replaces the SharePoint news web part.
- **OneDrive links (v1):** editors paste a OneDrive/SharePoint share link with
  a title + description; it appears in the section library. Access to the file
  itself is still enforced by OneDrive — Grove is the directory, not the
  gatekeeper, so existing M365 file permissions remain the source of truth.
- **OneDrive picker (v2):** use the Microsoft Graph file picker so editors
  browse and select files instead of pasting links, and Grove can show file
  type/thumbnail metadata.

---

## 10. Phased Roadmap

**Phase 1 — Foundation (weeks 1–3)**
Next.js app scaffold, Entra ID single-tenant sign-in, Postgres schema,
sections CRUD + admin panel, role model with individual grants, deployed to
Azure dev environment behind Entra auth.

**Phase 2 — Notion embedding (weeks 3–6)**
Internal integration, link-a-page flow, block→HTML renderer, image re-hosting
to Blob Storage, sync worker + refresh button, embedded pages live in
sections.

**Phase 3 — Library, search, posts (weeks 6–8)**
Section library/catalogue with tags, Postgres full-text search (per-section +
global), posts composer, OneDrive link boards, homepage news feed.

**Phase 4 — Lockdown & launch (weeks 8–10)**
Private Endpoint + internal DNS + disable public access, Conditional Access
policy, Entra group-based grants, audit log, pilot with 2–3 departments, then
migrate departments off SharePoint section by section.

**Later / v2 ideas**
Graph file picker, page analytics ("what's actually being read" — something
SharePoint never answered well), Azure AI Search/semantic search, Notion
database (table) embedding as sortable lists, email/Teams digest of new posts.

---

## 11. Open Questions for IT / Stakeholders

1. **VPN coverage:** do all remote staff have VPN? If not, evaluate Entra
   Private Access instead of pure private-endpoint lockdown.
2. **Azure subscription:** existing tenant/subscription and nonprofit grant to
   deploy into? Who owns the resource group?
3. **Internal hostname:** `grove.evergreengoodwill.org` vs an `.internal`
   domain — who manages corporate DNS?
4. **Notion workspace admin:** who can create the internal integration and
   set the convention for sharing pages with it?
5. **Restricted sections:** does v1 need view-restricted sections (HR-only
   pages), or is "all staff can read everything" acceptable to start?
6. **SharePoint sunset:** which departments pilot first, and is there content
   on SharePoint (not in Notion) that needs a migration path into Grove posts?
