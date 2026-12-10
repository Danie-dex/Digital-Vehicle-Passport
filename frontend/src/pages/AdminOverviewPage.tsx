import { useEffect, useState } from 'react'
import {
  Activity,
  CarFront,
  ClipboardCheck,
  FileCheck2,
  TriangleAlert,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/shared/PageHeader'
import { getApiErrorMessage } from '../services/api'
import { getAdminOverview } from '../services/admin'
import { listAuditRecords } from '../services/admin'
import { getContributorApplications } from '../services/contributors'
import type { AdminContributorApplication } from '../services/contributors'
import { getDashboardStatistics } from '../services/dashboard'
import type { AdminOverview, AuditRecord } from '../services/admin'
import type { DashboardStatistics } from '../services/dashboard'

const metrics = [
  {
    key: 'totalUsers',
    label: 'Registered users',
    description: 'All active and inactive accounts',
    icon: Users,
  },
  {
    key: 'totalVehicles',
    label: 'Registered vehicles',
    description: 'Vehicles in the passport registry',
    icon: CarFront,
  },
  {
    key: 'pendingContributorApplications',
    label: 'Contributor Applications',
    descriptionKey: 'approvedContributorApplications',
    description: 'approved contributors',
    icon: Activity,
  },
  {
    key: 'pendingSubmissions',
    label: 'Pending Event Reviews',
    description: 'Lifecycle events awaiting review',
    icon: ClipboardCheck,
  },
  {
    key: 'mileageAlerts',
    label: 'Open Mileage Anomalies',
    description: 'Open or under-review mileage alerts',
    icon: TriangleAlert,
  },
  {
    key: 'integrityChecks',
    label: 'Anchored Records',
    description: 'Confirmed blockchain anchors',
    icon: FileCheck2,
  },
] satisfies {
  key: keyof AdminOverview | keyof DashboardStatistics
  label: string
  description: string
  descriptionKey?: keyof AdminOverview
  icon: typeof Users
}[]

export function AdminOverviewPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(null)
  const [pendingApplications, setPendingApplications] = useState<
    AdminContributorApplication[]
  >([])
  const [recentAudit, setRecentAudit] = useState<AuditRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void Promise.all([
      getAdminOverview(),
      getDashboardStatistics(),
      getContributorApplications({ page: 1, limit: 5, status: 'PENDING' }),
      listAuditRecords({ page: 1, limit: 5 }),
    ])
      .then(([result, dashboard, applications, audit]) => {
        if (active) {
          setOverview(result)
          setStatistics(dashboard)
          setPendingApplications(applications.applications)
          setRecentAudit(audit.records)
          setError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(getApiErrorMessage(loadError, 'Unable to load the overview.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <PageHeader
        eyebrow="Platform governance"
        title="Administrator Overview"
        description="Live database-backed totals for users, vehicles, applications, and lifecycle submissions."
      />
      {error && (
        <p
          className="mb-5 rounded-lg border border-rose-300/20 bg-rose-300/5 p-4 text-sm text-rose-200"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(
          ({ key, label, description, descriptionKey, icon: Icon }) => {
            const value =
              key in (overview ?? {})
                ? overview?.[key as keyof AdminOverview]
                : statistics?.[key as keyof DashboardStatistics]
            const secondaryValue = descriptionKey
              ? overview?.[descriptionKey]
              : null
            return (
              <section
                className="flex items-center justify-between rounded-lg border border-border bg-surface p-5"
                key={key}
              >
                <div>
                  <p className="text-label-md font-medium text-on-surface-muted">
                    {label}
                  </p>
                  <p className="mt-1 text-headline-lg font-bold tabular-nums text-primary">
                    {loading ? '...' : error ? '—' : value ?? 0}
                    {key === 'pendingContributorApplications' && ' Pending'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="grid size-9 place-items-center rounded-lg bg-accent-soft text-accent-dark">
                    <Icon aria-hidden="true" size={18} />
                  </span>
                  <p className="mt-2 text-body-sm text-on-surface-muted">
                    {secondaryValue !== null && secondaryValue !== undefined
                      ? `${secondaryValue} ${description}`
                      : description}
                  </p>
                </div>
              </section>
            )
          },
        )}
      </div>
      <section className="mt-6 overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border p-5">
          <h2 className="text-title-lg font-semibold text-primary">
            Pending Contributor Applications
          </h2>
          <Link
            className="text-label-lg font-medium text-accent-dark hover:underline"
            to="/admin/contributors"
          >
            View all
          </Link>
        </div>
        {loading ? (
          <p className="p-5 text-body-sm text-on-surface-muted">
            Loading contributor applications…
          </p>
        ) : error ? (
          <p className="p-5 text-body-sm text-danger" role="alert">
            Unable to load contributor applications.
          </p>
        ) : pendingApplications.length === 0 ? (
          <p className="p-5 text-body-sm text-on-surface-muted">
            No contributor applications are awaiting review.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-surface-subtle">
                <tr>
                  <th className="px-4 py-3 text-label-md font-medium text-on-surface-muted">
                    Organization
                  </th>
                  <th className="px-4 py-3 text-label-md font-medium text-on-surface-muted">
                    Type
                  </th>
                  <th className="px-4 py-3 text-label-md font-medium text-on-surface-muted">
                    Status
                  </th>
                  <th className="px-4 py-3 text-label-md font-medium text-on-surface-muted">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pendingApplications.map((application) => (
                  <tr key={application.id}>
                    <td className="px-4 py-3.5 text-body-md text-on-surface">
                      {application.organizationName}
                    </td>
                    <td className="px-4 py-3.5 text-body-sm text-on-surface-muted">
                      {application.contributorType.replaceAll('_', ' ')}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-warning-soft px-2.5 py-1 text-label-sm text-on-warning-soft">
                        Pending
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        className="text-label-sm font-medium text-accent-dark hover:underline"
                        to="/admin/contributors"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="mt-6 rounded-xl border border-border bg-surface p-5">
        <h2 className="text-title-lg font-semibold text-primary">Recent Audit Log</h2>
        {loading ? (
          <p className="mt-3 text-body-sm text-on-surface-muted">
            Loading recent administrative activity…
          </p>
        ) : error ? (
          <p className="mt-3 text-body-sm text-danger" role="alert">
            Unable to load recent administrative activity.
          </p>
        ) : recentAudit.length === 0 ? (
          <p className="mt-3 text-body-sm text-on-surface-muted">
            No administrative activity has been recorded.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {recentAudit.map((record) => (
              <li className="py-3" key={record.id}>
                <p className="text-body-sm font-medium text-on-surface">
                  {record.action.replaceAll('_', ' ')} · {record.entityType}
                </p>
                <p className="mt-1 font-mono text-mono-sm text-on-surface-muted">
                  {new Date(record.createdAt).toLocaleString()} ·{' '}
                  {record.actor?.fullName ?? 'System'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
