# EGNW Grove

Evergreen Goodwill's internal intranet — a SharePoint replacement with
department sections, manager posts, OneDrive link libraries, and (Phase 2)
read-only embedded Notion content.

Full architecture and roadmap: [docs/PROJECT-PLAN.md](docs/PROJECT-PLAN.md)

## Stack

- **Next.js 16** (App Router, TypeScript, Tailwind) — `output: standalone`
- **Auth.js (next-auth v5)** with Microsoft Entra ID, single-tenant
- **Prisma 6 + PostgreSQL**
- Deployed to **Azure App Service** via GitHub Actions

## What's built so far (Phase 1)

- Entra ID sign-in locked to the EGNW tenant + email domain
- Department sections with posts and OneDrive/SharePoint links
- Admin panel (`/admin`): create/archive sections
- Permissions panel (`/admin/permissions`): Site Admin / Section Owner /
  Section Editor grants
- Audit log (`/admin/audit`)
- Postgres schema includes the Phase 2 `NotionPage` model

## Local development

```bash
cp .env.example .env   # fill in values (see below)
npm install            # also runs prisma generate
npx prisma migrate deploy
npm run dev
```

You need a Postgres database (local or Azure) and an Entra ID app
registration (see next section). Add your email to `ADMIN_EMAILS` in `.env`
and you become a Site Admin on first sign-in.

## Azure setup (one-time)

### 1. Entra ID app registration
In Entra admin center → App registrations → New:

- **Name:** EGNW Grove
- **Supported account types:** *Accounts in this organizational directory
  only* (single tenant)
- **Redirect URI (Web):**
  `https://<app-url>/api/auth/callback/microsoft-entra-id`
  (plus `http://localhost:3000/api/auth/callback/microsoft-entra-id` for dev)
- Create a **client secret** under Certificates & secrets

Record: Application (client) ID, Directory (tenant) ID, client secret value.

### 2. Provision infrastructure

```bash
az group create -n rg-egnw-grove-prod -l westus2
az deployment group create -g rg-egnw-grove-prod \
  -f infra/main.bicep -p administratorLoginPassword='<strong-password>'
```

### 3. App settings
On the Web App, set (portal → Environment variables, or `az webapp config
appsettings set`):

| Setting | Value |
|---|---|
| `DATABASE_URL` | `postgresql://groveadmin:<pw>@<pg-host>:5432/grove?sslmode=require` |
| `AUTH_SECRET` | output of `npx auth secret` |
| `AUTH_URL` | `https://<app-hostname>` |
| `AUTH_MICROSOFT_ENTRA_ID_ID` | client ID from step 1 |
| `AUTH_MICROSOFT_ENTRA_ID_SECRET` | client secret |
| `AUTH_MICROSOFT_ENTRA_ID_TENANT_ID` | tenant ID |
| `ADMIN_EMAILS` | comma-separated bootstrap admins |

### 4. GitHub deploy credentials
- Download the web app's **publish profile** (portal → Overview → Download
  publish profile) and save it as the repo secret
  `AZURE_WEBAPP_PUBLISH_PROFILE`.
- Set the repo variable `AZURE_WEBAPP_NAME` to the web app name
  (default: `app-egnw-grove`).

Pushes to `main` then build, migrate, and deploy automatically
(`.github/workflows/deploy.yml`). Database migrations run in the App Service
startup command (`npx prisma migrate deploy && node server.js`).

### 5. Network lockdown (Phase 4)
v1 is identity-locked only (Entra sign-in required, tenant + domain
enforced). The plan for private-network-only access — Private Endpoint,
internal DNS, Conditional Access — is in
[docs/PROJECT-PLAN.md §4](docs/PROJECT-PLAN.md).
