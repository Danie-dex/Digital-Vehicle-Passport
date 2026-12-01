# Digital Vehicle Passport

A React and TypeScript frontend with a Node.js API for a VIN-linked digital
vehicle passport. The project is being implemented in increments; this
foundation currently includes the frontend shell and API health endpoint.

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

The frontend runs at <http://localhost:5173>. Its API base URL defaults to
`http://localhost:5000/api`. To override it, copy `frontend/.env.example` to
`frontend/.env` and set `VITE_API_URL`.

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
variable. Prisma CLI operations also use `DIRECT_URL` when supplied (for
example, a direct Supabase connection for migrations). Obtain these connection
strings from the database provider; the Supabase API URL and API keys are not
PostgreSQL connection strings.

`npm run db:validate` validates the Prisma schema. `npm run db:migrate` applies
the initial schema, `npm run db:seed` creates the system roles, and
`npm run build` type-checks and builds the backend. The schema seed does not
create a default administrator account.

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
