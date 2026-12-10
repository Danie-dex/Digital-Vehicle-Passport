# Digital Vehicle Passport

A React and TypeScript frontend with a Node.js API for a VIN-linked digital
vehicle passport. The project is being implemented in increments; it includes
the frontend workspace, API health endpoint, Prisma database, private evidence
storage, authentication, contributor onboarding, and vehicle passports.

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

The frontend runs at <http://localhost:5173>. Set `VITE_API_BASE_URL` in the
repository-root `.env` to override the default `http://localhost:5000/api`.
Vite is configured to expose only `VITE_API_URL`; Supabase keys and database
credentials remain server-side.

The UI includes `/login`, `/register`, `/dashboard`,
`/vehicles`, `/vehicles/new`, `/vehicles/:id`, `/events/new`,
`/vehicles/:id/events/new`, `/review/events`, `/verify`,
`/admin/contributors`, `/admin/users`, and
`/admin/audit`. Authentication, contributor applications, vehicle
registration, private passport details, lifecycle submission and review, private
evidence handling, public VIN/QR lookup, dashboard statistics, administrator
user management, and audit-log retrieval are connected.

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

Run the backend API tests with `npm test` from `backend/`.

The API uses centralized JSON error responses, Zod request-validation
middleware for routes as they are added, and a rate limit of 120 requests per
15 minutes per client by default. Configure `RATE_LIMIT_WINDOW_MS` and
`RATE_LIMIT_MAX_REQUESTS` in `backend/.env`; access logs omit query strings.

## Authentication

The authentication API provides `POST /api/auth/register`, `POST
/api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. Registration
creates an active `OWNER` account. Passwords are bcrypt-hashed, and a signed
15-minute JWT is stored in an HttpOnly cookie. The cookie uses SameSite=Lax in
development and SameSite=None; Secure in production so credentialed requests
work when the frontend and API are on different sites. The API reloads account
activation and roles from PostgreSQL for protected requests. Sign-out clears
the browser cookie; any copied token expires within 15 minutes.
Authenticated users can update their own name and phone with `PATCH
/api/auth/me`.

Generate a persistent secret for deployments and put it in `backend/.env`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Production startup requires `JWT_SECRET` with at least 32 characters. Local
development generates an ephemeral secret when none is set, so sessions end
when the backend restarts. Never expose this secret through a `VITE_` variable.
For deployment, set backend `FRONTEND_URL` to the exact public frontend origin
and set frontend `VITE_API_BASE_URL` to the backend API URL ending in `/api`. The
backend enables credentialed CORS only for `FRONTEND_URL`; the frontend API
client sends cookies with requests. Prefer serving the frontend and API on the
same site. Cross-site cookies require browser third-party-cookie support and
may be blocked by browser privacy settings.
The authentication endpoints have separate limits of five registration or
login attempts per 15 minutes, in addition to the general API limit.

Seed the system roles with `npm run db:seed`. Provision the first administrator
with the dedicated one-time script described below. The script creates a new
account and never promotes an existing account.

Administrators can activate/deactivate accounts through
`PATCH /api/auth/users/:userId/activation`; changes are recorded in the audit
log. Workspace routes and navigation enforce the available user roles.
Administrative audit-log search remains future work.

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
migration; it does not require a schema migration.

## Vehicle passports

Owners can register vehicles with `POST /api/vehicles`, list their own
vehicles with `GET /api/vehicles`, read a private passport with
`GET /api/vehicles/:vehicleId`, and update permitted details with
`PATCH /api/vehicles/:vehicleId`. Registration creates an active ownership
relationship. Lists are cursor-paginated (20 items by default, maximum 100);
administrators can view all vehicles. A duplicate normalized VIN returns
`409 DUPLICATE_VIN`.

VINs are trimmed, uppercased, and checked for the 17-character format
excluding I, O, and Q. This formatting check does not verify a VIN checksum,
vehicle identity, authenticity, or ownership. The database's existing unique
constraint enforces duplicate prevention.

Public lookup endpoints are `GET /api/verify/vin/:vin` and
`GET /api/verify/passport/:token`; the token is an opaque UUID used by the
shareable QR link. Public responses include only VIN, make, model, model year,
body type, color, status, record creation date, and a summary of approved
events (type, date, mileage, and status). Event descriptions, evidence, internal
IDs, the lookup token, owner relationships, registration number, and engine
number are excluded. Public verification is rate-limited to 30 requests per
15 minutes.

## Lifecycle events and review

Owners can submit records for linked vehicles. Approved contributors can submit
only event categories granted to their profile. Submissions require at least
one PDF, JPEG, or PNG evidence file; the API accepts up to five files per event
and enforces the configured storage file-size limit (10 MB by default, capped
at 10 MB per file by the API).
File signatures are checked, SHA-256 checksums and private object metadata are
stored, and files are never exposed in public passport responses.

`POST /api/vehicles/:vehicleId/events` accepts event JSON in the multipart
`event` field and one or more `evidence` files. Contributors who do not have
private vehicle access can use `POST /api/events` with the vehicle VIN in the
event JSON. `GET /api/vehicles/:vehicleId/events` and `GET /api/events/mine`
show authorized history. Reviewers use `GET /api/events/review` and
`PATCH /api/events/:eventId/review`; rejection requires a reason, reviewers
cannot approve their own submissions, and all decisions are audited.

Evidence downloads require an authenticated owner, event submitter, reviewer,
or administrator. The API redirects to an authorized Supabase signed URL that
expires after 60 seconds. A correction is submitted as a new event referencing
`supersedesEventId`; the original stays intact until the correction is approved.
Approval freezes a versioned canonical event payload and its SHA-256 hash, but
does not claim blockchain verification.

Accepted mileage readings are compared with neighboring readings by event
date. A lower prior/future inconsistency creates a medium-severity alert for
human review; it is not an automatic fraud determination. Reviewers can inspect
open alerts at `GET /api/events/anomalies` and resolve or dismiss them with
`PATCH /api/events/anomalies/:anomalyId`.

The workflow uses the existing event/evidence schema and does not require a
database migration.

## Event hashing and blockchain anchors

On approval, the API hashes a version-1 canonical payload containing immutable
event fields, hashed vehicle/contributor references, and sorted evidence
checksums. Text is normalized to NFC with consistent line endings; object keys
are serialized in deterministic order before SHA-256. Review metadata, personal
contact details, private storage URLs, and transaction fields are excluded.
Corrections are separate events with separate hashes.

The Solidity registry is in
[`blockchain/contracts/VehiclePassportRegistry.sol`](./blockchain/contracts/VehiclePassportRegistry.sol).
It records one hash per opaque event reference, restricts writes to authorized
anchors, emits an event, and permits idempotent retries only when the hash is
unchanged. The backend derives the opaque reference as keccak256 of the UTF-8
event UUID. A changed hash for an existing reference is rejected by the
contract.

To enable anchoring, deploy the contract to an EVM test network, authorize the
backend signer in the deployed contract, then set all four values in
`backend/.env`:

```env
RPC_URL=
CHAIN_ID=
CONTRACT_ADDRESS=
BLOCKCHAIN_SIGNER_PRIVATE_KEY=
```

The private key must remain server-side and must never use a wallet holding
production assets. The configured chain ID is checked before writes and reads.
`POST /api/events/:eventId/anchor` is available to reviewers and administrators
for approved events and failed-anchor retries. The API waits for one block
confirmation, checks the on-chain hash, and persists the transaction metadata.
Public VIN/passport lookup reports `MATCH`, `MISMATCH`, `NOT_ANCHORED`, or
`UNAVAILABLE`; public responses still omit event IDs, hashes, evidence, and
descriptions. Do not treat a matching anchor as proof that the submitted facts
are true.

Anchoring is enabled for the locally configured EVM test network. On 2026-12-02,
an end-to-end smoke test on chain ID `80002` submitted and confirmed one event
hash, and public VIN verification returned `MATCH`. The transaction hash is
`0xc1c9856e83971f01ee489e53d067f0b2a069ad102a632c79f836478742710d9b`
(block `54391863`). Temporary database users, vehicle, event, and evidence
were removed after the test; the privacy-safe hash/reference remains on-chain.
This confirms the configured test deployment, not production readiness.

The contract package is independent of the Node API package:

```powershell
cd blockchain
npm install
npm test
npm run deploy:testnet
```

`npm test` compiles with Solidity 0.8.24 and runs access-control, idempotent
retry, and conflicting-hash contract tests. `npm run deploy:testnet` uses
`RPC_URL` and `BLOCKCHAIN_SIGNER_PRIVATE_KEY` from the shell environment and
prints the deployment address and chain ID. Before it can write, set
`BLOCKCHAIN_NETWORK=sepolia` or change the Hardhat network configuration. The
deployer becomes the contract owner and the initial authorized anchor. If a
separate backend signer is used, call `setAuthorizedAnchor(backendAddress,
true)` from the contract owner after deployment.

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

### Provisioning a separate administrator account

The application does not create or promote administrator accounts automatically.
To provision the first independent administrator, set `ADMIN_FULL_NAME`,
`ADMIN_EMAIL`, and `ADMIN_PASSWORD` in a protected local environment, then run:

```bash
cd backend
npm run auth:provision-admin
```

The script creates a new account with only the `ADMIN` role and refuses to
continue if the supplied email already belongs to an account. Never set these
variables in committed files or run the script against production without an
explicitly approved deployment procedure. Remove the provisioning variables
after the account is created.

The backend integration suite uses the configured database and, when Storage
is configured, uploads and removes temporary evidence objects. Run it against
a development/test database and bucket, not production.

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
Lifecycle submissions upload evidence through the server-side API to this
private bucket. The API does not expose storage object keys or long-lived
public links.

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

## Local container deployment

The repository includes Docker images for the frontend and backend and a local
Compose stack:

```powershell
Copy-Item .env.deployment.example .env.deployment
# Fill .env.deployment locally; never commit it.
docker compose --env-file .env.deployment up --build
```

Open `http://localhost:8080`. The Compose stack serves the frontend and proxies
`/api` to the backend. Production deployments should use HTTPS, a public
frontend/API origin for `FRONTEND_URL`, and a managed PostgreSQL direct/pooler
configuration. The JWT cookie is `Secure` when `NODE_ENV=production`, so HTTPS
is required outside local development.

Before a new deployed environment receives traffic:

1. Run `npm run db:validate` and apply only reviewed Prisma migrations.
2. Run `npm run db:seed` once for system roles.
3. Set `JWT_SECRET` to a persistent secret with at least 32 characters.
4. Verify the private Supabase bucket and storage status.
5. Deploy the registry contract and configure all blockchain values together.
6. Run frontend/backend builds and all backend/contract tests.
7. Provision one separate operator/admin account using the secure provisioning
   script; do not use the public registration flow.
