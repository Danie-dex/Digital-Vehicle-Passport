# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## Blockchain-Based Digital Vehicle Passport System

**Version:** 1.0 | **Status:** Development baseline | **Methodology:** Agile | **Context:** Nigeria | **Date:** 30 November 2026

## 1. Product overview
A responsive web application that provides a VIN-linked digital passport containing selected vehicle lifecycle events. Authorized contributors submit records; reviewers approve or reject them; permitted users inspect the available history. PostgreSQL stores detailed records and personal information. An EVM-compatible blockchain stores cryptographic hashes of approved records to make later alteration detectable.

**Important trust limitation:** Blockchain anchoring demonstrates that a particular hash was recorded and can help detect changes. It does not prove that the submitted vehicle event was factually true.

## 2. Problem and opportunity
Vehicle information may be fragmented among owners, service providers and other organizations. This can make it difficult for a buyer or verifier to review available mileage, maintenance, inspection and ownership-related information. Nigeria already has vehicle-related services such as VREG, FRSC's Proof of Ownership Verification platform and NADDC's National Automotive Repository Portal. This project does not claim to be Nigeria's first vehicle verification service or to replace those platforms. Its prototype focus is contributor provenance, reviewable lifecycle events and blockchain-backed record integrity.

## 3. Product vision
Provide a practical, extensible digital passport for a vehicle, identified by its VIN, that presents supported lifecycle events in a readable timeline and allows permitted users to verify the integrity of anchored records.

## 4. Goals and success measures
1. Create a VIN-linked vehicle passport.
2. Support account authentication and role-based permissions.
3. Allow approved contributors to submit supported lifecycle events.
4. Preserve provenance: submitter, event type, event date, submission date and review status.
5. Generate deterministic cryptographic hashes for approved events.
6. Anchor hashes on an EVM-compatible test network.
7. Support VIN and QR-based passport lookup.
8. Detect changes to anchored event payloads.
9. Flag decreasing mileage readings for human review.
10. Maintain an audit trail of important actions.

MVP is successful when an administrator can approve a contributor; an authorized user can register a vehicle; an approved contributor can submit an event; a reviewer can approve it; the backend can hash and anchor it; and a verifier can retrieve the passport and demonstrate both a hash match and a modified-payload mismatch.

## 5. Users and roles
| Role | Responsibilities |
|---|---|
| Visitor/verifier | Search by VIN or QR and view explicitly public fields |
| Vehicle owner | View linked vehicles and submit permitted owner-related requests |
| Contributor | Submit authorized maintenance, mileage or inspection events |
| Reviewer/administrator | Approve contributors, review events, manage records and inspect audit logs |

All permissions must be enforced by the backend, not just by hiding frontend controls.

## 6. Scope
### In scope
- Responsive web interface.
- Registration, login and role-based access.
- Contributor application and administrator approval.
- VIN-linked vehicle registration and passport profile.
- Maintenance, mileage, inspection and ownership-status event types.
- Event review and approval/rejection workflow.
- Evidence-file metadata and private off-chain storage.
- Deterministic event hashing and EVM test-network anchoring.
- QR generation and VIN/QR lookup.
- Integrity verification and mileage anomaly flags.
- Basic dashboards, audit logs and tests.

### Out of scope
- Direct integrations with FRSC, VREG, NADDC, Customs, NAICOM, insurers or government databases.
- Automatic nationwide data ingestion.
- Government-issued certificates or government endorsement.
- GPS, telematics, OBD-II or live tracking.
- Native Android/iOS applications.
- Production consortium blockchain governance.
- Automated determination that an event is true.
- Payments or vehicle marketplace features.

## 7. Functional requirements
- **FR-01 Registration:** create accounts with validated details and securely hashed passwords.
- **FR-02 Authentication:** login/logout and protected API access.
- **FR-03 Authorization:** distinguish visitor, owner, contributor, reviewer and administrator capabilities.
- **FR-04 Contributor approval:** admin can approve, reject or suspend contributor access.
- **FR-05 Vehicle registration:** create a passport using normalized VIN and supported vehicle details; enforce VIN uniqueness.
- **FR-06 Passport lookup:** retrieve permitted passport information using VIN or QR.
- **FR-07 Event submission:** authorized users submit maintenance, mileage, inspection and ownership-status events.
- **FR-08 Event review:** reviewer approves or rejects; pending/rejected records are not shown as verified.
- **FR-09 Evidence:** associate off-chain supporting document references with events.
- **FR-10 Hashing:** create canonical event payload and cryptographic hash for approved records.
- **FR-11 Anchoring:** submit hash and minimal reference to the smart contract.
- **FR-12 Integrity check:** compare recomputed hash with anchored hash and report accurate status.
- **FR-13 Mileage anomaly:** flag a lower-than-previous accepted reading for human review, not automatic fraud classification.
- **FR-14 Audit:** record important actions, actors, targets, timestamps and outcomes.
- **FR-15 Dashboard:** show role-appropriate summary information.

## 8. Non-functional requirements
- Security: password hashing, validation, authorization, rate limiting and secure secret management.
- Privacy: personal data and detailed records remain off-chain; public lookup is field-filtered.
- Integrity: canonical deterministic hashing and reproducible verification.
- Usability: responsive layouts, accessible forms and clear status labels.
- Maintainability: modular code, migrations, API documentation and tests.
- Portability: deployable to Node-compatible hosting and managed PostgreSQL.
- Auditability: traceable administrative actions and blockchain references.
- Performance: measure response times under expected demonstration load; do not claim untested performance.

## 9. Main workflows
### Contributor onboarding
Register → request contributor access → administrator review → approve/reject/suspend → assign permitted event categories.

### Passport creation
Authorized user enters VIN and vehicle details → backend validates and checks duplicate VIN → creates passport → generates QR lookup reference → passport appears in dashboard.

### Event submission and anchoring
Contributor submits event and evidence metadata → backend validates → event enters review queue → reviewer approves/rejects → approved payload is canonicalized and hashed → hash is anchored → transaction reference/status is saved → passport timeline displays event and verification state.

### Verification
Verifier enters VIN or scans QR → API returns public-filtered passport → verifier requests integrity check → system reports MATCH, MISMATCH, NOT_ANCHORED or UNAVAILABLE.

## 10. Core data
User, Role, UserRole, ContributorProfile, Vehicle, VehicleOwner, VehicleEvent, EvidenceFile, BlockchainAnchor, EventAnomaly and AuditLog. Detailed fields and relationships are specified in `spec.md`.

## 11. Interface requirements
Screens: landing page; login/register; role-aware dashboard; vehicle list; vehicle registration; vehicle passport and timeline; event submission; review queue; contributor application/profile; VIN/QR verification; admin user/contributor management; audit view.

Visual direction: modern automotive technology product, clean typography, restrained colors, clear status indicators, responsive layouts and readable data tables/timelines. Design prototype should be approved before detailed UI implementation.

## 12. Risks and mitigations
| Risk | Mitigation |
|---|---|
| False source information | Show provenance and review state; blockchain is not a truth oracle |
| Personal data exposure | Keep personal data off-chain and minimize public fields |
| Network/RPC failure | Persist anchor states and implement retry-safe processing |
| Duplicate vehicle records | Normalize VIN and enforce database uniqueness |
| Mileage rollback | Flag for human review and preserve prior readings |
| Scope expansion | Freeze MVP and defer external integrations |
| Limited development time | Deliver an end-to-end core workflow before optional features |

## 13. Assumptions
- Prototype uses an EVM test network.
- Test data and controlled test accounts are used unless lawful real data access is arranged.
- No government or commercial integrations are assumed.
- RPC, deployment wallet and storage provider are configured during implementation.
- Departmental formatting and citation requirements must be confirmed separately.

## 14. MVP acceptance criteria
1. Registration and authentication work.
2. Admin can approve a contributor.
3. Authorized user can create a vehicle passport.
4. Contributor can submit a lifecycle event.
5. Reviewer can approve it.
6. Backend hashes and anchors the approved event.
7. Verifier can retrieve passport by VIN or QR.
8. Correct event payload verifies as MATCH.
9. Modified payload is detected as MISMATCH.
10. Decreasing mileage is flagged for review.
11. Unauthorized actions are rejected.
12. Core workflows have test evidence.
