# Digital Vehicle Passport

A React and TypeScript frontend with a Node.js API for a VIN-linked digital
vehicle passport. The project is being implemented in increments; this
project includes the initial frontend shell, API health endpoint, Prisma
database, and private evidence storage.

## Requirements

- Node.js 24 or later
- npm 11 or later
- A PostgreSQL connection string for database-backed API checks

## Run the frontend

```powershell
cd frontend
npm ci
npm run dev
```

The frontend runs at <http://localhost:5173>. Set `VITE_API_URL` in the
repository-root `.env` to override the default `http://localhost:5000/api`.
Vite is configured to expose only `VITE_API_URL`; Supabase keys and database
credentials remain server-side.

The Sprint 1 UI preview includes `/login`, `/register`, `/dashboard`,
`/vehicles`, `/vehicles/new`, `/vehicles/:id`, `/events/new`,
`/review/events`, `/verify`, `/admin/contributors`, `/admin/users`, and
`/admin/audit`. Data-dependent screens show explicit empty states instead of
sample records. Forms are disabled until their APIs and authorization rules
are implemented; the workspace navigation is not an access-control boundary.

## Run the backend

```powershell
cd backend
npm ci
Copy-Item .env.example .env
npm run db:generate
npm run dev
```

The API runs at <http://localhost:5000>. Check
<http://localhost:5000/api/health> for API and database status.

Run the backend health-route tests with `npm test` from `backend/`.

The API uses centralized JSON error responses, Zod request-validation
middleware for routes as they are added, and a rate limit of 120 requests per
15 minutes per client by default. Configure `RATE_LIMIT_WINDOW_MS` and
`RATE_LIMIT_MAX_REQUESTS` in `backend/.env`; access logs omit query strings.

## Authentication

The authentication API provides `POST /api/auth/register`, `POST
/api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. Registration
creates an active `OWNER` account. Passwords are bcrypt-hashed, and a signed
15-minute JWT is stored in an HttpOnly, SameSite=Lax cookie. The API reloads
account activation and roles from PostgreSQL for protected requests. Sign-out
clears the browser cookie; any copied token expires within 15 minutes.
Authenticated users can update their own name and phone with `PATCH
/api/auth/me`.

Generate a persistent secret for deployments and put it in `backend/.env`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Production startup requires `JWT_SECRET` with at least 32 characters. Local
development generates an ephemeral secret when none is set, so sessions end
when the backend restarts. Never expose this secret through a `VITE_` variable.
Deploy the frontend and API on the same site so the `SameSite=Lax` session
cookie is sent on credentialed API requests.
The authentication endpoints have separate limits of five registration or
login attempts per 15 minutes, in addition to the general API limit.

Seed the system roles with `npm run db:seed`. To bootstrap the first
administrator, register the account first, then run this operator-only command
from `backend/`:

```powershell
npm run auth:grant-admin -- admin@example.com
```

Administrators can activate/deactivate accounts through
`PATCH /api/auth/users/:userId/activation`; changes are recorded in the audit
log. Workspace routes and navigation enforce the available user roles, but
vehicle and event-review data APIs remain future work.

## Contributor onboarding

Authenticated owners submit an organization name and contributor type through
`POST /api/contributors/applications`; `GET /api/contributors/me` returns their
application status. Rejected applicants may resubmit. Administrators can list
applications with `GET /api/contributors/applications` (optionally filtered by
`status`) and review them with
`PATCH /api/contributors/applications/:applicationId`. Approval requires at
least one event category. Approval grants the `CONTRIBUTOR` role; suspension
removes it while preserving the approved categories for possible reinstatement.
Review and resubmission actions are written to `AuditLog`.

The contributor workflow uses the existing Prisma schema and current database
migration; it does not require a schema migration. Vehicle-event submission
and review remain separate future work.

Set `DATABASE_URL` in the repository-root `.env` or `backend/.env` to a
PostgreSQL connection string before expecting the health endpoint to verify
the database. `backend/.env` takes precedence when both files define a
variable. Prisma CLI operations also use `DIRECT_URL` when supplied. For
Supabase, use a reachable pooler URI for `DATABASE_URL` and a direct URI for
`DIRECT_URL` where available. The Supabase API URL and API keys are not
PostgreSQL connection strings.

`npm run db:validate` validates the Prisma schema. `npm run db:migrate` applies
the initial schema, `npm run db:seed` creates the system roles, and
`npm run build` type-checks and builds the backend. The schema seed does not
create a default administrator account.

## Private evidence storage

The backend uses only `SUPABASE_URL` and `SUPABASE_SECRET_KEY` from its server
environment. Never add the secret key or database URL to a `VITE_` variable.
The storage setup command checks existing bucket visibility, storage table
policies, and row-level security before creating the private
`vehicle-evidence` bucket. It does not change an existing bucket or create
public client-access policies.

```powershell
cd backend
npm run storage:setup
npm run storage:check
```

The storage check uploads a temporary PDF, downloads it through a short-lived
signed URL, verifies its contents, then removes only that temporary object.
Evidence uploads and signed URLs are available through the server-side storage
service; application authentication and authorization routes must be added
before exposing these operations to users.

## Project documents

- [Product requirements](./PRD_Digital_Vehicle_Passport_System.md)
- [System specification](./spec.md)
- [Implementation plan](./implementation_plan.md)

## Security notes

- Keep `.env` files local. Do not commit credentials, storage keys, or
  blockchain private keys.
- The current health endpoint reports the database as `not_configured` when
  `DATABASE_URL` is absent, and `unavailable` if a configured connection
  cannot be reached.
- Blockchain anchoring can help detect changes to a record; it does not prove
  that the record is factually true.
