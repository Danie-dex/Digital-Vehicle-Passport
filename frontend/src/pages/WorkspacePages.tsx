import {
  Activity,
  Building2,
  CarFront,
  CheckCircle2,
  ClipboardCheck,
  Download,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
  Upload,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../components/shared/EmptyState'
import { PageHeader } from '../components/shared/PageHeader'
import { StatusBadge } from '../components/shared/StatusBadge'
import type { StatusTone } from '../components/shared/StatusBadge'
import { useAuth } from '../auth/useAuth'
import { getApiErrorMessage } from '../services/api'
import {
  anchorVehicleEvent,
  getEvidenceDownloadUrl,
  getAnchorQueue,
  getMileageAnomalies,
  getMyEvents,
  getReviewHistory,
  getReviewQueue,
  getVehicleEvents,
  resolveMileageAnomaly,
  reviewVehicleEvent,
  submitVehicleEvent,
} from '../services/events'
import type { EventStatus, MileageAnomaly, VehicleEvent } from '../services/events'
import {
  contributorEventTypes,
  getContributorApplications,
  getMyContributorApplication,
  reviewContributorApplication,
  submitContributorApplication,
} from '../services/contributors'
import type {
  AdminContributorApplication,
  ContributorApplication,
  ContributorEventType,
  ContributorType,
} from '../services/contributors'
import {
  createVehicle,
  getPublicVehicleByToken,
  getPublicVehicleByVin,
  getVehicle,
  listVehicles,
} from '../services/vehicles'
import type {
  PublicVehicle,
  Vehicle,
  VehicleSummary,
} from '../services/vehicles'
import { getDashboardStatistics } from '../services/dashboard'
import type { DashboardStatistics } from '../services/dashboard'
import {
  listAdminUsers,
  listAuditRecords,
  setUserActive,
} from '../services/admin'
import type { AdminUser, AuditRecord } from '../services/admin'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-md border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-on-surface transition hover:border-accent-dark hover:text-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark'

const maxVehicleModelYear = new Date().getFullYear() + 1
const currentIsoDate = new Date().toISOString().slice(0, 10)

function MetricCard({
  label,
  description,
  icon,
  value,
  loading,
  error,
}: {
  label: string
  description: string
  icon: ReactNode
  value: number | null
  loading: boolean
  error: string | null
}) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        <span className="grid size-9 place-items-center rounded-lg bg-slate-800 text-cyan-300">
          {icon}
        </span>
      </div>
      <p
        aria-label={loading ? 'Loading' : error ? 'Data unavailable' : undefined}
        className="mt-5 text-3xl font-semibold text-white"
      >
        {loading ? '...' : error ? '—' : value === null ? '0' : value}
      </p>
      {error ? (
        <p className="mt-2 text-xs leading-5 text-rose-200" role="alert">{error}</p>
      ) : (
        <p className="mt-2 text-xs leading-5 text-slate-500">{description}</p>
      )}
    </section>
  )
}

function VehicleInput({
  label,
  name,
  type = 'text',
  placeholder,
  hint,
  autoComplete = 'off',
  required = false,
  minLength,
  maxLength,
  pattern,
  min,
  max,
}: {
  label: string
  name: string
  type?: 'text' | 'number'
  placeholder?: string
  hint?: string
  autoComplete?: string
  required?: boolean
  minLength?: number
  maxLength?: number
  pattern?: string
  min?: number
  max?: number
}) {
  const inputId = `vehicle-${name}`
  return (
    <div>
      <label className="block text-sm font-medium text-slate-200" htmlFor={inputId}>
        {label}
      </label>
      <input
        autoComplete={autoComplete}
        className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
        id={inputId}
        max={max}
        maxLength={maxLength}
        min={min}
        minLength={minLength}
        name={name}
        pattern={pattern}
        placeholder={placeholder}
        required={required}
        type={type}
      />
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

function readFormValue(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

function VehicleDetail({ label, value }: { label: string; value: string | number | null }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm text-slate-200">{value || 'Not provided'}</dd>
    </div>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const [myEvents, setMyEvents] = useState<VehicleEvent[]>([])
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([])
  const [vehiclesLoading, setVehiclesLoading] = useState(true)
  const [vehiclesError, setVehiclesError] = useState<string | null>(null)
  const [contributorApplication, setContributorApplication] =
    useState<ContributorApplication | null>(null)
  const [contributorApplicationLoading, setContributorApplicationLoading] =
    useState(true)
  const [contributorApplicationError, setContributorApplicationError] =
    useState<string | null>(null)
  const [adminOverview, setAdminOverview] = useState<{
    userCount: number
    pendingContributors: number
    recentAudit: AuditRecord[]
  } | null>(null)
  const [adminOverviewLoading, setAdminOverviewLoading] = useState(true)
  const [adminOverviewError, setAdminOverviewError] = useState<string | null>(null)
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(null)
  const [statisticsLoading, setStatisticsLoading] = useState(true)
  const [statisticsError, setStatisticsError] = useState<string | null>(null)
  const canRegisterVehicles = user?.roles.some(
    (role) => role === 'OWNER' || role === 'ADMIN',
  )
  const hasContributorAccess = Boolean(user?.roles.includes('CONTRIBUTOR'))
  const canApplyContributor = Boolean(
    user?.roles.some((role) =>
      role === 'VISITOR' || role === 'OWNER' || role === 'CONTRIBUTOR',
    ),
  )
  const hasReviewerAccess = Boolean(user?.roles.includes('REVIEWER'))
  const isAdministrator = Boolean(user?.roles.includes('ADMIN'))
  const dashboardTitle = isAdministrator
    ? 'Administrator overview'
    : hasReviewerAccess
      ? 'Reviewer dashboard'
      : hasContributorAccess
        ? 'Contributor dashboard'
        : 'Vehicle owner dashboard'

  useEffect(() => {
    let active = true
    void getMyEvents()
      .then((events) => {
        if (active) setMyEvents(events)
      })
      .catch((loadError: unknown) => {
        if (active) setEventsError(getApiErrorMessage(loadError, 'Unable to load your submissions.'))
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!canRegisterVehicles) return
    let active = true
    void listVehicles({ limit: 3 })
      .then((result) => {
        if (active) {
          setVehicles(result.vehicles)
          setVehiclesError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setVehiclesError(
            getApiErrorMessage(loadError, 'Unable to load your vehicles.'),
          )
        }
      })
      .finally(() => {
        if (active) setVehiclesLoading(false)
      })
    return () => {
      active = false
    }
  }, [canRegisterVehicles])

  useEffect(() => {
    if (!user) return
    let active = true
    void getMyContributorApplication()
      .then((application) => {
        if (active) {
          setContributorApplication(application)
          setContributorApplicationError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setContributorApplicationError(
            getApiErrorMessage(loadError, 'Unable to load contributor status.'),
          )
        }
      })
      .finally(() => {
        if (active) setContributorApplicationLoading(false)
      })
    return () => {
      active = false
    }
  }, [user])

  useEffect(() => {
    if (!isAdministrator) return
    let active = true
    void Promise.all([
      listAdminUsers({ page: 1, limit: 1 }),
      getContributorApplications({
        page: 1,
        limit: 1,
        status: 'PENDING',
      }),
      listAuditRecords({ page: 1, limit: 5 }),
    ])
      .then(([usersResult, applications, auditResult]) => {
        if (active) {
          setAdminOverview({
            userCount: usersResult.pagination.total,
            pendingContributors: applications.pagination.total,
            recentAudit: auditResult.records,
          })
          setAdminOverviewError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setAdminOverviewError(
            getApiErrorMessage(loadError, 'Unable to load administrator overview.'),
          )
        }
      })
      .finally(() => {
        if (active) setAdminOverviewLoading(false)
      })
    return () => {
      active = false
    }
  }, [isAdministrator])

  useEffect(() => {
    let active = true
    void getDashboardStatistics()
      .then((values) => {
        if (active) {
          setStatistics(values)
          setStatisticsError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setStatisticsError(
            getApiErrorMessage(loadError, 'Unable to load dashboard statistics.'),
          )
        }
      })
      .finally(() => {
        if (active) setStatisticsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={dashboardTitle}
        description="Review current records, submissions, and actions available to your account."
        actions={
          canRegisterVehicles ? (
            <Link className={primaryButtonClass} to="/vehicles/new">
              <CarFront aria-hidden="true" size={17} />
              Register a vehicle
            </Link>
          ) : hasReviewerAccess ? (
            <Link className={primaryButtonClass} to="/review/events">
              <ClipboardCheck aria-hidden="true" size={17} />
              Open review queue
            </Link>
          ) : undefined
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          description="Visible to your account"
          error={statisticsError}
          icon={<CarFront aria-hidden="true" size={18} />}
          label="Vehicles"
          loading={statisticsLoading}
          value={statistics?.totalVehicles ?? null}
        />
        <MetricCard
          description="Awaiting review"
          error={statisticsError}
          icon={<ClipboardCheck aria-hidden="true" size={18} />}
          label="Pending events"
          loading={statisticsLoading}
          value={statistics?.pendingEvents ?? null}
        />
        <MetricCard
          description="Anchored records only"
          error={statisticsError}
          icon={<ShieldCheck aria-hidden="true" size={18} />}
          label="Integrity checks"
          loading={statisticsLoading}
          value={statistics?.integrityChecks ?? null}
        />
        <MetricCard
          description="Needs human review"
          error={statisticsError}
          icon={<Activity aria-hidden="true" size={18} />}
          label="Mileage alerts"
          loading={statisticsLoading}
          value={statistics?.mileageAlerts ?? null}
        />
      </div>
      <div className="mt-6">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">Your recent submissions</h2>
            <Link className="text-sm text-cyan-200 underline" to="/verify">Public verification</Link>
          </div>
          {eventsError ? (
            <p className="mt-4 text-sm text-rose-200" role="alert">{eventsError}</p>
          ) : myEvents.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">You have not submitted any lifecycle events.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-800">
              {myEvents.map((event) => (
                <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={event.id}>
                  <div>
                    <p className="font-medium text-white">
                      {event.eventType.replaceAll('_', ' ')} · {event.vehicle.make} {event.vehicle.model}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">
                        {new Date(event.eventDate).toLocaleDateString()}
                      </span>
                      <StatusBadge tone={eventStatusTone(event.status)}>
                        {eventStatusLabel(event.status)}
                      </StatusBadge>
                    </div>
                  </div>
                  {event.status === 'REJECTED' && event.rejectionReason && (
                    <p className="max-w-xl text-xs text-rose-200">{event.rejectionReason}</p>
                  )}
                  {event.vehicleId && user?.roles.some((role) => role === 'OWNER' || role === 'ADMIN') && (
                    <Link
                      className="text-sm text-cyan-200 underline"
                      to={`/vehicles/${event.vehicleId}`}
                    >
                      View vehicle
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {canRegisterVehicles && (
        <section className="mt-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">
                {isAdministrator ? 'Recent vehicles' : 'Your vehicles'}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Vehicle records currently visible to this account.
              </p>
            </div>
            <Link className={secondaryButtonClass} to="/vehicles">
              View vehicles
            </Link>
          </div>
          {vehiclesLoading ? (
            <p className="text-sm text-slate-400">Loading vehicles…</p>
          ) : vehiclesError ? (
            <p className="text-sm text-rose-200" role="alert">{vehiclesError}</p>
          ) : vehicles.length === 0 ? (
            <EmptyState
              action={
                <Link className={primaryButtonClass} to="/vehicles/new">
                  Register a vehicle
                </Link>
              }
              description="Register a vehicle by VIN to start its digital passport."
              icon={<CarFront aria-hidden="true" size={22} />}
              title="No vehicles registered"
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {vehicles.map((vehicle) => (
                <article
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-5"
                  key={vehicle.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-white">
                        {vehicle.modelYear ? `${vehicle.modelYear} ` : ''}
                        {vehicle.make} {vehicle.model}
                      </h3>
                      <p className="mt-2 break-all font-mono text-xs text-slate-400">
                        {vehicle.vin}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-300/10 px-2.5 py-1 text-xs font-medium text-emerald-100">
                      {vehicle.status}
                    </span>
                  </div>
                  <Link
                    className="mt-5 inline-flex text-sm font-medium text-cyan-200 underline"
                    to={`/vehicles/${vehicle.id}`}
                  >
                    Open passport
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      {canApplyContributor && (
        <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">Contributor status</h2>
              {contributorApplicationLoading ? (
                <p className="mt-1 text-sm text-slate-400">Loading application status…</p>
              ) : contributorApplicationError ? (
                <p className="mt-1 text-sm text-rose-200" role="alert">
                  {contributorApplicationError}
                </p>
              ) : contributorApplication ? (
                <p className="mt-1 text-sm text-slate-300">
                  {contributorApplication.organizationName} ·{' '}
                  {applicationStatusLabel(contributorApplication.applicationStatus)}
                </p>
              ) : (
                <p className="mt-1 text-sm text-slate-400">
                  No contributor application is associated with this account.
                </p>
              )}
            </div>
            <Link className={secondaryButtonClass} to="/contributor/apply">
              {contributorApplication ? 'View application' : 'Apply for access'}
            </Link>
          </div>
          {contributorApplication?.applicationStatus === 'APPROVED' && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {contributorApplication.eventPermissions.map((permission) => (
                <span
                  className="rounded-full bg-cyan-300/10 px-3 py-1 text-xs font-medium text-cyan-200"
                  key={permission}
                >
                  {eventTypeLabels[permission]}
                </span>
              ))}
              <Link className={`${primaryButtonClass} ml-auto`} to="/events/new">
                <Upload aria-hidden="true" size={16} />
                Submit an event
              </Link>
            </div>
          )}
        </section>
      )}
      {isAdministrator && (
        <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">Platform activity</h2>
              <p className="mt-1 text-sm text-slate-400">
                Account totals, pending applications, and recent audited actions.
              </p>
            </div>
            <Link className={secondaryButtonClass} to="/admin/audit">
              Open audit log
            </Link>
          </div>
          {adminOverviewError ? (
            <p className="mt-4 text-sm text-rose-200" role="alert">{adminOverviewError}</p>
          ) : adminOverviewLoading ? (
            <p className="mt-4 text-sm text-slate-400">Loading administrator overview…</p>
          ) : adminOverview ? (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                  <p className="text-sm text-slate-400">Registered accounts</p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {adminOverview.userCount}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                  <p className="text-sm text-slate-400">Pending contributor applications</p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {adminOverview.pendingContributors}
                  </p>
                </div>
              </div>
              <h3 className="mt-6 font-semibold text-white">Recent audit records</h3>
              {adminOverview.recentAudit.length === 0 ? (
                <p className="mt-3 text-sm text-slate-400">No audit activity is available.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-800">
                  {adminOverview.recentAudit.map((record) => (
                    <li className="py-3" key={record.id}>
                      <p className="text-sm font-medium text-slate-200">
                        {record.action.replaceAll('_', ' ')} · {record.entityType}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(record.createdAt).toLocaleString()} ·{' '}
                        {record.actor?.fullName ?? 'System'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </section>
      )}
      {(hasReviewerAccess || isAdministrator) && (
        <section className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-semibold text-white">
              {isAdministrator ? 'Platform administration' : 'Review workspace'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {isAdministrator
                ? 'Manage contributor access, users, and the audit log using live system records.'
                : 'Inspect pending event evidence, mileage alerts, and available anchor actions.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className={secondaryButtonClass} to="/review/events">
              Review queue
            </Link>
            {isAdministrator && (
              <>
                <Link className={secondaryButtonClass} to="/admin/contributors">
                  Contributors
                </Link>
                <Link className={secondaryButtonClass} to="/admin/users">
                  User access
                </Link>
                <Link className={secondaryButtonClass} to="/admin/audit">
                  Audit log
                </Link>
              </>
            )}
          </div>
        </section>
      )}
    </>
  )
}

export function VehiclesPage() {
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void listVehicles()
      .then((result) => {
        if (active) {
          setVehicles(result.vehicles)
          setNextCursor(result.nextCursor)
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load vehicles.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function loadMore() {
    if (!nextCursor) return
    setLoadingMore(true)
    setError(null)
    try {
      const result = await listVehicles({ cursor: nextCursor })
      setVehicles((current) => [...current, ...result.vehicles])
      setNextCursor(result.nextCursor)
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, 'Unable to load more vehicles.'))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Owner workspace"
        title="Vehicles"
        description="Vehicle passports associated with your account."
        actions={
          <Link className={primaryButtonClass} to="/vehicles/new">
            <CarFront aria-hidden="true" size={17} />
            Register a vehicle
          </Link>
        }
      />
      {error && <p className="mb-4 text-sm text-rose-200" role="alert">{error}</p>}
      {loading ? (
        <p className="text-sm text-slate-400">Loading vehicles…</p>
      ) : vehicles.length === 0 ? (
        <EmptyState
          description="Register a vehicle to create its private passport profile."
          icon={<CarFront aria-hidden="true" size={22} />}
          title="No vehicles yet"
          action={
            <Link className={primaryButtonClass} to="/vehicles/new">
              Register a vehicle
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {vehicles.map((vehicle) => (
              <Link
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-cyan-300/50"
                key={vehicle.id}
                to={`/vehicles/${vehicle.id}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold text-white">
                    {vehicle.modelYear ? `${vehicle.modelYear} ` : ''}
                    {vehicle.make} {vehicle.model}
                  </h2>
                  <span className="rounded-full border border-slate-700 px-2.5 py-1 text-xs text-slate-300">
                    {vehicle.status}
                  </span>
                </div>
                <p className="mt-3 font-mono text-sm tracking-wider text-cyan-200">
                  {vehicle.vin}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  Added {new Date(vehicle.createdAt).toLocaleDateString()}
                </p>
              </Link>
            ))}
          </div>
          {nextCursor && (
            <button
              className={`${secondaryButtonClass} mt-5`}
              disabled={loadingMore}
              onClick={() => void loadMore()}
              type="button"
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          )}
        </>
      )}
    </>
  )
}

export function VehicleRegistrationPage() {
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    const formData = new FormData(event.currentTarget)
    const modelYear = readFormValue(formData, 'modelYear')
    const bodyType = readFormValue(formData, 'bodyType')
    const color = readFormValue(formData, 'color')
    const registrationNumber = readFormValue(formData, 'registrationNumber')
    const engineNumber = readFormValue(formData, 'engineNumber')

    try {
      const vehicle = await createVehicle({
        vin: readFormValue(formData, 'vin'),
        make: readFormValue(formData, 'make'),
        model: readFormValue(formData, 'model'),
        ...(modelYear ? { modelYear: Number(modelYear) } : {}),
        ...(bodyType ? { bodyType } : {}),
        ...(color ? { color } : {}),
        ...(registrationNumber ? { registrationNumber } : {}),
        ...(engineNumber ? { engineNumber } : {}),
      })
      navigate(`/vehicles/${vehicle.id}`)
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, 'Unable to register this vehicle.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Owner workspace"
        title="Register a vehicle"
        description="Create a passport profile using the vehicle identification number and basic details."
      />
      <section className="max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-8">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-white">Vehicle details</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            A valid-looking VIN is not proof of identity, authenticity, or ownership.
          </p>
        </div>
        <form className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit}>
          <div className="sm:col-span-2">
            <VehicleInput
              autoComplete="off"
              hint="Enter 17 characters. Letters I, O, and Q are not used in VINs."
              label="Vehicle identification number (VIN)"
              maxLength={17}
              minLength={17}
              name="vin"
              pattern="[A-HJ-NPR-Z0-9a-hj-npr-z]{17}"
              placeholder="17-character VIN"
              required
            />
          </div>
          <VehicleInput label="Make" maxLength={100} name="make" required />
          <VehicleInput label="Model" maxLength={100} name="model" required />
          <VehicleInput
            label="Model year (optional)"
            max={maxVehicleModelYear}
            min={1886}
            name="modelYear"
            type="number"
          />
          <VehicleInput label="Body type (optional)" maxLength={80} name="bodyType" />
          <VehicleInput label="Color (optional)" maxLength={80} name="color" />
          <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-4 sm:col-span-2">
            <h3 className="text-sm font-medium text-slate-200">Private details</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Registration and engine numbers are visible only to authorized account users,
              not in public VIN or QR lookups.
            </p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <VehicleInput
                label="Registration number (optional)"
                maxLength={80}
                name="registrationNumber"
              />
              <VehicleInput
                label="Engine number (optional)"
                maxLength={100}
                name="engineNumber"
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            {error && <p className="mb-4 text-sm text-rose-200" role="alert">{error}</p>}
            <button
              className={`${primaryButtonClass} disabled:cursor-wait disabled:opacity-60`}
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Registering…' : 'Create vehicle passport'}
            </button>
          </div>
        </form>
      </section>
    </>
  )
}

export function VehiclePassportPage() {
  const { vehicleId } = useParams()
  const { user } = useAuth()
  const [vehicle, setVehicle] = useState<Vehicle | null>(null)
  const [events, setEvents] = useState<VehicleEvent[]>([])
  const [eventsLoading, setEventsLoading] = useState(true)
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copyMessage, setCopyMessage] = useState<string | null>(null)
  const [anchoringId, setAnchoringId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    if (!vehicleId) return

    void getVehicle(vehicleId)
      .then((result) => {
        if (active) setVehicle(result)
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load this vehicle.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [vehicleId])

  useEffect(() => {
    let active = true
    if (!vehicleId) return
    void getVehicleEvents(vehicleId)
      .then((result) => {
        if (active) setEvents(result)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setEventsError(getApiErrorMessage(loadError, 'Unable to load vehicle events.'))
        }
      })
      .finally(() => {
        if (active) setEventsLoading(false)
      })
    return () => {
      active = false
    }
  }, [vehicleId])

  async function copyPassportLink() {
    if (!vehicle) return
    const passportUrl = `${window.location.origin}/verify/${vehicle.passportToken}`
    try {
      await navigator.clipboard.writeText(passportUrl)
      setCopyMessage('Passport link copied.')
    } catch {
      setCopyMessage('Copy is unavailable in this browser; use the link below.')
    }
  }

  async function handleAnchor(eventId: string) {
    setEventsError(null)
    setAnchoringId(eventId)
    try {
      const updated = await anchorVehicleEvent(eventId)
      setEvents((current) =>
        current.map((event) => (event.id === eventId ? updated : event)),
      )
    } catch (anchorError: unknown) {
      setEventsError(getApiErrorMessage(anchorError, 'Unable to anchor this event.'))
    } finally {
      setAnchoringId(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Vehicle passport"
        title={vehicle ? `${vehicle.make} ${vehicle.model}` : 'Passport details'}
        description="Private vehicle details and a public, privacy-filtered passport link."
      />
      {!vehicleId ? (
        <p className="text-sm text-rose-200" role="alert">Vehicle identifier is missing.</p>
      ) : loading ? (
        <p className="text-sm text-slate-400">Loading vehicle passport…</p>
      ) : error || !vehicle ? (
        <div>
          <p className="text-sm text-rose-200" role="alert">
            {error ?? 'Vehicle data is unavailable.'}
          </p>
          <Link className={`${secondaryButtonClass} mt-4`} to="/vehicles">
            Back to vehicles
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-sm tracking-wider text-cyan-200">{vehicle.vin}</p>
                <p className="mt-2 text-sm text-slate-400">
                  {vehicle.modelYear ?? 'Year not provided'} · {vehicle.status}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link className={secondaryButtonClass} to={`/vehicles/${vehicle.id}/events/new`}>
                  Submit event
                </Link>
                <Link className={secondaryButtonClass} to="/vehicles">
                  Back to vehicles
                </Link>
              </div>
            </div>
            <dl className="mt-7 grid gap-4 sm:grid-cols-2">
              <VehicleDetail label="Make" value={vehicle.make} />
              <VehicleDetail label="Model" value={vehicle.model} />
              <VehicleDetail label="Body type" value={vehicle.bodyType} />
              <VehicleDetail label="Color" value={vehicle.color} />
              <VehicleDetail label="Registration number" value={vehicle.registrationNumber} />
              <VehicleDetail label="Engine number" value={vehicle.engineNumber} />
              <VehicleDetail
                label="Registered"
                value={new Date(vehicle.createdAt).toLocaleDateString()}
              />
            </dl>
            <div className="mt-7 border-t border-slate-800 pt-5">
              <h2 className="font-semibold text-white">Ownership access</h2>
              <ul className="mt-3 space-y-2">
                {vehicle.owners
                  .filter((owner) => owner.status === 'ACTIVE' && !owner.validTo)
                  .map((owner) => (
                    <li className="text-sm text-slate-300" key={`${owner.userId}-${owner.validFrom}`}>
                      {owner.relationshipType.replace('_', ' ')} · active since{' '}
                      {new Date(owner.validFrom).toLocaleDateString()}
                    </li>
                  ))}
              </ul>
            </div>
            <p className="mt-6 text-xs leading-5 text-slate-500">
              A valid-looking VIN and a passport record do not independently prove ownership,
              vehicle authenticity, or the accuracy of submitted details.
            </p>
            <div className="mt-7 border-t border-slate-800 pt-5">
              <h2 className="font-semibold text-white">Lifecycle history</h2>
              {eventsLoading ? (
                <p className="mt-3 text-sm text-slate-400">Loading vehicle events…</p>
              ) : eventsError ? (
                <p className="mt-3 text-sm text-rose-200" role="alert">{eventsError}</p>
              ) : events.length === 0 ? (
                <p className="mt-3 text-sm text-slate-400">No lifecycle events have been submitted.</p>
              ) : (
                <ol className="mt-4 space-y-4">
                  {events.map((event) => (
                    <li className="rounded-xl border border-slate-800 bg-slate-950/60 p-4" key={event.id}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-medium text-white">
                            {event.eventType.replaceAll('_', ' ')}
                          </h3>
                          <p className="mt-1 text-xs text-slate-400">
                            {new Date(event.eventDate).toLocaleDateString()} · {eventStatusLabel(event.status)}
                          </p>
                        </div>
                        <span className="text-xs text-slate-500">
                          Submitted by {event.submittedBy.fullName}
                        </span>
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                        {event.description}
                      </p>
                      {event.mileageKm !== null && (
                        <p className="mt-2 text-sm text-slate-400">
                          Odometer: {event.mileageKm.toLocaleString()} km
                        </p>
                      )}
                      {event.rejectionReason && (
                        <p className="mt-2 text-sm text-rose-200">
                          Reviewer note: {event.rejectionReason}
                        </p>
                      )}
                      {event.anomalies.length > 0 && (
                        <p className="mt-3 flex items-center gap-2 text-sm text-amber-200">
                          <TriangleAlert aria-hidden="true" size={16} />
                          Mileage alert flagged for human review; this is not a fraud finding.
                        </p>
                      )}
                      {event.canonicalHash && (
                        <p className="mt-3 break-all font-mono text-xs text-slate-500">
                          Canonical SHA-256: {event.canonicalHash}
                        </p>
                      )}
                      {event.blockchainAnchors[0] && (
                        <p className="mt-2 text-xs text-slate-400">
                          Anchor {event.blockchainAnchors[0].status.toLowerCase()}
                          {event.blockchainAnchors[0].transactionHash &&
                            ` · transaction ${event.blockchainAnchors[0].transactionHash}`}
                          {event.blockchainAnchors[0].blockNumber &&
                            ` · block ${event.blockchainAnchors[0].blockNumber}`}
                        </p>
                      )}
                      {user?.roles.some((role) => role === 'ADMIN' || role === 'REVIEWER') &&
                        (event.status === 'APPROVED' || event.status === 'ANCHOR_FAILED') && (
                          <button
                            className={`${secondaryButtonClass} mt-3`}
                            disabled={anchoringId !== null}
                            onClick={() => void handleAnchor(event.id)}
                            type="button"
                          >
                            <RefreshCw aria-hidden="true" size={15} />
                            {anchoringId === event.id ? 'Anchoring…' : 'Anchor event'}
                          </button>
                        )}
                      {event.evidenceFiles.length > 0 && (
                        <ul className="mt-3 space-y-2">
                          {event.evidenceFiles.map((file) => (
                            <li key={file.id}>
                              <a
                                className="inline-flex items-center gap-2 text-sm text-cyan-200 underline"
                                href={getEvidenceDownloadUrl(event.id, file.id)}
                                rel="noreferrer"
                                target="_blank"
                              >
                                <Download aria-hidden="true" size={15} />
                                {file.originalFileName} ({formatFileSize(file.sizeBytes)})
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                      {['APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'].includes(event.status) &&
                        !events.some(
                          (candidate) =>
                            candidate.supersedesEventId === event.id &&
                            ['PENDING_REVIEW', 'APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'].includes(candidate.status),
                        ) && (
                          <Link
                            className="mt-3 inline-block text-sm text-cyan-200 underline"
                            to={`/vehicles/${vehicle.id}/events/new?supersedesEventId=${encodeURIComponent(event.id)}`}
                          >
                            Submit a correction
                          </Link>
                        )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          <aside className="h-fit rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-center">
            <h2 className="font-semibold text-white">Public passport link</h2>
            <p className="mt-2 text-sm text-slate-400">
              The QR link shows only public vehicle details.
            </p>
            <div className="mx-auto mt-5 inline-block rounded-xl bg-white p-3">
              <QRCodeSVG
                aria-label="QR code for public vehicle passport"
                size={196}
                value={`${window.location.origin}/verify/${vehicle.passportToken}`}
              />
            </div>
            <button
              className={`${secondaryButtonClass} mt-4 w-full`}
              onClick={() => void copyPassportLink()}
              type="button"
            >
              Copy passport link
            </button>
            {copyMessage && <p className="mt-3 text-xs text-slate-400" role="status">{copyMessage}</p>}
            <Link
              className="mt-4 block break-all text-xs text-cyan-200 underline"
              to={`/verify/${vehicle.passportToken}`}
            >
              Open public passport
            </Link>
          </aside>
        </div>
      )}
    </>
  )
}

export function EventSubmissionPage() {
  const { vehicleId } = useParams()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const [vehicle, setVehicle] = useState<Vehicle | null>(null)
  const [vin, setVin] = useState('')
  const [eventType, setEventType] = useState<ContributorEventType>('MAINTENANCE')
  const [contributorPermissions, setContributorPermissions] = useState<ContributorEventType[]>([])
  const [permissionsLoaded, setPermissionsLoaded] = useState(false)
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [description, setDescription] = useState('')
  const [mileageKm, setMileageKm] = useState('')
  const [locationText, setLocationText] = useState('')
  const [evidence, setEvidence] = useState<File[]>([])
  const [loadingVehicle, setLoadingVehicle] = useState(Boolean(vehicleId))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedEvent, setSubmittedEvent] = useState<VehicleEvent | null>(null)
  const supersedesEventId = searchParams.get('supersedesEventId') ?? undefined
  const canSubmitAnyCategory = user?.roles.some(
    (role) => role === 'OWNER' || role === 'ADMIN',
  )
  const contributorOnly = Boolean(
    user?.roles.includes('CONTRIBUTOR') && !canSubmitAnyCategory,
  )
  const allowedEventTypes = canSubmitAnyCategory
    ? contributorEventTypes
    : contributorPermissions
  const loadingPermissions = contributorOnly && !permissionsLoaded

  useEffect(() => {
    if (!contributorOnly) return

    let active = true
    void getMyContributorApplication()
      .then((application) => {
        if (!active) return
        const permissions =
          application?.applicationStatus === 'APPROVED'
            ? application.eventPermissions
            : []
        setContributorPermissions(permissions)
        if (permissions.length > 0) setEventType(permissions[0])
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load event permissions.'))
      })
      .finally(() => {
        if (active) setPermissionsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [contributorOnly, user])

  useEffect(() => {
    let active = true
    if (!vehicleId) return
    void getVehicle(vehicleId)
      .then((result) => {
        if (active) {
          setVehicle(result)
          setVin(result.vin)
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load this vehicle.'))
      })
      .finally(() => {
        if (active) setLoadingVehicle(false)
      })
    return () => {
      active = false
    }
  }, [vehicleId])

  function handleEvidenceChange(files: FileList | null) {
    const selected = Array.from(files ?? [])
    if (selected.length > 5) {
      setError('Attach no more than five files.')
      setEvidence([])
      return
    }
    if (selected.some((file) => file.size > 10 * 1024 * 1024)) {
      setError('Each evidence file must be 10 MB or smaller.')
      setEvidence([])
      return
    }
    setError(null)
    setEvidence(selected)
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    setError(null)
    if (!vehicleId && vin.trim().length !== 17) {
      setError('Enter the 17-character vehicle VIN.')
      return
    }
    if (evidence.length === 0) {
      setError('Attach at least one evidence file.')
      return
    }
    setSubmitting(true)
    try {
      const event = await submitVehicleEvent({
        ...(vehicleId ? { vehicleId } : { vin: vin.trim().toUpperCase() }),
        event: {
          eventType,
          eventDate,
          description,
          ...(mileageKm ? { mileageKm: Number(mileageKm) } : {}),
          ...(locationText.trim() ? { locationText: locationText.trim() } : {}),
          ...(supersedesEventId ? { supersedesEventId } : {}),
        },
        evidence,
      })
      setSubmittedEvent(event)
    } catch (submitError: unknown) {
      setError(getApiErrorMessage(submitError, 'Unable to submit this lifecycle event.'))
    } finally {
      setSubmitting(false)
    }
  }

  function resetSubmission() {
    setSubmittedEvent(null)
    setDescription('')
    setMileageKm('')
    setLocationText('')
    setEvidence([])
    setEventDate(new Date().toISOString().slice(0, 10))
  }

  return (
    <>
      <PageHeader
        eyebrow="Lifecycle records"
        title="Submit a lifecycle event"
        description="Provide a dated vehicle record and supporting evidence. A reviewer must approve it before it appears in the public passport."
      />
      {submittedEvent ? (
        <section className="max-w-3xl rounded-2xl border border-emerald-300/20 bg-emerald-300/5 p-6">
          <h2 className="text-lg font-semibold text-emerald-100">Event submitted for review</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            The record and {submittedEvent.evidenceFiles.length} evidence file(s) are saved privately.
            It will appear in the passport only after a reviewer approves it.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {vehicleId && (
              <Link className={secondaryButtonClass} to={`/vehicles/${vehicleId}`}>
                View vehicle history
              </Link>
            )}
            <button className={primaryButtonClass} onClick={resetSubmission} type="button">
              Submit another event
            </button>
          </div>
        </section>
      ) : (
        <section className="max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-8">
          {supersedesEventId && (
            <p className="mb-5 rounded-lg border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100">
              This submission will be reviewed as a correction. The existing approved record remains unchanged unless the correction is approved.
            </p>
          )}
          {loadingVehicle || loadingPermissions ? (
            <p className="text-sm text-slate-400">
              {loadingVehicle ? 'Loading vehicle…' : 'Loading event permissions…'}
            </p>
          ) : (
            <form className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit}>
              <div>
                <label className="block text-sm font-medium text-slate-200" htmlFor="event-vin">
                  Vehicle VIN
                </label>
                <input
                  autoComplete="off"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm uppercase text-white focus:border-cyan-300 focus:outline-none"
                  id="event-vin"
                  maxLength={17}
                  minLength={17}
                  onChange={(event) => setVin(event.target.value.toUpperCase())}
                  pattern="[A-HJ-NPR-Z0-9]{17}"
                  readOnly={Boolean(vehicleId)}
                  required
                  value={vehicleId ? vehicle?.vin ?? '' : vin}
                />
                {vehicle && (
                  <p className="mt-1 text-xs text-slate-500">
                    {vehicle.make} {vehicle.model} · {vehicle.status}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-200" htmlFor="event-type">
                  Event type
                </label>
                <select
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  id="event-type"
                  onChange={(event) => setEventType(event.target.value as ContributorEventType)}
                  value={eventType}
                >
                  {allowedEventTypes.map((type) => (
                    <option key={type} value={type}>{eventTypeLabels[type]}</option>
                  ))}
                </select>
                {!canSubmitAnyCategory && allowedEventTypes.length === 0 && (
                  <p className="mt-1 text-xs text-rose-200">
                    Your account has no approved event categories. Contact an administrator.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-200" htmlFor="event-date">
                  Event date
                </label>
                <input
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  id="event-date"
                  max={currentIsoDate}
                  onChange={(event) => setEventDate(event.target.value)}
                  required
                  type="date"
                  value={eventDate}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-200" htmlFor="event-mileage">
                  Odometer (km){eventType === 'MILEAGE' ? ' *' : ''}
                </label>
                <input
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  id="event-mileage"
                  min={0}
                  onChange={(event) => setMileageKm(event.target.value)}
                  required={eventType === 'MILEAGE'}
                  type="number"
                  value={mileageKm}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-200" htmlFor="event-location">
                  Location (optional)
                </label>
                <input
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  id="event-location"
                  maxLength={240}
                  onChange={(event) => setLocationText(event.target.value)}
                  value={locationText}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-200" htmlFor="event-description">
                  Description
                </label>
                <textarea
                  className="mt-2 min-h-28 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-300 focus:outline-none"
                  id="event-description"
                  maxLength={5000}
                  minLength={10}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Describe the maintenance, reading, inspection, or ownership record."
                  required
                  value={description}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-200" htmlFor="event-evidence">
                  Evidence files (PDF, JPEG, or PNG; up to 5 files, 10 MB each)
                </label>
                <input
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  className="mt-2 block w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white"
                  id="event-evidence"
                  multiple
                  onChange={(event) => handleEvidenceChange(event.target.files)}
                  required
                  type="file"
                />
                {evidence.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-slate-400">
                    {evidence.map((file) => (
                      <li key={`${file.name}-${file.lastModified}`}>
                        {file.name} · {formatFileSize(file.size)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {error && (
                <p className="sm:col-span-2 rounded-lg border border-rose-300/20 bg-rose-300/5 p-3 text-sm text-rose-200" role="alert">
                  {error}
                </p>
              )}
              <div className="sm:col-span-2">
                <button
                  className={`${primaryButtonClass} disabled:cursor-wait disabled:opacity-60`}
                  disabled={
                    submitting ||
                    (!canSubmitAnyCategory && allowedEventTypes.length === 0)
                  }
                  type="submit"
                >
                  <Upload aria-hidden="true" size={17} />
                  {submitting ? 'Uploading evidence…' : 'Submit for review'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </>
  )
}

export function ReviewQueuePage() {
  const [events, setEvents] = useState<VehicleEvent[]>([])
  const [anchorCandidates, setAnchorCandidates] = useState<VehicleEvent[]>([])
  const [anomalies, setAnomalies] = useState<MileageAnomaly[]>([])
  const [history, setHistory] = useState<VehicleEvent[]>([])
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({})
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [reviewingId, setReviewingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const [eventType, setEventType] = useState<ContributorEventType | ''>('')

  async function refreshReviewData() {
    const [queue, alerts, anchors, reviewed] = await Promise.all([
      getReviewQueue({
        search: submittedSearch || undefined,
        eventType: eventType || undefined,
      }),
      getMileageAnomalies(),
      getAnchorQueue(),
      getReviewHistory(),
    ])
    setEvents(queue)
    setAnomalies(alerts)
    setAnchorCandidates(anchors)
    setHistory(reviewed)
  }

  useEffect(() => {
    let active = true
    void Promise.all([
      getReviewQueue({
        search: submittedSearch || undefined,
        eventType: eventType || undefined,
      }),
      getMileageAnomalies(),
      getAnchorQueue(),
      getReviewHistory(),
    ])
      .then(([queue, alerts, anchors, reviewed]) => {
        if (active) {
          setEvents(queue)
          setAnomalies(alerts)
          setAnchorCandidates(anchors)
          setHistory(reviewed)
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(getApiErrorMessage(loadError, 'Unable to load review records.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [submittedSearch, eventType])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmittedSearch(search)
  }

  async function handleReview(eventId: string, status: 'APPROVED' | 'REJECTED') {
    setError(null)
    setNotice(null)
    const rejectionReason = rejectionReasons[eventId]?.trim()
    if (status === 'REJECTED' && (!rejectionReason || rejectionReason.length < 5)) {
      setError('Enter a rejection reason of at least five characters.')
      return
    }
    const event = events.find((entry) => entry.id === eventId)
    const subject = event
      ? `${event.eventType.replaceAll('_', ' ')} for ${event.vehicle.make} ${event.vehicle.model}`
      : 'this event'
    if (
      !window.confirm(
        status === 'APPROVED'
          ? `Approve ${subject}? It will become part of the public passport and may be eligible for blockchain anchoring.`
          : `Reject ${subject} with the entered reason?`,
      )
    ) {
      return
    }
    setReviewingId(eventId)
    try {
      const result = await reviewVehicleEvent(eventId, {
        status,
        ...(status === 'REJECTED' && rejectionReason ? { rejectionReason } : {}),
      })
      setEvents((current) => current.filter((entry) => entry.id !== eventId))
      if (status === 'APPROVED') {
        setAnchorCandidates((current) => [
          result.event,
          ...current.filter((entry) => entry.id !== eventId),
        ])
      }
      if (result.mileageAnomaly) {
        setNotice('Approved with a mileage alert. The reading has been flagged for human review, not treated as a fraud finding.')
        setAnomalies(await getMileageAnomalies())
      } else {
        setNotice(status === 'APPROVED' ? 'Event approved.' : 'Event rejected.')
      }
    } catch (reviewError: unknown) {
      setError(getApiErrorMessage(reviewError, 'Unable to update this event.'))
    } finally {
      setReviewingId(null)
    }
  }

  async function handleAnchor(eventId: string) {
    setError(null)
    setNotice(null)
    const event = anchorCandidates.find((candidate) => candidate.id === eventId)
    const subject = event
      ? `${event.eventType.replaceAll('_', ' ')} for VIN ${event.vehicle.vin}`
      : 'this event'
    if (
      !window.confirm(
        `Submit ${subject} for blockchain anchoring on the configured network?`,
      )
    ) {
      return
    }
    setReviewingId(eventId)
    try {
      await anchorVehicleEvent(eventId)
      setAnchorCandidates((current) => current.filter((event) => event.id !== eventId))
      setNotice('Event anchored and confirmed on the configured EVM network.')
    } catch (anchorError: unknown) {
      setError(getApiErrorMessage(anchorError, 'Unable to anchor this event.'))
    } finally {
      setReviewingId(null)
    }
  }

  async function handleAnomalyResolution(
    anomalyId: string,
    status: 'RESOLVED' | 'DISMISSED',
  ) {
    const resolutionNote = resolutionNotes[anomalyId]?.trim()
    if (!resolutionNote || resolutionNote.length < 5) {
      setError('Enter a resolution note of at least five characters.')
      return
    }
    setError(null)
    setNotice(null)
    setReviewingId(anomalyId)
    try {
      await resolveMileageAnomaly(anomalyId, { status, resolutionNote })
      await refreshReviewData()
      setNotice(status === 'RESOLVED' ? 'Mileage alert resolved.' : 'Mileage alert dismissed.')
    } catch (resolutionError: unknown) {
      setError(getApiErrorMessage(resolutionError, 'Unable to update this mileage alert.'))
    } finally {
      setReviewingId(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Reviewer workspace"
        title="Review queue"
        description="Review evidence before approval. Approved events appear in the public passport; approval alone does not mean blockchain verification."
      />
      {error && (
        <p className="mb-5 max-w-4xl rounded-lg border border-rose-300/20 bg-rose-300/5 p-4 text-sm text-rose-200" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mb-5 max-w-4xl rounded-lg border border-emerald-300/20 bg-emerald-300/5 p-4 text-sm text-emerald-100" role="status">
          {notice}
        </p>
      )}
      <form
        className="mb-6 grid max-w-5xl gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 md:grid-cols-[minmax(0,1fr)_220px_auto]"
        onSubmit={handleSearch}
      >
        <label className="sr-only" htmlFor="submission-search">
          Search submissions
        </label>
        <input
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          id="submission-search"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search VIN, vehicle, applicant, or details"
          value={search}
        />
        <label className="sr-only" htmlFor="submission-event-type">
          Filter event type
        </label>
        <select
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          id="submission-event-type"
          onChange={(event) =>
            setEventType(event.target.value as ContributorEventType | '')
          }
          value={eventType}
        >
          <option value="">All event types</option>
          {contributorEventTypes.map((type) => (
            <option key={type} value={type}>
              {eventTypeLabels[type]}
            </option>
          ))}
        </select>
        <button className={primaryButtonClass} type="submit">
          <Search aria-hidden="true" size={16} />
          Search
        </button>
      </form>
      <section className="max-w-5xl">
        <h2 className="mb-4 text-lg font-semibold text-white">Pending submissions</h2>
        {loading ? (
          <p className="text-sm text-slate-400">Loading review queue…</p>
        ) : events.length === 0 ? (
          <EmptyState
            description="New submissions with private evidence will appear here."
            icon={<ClipboardCheck aria-hidden="true" size={22} />}
            title="No events awaiting review"
          />
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-7" key={event.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      {event.eventType.replaceAll('_', ' ')} · {event.vehicle.make} {event.vehicle.model}
                    </h3>
                    <p className="mt-1 font-mono text-xs text-cyan-200">{event.vehicle.vin}</p>
                  </div>
                  <span className="text-xs text-slate-400">
                    Submitted {new Date(event.submittedAt).toLocaleString()} by {event.submittedBy.fullName}
                  </span>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                  {event.description}
                </p>
                <p className="mt-3 text-sm text-slate-400">
                  Event date: {new Date(event.eventDate).toLocaleDateString()}
                  {event.mileageKm !== null && ` · Odometer: ${event.mileageKm.toLocaleString()} km`}
                </p>
                {event.locationText && <p className="mt-2 text-sm text-slate-400">Location: {event.locationText}</p>}
                <ul className="mt-4 space-y-2">
                  {event.evidenceFiles.map((file) => (
                    <li key={file.id}>
                      <a
                        className="inline-flex items-center gap-2 text-sm text-cyan-200 underline"
                        href={getEvidenceDownloadUrl(event.id, file.id)}
                        rel="noreferrer"
                        target="_blank"
                      >
                        <Download aria-hidden="true" size={15} />
                        {file.originalFileName} ({formatFileSize(file.sizeBytes)})
                      </a>
                    </li>
                  ))}
                </ul>
                <label className="mt-5 block text-sm font-medium text-slate-200" htmlFor={`reject-${event.id}`}>
                  Rejection reason (required to reject)
                </label>
                <textarea
                  className="mt-2 min-h-20 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  id={`reject-${event.id}`}
                  maxLength={2000}
                  onChange={(change) => setRejectionReasons((current) => ({
                    ...current,
                    [event.id]: change.target.value,
                  }))}
                  value={rejectionReasons[event.id] ?? ''}
                />
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    className={`${primaryButtonClass} disabled:opacity-50`}
                    disabled={reviewingId !== null}
                    onClick={() => void handleReview(event.id, 'APPROVED')}
                    type="button"
                  >
                    Approve
                  </button>
                  <button
                    className={`${secondaryButtonClass} disabled:opacity-50`}
                    disabled={reviewingId !== null}
                    onClick={() => void handleReview(event.id, 'REJECTED')}
                    type="button"
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="mt-10 max-w-5xl">
        <h2 className="mb-4 text-lg font-semibold text-white">Previous review decisions</h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-400">No reviewed lifecycle submissions are available.</p>
        ) : (
          <div className="space-y-3">
            {history.slice(0, 10).map((event) => (
              <article
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                key={event.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">
                      {event.eventType.replaceAll('_', ' ')} · {event.vehicle.make}{' '}
                      {event.vehicle.model}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      VIN {event.vehicle.vin} · reviewed{' '}
                      {event.reviewedAt
                        ? new Date(event.reviewedAt).toLocaleString()
                        : 'previously'}
                      {event.reviewedBy ? ` by ${event.reviewedBy.fullName}` : ''}
                    </p>
                  </div>
                  <StatusBadge tone={eventStatusTone(event.status)}>
                    {eventStatusLabel(event.status)}
                  </StatusBadge>
                </div>
                {event.rejectionReason && (
                  <p className="mt-3 text-sm text-rose-200">
                    Rejection reason: {event.rejectionReason}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="mt-10 max-w-5xl">
        <h2 className="mb-4 text-lg font-semibold text-white">Approved events ready for anchoring</h2>
        {anchorCandidates.length === 0 ? (
          <p className="text-sm text-slate-400">No approved events are waiting for an anchor.</p>
        ) : (
          <div className="space-y-3">
            {anchorCandidates.map((event) => (
              <article
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                key={event.id}
              >
                <div>
                  <p className="font-medium text-white">
                    {event.eventType.replaceAll('_', ' ')} · {event.vehicle.make} {event.vehicle.model}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    VIN {event.vehicle.vin} · {new Date(event.eventDate).toLocaleDateString()}
                    {event.status === 'ANCHOR_FAILED' && ' · previous attempt failed'}
                  </p>
                  {event.canonicalHash && (
                    <p className="mt-2 break-all font-mono text-xs text-slate-500">
                      SHA-256 {event.canonicalHash}
                    </p>
                  )}
                </div>
                <button
                  className={`${secondaryButtonClass} disabled:opacity-50`}
                  disabled={reviewingId !== null}
                  onClick={() => void handleAnchor(event.id)}
                  type="button"
                >
                  <RefreshCw aria-hidden="true" size={15} />
                  {reviewingId === event.id
                    ? 'Anchoring…'
                    : event.status === 'ANCHOR_FAILED'
                      ? 'Retry anchor'
                      : 'Anchor event'}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="mt-10 max-w-5xl">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white">
          <TriangleAlert aria-hidden="true" className="text-amber-200" size={19} />
          Mileage alerts
        </h2>
        {anomalies.length === 0 ? (
          <p className="text-sm text-slate-400">No open mileage alerts.</p>
        ) : (
          <div className="space-y-3">
            {anomalies.map((anomaly) => (
              <article className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-4" key={anomaly.id}>
                <p className="font-medium text-amber-100">
                  {anomaly.event.vehicle.make} {anomaly.event.vehicle.model} · VIN {anomaly.event.vehicle.vin}
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  {anomaly.event.mileageKm?.toLocaleString()} km recorded on{' '}
                  {new Date(anomaly.event.eventDate).toLocaleDateString()}. Check neighboring accepted readings;
                  out-of-order data can also explain this alert.
                </p>
                <label className="mt-3 block text-sm font-medium text-slate-200" htmlFor={`anomaly-${anomaly.id}`}>
                  Review note
                </label>
                <input
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  id={`anomaly-${anomaly.id}`}
                  maxLength={2000}
                  onChange={(change) => setResolutionNotes((current) => ({
                    ...current,
                    [anomaly.id]: change.target.value,
                  }))}
                  value={resolutionNotes[anomaly.id] ?? ''}
                />
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    className={primaryButtonClass}
                    disabled={reviewingId !== null}
                    onClick={() => void handleAnomalyResolution(anomaly.id, 'RESOLVED')}
                    type="button"
                  >
                    Mark reviewed
                  </button>
                  <button
                    className={secondaryButtonClass}
                    disabled={reviewingId !== null}
                    onClick={() => void handleAnomalyResolution(anomaly.id, 'DISMISSED')}
                    type="button"
                  >
                    Dismiss alert
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

export function VerificationPage() {
  const { token } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryVin = searchParams.get('vin') ?? ''
  const [vin, setVin] = useState('')
  const [passportToken, setPassportToken] = useState('')
  const [vehicle, setVehicle] = useState<PublicVehicle | null>(null)
  const [loading, setLoading] = useState(Boolean(token))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let active = true
    void getPublicVehicleByToken(token)
      .then((result) => {
        if (active) {
          setVehicle(result)
          setError(null)
        }
      })
      .catch((lookupError: unknown) => {
        if (active) {
          setVehicle(null)
          setError(getApiErrorMessage(lookupError, 'Unable to load this public passport.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    if (token || !queryVin) return
    let active = true
    const normalizedVin = queryVin.trim().toUpperCase()
    setVin(normalizedVin)
    setVehicle(null)
    setError(null)
    setLoading(true)
    void getPublicVehicleByVin(normalizedVin)
      .then((result) => {
        if (active) setVehicle(result)
      })
      .catch((lookupError: unknown) => {
        if (active) {
          setVehicle(null)
          setError(getApiErrorMessage(lookupError, 'Unable to verify this VIN.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [queryVin, token])

  async function handleVinLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError(null)
    setVehicle(null)
    try {
      setVehicle(await getPublicVehicleByVin(vin))
    } catch (lookupError) {
      setError(getApiErrorMessage(lookupError, 'Unable to verify this VIN.'))
    } finally {
      setLoading(false)
    }
  }

  function handleTokenLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedToken = passportToken.trim()
    if (normalizedToken) {
      navigate(`/verify/${encodeURIComponent(normalizedToken)}`)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Public verification"
        title="Find a vehicle passport"
        description="Search by VIN or use a passport QR link to view the public, privacy-filtered record."
      />
      <section className="max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-8">
        <h2 className="text-lg font-semibold text-white">Passport lookup</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          Search the public record by VIN. A valid-looking VIN is not proof of authenticity
          or ownership.
        </p>
        <form className="mt-6 space-y-5" onSubmit={handleVinLookup}>
          <div>
            <label className="block text-sm font-medium text-slate-200" htmlFor="public-vin">
              Vehicle identification number (VIN)
            </label>
            <input
              autoComplete="off"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm uppercase text-white focus:border-cyan-300 focus:outline-none"
              id="public-vin"
              maxLength={17}
              minLength={17}
              onChange={(event) => setVin(event.target.value.toUpperCase())}
              pattern="[A-HJ-NPR-Z0-9]{17}"
              placeholder="17-character VIN"
              required
              value={vin}
            />
          </div>
          <button
            className={`${primaryButtonClass} disabled:cursor-wait disabled:opacity-60`}
            disabled={loading}
            type="submit"
          >
            <Search aria-hidden="true" size={17} />
            {loading ? 'Looking up…' : 'Find passport'}
          </button>
        </form>
        <form
          className="mt-6 border-t border-slate-800 pt-5"
          onSubmit={handleTokenLookup}
        >
          <label className="block text-sm font-medium text-slate-200" htmlFor="public-token">
            Public passport token
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <input
              autoComplete="off"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm text-white focus:border-cyan-300 focus:outline-none"
              id="public-token"
              onChange={(event) => setPassportToken(event.target.value)}
              placeholder="Paste a public passport token"
              required
              value={passportToken}
            />
            <button className={secondaryButtonClass} type="submit">
              Open passport
            </button>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            A QR code containing a public passport link can be opened directly with your device camera.
          </p>
        </form>
      </section>
      {error && (
        <p className="mt-5 max-w-3xl rounded-lg border border-rose-300/20 bg-rose-300/5 p-4 text-sm text-rose-200" role="alert">
          {error}
        </p>
      )}
      {vehicle && (
        <section className="mt-5 max-w-3xl rounded-2xl border border-cyan-300/20 bg-slate-900/60 p-5 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-cyan-200">
                Public vehicle details
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-white">
                {vehicle.modelYear ? `${vehicle.modelYear} ` : ''}
                {vehicle.make} {vehicle.model}
              </h2>
              <p className="mt-3 font-mono text-sm tracking-wider text-slate-300">{vehicle.vin}</p>
            </div>
            {token && (
              <aside className="flex items-center gap-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4 sm:flex-col sm:text-center">
                <div className="rounded-md bg-white p-2">
                  <QRCodeSVG
                    bgColor="#ffffff"
                    fgColor="#10243a"
                    level="M"
                    size={96}
                    value={`${window.location.origin}/verify/${encodeURIComponent(token)}`}
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-300">Shareable passport link</p>
                  <Link
                    className="mt-1 block max-w-48 break-all font-mono text-xs text-cyan-200 underline"
                    to={`/verify/${encodeURIComponent(token)}`}
                  >
                    {`${window.location.host}/verify/${token}`}
                  </Link>
                </div>
              </aside>
            )}
          </div>
          <dl className="mt-5 grid gap-3 border-t border-slate-800 pt-5 sm:grid-cols-2">
            <VehicleDetail label="Body type" value={vehicle.bodyType} />
            <VehicleDetail label="Color" value={vehicle.color} />
            <VehicleDetail label="Passport status" value={vehicle.status} />
            <VehicleDetail
              label="Record created"
              value={new Date(vehicle.createdAt).toLocaleDateString()}
            />
          </dl>
          <p className="mt-5 text-xs leading-5 text-slate-500">
            Registration number, engine number, and owner information are not included
            in this public response.
          </p>
          <section aria-label="Integrity status guide" className="mt-6 border-t border-slate-800 pt-5">
            <h3 className="font-semibold text-white">Blockchain integrity status guide</h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              A hash match confirms record integrity against its anchor, not the factual accuracy of the original submission.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {integrityStatusDescriptions.map(({ status, description }) => (
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3" key={status}>
                  <StatusBadge tone={integrityStatusTone(status)}>{status}</StatusBadge>
                  <p className="mt-2 text-xs leading-5 text-slate-400">{description}</p>
                </div>
              ))}
            </div>
          </section>
          <div className="mt-7 border-t border-slate-800 pt-5">
            <h3 className="font-semibold text-white">Approved lifecycle events</h3>
            {vehicle.events.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">No approved events are available for public display.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {vehicle.events.map((event, index) => (
                  <li
                    className="rounded-lg border border-slate-800 bg-slate-950/60 p-3"
                    key={`${event.eventType}-${event.eventDate}-${index}`}
                  >
                    <p className="font-medium text-slate-100">
                      {event.eventType.replaceAll('_', ' ')}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {new Date(event.eventDate).toLocaleDateString()} · {eventStatusLabel(event.status)}
                      {event.mileageKm !== null && ` · ${event.mileageKm.toLocaleString()} km`}
                    </p>
                    <div className="mt-2">
                      <StatusBadge tone={integrityStatusTone(event.integrityStatus)}>
                        {integrityStatusLabel(event.integrityStatus)}
                      </StatusBadge>
                    </div>
                    {event.anchor && (
                      <dl className="mt-2 grid gap-1 text-xs text-slate-500 sm:grid-cols-2">
                        <div>
                          <dt className="inline">Chain:</dt>{' '}
                          <dd className="inline font-mono">{event.anchor.chainId}</dd>
                        </div>
                        {event.anchor.blockNumber && (
                          <div>
                            <dt className="inline">Block:</dt>{' '}
                            <dd className="inline font-mono">{event.anchor.blockNumber}</dd>
                          </div>
                        )}
                        {event.anchor.transactionHash && (
                          <div className="sm:col-span-2">
                            <dt className="inline">Transaction:</dt>{' '}
                            <dd className="inline break-all font-mono">
                              {event.anchor.transactionHash}
                            </dd>
                          </div>
                        )}
                        <div className="sm:col-span-2">
                          <dt className="inline">Contract:</dt>{' '}
                          <dd className="inline break-all font-mono">
                            {event.anchor.contractAddress}
                          </dd>
                        </div>
                      </dl>
                    )}
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Evidence files and event descriptions remain private. An approved event is not blockchain-verified.
            </p>
          </div>
        </section>
      )}
      <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-500">
        A blockchain anchor can help detect changes to a stored record. It does
        not independently prove that the original information was true.
      </p>
    </>
  )
}

const contributorTypeLabels: Record<ContributorType, string> = {
  SERVICE_CENTER: 'Service center',
  INSPECTION_AGENCY: 'Inspection agency',
  OTHER: 'Other organization',
}

const eventTypeLabels: Record<ContributorEventType, string> = {
  MAINTENANCE: 'Maintenance',
  MILEAGE: 'Mileage',
  INSPECTION: 'Inspection',
  OWNERSHIP_STATUS: 'Ownership status',
}

const eventStatusLabels: Record<EventStatus, string> = {
  PENDING_REVIEW: 'Pending review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  ANCHOR_PENDING: 'Anchor pending',
  ANCHORED: 'Anchored',
  ANCHOR_FAILED: 'Anchor failed',
  SUPERSEDED: 'Superseded',
}

function eventStatusLabel(status: EventStatus): string {
  return eventStatusLabels[status]
}

function eventStatusTone(status: EventStatus): StatusTone {
  switch (status) {
    case 'APPROVED':
    case 'ANCHORED':
      return 'success'
    case 'PENDING_REVIEW':
    case 'ANCHOR_PENDING':
      return 'warning'
    case 'REJECTED':
    case 'ANCHOR_FAILED':
      return 'danger'
    case 'SUPERSEDED':
      return 'neutral'
  }
}

function integrityStatusLabel(
  status: 'MATCH' | 'MISMATCH' | 'NOT_ANCHORED' | 'UNAVAILABLE',
): string {
  switch (status) {
    case 'MATCH':
      return 'anchor matches current event'
    case 'MISMATCH':
      return 'anchored data differs'
    case 'NOT_ANCHORED':
      return 'not anchored'
    case 'UNAVAILABLE':
      return 'verification unavailable'
  }
}

function integrityStatusTone(
  status: 'MATCH' | 'MISMATCH' | 'NOT_ANCHORED' | 'UNAVAILABLE',
): StatusTone {
  switch (status) {
    case 'MATCH':
      return 'success'
    case 'MISMATCH':
      return 'danger'
    case 'NOT_ANCHORED':
      return 'info'
    case 'UNAVAILABLE':
      return 'neutral'
  }
}

const integrityStatusDescriptions = [
  {
    status: 'MATCH',
    description: 'The current record hash matches its confirmed blockchain anchor.',
  },
  {
    status: 'MISMATCH',
    description: 'The recomputed record hash differs from its stored anchor.',
  },
  {
    status: 'NOT_ANCHORED',
    description: 'The event is not currently confirmed on-chain.',
  },
  {
    status: 'UNAVAILABLE',
    description: 'The configured verification service could not return a result.',
  },
] as const

function formatFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
}

function applicationStatusLabel(status: ContributorApplication['applicationStatus']) {
  const labels = {
    PENDING: 'Pending review',
    APPROVED: 'Approved',
    REJECTED: 'Rejected',
    SUSPENDED: 'Suspended',
  } as const
  return labels[status]
}

export function ContributorApplicationPage() {
  const [application, setApplication] = useState<ContributorApplication | null>(null)
  const [organizationName, setOrganizationName] = useState('')
  const [contributorType, setContributorType] =
    useState<ContributorType>('SERVICE_CENTER')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void getMyContributorApplication()
      .then((result) => {
        if (active && result) {
          setApplication(result)
          setOrganizationName(result.organizationName)
          setContributorType(result.contributorType)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(getApiErrorMessage(loadError, 'Unable to load your application.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setSubmitting(true)
    const isResubmission = application?.applicationStatus === 'REJECTED'
    try {
      const saved = await submitContributorApplication({
        organizationName,
        contributorType,
      })
      setApplication(saved)
      setNotice(
        isResubmission
          ? 'Your application has been resubmitted for administrator review.'
          : 'Your application has been submitted for administrator review.',
      )
    } catch (submitError) {
      setError(
        getApiErrorMessage(submitError, 'Unable to submit your application.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader
          eyebrow="Contributor access"
          title="Contributor application"
          description="Review your contributor application status."
        />
        <p className="text-sm text-slate-400">Loading your application…</p>
      </>
    )
  }

  const canApply = !application || application.applicationStatus === 'REJECTED'

  return (
    <>
      <PageHeader
        eyebrow="Contributor access"
        title="Contributor application"
        description="Apply to submit selected vehicle lifecycle records on behalf of your organization."
      />
      {application && (
        <section
          aria-live="polite"
          className="mb-6 max-w-3xl rounded-xl border border-slate-700 bg-slate-900/70 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Current status
              </p>
              <h2 className="mt-1 text-lg font-semibold text-white">
                {applicationStatusLabel(application.applicationStatus)}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                {application.organizationName} · {contributorTypeLabels[application.contributorType]}
              </p>
              {application.applicationStatus === 'REJECTED' &&
                application.rejectionReason && (
                  <p className="mt-3 text-sm text-rose-200">
                    Decline reason: {application.rejectionReason}
                  </p>
                )}
            </div>
            {application.applicationStatus === 'APPROVED' && (
              <ul className="flex flex-wrap gap-2" aria-label="Permitted event categories">
                {application.eventPermissions.map((permission) => (
                  <li
                    className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-200"
                    key={permission}
                  >
                    {eventTypeLabels[permission]}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {canApply ? (
        <section className="max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-white">
              {application ? 'Resubmit application' : 'Organization details'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Event submission access is granted only after an administrator approves
              your application and assigns permitted categories.
              Rejected applicants may update their details and resubmit for a new review.
            </p>
          </div>
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-slate-200" htmlFor="contributor-organization">
                Organization name
              </label>
              <input
                autoComplete="organization"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                id="contributor-organization"
                maxLength={200}
                minLength={2}
                onChange={(event) => setOrganizationName(event.target.value)}
                required
                value={organizationName}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-200" htmlFor="contributor-type">
                Organization type
              </label>
              <select
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                id="contributor-type"
                onChange={(event) => setContributorType(event.target.value as ContributorType)}
                value={contributorType}
              >
                {Object.entries(contributorTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            {error && <p className="text-sm text-rose-200" role="alert">{error}</p>}
            {notice && <p className="text-sm text-emerald-200" role="status">{notice}</p>}
            <button
              className={`${primaryButtonClass} disabled:cursor-wait disabled:opacity-60`}
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Submitting…' : application ? 'Resubmit application' : 'Submit application'}
            </button>
          </form>
        </section>
      ) : (
        <p className="max-w-3xl rounded-lg border border-slate-700 bg-slate-900/60 p-4 text-sm text-slate-300">
          {application?.applicationStatus === 'PENDING'
            ? 'Your application is awaiting administrator review.'
            : application?.applicationStatus === 'SUSPENDED'
              ? 'Your contributor access is suspended. Contact an administrator for assistance.'
              : 'Your contributor access is active for the approved event categories shown above.'}
        </p>
      )}
    </>
  )
}

function ContributorApplicationCard({
  application,
  onUpdated,
}: {
  application: AdminContributorApplication
  onUpdated: (application: AdminContributorApplication) => void
}) {
  const [permissions, setPermissions] = useState<ContributorEventType[]>(
    application.eventPermissions,
  )
  const [reviewNote, setReviewNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function review(status: 'APPROVED' | 'REJECTED' | 'SUSPENDED') {
    const action = {
      APPROVED: 'approve or update permissions for',
      REJECTED: 'reject',
      SUSPENDED: 'suspend access for',
    }[status]
    if (
      !window.confirm(
        `Are you sure you want to ${action} ${application.organizationName}?`,
      )
    ) {
      return
    }
    const decisionReason = reviewNote.trim()
    if (status === 'REJECTED' && decisionReason.length < 5) {
      setError('Enter a rejection reason of at least five characters.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const updated = await reviewContributorApplication(application.id, {
        status,
        ...(status === 'APPROVED' ? { eventPermissions: permissions } : {}),
        ...(decisionReason ? { reviewNote: decisionReason } : {}),
      })
      onUpdated(updated)
    } catch (reviewError) {
      setError(getApiErrorMessage(reviewError, 'Unable to update this application.'))
    } finally {
      setBusy(false)
    }
  }

  function togglePermission(permission: ContributorEventType) {
    setPermissions((current) =>
      current.includes(permission)
        ? current.filter((value) => value !== permission)
        : [...current, permission],
    )
  }

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">{application.organizationName}</h2>
          <p className="mt-1 text-sm text-slate-400">
            {application.user.fullName} · {application.user.email}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {contributorTypeLabels[application.contributorType]} · Applied{' '}
            {new Date(application.createdAt).toLocaleDateString()}
          </p>
        </div>
        <StatusBadge
          tone={
            application.applicationStatus === 'APPROVED'
              ? 'success'
              : application.applicationStatus === 'REJECTED'
                ? 'danger'
                : application.applicationStatus === 'PENDING'
                  ? 'warning'
                  : 'neutral'
          }
        >
          {applicationStatusLabel(application.applicationStatus)}
        </StatusBadge>
      </div>

      {application.applicationStatus === 'REJECTED' &&
        application.rejectionReason && (
          <p className="mt-4 rounded-lg border border-rose-300/20 bg-rose-300/5 p-3 text-sm text-rose-100">
            Decline reason: {application.rejectionReason}
          </p>
        )}

      {(application.applicationStatus === 'PENDING' ||
        application.applicationStatus === 'APPROVED' ||
        application.applicationStatus === 'SUSPENDED') && (
        <div className="mt-5">
          <p className="text-sm font-medium text-slate-200">Permitted event categories</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {contributorEventTypes.map((permission) => (
              <label className="flex items-center gap-2 text-sm text-slate-300" key={permission}>
                <input
                  checked={permissions.includes(permission)}
                  className="accent-cyan-300"
                  onChange={() => togglePermission(permission)}
                  type="checkbox"
                />
                {eventTypeLabels[permission]}
              </label>
            ))}
          </div>
          <label className="mt-4 block text-sm font-medium text-slate-200" htmlFor={`review-note-${application.id}`}>
            Decision reason
          </label>
          <textarea
            className="mt-2 min-h-20 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
            id={`review-note-${application.id}`}
            maxLength={500}
            onChange={(event) => setReviewNote(event.target.value)}
            value={reviewNote}
          />
          {application.applicationStatus === 'PENDING' && (
            <p className="mt-1 text-xs text-slate-500">
              A reason is required when declining an application.
            </p>
          )}
        </div>
      )}

      {application.decisionHistory.length > 0 && (
        <details className="mt-5 rounded-lg border border-slate-800 bg-slate-950/40 p-4">
          <summary className="cursor-pointer text-sm font-medium text-slate-200">
            Decision history ({application.decisionHistory.length})
          </summary>
          <ol className="mt-3 space-y-3">
            {application.decisionHistory.map((decision) => (
              <li className="border-t border-slate-800 pt-3" key={decision.id}>
                <p className="text-sm text-slate-300">
                  {applicationStatusLabel(decision.status)} by {decision.decidedBy.fullName}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(decision.decidedAt).toLocaleString()}
                </p>
                {decision.decisionReason && (
                  <p className="mt-2 text-sm text-slate-400">{decision.decisionReason}</p>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}

      {error && <p className="mt-3 text-sm text-rose-200" role="alert">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        {(application.applicationStatus === 'PENDING' ||
          application.applicationStatus === 'APPROVED' ||
          application.applicationStatus === 'SUSPENDED') && (
          <button
            className={primaryButtonClass}
            disabled={busy || permissions.length === 0}
            onClick={() => void review('APPROVED')}
            type="button"
          >
            {application.applicationStatus === 'APPROVED'
              ? 'Save permissions'
              : application.applicationStatus === 'SUSPENDED'
                ? 'Reinstate contributor'
                : 'Approve application'}
          </button>
        )}
        {application.applicationStatus === 'PENDING' && (
          <button
            className={secondaryButtonClass}
            disabled={busy}
            onClick={() => void review('REJECTED')}
            type="button"
          >
            Reject
          </button>
        )}
        {application.applicationStatus === 'APPROVED' && (
          <button
            className={secondaryButtonClass}
            disabled={busy}
            onClick={() => void review('SUSPENDED')}
            type="button"
          >
            Suspend access
          </button>
        )}
        {busy && <span className="self-center text-sm text-slate-400">Saving…</span>}
      </div>
    </article>
  )
}

export function ContributorManagementPage() {
  const [applications, setApplications] = useState<AdminContributorApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const [status, setStatus] = useState<
    'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | ''
  >('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    let active = true
    void getContributorApplications({
      page,
      limit: 20,
      search: submittedSearch || undefined,
      status: status || undefined,
    })
      .then((result) => {
        if (active) {
          setApplications(result.applications)
          setPage(result.pagination.page)
          setTotalPages(result.pagination.totalPages)
          setTotal(result.pagination.total)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(getApiErrorMessage(loadError, 'Unable to load applications.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, status, submittedSearch])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSubmittedSearch(search)
  }

  function updateApplication(updated: AdminContributorApplication) {
    setApplications((current) =>
      current.map((application) =>
        application.id === updated.id ? updated : application,
      ),
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="Administrator workspace"
        title="Contributor applications"
        description="Review organizations, assign event permissions, and suspend or reinstate contributor access."
        actions={
          <button
            aria-label="Refresh applications"
            className={secondaryButtonClass}
            onClick={() => {
              setLoading(true)
              setError(null)
              void getContributorApplications({
                page,
                limit: 20,
                search: submittedSearch || undefined,
                status: status || undefined,
              })
                .then((result) => {
                  setApplications(result.applications)
                  setTotalPages(result.pagination.totalPages)
                  setTotal(result.pagination.total)
                })
                .catch((loadError: unknown) =>
                  setError(getApiErrorMessage(loadError, 'Unable to load applications.')),
                )
                .finally(() => setLoading(false))
            }}
            type="button"
          >
            <RefreshCw aria-hidden="true" size={16} />
            Refresh
          </button>
        }
      />
      <form
        className="mb-5 grid gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 md:grid-cols-[minmax(0,1fr)_180px_auto]"
        onSubmit={handleSearch}
      >
        <label className="sr-only" htmlFor="application-search">
          Search contributor applications
        </label>
        <input
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          id="application-search"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search organization, applicant, or email"
          value={search}
        />
        <label className="sr-only" htmlFor="application-status">
          Filter application status
        </label>
        <select
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          id="application-status"
          onChange={(event) => {
            setPage(1)
            setStatus(event.target.value as typeof status)
          }}
          value={status}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <button className={primaryButtonClass} type="submit">
          <Search aria-hidden="true" size={16} />
          Search
        </button>
      </form>
      {error && <p className="mb-4 text-sm text-rose-200" role="alert">{error}</p>}
      {loading ? (
        <p className="text-sm text-slate-400">Loading contributor applications…</p>
      ) : applications.length === 0 ? (
        <EmptyState
          description="No contributor applications have been submitted."
          icon={<Building2 aria-hidden="true" size={22} />}
          title="No applications"
        />
      ) : (
        <>
          <div className="space-y-4">
            {applications.map((application) => (
              <ContributorApplicationCard
                application={application}
                key={application.id}
                onUpdated={updateApplication}
              />
            ))}
          </div>
          {total > 0 && (
            <div className="mt-5 flex items-center justify-between text-sm text-slate-400">
              <span>{total} application(s)</span>
              <div className="flex gap-2">
                <button
                  className={secondaryButtonClass}
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  type="button"
                >
                  Previous
                </button>
                <span className="self-center">
                  Page {page} of {totalPages}
                </span>
                <button
                  className={secondaryButtonClass}
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

export function UserManagementPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const [role, setRole] = useState<'OWNER' | 'CONTRIBUTOR' | 'REVIEWER' | 'ADMIN' | ''>('')
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE' | ''>('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    void listAdminUsers({
      page,
      limit: 20,
      search: submittedSearch || undefined,
      role: role || undefined,
      status: status || undefined,
    })
      .then((result) => {
        if (!active) return
        setUsers(result.users)
        setPage(result.pagination.page)
        setTotalPages(result.pagination.totalPages)
        setTotal(result.pagination.total)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(getApiErrorMessage(loadError, 'Unable to load registered users.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, role, status, submittedSearch])

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSubmittedSearch(search)
  }

  async function handleActivation(user: AdminUser) {
    const action = user.isActive ? 'deactivate' : 'activate'
    if (!window.confirm(`Are you sure you want to ${action} ${user.fullName}'s account?`)) {
      return
    }
    setUpdatingId(user.id)
    setActionError(null)
    try {
      await setUserActive(user.id, !user.isActive)
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id ? { ...item, isActive: !item.isActive } : item,
        ),
      )
    } catch (loadError) {
      setActionError(getApiErrorMessage(loadError, 'Unable to update account status.'))
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Administrator workspace"
        title="User access"
        description="Search, filter, and manage registered account access."
      />
      <form
        className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 md:grid-cols-[minmax(0,1fr)_180px_180px_auto]"
        onSubmit={handleSearch}
      >
        <label className="sr-only" htmlFor="user-search">Search users</label>
        <input
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          id="user-search"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name or email"
          value={search}
        />
        <label className="sr-only" htmlFor="role-filter">Filter by role</label>
        <select
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          id="role-filter"
          onChange={(event) => { setPage(1); setRole(event.target.value as typeof role) }}
          value={role}
        >
          <option value="">All roles</option>
          <option value="OWNER">Owner</option>
          <option value="CONTRIBUTOR">Contributor</option>
          <option value="REVIEWER">Reviewer</option>
          <option value="ADMIN">Administrator</option>
        </select>
        <label className="sr-only" htmlFor="status-filter">Filter by status</label>
        <select
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          id="status-filter"
          onChange={(event) => { setPage(1); setStatus(event.target.value as typeof status) }}
          value={status}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button className={primaryButtonClass} type="submit">
          <Search aria-hidden="true" size={16} />
          Search
        </button>
      </form>

      {actionError && (
        <p className="mt-4 text-sm text-rose-200" role="alert">{actionError}</p>
      )}

      <section className="mt-6 overflow-hidden rounded-xl border border-slate-800">
        {loading ? (
          <p className="p-6 text-sm text-slate-400">Loading registered users…</p>
        ) : error ? (
          <p className="p-6 text-sm text-rose-200" role="alert">{error}</p>
        ) : users.length === 0 ? (
          <EmptyState
            description="No registered users match the current filters."
            icon={<Users aria-hidden="true" size={22} />}
            title="No users found"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Roles</th>
                  <th className="px-4 py-3">Contributor</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {users.map((user) => (
                  <tr key={user.id} className="bg-slate-950/40">
                    <td className="px-4 py-4">
                      <p className="font-medium text-white">{user.fullName}</p>
                      <p className="mt-1 text-xs text-slate-400">{user.email}</p>
                    </td>
                    <td className="px-4 py-4 text-slate-300">
                      {user.roles.join(', ')}
                    </td>
                    <td className="px-4 py-4 text-slate-300">
                      {user.contributor
                        ? `${user.contributor.applicationStatus} · ${user.contributor.organizationName}`
                        : 'Not applicable'}
                    </td>
                    <td className="px-4 py-4 text-slate-400">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-4">
                      <span className={user.isActive ? 'text-emerald-300' : 'text-slate-400'}>
                        {user.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <button
                        className={secondaryButtonClass}
                        disabled={updatingId === user.id}
                        onClick={() => void handleActivation(user)}
                        type="button"
                      >
                        {updatingId === user.id
                          ? 'Saving…'
                          : user.isActive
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
        <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
          <span>{total} account(s)</span>
          <div className="flex gap-2">
            <button
              className={secondaryButtonClass}
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              type="button"
            >
              Previous
            </button>
            <span className="self-center">Page {page} of {totalPages}</span>
            <button
              className={secondaryButtonClass}
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export function AuditLogPage() {
  const [records, setRecords] = useState<AuditRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const [action, setAction] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    void listAuditRecords({
      page,
      limit: 25,
      search: submittedSearch || undefined,
      action: action || undefined,
      from: from ? new Date(`${from}T00:00:00.000Z`).toISOString() : undefined,
      to: to ? new Date(`${to}T23:59:59.999Z`).toISOString() : undefined,
    })
      .then((result) => {
        if (!active) return
        setRecords(result.records)
        setPage(result.pagination.page)
        setTotalPages(result.pagination.totalPages)
        setTotal(result.pagination.total)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(getApiErrorMessage(loadError, 'Unable to load audit records.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, submittedSearch, action, from, to])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSubmittedSearch(search)
  }

  return (
    <>
      <PageHeader
        eyebrow="Administrator workspace"
        title="Audit log"
        description="Important system actions will be recorded with actor, target, time, and outcome."
      />
      <form
        className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 md:grid-cols-[minmax(0,1fr)_200px_150px_150px_auto]"
        onSubmit={handleSearch}
      >
        <input
          aria-label="Search audit records"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search action, resource, or actor"
          value={search}
        />
        <select
          aria-label="Filter by action"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          onChange={(event) => { setPage(1); setAction(event.target.value) }}
          value={action}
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
          aria-label="From date"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          onChange={(event) => { setPage(1); setFrom(event.target.value) }}
          type="date"
          value={from}
        />
        <input
          aria-label="To date"
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
          onChange={(event) => { setPage(1); setTo(event.target.value) }}
          type="date"
          value={to}
        />
        <button className={primaryButtonClass} type="submit">
          <Search aria-hidden="true" size={16} />
          Search
        </button>
      </form>

      <section className="mt-6 overflow-hidden rounded-xl border border-slate-800">
        {loading ? (
          <p className="p-6 text-sm text-slate-400">Loading audit records…</p>
        ) : error ? (
          <p className="p-6 text-sm text-rose-200" role="alert">{error}</p>
        ) : records.length === 0 ? (
          <EmptyState
            description="No audit records match the current filters."
            icon={<CheckCircle2 aria-hidden="true" size={22} />}
            title="No audit data found"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {records.map((record) => (
                  <tr key={record.id} className="bg-slate-950/40">
                    <td className="px-4 py-4 text-slate-400">
                      {new Date(record.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-4 text-slate-300">
                      {record.actor?.fullName ?? 'System'}
                    </td>
                    <td className="px-4 py-4 font-medium text-white">
                      {record.action.replaceAll('_', ' ')}
                    </td>
                    <td className="px-4 py-4 text-slate-400">
                      <span className="block">{record.entityType}</span>
                      <span className="mt-1 block break-all text-xs">{record.entityId}</span>
                    </td>
                    <td className="px-4 py-4 text-slate-300">
                      {record.status ?? 'Recorded'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {!loading && !error && total > 0 && (
        <div className="mt-4 flex items-center justify-between text-sm text-slate-400">
          <span>{total} record(s)</span>
          <div className="flex gap-2">
            <button
              className={secondaryButtonClass}
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              type="button"
            >
              Previous
            </button>
            <span className="self-center">Page {page} of {totalPages}</span>
            <button
              className={secondaryButtonClass}
              disabled={page >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export function SignInPage({ mode }: { mode: 'login' | 'register' }) {
  const isLogin = mode === 'login'
  const navigate = useNavigate()
  const { login, register, loading: authLoading } = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      if (isLogin) {
        await login({ email, password })
      } else {
        await register({ fullName, email, password })
      }
      navigate('/dashboard', { replace: true })
    } catch (submitError) {
      setError(
        getApiErrorMessage(
          submitError,
          isLogin ? 'Unable to sign in.' : 'Unable to create your account.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-4 py-10 text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
        <Link className="text-sm text-cyan-300 hover:text-cyan-200" to="/">
          ← Back to home
        </Link>
        <p className="mt-8 text-sm font-medium text-cyan-300">
          {isLogin ? 'Welcome back' : 'Get started'}
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-white">
          {isLogin ? 'Sign in' : 'Create an account'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          {isLogin
            ? 'Sign in to access your vehicle passport workspace.'
            : 'Create an owner account to get started.'}
        </p>
        <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
          {!isLogin && (
            <div>
              <label className="block text-sm font-medium text-slate-200" htmlFor="full-name">
                Full name
              </label>
              <input
                autoComplete="name"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                id="full-name"
                maxLength={160}
                minLength={2}
                onChange={(event) => setFullName(event.target.value)}
                required
                value={fullName}
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-200" htmlFor="auth-email">
              Email address
            </label>
            <input
              autoComplete="email"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
              id="auth-email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-200" htmlFor="auth-password">
              Password
            </label>
            <input
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
              id="auth-password"
              minLength={isLogin ? undefined : 12}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
            {!isLogin && (
              <p className="mt-1.5 text-xs text-slate-500">
                Use at least 12 characters.
              </p>
            )}
          </div>
          {error && (
            <p
              aria-live="polite"
              className="rounded-lg border border-rose-300/20 bg-rose-300/5 p-3 text-sm text-rose-200"
              role="alert"
            >
              {error}
            </p>
          )}
          <button
            className={`${primaryButtonClass} w-full disabled:cursor-wait disabled:opacity-60`}
            disabled={submitting || authLoading}
            type="submit"
          >
            {authLoading
              ? 'Checking session…'
              : submitting
              ? 'Please wait…'
              : isLogin
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-400">
          {isLogin ? 'New to the passport?' : 'Already registered?'}{' '}
          <Link
            className="font-medium text-cyan-300 hover:text-cyan-200"
            to={isLogin ? '/register' : '/login'}
          >
            {isLogin ? 'Create account' : 'Sign in'}
          </Link>
        </p>
      </section>
    </main>
  )
}
