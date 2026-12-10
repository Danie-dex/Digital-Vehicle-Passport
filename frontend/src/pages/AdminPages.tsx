import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Building2,
  Car,
  ClipboardCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { EmptyState, PageHeader } from '../components/ui';
import {
  extractErrorMessage,
  fetchAdminContributors,
  fetchAdminOverview,
  fetchAdminUsers,
  fetchAuditLog,
  toggleUserActivation,
  updateContributorApplication,
} from '../lib/api';
import {
  CONTRIBUTOR_TYPE_LABELS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
} from '../lib/demoData';
import type {
  AdminOverview,
  AuditRecord,
  ContributorApplication,
  EventType,
  User,
} from '../types/dvp';

export function AdminOverviewPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [pendingContribs, setPendingContribs] = useState<ContributorApplication[]>([]);
  const [recentAudit, setRecentAudit] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminOverview(),
      fetchAdminContributors({ page: 1, limit: 5, status: 'PENDING' }),
      fetchAuditLog({ page: 1, limit: 5 }),
    ])
      .then(([ov, apps, audit]) => {
        if (active) {
          setOverview(ov);
          setPendingContribs(apps.applications);
          setRecentAudit(audit.records);
          setError(null);
        }
      })
      .catch((err) => active && setError(extractErrorMessage(err, 'Unable to load overview.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const kpis = [
    {
      label: 'Registered users',
      value: overview?.totalUsers ?? 0,
      hint: 'Active and inactive accounts',
      icon: Users,
    },
    {
      label: 'Registered vehicles',
      value: overview?.totalVehicles ?? 0,
      hint: 'Vehicles in registry',
      icon: Car,
    },
    {
      label: 'Pending contributors',
      value: overview?.pendingContributorApplications ?? 0,
      hint: `${overview?.approvedContributorApplications ?? 0} approved organizations`,
      icon: Building2,
    },
    {
      label: 'Pending event reviews',
      value: overview?.pendingSubmissions ?? 0,
      hint: 'Awaiting reviewer sign-off',
      icon: ClipboardCheck,
    },
    {
      label: 'Open mileage alerts',
      value: overview?.mileageAlerts ?? 0,
      hint: 'Flagged for human check',
      icon: AlertTriangle,
    },
    {
      label: 'Anchored records',
      value: overview?.integrityChecks ?? 0,
      hint: 'Confirmed blockchain proofs',
      icon: ShieldCheck,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Platform governance"
        title="Administrator overview"
        description="System-wide totals for accounts, vehicles, contributor applications, and lifecycle reviews."
      />

      {error && (
        <p role="alert" className="mb-5 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map(({ label, value, hint, icon: Icon }) => (
          <section
            key={label}
            className="flex items-start justify-between rounded-xl border border-hairline bg-surface p-5"
          >
            <div>
              <p className="text-xs font-medium text-muted">{label}</p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink tabular-nums">
                {loading ? '—' : value}
              </p>
              <p className="mt-1 text-xs text-muted">{hint}</p>
            </div>
            <span className="grid size-9 place-items-center rounded-lg bg-subtle text-accent">
              <Icon size={17} aria-hidden="true" />
            </span>
          </section>
        ))}
      </div>

      {/* Pending Contributor Applications */}
      <section className="mt-6 overflow-hidden rounded-xl border border-hairline bg-surface">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <h2 className="font-display text-base font-semibold text-ink">
            Pending contributor applications
          </h2>
          <Link
            to="/admin/contributors"
            className="text-xs font-medium text-accent hover:underline"
          >
            Manage all →
          </Link>
        </div>

        {pendingContribs.length === 0 ? (
          <p className="p-5 text-sm text-muted">No pending contributor applications.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-canvas text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Organization</th>
                  <th className="px-5 py-3 font-medium">Applicant</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 text-right font-medium">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {pendingContribs.map((app) => (
                  <tr key={app.id} className="hover:bg-subtle/50">
                    <td className="px-5 py-3 font-medium text-ink">{app.organizationName}</td>
                    <td className="px-5 py-3 text-muted">{app.user.fullName}</td>
                    <td className="px-5 py-3 text-muted">
                      {CONTRIBUTOR_TYPE_LABELS[app.contributorType]}
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-muted tabular-nums">
                      {new Date(app.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Audit Activity */}
      <section className="mt-6 overflow-hidden rounded-xl border border-hairline bg-surface">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <h2 className="font-display text-base font-semibold text-ink">
            Recent audit trail
          </h2>
          <Link to="/admin/audit" className="text-xs font-medium text-accent hover:underline">
            Full audit log →
          </Link>
        </div>
        {recentAudit.length === 0 ? (
          <p className="p-5 text-sm text-muted">No recent audit records.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-canvas text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Actor</th>
                  <th className="px-5 py-3 font-medium">Entity</th>
                  <th className="px-5 py-3 text-right font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {recentAudit.map((rec) => (
                  <tr key={rec.id} className="hover:bg-subtle/50">
                    <td className="px-5 py-3 font-medium text-ink">
                      {rec.action.replaceAll('_', ' ')}
                    </td>
                    <td className="px-5 py-3 text-muted">{rec.actor?.fullName ?? 'System'}</td>
                    <td className="px-5 py-3 font-mono text-xs text-muted">
                      {rec.entityType} · {rec.entityId}
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-muted tabular-nums">
                      {new Date(rec.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ContributorApplicationCard({
  application,
  onUpdated,
}: {
  application: ContributorApplication;
  onUpdated: (updated: ContributorApplication) => void;
}) {
  const [permissions, setPermissions] = useState<EventType[]>(application.eventPermissions);
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function togglePerm(perm: EventType) {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  }

  async function applyDecision(status: 'APPROVED' | 'REJECTED' | 'SUSPENDED') {
    const trimmed = reviewNote.trim();
    if (status === 'REJECTED' && trimmed.length < 5) {
      setError('Enter a decline reason of at least 5 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateContributorApplication(application.id, {
        status,
        ...(status === 'APPROVED' ? { eventPermissions: permissions } : {}),
        ...(trimmed ? { reviewNote: trimmed } : {}),
      });
      onUpdated(updated);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update this application.'));
    } finally {
      setSaving(false);
    }
  }

  const canEdit =
    application.applicationStatus === 'PENDING' ||
    application.applicationStatus === 'APPROVED' ||
    application.applicationStatus === 'SUSPENDED';

  return (
    <article className="rounded-xl border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-ink">
            {application.organizationName}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {application.user.fullName} · {application.user.email}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {CONTRIBUTOR_TYPE_LABELS[application.contributorType]} · Applied{' '}
            {new Date(application.createdAt).toLocaleDateString()}
          </p>
        </div>
        <span className="text-xs font-semibold text-accent">
          {application.applicationStatus}
        </span>
      </div>

      {application.applicationStatus === 'REJECTED' && application.rejectionReason && (
        <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
          Decline reason: {application.rejectionReason}
        </p>
      )}

      {canEdit && (
        <div className="mt-5 border-t border-hairline pt-4">
          <p className="text-xs font-medium text-ink">Permitted event categories</p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {EVENT_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={permissions.includes(type)}
                  onChange={() => togglePerm(type)}
                  className="accent-teal-600"
                />
                <span>{EVENT_TYPE_LABELS[type]}</span>
              </label>
            ))}
          </div>

          <label
            htmlFor={`note-${application.id}`}
            className="mt-4 block text-xs font-medium text-ink"
          >
            Decision note {application.applicationStatus === 'PENDING' ? '(required when rejecting)' : '(optional)'}
          </label>
          <textarea
            id={`note-${application.id}`}
            rows={2}
            maxLength={500}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
          />

          {error && (
            <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || permissions.length === 0}
              onClick={() => void applyDecision('APPROVED')}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {application.applicationStatus === 'APPROVED'
                ? 'Save permissions'
                : application.applicationStatus === 'SUSPENDED'
                  ? 'Reinstate contributor'
                  : 'Approve application'}
            </button>
            {application.applicationStatus === 'PENDING' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void applyDecision('REJECTED')}
                className="rounded-lg border border-hairline-strong px-4 py-2 text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
              >
                Reject
              </button>
            )}
            {application.applicationStatus === 'APPROVED' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void applyDecision('SUSPENDED')}
                className="rounded-lg border border-hairline-strong px-4 py-2 text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
              >
                Suspend access
              </button>
            )}
          </div>
        </div>
      )}

      {application.decisionHistory.length > 0 && (
        <details className="mt-4 border-t border-hairline pt-3">
          <summary className="cursor-pointer text-xs font-medium text-muted hover:text-ink">
            Decision history ({application.decisionHistory.length})
          </summary>
          <ol className="mt-2.5 space-y-2">
            {application.decisionHistory.map((dec) => (
              <li key={dec.id} className="text-xs text-muted">
                <span className="font-medium text-ink">{dec.status}</span> by{' '}
                {dec.decidedBy.fullName} · {new Date(dec.decidedAt).toLocaleString()}
                {dec.decisionReason ? ` — ${dec.decisionReason}` : ''}
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}

export function AdminContributorsPage() {
  const [applications, setApplications] = useState<ContributorApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminContributors({
        page,
        limit: 20,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
      });
      setApplications(res.applications);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load contributor applications.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [page, searchTerm, statusFilter]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchTerm(searchInput);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administrator workspace"
        title="Contributor applications"
        description="Review organizations, assign permitted event categories, and manage contributor access."
        actions={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-subtle"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      <form
        onSubmit={handleSearch}
        className="mb-6 grid gap-3 rounded-xl border border-hairline bg-surface p-4 md:grid-cols-[minmax(0,1fr)_180px_auto]"
      >
        <input
          type="text"
          aria-label="Search applications"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search organization, applicant, or email"
          className="rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-navy-hover"
        >
          <Search size={15} aria-hidden="true" />
          <span>Search</span>
        </button>
      </form>

      {error && (
        <p role="alert" className="mb-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-muted">Loading contributor applications…</p>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={<Building2 size={20} aria-hidden="true" />}
          title="No contributor applications found"
          description="Applications submitted by service workshops and inspection centers will appear here."
        />
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <ContributorApplicationCard
              key={app.id}
              application={app}
              onUpdated={(updated) =>
                setApplications((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                )
              }
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-end gap-2 text-xs text-muted">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-hairline px-3 py-1.5 text-ink disabled:opacity-40"
          >
            Previous
          </button>
          <span className="tabular-nums">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-hairline px-3 py-1.5 text-ink disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchAdminUsers({
      page,
      limit: 25,
      search: searchTerm || undefined,
      status: statusFilter || undefined,
    })
      .then((res) => {
        if (active) {
          setUsers(res.users);
          setTotalPages(res.pagination.totalPages);
          setTotal(res.pagination.total);
        }
      })
      .catch((err) => active && setError(extractErrorMessage(err, 'Unable to load users.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page, searchTerm, statusFilter]);

  async function handleToggle(target: User) {
    setSavingId(target.id);
    setActionError(null);
    try {
      await toggleUserActivation(target.id, !target.isActive);
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, isActive: !u.isActive } : u))
      );
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to update user status.'));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administrator workspace"
        title="User access management"
        description="View registered accounts, inspect assigned roles, and activate or deactivate access."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearchTerm(searchInput);
        }}
        className="mb-6 grid gap-3 rounded-xl border border-hairline bg-surface p-4 md:grid-cols-[minmax(0,1fr)_180px_auto]"
      >
        <input
          type="text"
          aria-label="Search users"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search name or email"
          className="rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <select
          aria-label="Filter account status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-navy-hover"
        >
          <Search size={15} aria-hidden="true" />
          <span>Search</span>
        </button>
      </form>

      {actionError && (
        <p role="alert" className="mb-4 text-sm text-rose-700 dark:text-rose-300">
          {actionError}
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
        {loading ? (
          <p className="p-6 text-sm text-muted">Loading registered users…</p>
        ) : error ? (
          <p role="alert" className="p-6 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </p>
        ) : users.length === 0 ? (
          <EmptyState
            icon={<Users size={20} aria-hidden="true" />}
            title="No users found"
            description="No registered accounts match your current search or filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-canvas text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-5 py-3 font-medium">Roles</th>
                  <th className="px-5 py-3 font-medium">Contributor</th>
                  <th className="px-5 py-3 font-medium">Registered</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-subtle/50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink">{u.fullName}</p>
                      <p className="text-xs text-muted">{u.email}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-muted">{u.roles.join(', ')}</td>
                    <td className="px-5 py-3 text-xs text-muted">
                      {u.contributor
                        ? `${u.contributor.applicationStatus} · ${u.contributor.organizationName}`
                        : 'Not applicable'}
                    </td>
                    <td className="px-5 py-3 text-xs text-muted tabular-nums">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium">
                      <span
                        className={
                          u.isActive
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-muted'
                        }
                      >
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        disabled={savingId === u.id}
                        onClick={() => void handleToggle(u)}
                        className="rounded border border-hairline-strong px-3 py-1 text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
                      >
                        {savingId === u.id
                          ? 'Saving…'
                          : u.isActive
                            ? 'Deactivate'
                            : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!loading && !error && total > 0 && (
        <div className="mt-4 flex items-center justify-between text-xs text-muted tabular-nums">
          <span>{total} account(s)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-hairline px-3 py-1 text-ink disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-hairline px-3 py-1 text-ink disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminAuditPage() {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchAuditLog({
      page,
      limit: 25,
      search: searchTerm || undefined,
      action: actionFilter || undefined,
      from: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
      to: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
    })
      .then((res) => {
        if (active) {
          setRecords(res.records);
          setTotalPages(res.pagination.totalPages);
          setTotal(res.pagination.total);
        }
      })
      .catch((err) => active && setError(extractErrorMessage(err, 'Unable to load audit log.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page, searchTerm, actionFilter, fromDate, toDate]);

  return (
    <div>
      <PageHeader
        eyebrow="Administrator workspace"
        title="Audit log"
        description="System actions recorded with actor, target entity, timestamp, and outcome."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearchTerm(searchInput);
        }}
        className="mb-6 grid gap-3 rounded-xl border border-hairline bg-surface p-4 md:grid-cols-[minmax(0,1fr)_200px_150px_150px_auto]"
      >
        <input
          type="text"
          aria-label="Search audit records"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search action, resource, or actor"
          className="rounded-lg border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <select
          aria-label="Filter by action"
          value={actionFilter}
          onChange={(e) => {
            setPage(1);
            setActionFilter(e.target.value);
          }}
          className="rounded-lg border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="">All actions</option>
          <option value="USER_ACTIVATED">User activated</option>
          <option value="USER_DEACTIVATED">User deactivated</option>
          <option value="VEHICLE_REGISTERED">Vehicle registered</option>
          <option value="VEHICLE_UPDATED">Vehicle updated</option>
          <option value="CONTRIBUTOR_APPROVED">Contributor approved</option>
          <option value="CONTRIBUTOR_REJECTED">Contributor rejected</option>
          <option value="CONTRIBUTOR_SUSPENDED">Contributor suspended</option>
          <option value="EVENT_APPROVED">Event approved</option>
          <option value="EVENT_REJECTED">Event rejected</option>
        </select>
        <input
          type="date"
          aria-label="From date"
          value={fromDate}
          onChange={(e) => {
            setPage(1);
            setFromDate(e.target.value);
          }}
          className="rounded-lg border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <input
          type="date"
          aria-label="To date"
          value={toDate}
          onChange={(e) => {
            setPage(1);
            setToDate(e.target.value);
          }}
          className="rounded-lg border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-navy-hover"
        >
          <Search size={15} aria-hidden="true" />
          <span>Search</span>
        </button>
      </form>

      <section className="overflow-hidden rounded-xl border border-hairline bg-surface">
        {loading ? (
          <p className="p-6 text-sm text-muted">Loading audit records…</p>
        ) : error ? (
          <p role="alert" className="p-6 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </p>
        ) : records.length === 0 ? (
          <EmptyState
            icon={<Activity size={20} aria-hidden="true" />}
            title="No audit records found"
            description="No audit entries match the current filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline bg-canvas text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Timestamp</th>
                  <th className="px-5 py-3 font-medium">Actor</th>
                  <th className="px-5 py-3 font-medium">Action</th>
                  <th className="px-5 py-3 font-medium">Resource</th>
                  <th className="px-5 py-3 text-right font-medium">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-subtle/50">
                    <td className="px-5 py-3 text-xs text-muted tabular-nums">
                      {new Date(rec.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-sm text-ink">
                      {rec.actor?.fullName ?? 'System'}
                    </td>
                    <td className="px-5 py-3 text-sm font-medium text-ink">
                      {rec.action.replaceAll('_', ' ')}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-muted">
                      {rec.entityType} · {rec.entityId}
                    </td>
                    <td className="px-5 py-3 text-right text-xs font-medium text-ink">
                      {rec.status ?? 'Recorded'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!loading && !error && total > 0 && (
        <div className="mt-4 flex items-center justify-between text-xs text-muted tabular-nums">
          <span>{total} record(s)</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-hairline px-3 py-1 text-ink disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-hairline px-3 py-1 text-ink disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
