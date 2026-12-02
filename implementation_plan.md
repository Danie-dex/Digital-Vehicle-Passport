IMPLEMENTATION PLAN
Blockchain-Based Digital Vehicle Passport System
Version: 1.0 | Methodology: Agile | Environment: Windows 10/11 + VS Code
1. Delivery strategy
Deliver working increments. Integrate frontend, backend and database continuously rather than building disconnected screens and integrating at the end. Prioritize a complete end-to-end workflow over numerous incomplete features.
2. Sprint 0 — Environment and repository
Tasks: verify Node/npm/Git; confirm Vite and Express servers run; create Git repo and .gitignore; create managed PostgreSQL project; configure Prisma; create README/docs; verify API/database connectivity.
Deliverables: working repo, frontend dev server, backend health endpoint, database connection, environment templates.
Acceptance: frontend and backend start; /api/health succeeds; Prisma connects/generates; .env is ignored by Git.
3. Sprint 1 — UI design and foundation
Tasks: agree visual identity; design desktop-first responsive screens in Google Stitch; define navigation and role-aware layouts; configure Tailwind; React Router; reusable components; loading/empty/error states.
Screens: landing, login/register, dashboard, vehicle list/detail, registration, passport timeline, event submission, review queue, VIN/QR verification, contributor/admin management.
Deliverables: approved prototype, frontend shell, reusable component set.
Acceptance: routes render, responsive layouts work, navigation is consistent, forms are accessible.
4. Sprint 2 — Backend and database
Tasks: modular Express structure; centralized errors; Zod validation; CORS/Helmet/logging/rate limits; Prisma models for User, Role, UserRole, ContributorProfile, Vehicle, VehicleOwner, VehicleEvent, EvidenceFile, BlockchainAnchor, EventAnomaly and AuditLog; indexes and constraints; migrations and development seed.
Deliverables: database schema, migrations, seed roles, health checks.
Acceptance: migrations and Prisma generation succeed; VIN uniqueness works; secrets are not committed.
5. Sprint 3 — Authentication and authorization
Tasks: registration/login/logout; bcrypt; token/session strategy; current-user endpoint; authentication and role middleware; profile; activation/deactivation; rate limiting.
Deliverables: working authentication, protected routes, role-aware navigation.
Acceptance: invalid credentials rejected; password hashes only; unauthenticated and unauthorized calls denied; backend—not frontend visibility—enforces access.
6. Sprint 4 — Contributor onboarding
Tasks: contributor application/profile; admin review queue; approve/reject/suspend; assign event-category permissions; audit changes.
Deliverables: contributor onboarding workflow.
Acceptance: unapproved contributors cannot submit restricted events; contributors cannot approve their own submissions; status changes audited.
7. Sprint 5 — Vehicle passport
Tasks: VIN normalization/validation; duplicate handling; vehicle and owner relationship; list/detail screens; passport profile; opaque QR lookup token; public/private response DTOs.
Deliverables: vehicle registration, VIN-linked passport, owner dashboard and QR code.
Acceptance: duplicate VIN rejected; public response filters private fields; QR resolves correctly; valid VIN format is not claimed as proof of authenticity.
8. Sprint 6 — Lifecycle events and review
Tasks: maintenance, mileage, inspection and ownership-status events; submission; private evidence metadata/upload; pending/rejected/approved workflow; reviewer queue; immutable approved records; correction/superseding event; mileage anomaly detection.
Deliverables: event API/UI, review workflow, passport timeline, mileage alert.
Acceptance: contributor scope enforced; self-approval blocked; rejected records not verified; lower mileage flagged; corrections preserve original.
9. Sprint 7 — Hashing and blockchain
Tasks: canonical event schema; deterministic JSON serialization; SHA-256; Solidity registry; access control; Hardhat tests; EVM test network and RPC; controlled deployer wallet; Ethers.js backend service; confirmation/failure/retry handling; persist chain metadata.
Deliverables: tested contract, deployment details, anchoring service and status UI.
Acceptance: authorized signer can anchor; unauthorized caller rejected; on-chain hash matches backend hash; transaction metadata persisted; retry is safe; private keys never exposed.
10. Sprint 8 — Verification
Tasks: VIN lookup; QR lookup; privacy-filtered public response; hash recomputation/comparison; MATCH/MISMATCH/NOT_ANCHORED/UNAVAILABLE statuses; transaction/chain display; public lookup rate limiting.
Deliverables: verifier page and integrity workflow.
Acceptance: correct payload matches; altered payload mismatches; unanchored is not verified; RPC failure reports unavailable; private data is not leaked.
11. Sprint 9 — Integration, QA and security
Tests: unit tests for validation, hashing, permissions and mileage logic; API integration tests; smart-contract tests; end-to-end workflow; responsive UI; authorization, input validation, rate limits, secrets and file-access checks.
Demo: admin approves contributor → owner registers vehicle → contributor submits event → reviewer approves → backend anchors hash → verifier looks up VIN/QR → MATCH shown → modified test payload produces MISMATCH.
Deliverables: test report, defect log and demo-ready system.
12. Sprint 10 — Deployment and academic handover
Tasks: configure deployment secrets; deploy frontend/backend; configure managed PostgreSQL and private storage; deploy contract to test network; HTTPS/CORS; migrations; demo accounts; screenshots and test evidence; user/deployment guide.
Deliverables: deployed or locally demonstrable app, source repo, contract/network details, user guide, test report and evidence for Chapters Four/Five.
13. Suggested sprint schedule
Sprint	Focus	Outcome
0	Environment/repository	Frontend, API and database foundation
1	UI shell	Navigation, layouts and core screens
2	Backend/database	Schema and migrations
3	Authentication	Registration, login and roles
4–5	Contributors/vehicles	Approval and passport creation
6	Lifecycle events	Submission, review and timeline
7	Blockchain	Contract and hash anchoring
8	Verification	VIN/QR and integrity checks
9–10	QA/deployment	Tested end-to-end prototype


Adjust duration to available time; preserve dependency order.
14. Risks
Risk	Mitigation
Scope growth	Freeze MVP and defer integrations
Blockchain setup delays	Complete API/database workflow first; use test network
RPC instability	Persist anchor state and retry safely
Unreliable source data	Show provenance/review state; blockchain is not truth oracle
Personal data exposure	Keep data off-chain and minimize public response
Schema churn	Use Prisma migrations and Git commits
Low memory	Use managed PostgreSQL and avoid unnecessary local services
Missing academic evidence	Capture screenshots and test results during each sprint


15. Development routine
For each feature: write user story → acceptance criteria → identify DB/API/UI changes → implement backend validation/authorization → implement UI → test positive and negative cases → update docs → commit.

Suggested branches: feature/authentication, feature/vehicle-passport, feature/lifecycle-events, feature/blockchain-anchoring, feature/verification.
Suggested commits: feat: add vehicle registration, fix: reject duplicate VIN, test: cover mileage anomaly detection, docs: update API specification.
16. MVP release checklist
- [ ] Authentication and roles work.
- [ ] Contributor approval works.
- [ ] Vehicle passport creation works.
- [ ] Lifecycle events can be submitted and reviewed.
- [ ] Mileage anomalies are flagged.
- [ ] Event hashing is deterministic.
- [ ] Smart contract access control works.
- [ ] Blockchain anchor details are persisted.
- [ ] VIN/QR verification works.

### Sprint completion status
- Sprints 0–6: implemented and locally verified.
- Sprint 7: implemented; contract tests pass; one live Polygon Amoy anchor transaction confirmed.
- Sprint 8: implemented; public integrity statuses and transaction metadata are exposed.
- Sprint 9: implemented; backend/frontend/contract builds and tests pass; backend audit is clean.
- Sprint 10: container deployment templates and handover configuration are prepared; Docker smoke test and public hosting remain manual.
- [ ] Hash mismatch is detected.
- [ ] Public lookup filters private data.
- [ ] Main workflows have test evidence.
- [ ] Deployment and user documentation are ready.
- [ ] Academic claims match the actual implemented and tested prototype.