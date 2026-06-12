# EGNW Grove — agent notes

Internal intranet for Evergreen Goodwill (SharePoint replacement).
Architecture/roadmap: docs/PROJECT-PLAN.md. Setup/deploy: README.md.

- Next.js 16 App Router + TypeScript + Tailwind 4, `output: standalone`.
- Auth: Auth.js v5 (`src/auth.ts`), Microsoft Entra ID single-tenant. No
  middleware — pages call `requireSession()` / `requireSiteAdmin()` from
  `src/lib/session.ts`.
- DB: Prisma 6 (pinned — do not upgrade to Prisma 7 without migrating to
  driver adapters) + PostgreSQL. Migrations are generated offline with
  `prisma migrate diff` and applied with `prisma migrate deploy`.
- Permissions: `PermissionGrant` rows; SITE_ADMIN has `sectionId = null`.
  All authenticated users are implicit viewers.
- Mutations are server actions colocated in `actions.ts` files; every
  mutation writes to `AuditLog` via `logAudit()`.
- Build check: `npm run build` (no DATABASE_URL needed; app is
  force-dynamic). Lint: `npm run lint`.
