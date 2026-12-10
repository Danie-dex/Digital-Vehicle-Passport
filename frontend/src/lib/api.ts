import type {
  AdminOverview,
  AuditRecord,
  ContributorApplication,
  DashboardStats,
  EventStatus,
  EventType,
  HealthResponse,
  LifecycleEvent,
  MileageAnomaly,
  PublicPassport,
  User,
  UserRole,
  Vehicle,
} from '../types/dvp';
import {
  DEMO_ADMIN_OVERVIEW,
  DEMO_ANOMALIES,
  DEMO_APPLICATIONS,
  DEMO_AUDIT_RECORDS,
  DEMO_DASHBOARD_STATS,
  DEMO_EVENTS,
  DEMO_HEALTH,
  DEMO_USERS,
  DEMO_VEHICLES,
  SAMPLE_PASSPORTS,
} from './demoData';
import { shouldInvalidateAuthentication } from './authentication-error';

const DEMO_STORAGE_KEY = 'dvp_preview_role';

// In-memory mutable demo state for seamless interactive exploration in preview mode
let demoVehicles: Vehicle[] = structuredClone(DEMO_VEHICLES);
let demoEvents: LifecycleEvent[] = structuredClone(DEMO_EVENTS);
let demoAnomalies: MileageAnomaly[] = structuredClone(DEMO_ANOMALIES);
let demoApplications: ContributorApplication[] = structuredClone(DEMO_APPLICATIONS);
let demoAudit: AuditRecord[] = structuredClone(DEMO_AUDIT_RECORDS);
let demoAllUsers: User[] = [
  DEMO_USERS.OWNER,
  DEMO_USERS.CONTRIBUTOR,
  DEMO_USERS.REVIEWER,
  DEMO_USERS.ADMIN,
];

export function getPreviewRole(): Exclude<UserRole, 'VISITOR'> | null {
  try {
    const val = sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (val === 'OWNER' || val === 'CONTRIBUTOR' || val === 'REVIEWER' || val === 'ADMIN') {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

export function setPreviewRole(role: Exclude<UserRole, 'VISITOR'> | null) {
  try {
    if (role) {
      sessionStorage.setItem(DEMO_STORAGE_KEY, role);
    } else {
      sessionStorage.removeItem(DEMO_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isPreviewMode(): boolean {
  return getPreviewRole() !== null;
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

const API_BASE =
  (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
    (import.meta.env.VITE_API_URL as string | undefined) ??
    '/api'
  ).replace(/\/$/, '');

async function request<T>(
  path: string,
  options: RequestInit & { skipAuthEvent?: boolean } = {}
): Promise<T> {
  const { skipAuthEvent, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers);
  if (
    fetchOptions.body &&
    !(fetchOptions.body instanceof FormData) &&
    !headers.has('content-type')
  ) {
    headers.set('content-type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...fetchOptions,
    headers,
    credentials: 'include',
  });

  if (
    shouldInvalidateAuthentication(res.status, skipAuthEvent) &&
    typeof window !== 'undefined'
  ) {
    window.dispatchEvent(new Event('dvp:authentication-required'));
  }

  let payload: unknown = null;
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    payload = await res.json();
  }

  if (!res.ok) {
    const errMsg =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof (payload as { error?: { message?: unknown } }).error?.message === 'string'
        ? ((payload as { error: { message: string } }).error.message as string)
        : `Request failed with status ${res.status}.`;
    throw new ApiError(errMsg, res.status);
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'data' in payload
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function formatEventStatus(status: EventStatus): string {
  switch (status) {
    case 'PENDING_REVIEW':
      return 'Pending review';
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    case 'ANCHOR_PENDING':
      return 'Anchor pending';
    case 'ANCHORED':
      return 'Anchored';
    case 'ANCHOR_FAILED':
      return 'Anchor failed';
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  try {
    return await request<HealthResponse>('/health', { signal, skipAuthEvent: true });
  } catch {
    return { ...DEMO_HEALTH, timestamp: new Date().toISOString() };
  }
}

export async function fetchCurrentUser(): Promise<User | null> {
  const previewRole = getPreviewRole();
  if (previewRole) {
    return DEMO_USERS[previewRole];
  }
  try {
    const data = await request<{ user: User }>('/auth/me', { skipAuthEvent: true });
    return data.user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    return null;
  }
}

export async function loginUser(credentials: { email: string; password: string }): Promise<User> {
  setPreviewRole(null);
  await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  const user = await fetchCurrentUser();
  if (!user) {
    throw new Error('Sign-in succeeded, but the session cookie could not be established.');
  }
  return user;
}

export async function loginAdmin(credentials: { email: string; password: string }): Promise<User> {
  setPreviewRole(null);
  await request('/auth/admin/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  const user = await fetchCurrentUser();
  if (!user) {
    throw new Error('Sign-in succeeded, but the session cookie could not be established.');
  }
  return user;
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<User> {
  setPreviewRole(null);
  await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const user = await fetchCurrentUser();
  if (!user) {
    throw new Error('Account created, but the session cookie could not be established.');
  }
  return user;
}

export async function logoutUser(): Promise<void> {
  if (isPreviewMode()) {
    setPreviewRole(null);
    return;
  }
  await request('/auth/logout', { method: 'POST', skipAuthEvent: true });
}

export async function verifyByVin(vin: string): Promise<PublicPassport> {
  const normalized = vin.trim().toUpperCase();
  const sampleMatch = SAMPLE_PASSPORTS.find((p) => p.vin === normalized);
  try {
    const data = await request<{ vehicle: PublicPassport }>(
      `/verify/vin/${encodeURIComponent(normalized)}`,
      { skipAuthEvent: true }
    );
    return data.vehicle;
  } catch (err) {
    if (sampleMatch) return sampleMatch;
    throw err;
  }
}

export async function verifyByPassportToken(token: string): Promise<PublicPassport> {
  const trimmed = token.trim();
  const sampleMatch = SAMPLE_PASSPORTS.find((p) => p.passportToken === trimmed);
  try {
    const data = await request<{ vehicle: PublicPassport }>(
      `/verify/passport/${encodeURIComponent(trimmed)}`,
      { skipAuthEvent: true }
    );
    return data.vehicle;
  } catch (err) {
    if (sampleMatch) return sampleMatch;
    throw err;
  }
}

export async function fetchDashboardStatistics(): Promise<DashboardStats> {
  if (isPreviewMode()) {
    return {
      ...DEMO_DASHBOARD_STATS,
      totalVehicles: demoVehicles.length,
      pendingEvents: demoEvents.filter((e) => e.status === 'PENDING_REVIEW').length,
      integrityChecks: demoEvents.filter((e) => e.status === 'ANCHORED').length,
      mileageAlerts: demoAnomalies.filter((a) => a.status === 'OPEN').length,
    };
  }
  const data = await request<{ statistics: DashboardStats }>('/dashboard/statistics');
  return data.statistics;
}

export async function fetchVehicles(params?: {
  limit?: number;
  cursor?: string;
}): Promise<{ vehicles: Vehicle[]; nextCursor: string | null }> {
  if (isPreviewMode()) {
    const limit = params?.limit ?? demoVehicles.length;
    return { vehicles: demoVehicles.slice(0, limit), nextCursor: null };
  }
  const search = new URLSearchParams();
  if (params?.limit) search.set('limit', String(params.limit));
  if (params?.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return request<{ vehicles: Vehicle[]; nextCursor: string | null }>(
    `/vehicles${qs ? `?${qs}` : ''}`
  );
}

export async function fetchVehicleById(vehicleId: string): Promise<Vehicle> {
  if (isPreviewMode()) {
    const found = demoVehicles.find((v) => v.id === vehicleId);
    if (!found) throw new Error('Vehicle record not found.');
    return found;
  }
  const data = await request<{ vehicle: Vehicle }>(`/vehicles/${encodeURIComponent(vehicleId)}`);
  return data.vehicle;
}

export async function registerVehicle(input: {
  vin: string;
  make: string;
  model: string;
  modelYear?: number;
  bodyType?: string;
  color?: string;
  registrationNumber?: string;
  engineNumber?: string;
}): Promise<Vehicle> {
  if (isPreviewMode()) {
    const newVehicle: Vehicle = {
      id: `veh-${Date.now()}`,
      vin: input.vin.toUpperCase(),
      make: input.make,
      model: input.model,
      modelYear: input.modelYear ?? null,
      bodyType: input.bodyType ?? null,
      color: input.color ?? null,
      registrationNumber: input.registrationNumber ?? null,
      engineNumber: input.engineNumber ?? null,
      status: 'ACTIVE',
      passportToken: `dvp-${input.vin.slice(-6).toLowerCase()}`,
      createdAt: new Date().toISOString(),
      owners: [
        {
          userId: DEMO_USERS[getPreviewRole() ?? 'OWNER'].id,
          relationshipType: 'PRIMARY_OWNER',
          status: 'ACTIVE',
          validFrom: new Date().toISOString(),
        },
      ],
    };
    demoVehicles = [newVehicle, ...demoVehicles];
    return newVehicle;
  }
  const data = await request<{ vehicle: Vehicle }>('/vehicles', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.vehicle;
}

export async function fetchVehicleEvents(vehicleId: string): Promise<LifecycleEvent[]> {
  if (isPreviewMode()) {
    return demoEvents.filter((e) => e.vehicleId === vehicleId);
  }
  const data = await request<{ events: LifecycleEvent[] }>(
    `/vehicles/${encodeURIComponent(vehicleId)}/events`
  );
  return data.events;
}

export async function fetchMyEvents(): Promise<LifecycleEvent[]> {
  if (isPreviewMode()) {
    return demoEvents;
  }
  const data = await request<{ events: LifecycleEvent[] }>('/events/mine');
  return data.events;
}

export async function submitLifecycleEvent(input: {
  vehicleId?: string;
  vin?: string;
  event: {
    eventType: EventType;
    eventDate: string;
    description: string;
    mileageKm?: number;
    locationText?: string;
    supersedesEventId?: string;
  };
  evidence: File[];
}): Promise<LifecycleEvent> {
  if (isPreviewMode()) {
    const targetVeh =
      demoVehicles.find((v) => v.id === input.vehicleId || v.vin === input.vin) ?? demoVehicles[0];
    const currentUser = DEMO_USERS[getPreviewRole() ?? 'OWNER'];
    const created: LifecycleEvent = {
      id: `evt-${Date.now()}`,
      vehicleId: targetVeh.id,
      eventType: input.event.eventType,
      eventDate: input.event.eventDate,
      submittedAt: new Date().toISOString(),
      description: input.event.description,
      mileageKm: input.event.mileageKm ?? null,
      locationText: input.event.locationText ?? null,
      status: 'PENDING_REVIEW',
      supersedesEventId: input.event.supersedesEventId ?? null,
      submittedBy: { id: currentUser.id, fullName: currentUser.fullName },
      vehicle: {
        id: targetVeh.id,
        vin: targetVeh.vin,
        make: targetVeh.make,
        model: targetVeh.model,
      },
      evidenceFiles: input.evidence.map((f, idx) => ({
        id: `ev-${Date.now()}-${idx}`,
        originalFileName: f.name,
        sizeBytes: f.size,
      })),
      blockchainAnchors: [],
      anomalies: [],
    };
    demoEvents = [created, ...demoEvents];
    return created;
  }

  const formData = new FormData();
  formData.append(
    'event',
    JSON.stringify({
      ...input.event,
      ...(input.vehicleId ? {} : { vin: input.vin }),
    })
  );
  for (const file of input.evidence) {
    formData.append('evidence', file);
  }
  const endpoint = input.vehicleId
    ? `/vehicles/${encodeURIComponent(input.vehicleId)}/events`
    : '/events';
  const data = await request<{ event: LifecycleEvent }>(endpoint, {
    method: 'POST',
    body: formData,
  });
  return data.event;
}

export function getEvidenceDownloadUrl(eventId: string, fileId: string): string {
  return `${API_BASE}/events/${encodeURIComponent(eventId)}/evidence/${encodeURIComponent(fileId)}/download`;
}

export async function fetchReviewQueue(params?: {
  search?: string;
  eventType?: string;
}): Promise<LifecycleEvent[]> {
  if (isPreviewMode()) {
    return demoEvents.filter((e) => {
      if (e.status !== 'PENDING_REVIEW') return false;
      if (params?.eventType && e.eventType !== params.eventType) return false;
      if (params?.search) {
        const q = params.search.toLowerCase();
        return (
          e.vehicle.vin.toLowerCase().includes(q) ||
          `${e.vehicle.make} ${e.vehicle.model}`.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.submittedBy.fullName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }
  const search = new URLSearchParams();
  if (params?.search) search.set('search', params.search);
  if (params?.eventType) search.set('eventType', params.eventType);
  const qs = search.toString();
  const data = await request<{ events: LifecycleEvent[] }>(
    `/events/review${qs ? `?${qs}` : ''}`
  );
  return data.events;
}

export async function fetchReviewHistory(params?: {
  search?: string;
  eventType?: string;
}): Promise<LifecycleEvent[]> {
  if (isPreviewMode()) {
    return demoEvents.filter((e) => e.status !== 'PENDING_REVIEW');
  }
  const search = new URLSearchParams();
  if (params?.search) search.set('search', params.search);
  if (params?.eventType) search.set('eventType', params.eventType);
  const qs = search.toString();
  const data = await request<{ events: LifecycleEvent[] }>(
    `/events/review/history${qs ? `?${qs}` : ''}`
  );
  return data.events;
}

export async function fetchAnchorableEvents(): Promise<LifecycleEvent[]> {
  if (isPreviewMode()) {
    return demoEvents.filter(
      (e) => e.status === 'APPROVED' || e.status === 'ANCHOR_FAILED'
    );
  }
  const data = await request<{ events: LifecycleEvent[] }>('/events/anchor');
  return data.events;
}

export async function reviewEvent(
  eventId: string,
  payload: { status: 'APPROVED' | 'REJECTED'; rejectionReason?: string }
): Promise<void> {
  if (isPreviewMode()) {
    const reviewer = DEMO_USERS[getPreviewRole() ?? 'REVIEWER'];
    demoEvents = demoEvents.map((e) =>
      e.id === eventId
        ? {
            ...e,
            status: payload.status,
            rejectionReason: payload.rejectionReason ?? null,
            reviewedAt: new Date().toISOString(),
            reviewedBy: { id: reviewer.id, fullName: reviewer.fullName },
            canonicalHash:
              payload.status === 'APPROVED'
                ? '7f41e8c30b9a2d5e6f1c8b4a0d3e7f92c1b4a6d8e0f213a5c7b9d0e2f4a6c810'
                : null,
          }
        : e
    );
    return;
  }
  await request(`/events/${encodeURIComponent(eventId)}/review`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function anchorEvent(eventId: string): Promise<LifecycleEvent> {
  if (isPreviewMode()) {
    let updated: LifecycleEvent | undefined;
    demoEvents = demoEvents.map((e) => {
      if (e.id !== eventId) return e;
      updated = {
        ...e,
        status: 'ANCHORED',
        integrityStatus: 'VERIFIED',
        canonicalHash:
          e.canonicalHash ??
          'a2f4b8c1d7e093a6b5c2d8e1f4a7b0c3d6e9f2a5b8c1d4e7f0a3b6c9d2e5f801',
        blockchainAnchors: [
          {
            id: `anc-${Date.now()}`,
            status: 'ANCHORED',
            transactionHash:
              '0x88b1c4d7e0f2a5b8c1d4e7f0a3b6c9d2e5f8a1b4c7d0e3f6a9b2c5d8e1f4a702',
            blockNumber: 21904512,
            anchoredAt: new Date().toISOString(),
          },
        ],
      };
      return updated;
    });
    if (!updated) throw new Error('Event not found.');
    return updated;
  }
  const data = await request<{ event: LifecycleEvent }>(
    `/events/${encodeURIComponent(eventId)}/anchor`,
    { method: 'POST' }
  );
  return data.event;
}

export async function fetchMileageAnomalies(): Promise<MileageAnomaly[]> {
  if (isPreviewMode()) {
    return demoAnomalies.filter((a) => a.status === 'OPEN');
  }
  const data = await request<{ anomalies: MileageAnomaly[] }>('/events/anomalies');
  return data.anomalies;
}

export async function resolveMileageAnomaly(
  anomalyId: string,
  payload: { status: 'RESOLVED' | 'DISMISSED'; reviewNote?: string }
): Promise<void> {
  if (isPreviewMode()) {
    demoAnomalies = demoAnomalies.map((a) =>
      a.id === anomalyId
        ? { ...a, status: payload.status, reviewNote: payload.reviewNote ?? null }
        : a
    );
    return;
  }
  await request(`/events/anomalies/${encodeURIComponent(anomalyId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchMyContributorApplication(): Promise<ContributorApplication | null> {
  if (isPreviewMode()) {
    const role = getPreviewRole();
    if (role === 'CONTRIBUTOR') return demoApplications[0];
    return null;
  }
  const data = await request<{ application: ContributorApplication | null }>('/contributors/me');
  return data.application;
}

export async function submitContributorApplication(payload: {
  organizationName: string;
  contributorType: ContributorApplication['contributorType'];
}): Promise<ContributorApplication> {
  if (isPreviewMode()) {
    const current = DEMO_USERS[getPreviewRole() ?? 'OWNER'];
    const app: ContributorApplication = {
      id: `app-${Date.now()}`,
      organizationName: payload.organizationName,
      contributorType: payload.contributorType,
      applicationStatus: 'PENDING',
      eventPermissions: [],
      createdAt: new Date().toISOString(),
      user: { id: current.id, fullName: current.fullName, email: current.email },
      decisionHistory: [],
    };
    demoApplications = [app, ...demoApplications];
    return app;
  }
  const data = await request<{ application: ContributorApplication }>(
    '/contributors/applications',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return data.application;
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  if (isPreviewMode()) {
    return {
      ...DEMO_ADMIN_OVERVIEW,
      totalVehicles: demoVehicles.length,
      pendingContributorApplications: demoApplications.filter(
        (a) => a.applicationStatus === 'PENDING'
      ).length,
      approvedContributorApplications: demoApplications.filter(
        (a) => a.applicationStatus === 'APPROVED'
      ).length,
      pendingSubmissions: demoEvents.filter((e) => e.status === 'PENDING_REVIEW').length,
      mileageAlerts: demoAnomalies.filter((a) => a.status === 'OPEN').length,
    };
  }
  const data = await request<{ overview: AdminOverview }>('/admin/overview');
  return data.overview;
}

export async function fetchAdminContributors(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}): Promise<{
  applications: ContributorApplication[];
  pagination: { page: number; totalPages: number; total: number };
}> {
  if (isPreviewMode()) {
    const filtered = demoApplications.filter((a) => {
      if (params.status && a.applicationStatus !== params.status) return false;
      if (params.search) {
        const q = params.search.toLowerCase();
        return (
          a.organizationName.toLowerCase().includes(q) ||
          a.user.fullName.toLowerCase().includes(q) ||
          a.user.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return {
      applications: filtered,
      pagination: { page: 1, totalPages: 1, total: filtered.length },
    };
  }
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.search) search.set('search', params.search);
  if (params.status) search.set('status', params.status);
  return request(`/contributors/applications?${search.toString()}`);
}

export async function updateContributorApplication(
  applicationId: string,
  payload: {
    status: 'APPROVED' | 'REJECTED' | 'SUSPENDED';
    eventPermissions?: EventType[];
    reviewNote?: string;
  }
): Promise<ContributorApplication> {
  if (isPreviewMode()) {
    let updated: ContributorApplication | undefined;
    const admin = DEMO_USERS.ADMIN;
    demoApplications = demoApplications.map((app) => {
      if (app.id !== applicationId) return app;
      updated = {
        ...app,
        applicationStatus: payload.status,
        eventPermissions: payload.eventPermissions ?? app.eventPermissions,
        rejectionReason: payload.status === 'REJECTED' ? payload.reviewNote ?? null : app.rejectionReason,
        decisionHistory: [
          {
            id: `dec-${Date.now()}`,
            status: payload.status,
            decidedBy: { id: admin.id, fullName: admin.fullName },
            decidedAt: new Date().toISOString(),
            decisionReason: payload.reviewNote ?? null,
          },
          ...app.decisionHistory,
        ],
      };
      return updated;
    });
    if (!updated) throw new Error('Application not found.');
    return updated;
  }
  const data = await request<{ application: ContributorApplication }>(
    `/contributors/applications/${encodeURIComponent(applicationId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  return data.application;
}

export async function fetchAdminUsers(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}): Promise<{
  users: User[];
  pagination: { page: number; totalPages: number; total: number };
}> {
  if (isPreviewMode()) {
    const filtered = demoAllUsers.filter((u) => {
      if (params.status === 'ACTIVE' && !u.isActive) return false;
      if (params.status === 'INACTIVE' && u.isActive) return false;
      if (params.search) {
        const q = params.search.toLowerCase();
        return (
          u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return {
      users: filtered,
      pagination: { page: 1, totalPages: 1, total: filtered.length },
    };
  }
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.search) search.set('search', params.search);
  if (params.status) search.set('status', params.status);
  return request(`/admin/users?${search.toString()}`);
}

export async function toggleUserActivation(userId: string, isActive: boolean): Promise<void> {
  if (isPreviewMode()) {
    demoAllUsers = demoAllUsers.map((u) => (u.id === userId ? { ...u, isActive } : u));
    return;
  }
  await request(`/auth/users/${encodeURIComponent(userId)}/activation`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export async function fetchAuditLog(params: {
  page?: number;
  limit?: number;
  search?: string;
  action?: string;
  from?: string;
  to?: string;
}): Promise<{
  records: AuditRecord[];
  pagination: { page: number; totalPages: number; total: number };
}> {
  if (isPreviewMode()) {
    const filtered = demoAudit.filter((r) => {
      if (params.action && r.action !== params.action) return false;
      if (params.search) {
        const q = params.search.toLowerCase();
        return (
          r.action.toLowerCase().includes(q) ||
          r.entityType.toLowerCase().includes(q) ||
          (r.actor?.fullName.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
    return {
      records: filtered,
      pagination: { page: 1, totalPages: 1, total: filtered.length },
    };
  }
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.search) search.set('search', params.search);
  if (params.action) search.set('action', params.action);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  return request(`/admin/audit?${search.toString()}`);
}
