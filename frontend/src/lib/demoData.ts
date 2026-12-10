import type {
  AdminOverview,
  AuditRecord,
  ContributorApplication,
  DashboardStats,
  EventType,
  HealthResponse,
  IntegrityStatus,
  LifecycleEvent,
  MileageAnomaly,
  PublicPassport,
  User,
  UserRole,
  Vehicle,
} from '../types/dvp';

export const EVENT_TYPES: EventType[] = [
  'MAINTENANCE',
  'MILEAGE',
  'INSPECTION',
  'OWNERSHIP_STATUS',
];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  MAINTENANCE: 'Maintenance & Repair',
  MILEAGE: 'Odometer Reading',
  INSPECTION: 'Safety & Emissions Inspection',
  OWNERSHIP_STATUS: 'Ownership & Title Status',
};

export const CONTRIBUTOR_TYPE_LABELS: Record<ContributorApplication['contributorType'], string> = {
  WORKSHOP: 'Authorized Service Workshop',
  INSPECTION_CENTER: 'Inspection & Testing Station',
  DEALER: 'Franchise or Independent Dealer',
  FLEET_MANAGER: 'Commercial Fleet Operator',
  INSURER: 'Insurance & Claims Assessor',
};

export const INTEGRITY_STATUS_GUIDE: Array<{
  status: IntegrityStatus;
  label: string;
  description: string;
}> = [
  {
    status: 'VERIFIED',
    label: 'Verified match',
    description:
      'Current approved record matches the canonical SHA-256 hash anchored on-chain.',
  },
  {
    status: 'ANCHORED',
    label: 'Anchored',
    description:
      'A cryptographic hash has been committed on-chain and awaiting final verification pass.',
  },
  {
    status: 'PENDING',
    label: 'Anchor pending',
    description:
      'Approved by a human reviewer and queued for blockchain anchor confirmation.',
  },
  {
    status: 'UNVERIFIED',
    label: 'Approved off-chain',
    description:
      'Reviewed and approved in the registry, but not yet anchored to a blockchain block.',
  },
  {
    status: 'MISMATCH',
    label: 'Hash mismatch',
    description:
      'The stored record digest differs from the anchored proof. Requires manual audit.',
  },
  {
    status: 'FAILED',
    label: 'Anchor failed',
    description:
      'The last blockchain anchoring transaction failed and can be retried by a reviewer.',
  },
];

export const SAMPLE_PASSPORTS: PublicPassport[] = [
  {
    vin: 'VF1AG7H1M5J028931',
    make: 'Aurora',
    model: 'GT-S Electric',
    modelYear: 2024,
    bodyType: 'Grand Tourer',
    color: 'Silver Slate',
    status: 'ACTIVE',
    passportToken: 'dvp-aurora-gt-2025',
    createdAt: '2024-10-14T09:30:00.000Z',
    events: [
      {
        id: 'evt-pub-104',
        eventType: 'INSPECTION',
        eventDate: '2026-09-18T10:15:00.000Z',
        status: 'ANCHORED',
        mileageKm: 28450,
        integrityStatus: 'VERIFIED',
        canonicalHash: '9e8c31b4a7f206e8d44f92c1b0e178a94c5b22a39e14f7c1189d6034a2f7e812',
        transactionHash: '0x74a9f0c2e8314b6a8d2c9e10f7c4a5b2e3d9012f8a4b7c3e6d1a904f2b8c31e4',
        blockNumber: 21849204,
        summary: 'Annual high-voltage battery health and chassis brake inspection passed.',
      },
      {
        id: 'evt-pub-103',
        eventType: 'MAINTENANCE',
        eventDate: '2026-03-04T14:20:00.000Z',
        status: 'ANCHORED',
        mileageKm: 19210,
        integrityStatus: 'VERIFIED',
        canonicalHash: '4d20f9e81c7a6b3502d4e89a1f73c20b9e56a4d18c3b7e2f0a94c618d2e5f301',
        transactionHash: '0x31b8e7d4a902c5f618e3b2d9c0a4f7e1b6c5d8a2f3e904c1b7d2e8a5f6c30912',
        blockNumber: 20911450,
        summary: 'Cabin filtration, brake fluid flush, and 4-wheel optical alignment.',
      },
      {
        id: 'evt-pub-102',
        eventType: 'MILEAGE',
        eventDate: '2025-07-22T08:45:00.000Z',
        status: 'APPROVED',
        mileageKm: 11840,
        integrityStatus: 'UNVERIFIED',
        canonicalHash: null,
        summary: 'Verified odometer checkpoint logged during tire rotation service.',
      },
      {
        id: 'evt-pub-101',
        eventType: 'OWNERSHIP_STATUS',
        eventDate: '2024-10-14T11:00:00.000Z',
        status: 'ANCHORED',
        mileageKm: 18,
        integrityStatus: 'VERIFIED',
        canonicalHash: '1a7f4e9c2b805d3a6e1f0c4b9a82d7e5c3f1a6b9d8e204c7a5f3b1e9d8c20461',
        transactionHash: '0x98c2d1a7e5b403f6c8a1d9e2b4f703a5c6e8d1b2f904a7c3e6d8b1a5f2c90473',
        blockNumber: 19402811,
        summary: 'Initial retail delivery and primary owner registration.',
      },
    ],
  },
  {
    vin: 'WBA3B1C50DF592184',
    make: 'Bavaria Motors',
    model: '328i Touring',
    modelYear: 2021,
    bodyType: 'Wagon',
    color: 'Graphite Metallic',
    status: 'ACTIVE',
    passportToken: 'dvp-bavaria-328i-2021',
    createdAt: '2023-05-19T12:00:00.000Z',
    events: [
      {
        id: 'evt-pub-202',
        eventType: 'INSPECTION',
        eventDate: '2026-06-11T09:00:00.000Z',
        status: 'ANCHORED',
        mileageKm: 64320,
        integrityStatus: 'VERIFIED',
        canonicalHash: 'c7e1a9d4b208f6e3a1c5d9b704e2f8a6c3d1b9e705a4f2c8d6b1e3a907c5f214',
        transactionHash: '0x52d4e8a1b9c603f7d2e5a8c1b4f906d3e7a2c5b8f1d4e7a0c3b6f9d2e5a8c104',
        blockNumber: 21400319,
        summary: 'Periodic roadworthiness and emissions certification completed.',
      },
      {
        id: 'evt-pub-201',
        eventType: 'MAINTENANCE',
        eventDate: '2025-11-03T16:10:00.000Z',
        status: 'ANCHORED',
        mileageKm: 55100,
        integrityStatus: 'VERIFIED',
        canonicalHash: '7b9e3d1a5c802f4e6d9a1b3c5e7f0a2d4b6c8e0f1a3c5d7e9b1f3a5c7d9e0b24',
        transactionHash: '0x18f4a7c2e9d503b6a1c8e4d7f2b905a3c6e1d8f4b7a2c5e9d0f3b6a1c4e7d829',
        blockNumber: 20418902,
        summary: 'Timing chain tensioner inspection, oil service, and rear brake pads.',
      },
    ],
  },
];

export const DEMO_HEALTH: HealthResponse = {
  status: 'ok',
  database: { status: 'connected' },
  storage: { status: 'connected' },
  timestamp: new Date().toISOString(),
};

export const DEMO_USERS: Record<Exclude<UserRole, 'VISITOR'>, User> = {
  OWNER: {
    id: 'demo-owner-1',
    fullName: 'Elena Vance',
    email: 'elena.vance@example.org',
    roles: ['OWNER'],
    isActive: true,
    createdAt: '2024-10-14T09:00:00.000Z',
  },
  CONTRIBUTOR: {
    id: 'demo-contrib-1',
    fullName: 'Marcus Chen',
    email: 'service@nordic-atelier.org',
    roles: ['CONTRIBUTOR', 'OWNER'],
    isActive: true,
    createdAt: '2025-01-12T10:15:00.000Z',
    contributor: {
      applicationStatus: 'APPROVED',
      organizationName: 'Nordic Precision Service Bay',
    },
  },
  REVIEWER: {
    id: 'demo-reviewer-1',
    fullName: 'Claire Moreau',
    email: 'c.moreau@dvps-audit.org',
    roles: ['REVIEWER'],
    isActive: true,
    createdAt: '2024-06-03T08:00:00.000Z',
  },
  ADMIN: {
    id: 'demo-admin-1',
    fullName: 'Henrik Lindqvist',
    email: 'admin@dvps-registry.org',
    roles: ['ADMIN', 'REVIEWER', 'OWNER'],
    isActive: true,
    createdAt: '2024-01-10T08:00:00.000Z',
  },
};

export const DEMO_VEHICLES: Vehicle[] = [
  {
    id: 'veh-aurora-01',
    vin: 'VF1AG7H1M5J028931',
    make: 'Aurora',
    model: 'GT-S Electric',
    modelYear: 2024,
    bodyType: 'Grand Tourer',
    color: 'Silver Slate',
    registrationNumber: 'M-DV 2024E',
    engineNumber: 'EM-992841-AGT',
    status: 'ACTIVE',
    passportToken: 'dvp-aurora-gt-2025',
    createdAt: '2024-10-14T09:30:00.000Z',
    owners: [
      {
        userId: 'demo-owner-1',
        relationshipType: 'PRIMARY_OWNER',
        status: 'ACTIVE',
        validFrom: '2024-10-14T09:30:00.000Z',
      },
    ],
  },
  {
    id: 'veh-bavaria-02',
    vin: 'WBA3B1C50DF592184',
    make: 'Bavaria Motors',
    model: '328i Touring',
    modelYear: 2021,
    bodyType: 'Wagon',
    color: 'Graphite Metallic',
    registrationNumber: 'B-XT 8491',
    engineNumber: 'N20B20-884120',
    status: 'ACTIVE',
    passportToken: 'dvp-bavaria-328i-2021',
    createdAt: '2023-05-19T12:00:00.000Z',
    owners: [
      {
        userId: 'demo-owner-1',
        relationshipType: 'PRIMARY_OWNER',
        status: 'ACTIVE',
        validFrom: '2023-05-19T12:00:00.000Z',
      },
    ],
  },
];

export const DEMO_EVENTS: LifecycleEvent[] = [
  {
    id: 'evt-pub-104',
    vehicleId: 'veh-aurora-01',
    eventType: 'INSPECTION',
    eventDate: '2026-09-18T10:15:00.000Z',
    submittedAt: '2026-09-18T11:02:00.000Z',
    description:
      'Annual high-voltage battery state-of-health (96.4%), suspension geometry, and regenerative brake system inspection.',
    mileageKm: 28450,
    locationText: 'Munich Diagnostic Bay 04',
    status: 'ANCHORED',
    integrityStatus: 'VERIFIED',
    canonicalHash: '9e8c31b4a7f206e8d44f92c1b0e178a94c5b22a39e14f7c1189d6034a2f7e812',
    reviewedAt: '2026-09-18T14:15:00.000Z',
    reviewedBy: { id: 'demo-reviewer-1', fullName: 'Claire Moreau' },
    submittedBy: { id: 'demo-contrib-1', fullName: 'Marcus Chen' },
    vehicle: { id: 'veh-aurora-01', vin: 'VF1AG7H1M5J028931', make: 'Aurora', model: 'GT-S Electric' },
    evidenceFiles: [
      { id: 'ev-1', originalFileName: 'hv-battery-diagnostic-2026.pdf', sizeBytes: 428190 },
      { id: 'ev-2', originalFileName: 'alignment-printout-bay04.png', sizeBytes: 184220 },
    ],
    blockchainAnchors: [
      {
        id: 'anc-1',
        status: 'ANCHORED',
        transactionHash: '0x74a9f0c2e8314b6a8d2c9e10f7c4a5b2e3d9012f8a4b7c3e6d1a904f2b8c31e4',
        blockNumber: 21849204,
        anchoredAt: '2026-09-18T14:22:00.000Z',
      },
    ],
    anomalies: [],
  },
  {
    id: 'evt-pub-103',
    vehicleId: 'veh-aurora-01',
    eventType: 'MAINTENANCE',
    eventDate: '2026-03-04T14:20:00.000Z',
    submittedAt: '2026-03-04T17:10:00.000Z',
    description:
      'Scheduled 20,000 km service: HEPA cabin filter replacement, brake fluid flush, and 4-wheel optical calibration.',
    mileageKm: 19210,
    locationText: 'Nordic Precision Service Bay',
    status: 'APPROVED',
    integrityStatus: 'UNVERIFIED',
    canonicalHash: '4d20f9e81c7a6b3502d4e89a1f73c20b9e56a4d18c3b7e2f0a94c618d2e5f301',
    reviewedAt: '2026-03-05T09:40:00.000Z',
    reviewedBy: { id: 'demo-reviewer-1', fullName: 'Claire Moreau' },
    submittedBy: { id: 'demo-contrib-1', fullName: 'Marcus Chen' },
    vehicle: { id: 'veh-aurora-01', vin: 'VF1AG7H1M5J028931', make: 'Aurora', model: 'GT-S Electric' },
    evidenceFiles: [{ id: 'ev-3', originalFileName: 'invoice-8821-service.pdf', sizeBytes: 312040 }],
    blockchainAnchors: [],
    anomalies: [],
  },
  {
    id: 'evt-pending-105',
    vehicleId: 'veh-bavaria-02',
    eventType: 'MAINTENANCE',
    eventDate: '2026-11-28T11:30:00.000Z',
    submittedAt: '2026-11-29T08:15:00.000Z',
    description:
      'Replaced front control arm bushings and mounted winter tire set; odometer verified at workshop intake.',
    mileageKm: 67890,
    locationText: 'Alpine Service Center',
    status: 'PENDING_REVIEW',
    submittedBy: { id: 'demo-owner-1', fullName: 'Elena Vance' },
    vehicle: { id: 'veh-bavaria-02', vin: 'WBA3B1C50DF592184', make: 'Bavaria Motors', model: '328i Touring' },
    evidenceFiles: [
      { id: 'ev-4', originalFileName: 'workshop-receipt-nov2026.pdf', sizeBytes: 259400 },
    ],
    blockchainAnchors: [],
    anomalies: [],
  },
  {
    id: 'evt-rejected-106',
    vehicleId: 'veh-bavaria-02',
    eventType: 'MILEAGE',
    eventDate: '2026-08-05T15:00:00.000Z',
    submittedAt: '2026-08-05T18:05:00.000Z',
    description: 'Manual odometer log entry submitted without instrument cluster photo.',
    mileageKm: 65100,
    status: 'REJECTED',
    rejectionReason: 'Please attach a clear photograph of the instrument cluster or a signed workshop work order.',
    reviewedAt: '2026-08-06T10:12:00.000Z',
    reviewedBy: { id: 'demo-reviewer-1', fullName: 'Claire Moreau' },
    submittedBy: { id: 'demo-owner-1', fullName: 'Elena Vance' },
    vehicle: { id: 'veh-bavaria-02', vin: 'WBA3B1C50DF592184', make: 'Bavaria Motors', model: '328i Touring' },
    evidenceFiles: [{ id: 'ev-5', originalFileName: 'note-scan.jpg', sizeBytes: 98400 }],
    blockchainAnchors: [],
    anomalies: [],
  },
];

export const DEMO_ANOMALIES: MileageAnomaly[] = [
  {
    id: 'anom-1',
    status: 'OPEN',
    event: {
      id: 'evt-pending-105',
      mileageKm: 61200,
      eventDate: '2026-10-12T09:00:00.000Z',
      vehicle: {
        id: 'veh-bavaria-02',
        vin: 'WBA3B1C50DF592184',
        make: 'Bavaria Motors',
        model: '328i Touring',
      },
    },
  },
];

export const DEMO_APPLICATIONS: ContributorApplication[] = [
  {
    id: 'app-1',
    organizationName: 'Nordic Precision Service Bay',
    contributorType: 'WORKSHOP',
    applicationStatus: 'APPROVED',
    eventPermissions: ['MAINTENANCE', 'MILEAGE', 'INSPECTION'],
    createdAt: '2025-01-14T10:00:00.000Z',
    user: {
      id: 'demo-contrib-1',
      fullName: 'Marcus Chen',
      email: 'service@nordic-atelier.org',
    },
    decisionHistory: [
      {
        id: 'dec-1',
        status: 'APPROVED',
        decidedBy: { id: 'demo-admin-1', fullName: 'Henrik Lindqvist' },
        decidedAt: '2025-01-16T14:20:00.000Z',
        decisionReason: 'Verified trade registration and calibration certificates.',
      },
    ],
  },
  {
    id: 'app-2',
    organizationName: 'Rhine Valley Technical Inspection',
    contributorType: 'INSPECTION_CENTER',
    applicationStatus: 'PENDING',
    eventPermissions: ['INSPECTION', 'MILEAGE'],
    createdAt: '2026-12-02T11:45:00.000Z',
    user: {
      id: 'user-rhine-9',
      fullName: 'Soren Bauer',
      email: 'compliance@rhine-inspection.de',
    },
    decisionHistory: [],
  },
];

export const DEMO_AUDIT_RECORDS: AuditRecord[] = [
  {
    id: 'aud-1',
    action: 'EVENT_APPROVED',
    entityType: 'LifecycleEvent',
    entityId: 'evt-pub-104',
    status: 'SUCCESS',
    createdAt: '2026-09-18T14:15:00.000Z',
    actor: { id: 'demo-reviewer-1', fullName: 'Claire Moreau' },
  },
  {
    id: 'aud-2',
    action: 'VEHICLE_REGISTERED',
    entityType: 'Vehicle',
    entityId: 'veh-aurora-01',
    status: 'SUCCESS',
    createdAt: '2024-10-14T09:30:00.000Z',
    actor: { id: 'demo-owner-1', fullName: 'Elena Vance' },
  },
  {
    id: 'aud-3',
    action: 'CONTRIBUTOR_APPROVED',
    entityType: 'ContributorApplication',
    entityId: 'app-1',
    status: 'SUCCESS',
    createdAt: '2025-01-16T14:20:00.000Z',
    actor: { id: 'demo-admin-1', fullName: 'Henrik Lindqvist' },
  },
  {
    id: 'aud-4',
    action: 'EVENT_REJECTED',
    entityType: 'LifecycleEvent',
    entityId: 'evt-rejected-106',
    status: 'SUCCESS',
    createdAt: '2026-08-06T10:12:00.000Z',
    actor: { id: 'demo-reviewer-1', fullName: 'Claire Moreau' },
  },
];

export const DEMO_ADMIN_OVERVIEW: AdminOverview = {
  totalUsers: 42,
  totalVehicles: 18,
  pendingContributorApplications: 1,
  approvedContributorApplications: 6,
  pendingSubmissions: 1,
  mileageAlerts: 1,
  integrityChecks: 29,
};

export const DEMO_DASHBOARD_STATS: DashboardStats = {
  totalVehicles: 2,
  pendingEvents: 1,
  integrityChecks: 3,
  mileageAlerts: 1,
};
