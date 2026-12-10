export type UserRole = 'VISITOR' | 'OWNER' | 'CONTRIBUTOR' | 'REVIEWER' | 'ADMIN';

export type EventType = 'MAINTENANCE' | 'MILEAGE' | 'INSPECTION' | 'OWNERSHIP_STATUS';

export type EventStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'ANCHOR_PENDING'
  | 'ANCHORED'
  | 'ANCHOR_FAILED';

export type IntegrityStatus =
  | 'VERIFIED'
  | 'ANCHORED'
  | 'PENDING'
  | 'UNVERIFIED'
  | 'MISMATCH'
  | 'FAILED';

export interface User {
  id: string;
  fullName: string;
  email: string;
  roles: UserRole[];
  isActive: boolean;
  createdAt: string;
  contributor?: {
    applicationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
    organizationName: string;
  } | null;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: { status: 'connected' | 'not_configured' | 'unavailable' };
  storage: { status: 'connected' | 'not_configured' | 'unavailable' | 'misconfigured' };
  timestamp: string;
}

export interface EvidenceFile {
  id: string;
  originalFileName: string;
  sizeBytes: number;
  mimeType?: string;
}

export interface BlockchainAnchor {
  id: string;
  status: 'PENDING' | 'ANCHORED' | 'FAILED';
  transactionHash?: string | null;
  blockNumber?: number | null;
  anchoredAt?: string | null;
}

export interface MileageAnomaly {
  id: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  reviewNote?: string | null;
  event: {
    id: string;
    mileageKm: number | null;
    eventDate: string;
    vehicle: {
      id: string;
      vin: string;
      make: string;
      model: string;
    };
  };
}

export interface LifecycleEvent {
  id: string;
  vehicleId: string;
  eventType: EventType;
  eventDate: string;
  submittedAt: string;
  description: string;
  mileageKm: number | null;
  locationText?: string | null;
  status: EventStatus;
  integrityStatus?: IntegrityStatus;
  canonicalHash?: string | null;
  rejectionReason?: string | null;
  supersedesEventId?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: { id: string; fullName: string } | null;
  submittedBy: { id: string; fullName: string };
  vehicle: {
    id: string;
    vin: string;
    make: string;
    model: string;
  };
  evidenceFiles: EvidenceFile[];
  blockchainAnchors: BlockchainAnchor[];
  anomalies: Array<{ id: string; status: string }>;
}

export interface VehicleOwnerLink {
  userId: string;
  relationshipType: string;
  status: 'ACTIVE' | 'ENDED';
  validFrom: string;
  validTo?: string | null;
}

export interface Vehicle {
  id: string;
  vin: string;
  make: string;
  model: string;
  modelYear?: number | null;
  bodyType?: string | null;
  color?: string | null;
  registrationNumber?: string | null;
  engineNumber?: string | null;
  status: 'ACTIVE' | 'ARCHIVED' | 'TRANSFERRED';
  passportToken: string;
  createdAt: string;
  owners: VehicleOwnerLink[];
}

export interface PublicPassportEvent {
  id: string;
  eventType: EventType;
  eventDate: string;
  status: EventStatus;
  mileageKm: number | null;
  integrityStatus: IntegrityStatus;
  canonicalHash?: string | null;
  transactionHash?: string | null;
  blockNumber?: number | null;
  summary?: string | null;
}

export interface PublicPassport {
  vin: string;
  make: string;
  model: string;
  modelYear?: number | null;
  bodyType?: string | null;
  color?: string | null;
  status: string;
  passportToken: string;
  createdAt: string;
  events: PublicPassportEvent[];
}

export interface ContributorDecision {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  decidedBy: { id: string; fullName: string };
  decidedAt: string;
  decisionReason?: string | null;
}

export interface ContributorApplication {
  id: string;
  organizationName: string;
  contributorType: 'WORKSHOP' | 'INSPECTION_CENTER' | 'DEALER' | 'FLEET_MANAGER' | 'INSURER';
  applicationStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  eventPermissions: EventType[];
  rejectionReason?: string | null;
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
  };
  decisionHistory: ContributorDecision[];
}

export interface AuditRecord {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  status?: string | null;
  createdAt: string;
  actor?: { id: string; fullName: string } | null;
}

export interface DashboardStats {
  totalVehicles: number;
  pendingEvents: number;
  integrityChecks: number;
  mileageAlerts: number;
}

export interface AdminOverview {
  totalUsers: number;
  totalVehicles: number;
  pendingContributorApplications: number;
  approvedContributorApplications: number;
  pendingSubmissions: number;
  mileageAlerts: number;
  integrityChecks: number;
}
