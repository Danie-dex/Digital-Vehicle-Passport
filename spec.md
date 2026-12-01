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

Default deny. Enforce access on backend. Owners see only linked vehicles except public fields. Contributors cannot approve their own submissions. Public lookup is rate-limited and returns a privacy-filtered DTO.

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

Flow: PENDING_REVIEW → APPROVED → ANCHOR_PENDING → ANCHORED, or PENDING_REVIEW → REJECTED. An approved database record is not blockchain-verified until anchoring is confirmed and hash comparison succeeds.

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
Define a deterministic canonical event payload. Candidate fields: schemaVersion, eventId, privacy-safe vehicle reference, eventType, eventDate UTC, mileageKm, normalized description, stable contributor reference, submittedAt UTC and evidence checksums.

Exclude passwords, tokens, personal phone/email unless justified, private storage URLs, mutable review UI fields and chain transaction fields.

Procedure:
1. Validate and approve event.
2. Freeze the payload version.
3. Normalize strings, numbers and UTC timestamps.
4. Serialize using a documented canonical JSON method (e.g. RFC 8785 if adopted).
5. SHA-256 hash UTF-8 bytes.
6. Store payload version and hash off-chain.
7. Submit hash to contract.
8. Persist chain ID, contract address, tx hash, block number and confirmation status.
9. Recompute and compare during verification.

A correction creates a new version/event and hash; never overwrite the original anchored payload.

## 8. Smart contract requirements
- Accept record reference and bytes32 hash from authorized backend signer.
- Emit record reference, hash, submitter and timestamp.
- Provide a read method or event-based verification.
- Restrict anchoring to authorized account(s).
- Store no personal information or detailed vehicle data.
- Support versioned references/corrections.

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
This is an interface sketch, not a deployed contract. Add access control and tests. Never commit private keys or seed phrases.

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
| POST | `/vehicles/:vehicleId/events` | Submit event |
| GET | `/vehicles/:vehicleId/events` | List events |
| GET | `/events/:id` | Event detail |
| PATCH | `/events/:id` | Edit allowed draft/pending event |
| PATCH | `/events/:id/review` | Approve/reject |
| POST | `/events/:id/anchor` | Anchor/retry approved event |
| GET | `/events/:id/verify` | Verify integrity |
| GET | `/admin/dashboard` | Admin summary |
| GET | `/admin/users` | User management |
| PATCH | `/admin/users/:id/status` | Activate/deactivate |
| GET | `/admin/audit-logs` | Audit search |

Use JSON, validation, pagination and correct HTTP status codes. Never return passwordHash or secrets. Error envelope:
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
| `/vehicles/:id/events/new` | Authorized contributor/owner |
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
Only populate variables when the related module is implemented. `VITE_` variables are exposed to browser users and must never contain secrets.

## 15. Deployment
Frontend: static hosting such as Vercel/Netlify. Backend: Node-compatible hosting. Database: managed PostgreSQL. Files: private object storage. Blockchain: EVM test network. Configure HTTPS, CORS, secrets and migrations. Production requires a separate security, privacy and governance review.

## 16. Explicit limitations
No direct government/insurer integrations, automatic official data imports, government-issued certificates, production registry status or proof of factual truth. Contributor provenance and source reliability remain real-world governance concerns.

## 17. Definition of done
Feature acceptance criteria met; backend validation and authorization implemented; UI handles loading/success/error; tests pass; sensitive data protected; docs updated; integrated workflow demonstrated.
