import { useEffect, useState } from 'react'
import {
  Activity,
  CarFront,
  ClipboardCheck,
  FileCheck2,
  FileX2,
  Users,
} from 'lucide-react'
import { PageHeader } from '../components/shared/PageHeader'
import { getApiErrorMessage } from '../services/api'
import { getAdminOverview } from '../services/admin'
import type { AdminOverview } from '../services/admin'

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
    label: 'Pending applications',
    description: 'Contributor applications awaiting review',
    icon: Activity,
  },
  {
    key: 'approvedContributorApplications',
    label: 'Approved contributors',
    description: 'Applications with active approval',
    icon: FileCheck2,
  },
  {
    key: 'pendingSubmissions',
    label: 'Pending submissions',
    description: 'Lifecycle events awaiting review',
    icon: ClipboardCheck,
  },
  {
    key: 'approvedSubmissions',
    label: 'Approved submissions',
    description: 'Reviewed and accepted lifecycle events',
    icon: FileCheck2,
  },
  {
    key: 'rejectedSubmissions',
    label: 'Rejected submissions',
    description: 'Lifecycle events declined by reviewers',
    icon: FileX2,
  },
] satisfies {
  key: keyof AdminOverview
  label: string
  description: string
  icon: typeof Users
}[]

export function AdminOverviewPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void getAdminOverview()
      .then((result) => {
        if (active) {
          setOverview(result)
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
        eyebrow="Administrator workspace"
        title="Overview"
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
        {metrics.map(({ key, label, description, icon: Icon }) => (
          <section
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-5"
            key={key}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-400">{label}</p>
              <span className="grid size-9 place-items-center rounded-lg bg-slate-800 text-cyan-300">
                <Icon aria-hidden="true" size={18} />
              </span>
            </div>
            <p className="mt-5 text-3xl font-semibold text-white">
              {loading ? '...' : error ? '—' : overview?.[key] ?? 0}
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-500">{description}</p>
          </section>
        ))}
      </div>
    </>
  )
}
