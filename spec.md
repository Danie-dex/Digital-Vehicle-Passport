# spec.md — System Specification
## Blockchain-Based Digital Vehicle Passport System

**Version:** 1.0 | **Architecture:** React + Express + PostgreSQL + EVM contract | **Methodology:** Agile

## 1. Purpose
Defines the system architecture, modules, data model, API, blockchain behavior, security rules and implementation constraints for the academic prototype.

## 2. Architecture
```text
Browser
  -> React + TypeScript + Vite
  -> REST API (Node.js + Express + TypeScript)
       -> Prisma -> PostgreSQL
       -> Ethers.js -> EVM test network / Solidity contract
       -> Private object storage (evidence files)
```

Rules:
- Frontend never connects directly to PostgreSQL.
- Secrets and private keys never enter frontend code.
- Backend owns validation, authorization, review and hashing.
- Detailed records and personal data stay off-chain.
- Chain stores hashes and minimal references only.
- Anchoring proves a hash was recorded, not that the event is true.
- Persist transaction state and make retries safe.

## 3. Technology
**Frontend:** React, TypeScript, Vite, Tailwind CSS v4, shadcn/ui, React Router, Axios, React Hook Form, Zod, Lucide React, Ethers.js.  
**Backend:** Node.js, Express, TypeScript, Prisma, PostgreSQL, Zod, bcryptjs, JWT, Helmet, CORS, Morgan.  
**Blockchain:** Solidity, Hardhat 3, EVM test network, Ethers.js.  
**Storage:** Supabase Storage or Cloudflare R2, private by default.

## 4. Roles and access
- VISITOR: public-filtered VIN/QR lookup.
- OWNER: access linked vehicles and permitted owner requests.
- CONTRIBUTOR: submit event types within approved permissions.
- REVIEWER: approve/reject events.
- ADMIN: manage users, contributors, vehicles, settings and audit logs.

Default deny. Enforce access on backend. Owners see only linked vehicles except public fields. Contributors cannot approve their own submissions. Event submissions require evidence stored in a private bucket. Public lookup is rate-limited and returns a privacy-filtered DTO with approved event summaries only.

## 5. Modules and behavior
### Authentication
Registration, login, logout/session strategy, current-user endpoint, bcrypt password hashing, JWT expiry. Refresh/session design must be documented before production.

### Contributor management
Contributor profile/application; admin approve, reject or suspend; event-category permissions.

### Vehicle passport
Fields: id (UUID), VIN (unique, normalized uppercase), make, model, modelYear (nullable), bodyType, color, restricted registrationNumber/engineNumber, createdBy, timestamps and status.

VIN is normalized and validated against project rules and relevant VIN guidance. A valid-looking VIN is not proof of identity, authenticity or ownership.

### Vehicle events
MVP event types: MAINTENANCE, MILEAGE, INSPECTION, OWNERSHIP_STATUS. ACCIDENT is optional only if fields and sample data are defined.

Common fields: id, vehicleId, eventType, eventDate, submittedAt, submittedBy, contributorProfileId, description, mileageKm, locationText, status, reviewedBy, reviewedAt, rejectionReason, supersedesEventId, canonicalHash and timestamps.

Approved/anchored events must not be silently edited. Corrections create a superseding event and preserve the original.

### Review statuses
DRAFT, PENDING_REVIEW, APPROVED, REJECTED, ANCHOR_PENDING, ANCHORED, ANCHOR_FAILED, SUPERSEDED.

Flow: PENDING_REVIEW → APPROVED → (future) ANCHOR_PENDING → ANCHORED, or PENDING_REVIEW → REJECTED. An approved database record is not blockchain-verified until anchoring is confirmed and hash comparison succeeds.

### Mileage anomaly
Compare new accepted reading with prior accepted reading for the vehicle. Lower value creates an anomaly for human review, not automatic fraud determination. Handle out-of-order dates by checking neighboring readings or requiring manual review.

### Verification
VIN lookup; QR resolves to a public route with opaque passport token. Return only public fields and approved events. Recompute each anchored event hash. Statuses: MATCH, MISMATCH, NOT_ANCHORED, UNAVAILABLE.

## 6. Logical data model
- **User:** id UUID, fullName, email unique, phone nullable, passwordHash, isActive, timestamps.
- **Role:** id, unique name.
- **UserRole:** userId, roleId, unique pair.
- **ContributorProfile:** id, userId, organizationName, contributorType, applicationStatus, approvedBy, approvedAt.
- **Vehicle:** id UUID, vin unique, make, model, modelYear, bodyType, color, restricted registrationNumber/engineNumber, createdBy, timestamps.
- **VehicleOwner:** id, vehicleId, userId, relationshipType, validFrom, validTo, status.
- **VehicleEvent:** id UUID, vehicleId, eventType, eventDate, submittedAt, submittedBy, contributorProfileId, description, mileageKm, locationText, status, reviewedBy, reviewedAt, rejectionReason, supersedesEventId, canonicalHash, timestamps.
- **EvidenceFile:** id, eventId, storageProvider, objectKey, originalFileName, mimeType, sizeBytes, checksum, uploadedBy, createdAt.
- **BlockchainAnchor:** id, eventId, chainId, contractAddress, transactionHash, blockNumber, recordHash, status, submittedAt, confirmedAt, failureReason.
- **EventAnomaly:** id, vehicleId, eventId, anomalyType, severity, status, resolutionNote, resolvedBy, resolvedAt, createdAt.
- **AuditLog:** id, actorUserId, action, entityType, entityId, metadata JSON, minimized network metadata if justified, createdAt.

Relations: User↔Role through UserRole; User→ContributorProfile; Vehicle→VehicleEvent; Vehicle↔User through VehicleOwner; VehicleEvent→EvidenceFile; VehicleEvent→BlockchainAnchor; VehicleEvent→EventAnomaly; User→AuditLog.

## 7. Canonical hashing
Schema version 1 includes `schemaVersion`, `eventId`, SHA-256-derived opaque vehicle and contributor references, `eventType`, UTC `eventDate` and `submittedAt`, NFC/line-ending-normalized `description` and `locationText`, `mileageKm`, `supersedesEventId`, and sorted evidence SHA-256 checksums. Object keys are serialized in deterministic code-unit order and the UTF-8 JSON bytes are SHA-256 hashed.

Passwords, tokens, personal phone/email, private storage URLs, mutable review fields and chain transaction fields are excluded. The backend freezes the schema version and hash when an event is approved. A correction creates a new event and hash; an anchored event payload is never overwritten.

Before anchoring and during verification, the backend recomputes the payload hash from stored event fields and evidence checksums. Public VIN/passport responses expose only an integrity status (`MATCH`, `MISMATCH`, `NOT_ANCHORED`, or `UNAVAILABLE`), not event IDs, payloads, hashes, evidence, or descriptions.

## 8. Smart contract requirements
- Accept record reference and bytes32 hash from authorized backend signer.
- Emit record reference, hash, submitter and timestamp.
- Provide a read method or event-based verification.
- Restrict anchoring to authorized account(s).
- Store no personal information or detailed vehicle data.
- Make same-hash retries idempotent and reject a different hash for an existing reference.
- Support corrections through distinct event IDs.

Illustrative interface:
```solidity
interface IVehiclePassportRegistry {
    event RecordAnchored(
        bytes32 indexed recordId,
        bytes32 recordHash,
        address indexed anchoredBy,
        uint256 timestamp
    );
    function anchorRecord(bytes32 recordId, bytes32 recordHash) external;
    function getRecordHash(bytes32 recordId) external view returns (bytes32);
}
```
The implemented contract source is `blockchain/contracts/VehiclePassportRegistry.sol`. It uses access control and idempotent same-hash writes. Never commit private keys or seed phrases.

## 9. REST API
Base path: `/api`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Register |
| POST | `/auth/login` | Login |
| POST | `/auth/logout` | Logout/session invalidation |
| GET | `/auth/me` | Current user |
| PATCH | `/auth/me` | Update own profile |
| GET | `/contributors/me` | Read own contributor application |
| POST | `/contributors/applications` | Apply or resubmit as contributor |
| GET | `/contributors/applications` | Admin list/filter applications |
| PATCH | `/contributors/applications/:applicationId` | Approve/reject/suspend |
| POST | `/vehicles` | Register vehicle |
| GET | `/vehicles` | List visible vehicles |
| GET/PATCH | `/vehicles/:id` | Read/update allowed details |
| GET | `/verify/vin/:vin` | Public-filtered VIN lookup |
| GET | `/verify/passport/:token` | QR lookup |
| POST | `/vehicles/:vehicleId/events` | Submit owner-linked event with evidence |
| POST | `/events` | Submit by VIN as an authorized contributor |
| GET | `/vehicles/:vehicleId/events` | List events visible to the owner, submitter, reviewer, or admin |
| GET | `/events/mine` | List own submissions |
| GET | `/events/review` | List pending submissions for reviewers/admins |
| PATCH | `/events/:eventId/review` | Approve/reject; rejection requires a reason |
| GET | `/events/:eventId/evidence/:evidenceId/download` | Authorized short-lived signed download |
| GET | `/events/anomalies` | List open mileage alerts |
| PATCH | `/events/anomalies/:anomalyId` | Resolve/dismiss a mileage alert |
| POST | `/events/:eventId/anchor` | Submit/retry an approved event hash (reviewer/admin) |
| GET | `/admin/dashboard` | Admin summary |
| GET | `/admin/users` | User management |
| PATCH | `/admin/users/:id/status` | Activate/deactivate |
| GET | `/admin/audit-logs` | Audit search |

Use JSON for ordinary requests and multipart form data for event evidence. Validate requests, paginate list endpoints, and return correct HTTP status codes. Never return passwordHash or secrets. Error envelope:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted data is invalid",
    "details": []
  }
}
```

## 10. Frontend routes
| Route | Access |
|---|---|
| `/` | Public landing |
| `/login`, `/register` | Public |
| `/dashboard` | Authenticated |
| `/vehicles` | Owner/admin |
| `/vehicles/new` | Owner/admin |
| `/vehicles/:id` | Authorized |
| `/events/new` | Owner, approved contributor, or admin |
| `/vehicles/:id/events/new` | Owner/admin |
| `/review/events` | Reviewer/admin |
| `/verify`, `/verify/:token` | Public |
| `/admin/users`, `/admin/contributors`, `/admin/audit` | Admin |

## 11. Security and privacy
- bcrypt password hashing.
- HTTPS in deployment.
- Secure HttpOnly SameSite cookies if cookie sessions are used; document bearer-token storage risks if using JWT in headers.
- Secrets stored only in environment/deployment secret manager.
- Backend Zod validation and authorization on every protected endpoint.
- Helmet, CORS allowlist, rate limits.
- File type/size limits and private storage.
- Short-lived signed URLs after authorization.
- Minimize public lookup data.
- Privacy notice and retention approach consistent with applicable Nigerian data-protection obligations.
- Never put personal data or raw files on-chain.

## 12. UI and system states
Represent loading, empty, validation error, unauthorized, not found, pending review, rejected, approved-not-anchored, anchor pending, anchored, anchor failed, MATCH, MISMATCH and UNAVAILABLE distinctly. Never label an event blockchain-verified solely because it is approved in PostgreSQL.

## 13. Testing
Unit tests: VIN normalization, permissions, event validation, canonical hashing, mileage anomaly, public field filtering.  
Integration tests: registration/login, contributor approval, vehicle creation, event submission/review, anchor lifecycle, VIN/QR lookup, authorization denial.  
Contract tests: authorized/unauthorized anchoring, retrieval, duplicate/version behavior, event emission.  
End-to-end: admin approves contributor → owner creates vehicle → contributor submits event → reviewer approves → hash anchored → verifier sees MATCH → altered payload yields MISMATCH.

## 14. Environment variables
Backend `.env`:
```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173
DATABASE_URL=
JWT_SECRET=
RPC_URL=
CHAIN_ID=
CONTRACT_ADDRESS=
BLOCKCHAIN_SIGNER_PRIVATE_KEY=
STORAGE_PROVIDER=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```
Frontend `.env`:
```env
VITE_API_URL=http://localhost:5000/api
```
`RPC_URL`, `CHAIN_ID`, `CONTRACT_ADDRESS`, and `BLOCKCHAIN_SIGNER_PRIVATE_KEY` must be set together to enable anchoring. Keep them server-side; `VITE_` variables are exposed to browser users and must never contain secrets.

## 15. Deployment
Frontend: static hosting such as Vercel/Netlify. Backend: Node-compatible hosting. Database: managed PostgreSQL. Files: private object storage. Blockchain: EVM test network. Configure HTTPS, CORS, secrets and migrations. Production requires a separate security, privacy and governance review.

## 16. Explicit limitations
No direct government/insurer integrations, automatic official data imports, government-issued certificates, production registry status or proof of factual truth. Contributor provenance and source reliability remain real-world governance concerns.

## 17. Definition of done
Feature acceptance criteria met; backend validation and authorization implemented; UI handles loading/success/error; tests pass; sensitive data protected; docs updated; integrated workflow demonstrated.
