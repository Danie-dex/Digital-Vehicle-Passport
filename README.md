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
