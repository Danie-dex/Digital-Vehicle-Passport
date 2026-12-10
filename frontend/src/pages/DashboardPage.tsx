import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Building2,
  Car,
  ClipboardCheck,
  FilePlus2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { EmptyState, EventStatusLabel, PageHeader } from '../components/ui';
import {
  extractErrorMessage,
  fetchAdminOverview,
  fetchAuditLog,
  fetchDashboardStatistics,
  fetchMyContributorApplication,
  fetchMyEvents,
  fetchVehicles,
} from '../lib/api';
import { EVENT_TYPE_LABELS } from '../lib/demoData';
import type {
  AuditRecord,
  ContributorApplication,
  DashboardStats,
  LifecycleEvent,
  Vehicle,
} from '../types/dvp';

export default function DashboardPage() {
  const { user } = useAuth();
  const [myEvents, setMyEvents] = useState<LifecycleEvent[]>([]);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [vehiclesError, setVehiclesError] = useState<string | null>(null);
  const [contribApp, setContribApp] = useState<ContributorApplication | null>(null);
  const [contribLoading, setContribLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [recentAudit, setRecentAudit] = useState<AuditRecord[]>([]);
  const [adminTotals, setAdminTotals] = useState<{
    users: number;
    pendingContribs: number;
  } | null>(null);

  const canManageVehicles = Boolean(
    user?.roles.some((r) => r === 'OWNER' || r === 'ADMIN')
  );
  const isContributor = Boolean(user?.roles.includes('CONTRIBUTOR'));
  const canApplyContributor = Boolean(
    user?.roles.some((r) => r === 'VISITOR' || r === 'OWNER' || r === 'CONTRIBUTOR')
  );
  const isReviewer = Boolean(user?.roles.includes('REVIEWER'));
  const isAdmin = Boolean(user?.roles.includes('ADMIN'));

  const title = isAdmin
    ? 'Administrator overview'
    : isReviewer
      ? 'Reviewer dashboard'
      : isContributor
        ? 'Contributor dashboard'
        : 'Vehicle owner dashboard';

  useEffect(() => {
    let active = true;
    fetchMyEvents()
      .then((res) => active && setMyEvents(res))
      .catch((err) => active && setEventsError(extractErrorMessage(err, 'Unable to load submissions.')));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!canManageVehicles) {
      setVehiclesLoading(false);
      return;
    }
    let active = true;
    fetchVehicles({ limit: 3 })
      .then((res) => {
        if (active) {
          setVehicles(res.vehicles);
          setVehiclesError(null);
        }
      })
      .catch((err) => active && setVehiclesError(extractErrorMessage(err, 'Unable to load vehicles.')))
      .finally(() => active && setVehiclesLoading(false));
    return () => {
      active = false;
    };
  }, [canManageVehicles]);

  useEffect(() => {
    let active = true;
    fetchMyContributorApplication()
      .then((res) => active && setContribApp(res))
      .catch(() => {})
      .finally(() => active && setContribLoading(false));
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    fetchDashboardStatistics()
      .then((res) => active && setStats(res))
      .catch(() => {})
      .finally(() => active && setStatsLoading(false));
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    Promise.all([fetchAdminOverview(), fetchAuditLog({ page: 1, limit: 5 })])
      .then(([overview, audit]) => {
        if (active) {
          setAdminTotals({
            users: overview.totalUsers,
            pendingContribs: overview.pendingContributorApplications,
          });
          setRecentAudit(audit.records);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin]);

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title={title}
        description="Review visible vehicles, recent lifecycle submissions, and actions available to your role."
        actions={
          canManageVehicles ? (
            <Link
              to="/vehicles/new"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <Car size={16} aria-hidden="true" />
              <span>Register a vehicle</span>
            </Link>
          ) : isReviewer ? (
            <Link
              to="/review/events"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <ClipboardCheck size={16} aria-hidden="true" />
              <span>Open review queue</span>
            </Link>
          ) : undefined
        }
      />

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Vehicles',
            value: stats?.totalVehicles ?? 0,
            hint: 'Visible to your account',
            icon: Car,
          },
          {
            label: 'Pending events',
            value: stats?.pendingEvents ?? 0,
            hint: 'Awaiting review',
            icon: ClipboardCheck,
          },
          {
            label: 'Integrity checks',
            value: stats?.integrityChecks ?? 0,
            hint: 'Anchored records',
            icon: ShieldCheck,
          },
          {
            label: 'Mileage alerts',
            value: stats?.mileageAlerts ?? 0,
            hint: 'Flagged for human review',
            icon: Activity,
          },
        ].map(({ label, value, hint, icon: Icon }) => (
          <section
            key={label}
            className="rounded-xl border border-hairline bg-surface p-5"
          >
            <div className="flex items-center justify-between text-muted">
              <span className="text-xs font-medium">{label}</span>
              <Icon size={16} aria-hidden="true" />
            </div>
            <p className="mt-3 font-display text-3xl font-semibold text-ink tabular-nums">
              {statsLoading ? '—' : value}
            </p>
            <p className="mt-1 text-xs text-muted">{hint}</p>
          </section>
        ))}
      </div>

      {/* Recent Submissions */}
      <section className="mt-6 rounded-xl border border-hairline bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <h2 className="font-display text-base font-semibold text-ink">
            Your recent submissions
          </h2>
          <Link to="/verify" className="text-xs font-medium text-accent hover:underline">
            Public verification
          </Link>
        </div>

        {eventsError ? (
          <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">
            {eventsError}
          </p>
        ) : myEvents.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            You have not submitted any lifecycle events yet.
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {myEvents.slice(0, 6).map((evt) => (
              <li
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5"
              >
                <div>
                  <p className="text-sm font-medium text-ink">
                    {EVENT_TYPE_LABELS[evt.eventType] ?? evt.eventType} · {evt.vehicle.make}{' '}
                    {evt.vehicle.model}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                    <span>{new Date(evt.eventDate).toLocaleDateString()}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{evt.vehicle.vin}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <EventStatusLabel status={evt.status} />
                  {evt.vehicleId && canManageVehicles && (
                    <Link
                      to={`/vehicles/${evt.vehicleId}`}
                      className="text-xs font-medium text-accent hover:underline whitespace-nowrap"
                    >
                      Open passport
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Vehicles Grid */}
      {canManageVehicles && (
        <section className="mt-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">
                {isAdmin ? 'Recent vehicles' : 'Your vehicles'}
              </h2>
              <p className="text-xs text-muted">Vehicle passports visible to this account.</p>
            </div>
            <Link
              to="/vehicles"
              className="rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle whitespace-nowrap"
            >
              View all vehicles
            </Link>
          </div>

          {vehiclesLoading ? (
            <p className="text-sm text-muted">Loading vehicles…</p>
          ) : vehiclesError ? (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {vehiclesError}
            </p>
          ) : vehicles.length === 0 ? (
            <EmptyState
              icon={<Car size={20} aria-hidden="true" />}
              title="No vehicles registered"
              description="Register a vehicle by VIN to establish its digital passport."
              action={
                <Link
                  to="/vehicles/new"
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
                >
                  Register a vehicle
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {vehicles.map((v) => (
                <Link
                  key={v.id}
                  to={`/vehicles/${v.id}`}
                  className="group rounded-xl border border-hairline bg-surface p-5 transition-colors hover:border-accent"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-base font-semibold text-ink group-hover:text-accent">
                      {v.modelYear ? `${v.modelYear} ` : ''}
                      {v.make} {v.model}
                    </h3>
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {v.status}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-xs text-muted">{v.vin}</p>
                  <p className="mt-4 text-xs font-medium text-accent">Open passport →</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Contributor Status */}
      {canApplyContributor && (
        <section className="mt-6 rounded-xl border border-hairline bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-ink">
                <Building2 size={17} className="text-accent" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold">Contributor access</h2>
              </div>
              {contribLoading ? (
                <p className="mt-1 text-sm text-muted">Checking application status…</p>
              ) : contribApp ? (
                <p className="mt-1 text-sm text-muted">
                  {contribApp.organizationName} · Status:{' '}
                  <span className="font-medium text-ink">{contribApp.applicationStatus}</span>
                </p>
              ) : (
                <p className="mt-1 text-sm text-muted">
                  Apply as a service workshop, inspection station, or dealer to submit records for customer vehicles.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {contribApp?.applicationStatus === 'APPROVED' && (
                <Link
                  to="/events/new"
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover whitespace-nowrap"
                >
                  <FilePlus2 size={15} aria-hidden="true" />
                  <span>Submit an event</span>
                </Link>
              )}
              <Link
                to="/contributor/apply"
                className="rounded-lg border border-hairline-strong px-4 py-2 text-sm font-medium text-ink hover:bg-subtle whitespace-nowrap"
              >
                {contribApp ? 'View application' : 'Apply for access'}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Admin Activity Snapshot */}
      {isAdmin && adminTotals && (
        <section className="mt-6 rounded-xl border border-hairline bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">
                Platform activity
              </h2>
              <p className="text-xs text-muted">
                {adminTotals.users} registered accounts · {adminTotals.pendingContribs} pending contributor application(s)
              </p>
            </div>
            <Link
              to="/admin/audit"
              className="rounded-lg border border-hairline px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
            >
              Open audit log
            </Link>
          </div>
          <ul className="divide-y divide-hairline">
            {recentAudit.map((rec) => (
              <li
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <span className="font-medium text-ink">
                  {rec.action.replaceAll('_', ' ')} · {rec.entityType}
                </span>
                <span className="text-xs text-muted tabular-nums">
                  {rec.actor?.fullName ?? 'System'} · {new Date(rec.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
