import {
  Activity,
  CarFront,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  ListChecks,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState } from '../components/shared/EmptyState'
import { PageHeader } from '../components/shared/PageHeader'
import { useAuth } from '../auth/useAuth'
import { getApiErrorMessage } from '../services/api'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-cyan-300/70 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300'

function MetricCard({
  label,
  description,
  icon,
}: {
  label: string
  description: string
  icon: ReactNode
}) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        <span className="grid size-9 place-items-center rounded-lg bg-slate-800 text-cyan-300">
          {icon}
        </span>
      </div>
      <p aria-label="Data unavailable" className="mt-5 text-3xl font-semibold text-white">
        —
      </p>
      <p className="mt-2 text-xs leading-5 text-slate-500">{description}</p>
    </section>
  )
}

function PreviewForm({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="max-w-3xl rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-8">
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
      </div>
      {children}
      <p className="mt-6 flex items-start gap-2 rounded-lg border border-slate-700 bg-slate-950/70 p-3 text-xs leading-5 text-slate-400">
        <Activity aria-hidden="true" className="mt-0.5 shrink-0 text-cyan-300" size={16} />
        This form is a layout preview. Submission will be connected after the
        required API and authorization are implemented.
      </p>
    </section>
  )
}

function FormField({
  label,
  hint,
  type = 'text',
  placeholder,
}: {
  label: string
  hint?: string
  type?: string
  placeholder?: string
}) {
  const inputId = label.toLowerCase().replace(/[^a-z0-9]+/g, '-')

  return (
    <div>
      <label className="block text-sm font-medium text-slate-200" htmlFor={inputId}>
        {label}
      </label>
      <input
        autoComplete="off"
        className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
        id={inputId}
        placeholder={placeholder}
        type={type}
      />
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

export function DashboardPage() {
  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="A single view for passport activity. Counts will appear once the account and vehicle APIs are connected."
        actions={
          <Link className={primaryButtonClass} to="/vehicles/new">
            <CarFront aria-hidden="true" size={17} />
            Register a vehicle
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          description="Visible to your account"
          icon={<CarFront aria-hidden="true" size={18} />}
          label="Vehicles"
        />
        <MetricCard
          description="Awaiting review"
          icon={<ClipboardCheck aria-hidden="true" size={18} />}
          label="Pending events"
        />
        <MetricCard
          description="Anchored records only"
          icon={<ShieldCheck aria-hidden="true" size={18} />}
          label="Integrity checks"
        />
        <MetricCard
          description="Needs human review"
          icon={<Activity aria-hidden="true" size={18} />}
          label="Mileage alerts"
        />
      </div>
      <div className="mt-6">
        <EmptyState
          description="No passport activity is loaded. This preview uses no fabricated accounts, vehicles, or event counts."
          icon={<ListChecks aria-hidden="true" size={22} />}
          title="Your workspace is ready for data"
          action={
            <Link className={secondaryButtonClass} to="/verify">
              <Search aria-hidden="true" size={16} />
              Open verification
            </Link>
          }
        />
      </div>
    </>
  )
}

export function VehiclesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Owner workspace"
        title="Vehicles"
        description="Vehicle passports associated with your account will be listed here."
        actions={
          <Link className={primaryButtonClass} to="/vehicles/new">
            <CarFront aria-hidden="true" size={17} />
            Register a vehicle
          </Link>
        }
      />
      <EmptyState
        description="Vehicle records will appear after vehicle registration and account APIs are implemented."
        icon={<CarFront aria-hidden="true" size={22} />}
        title="No vehicle data loaded"
      />
    </>
  )
}

export function VehicleRegistrationPage() {
  return (
    <>
      <PageHeader
        eyebrow="Owner workspace"
        title="Register a vehicle"
        description="Create a passport profile using the vehicle identification number and basic details."
      />
      <PreviewForm
        description="VIN formatting checks and duplicate prevention will be enforced by the backend when this form is connected."
        title="Vehicle details"
      >
        <form className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField
              hint="A valid-looking VIN is not proof of authenticity or ownership."
              label="Vehicle identification number (VIN)"
              placeholder="17-character VIN"
            />
          </div>
          <FormField label="Make" placeholder="e.g. Toyota" />
          <FormField label="Model" placeholder="e.g. Corolla" />
          <FormField label="Model year" placeholder="e.g. 2022" type="number" />
          <FormField label="Body type (optional)" placeholder="e.g. Sedan" />
          <div className="sm:col-span-2">
            <FormField label="Color (optional)" placeholder="e.g. Silver" />
          </div>
          <div className="sm:col-span-2">
            <button className={`${primaryButtonClass} cursor-not-allowed opacity-50`} disabled type="button">
              Registration API not connected
            </button>
          </div>
        </form>
      </PreviewForm>
    </>
  )
}

export function VehiclePassportPage() {
  return (
    <>
      <PageHeader
        eyebrow="Vehicle passport"
        title="Passport details"
        description="This route is ready for vehicle data, ownership permissions, and a reviewed event timeline."
      />
      <EmptyState
        description="The vehicle details API is not implemented yet. No VIN or owner details are displayed in this preview."
        icon={<FileSearch aria-hidden="true" size={22} />}
        title="Vehicle data unavailable"
        action={
          <Link className={secondaryButtonClass} to="/vehicles">
            Back to vehicles
          </Link>
        }
      />
    </>
  )
}

export function EventSubmissionPage() {
  return (
    <>
      <PageHeader
        eyebrow="Contributor workspace"
        title="Submit a lifecycle event"
        description="Maintenance, mileage, inspection, and ownership-status records will enter a human review process."
      />
      <PreviewForm
        description="Approved records are not shown as blockchain-verified unless their hash is actually anchored and checked."
        title="Event details"
      >
        <form className="grid gap-5 sm:grid-cols-2">
          <FormField label="Vehicle VIN" placeholder="Enter the vehicle VIN" />
          <div>
            <label className="block text-sm font-medium text-slate-200" htmlFor="event-type">
              Event type
            </label>
            <select
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
              defaultValue=""
              id="event-type"
            >
              <option disabled value="">
                Select a category
              </option>
              <option value="maintenance">Maintenance</option>
              <option value="mileage">Mileage</option>
              <option value="inspection">Inspection</option>
              <option value="ownership-status">Ownership status</option>
            </select>
          </div>
          <FormField label="Event date" type="date" />
          <FormField label="Odometer (km), if applicable" placeholder="e.g. 45000" type="number" />
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-200" htmlFor="event-description">
              Description
            </label>
            <textarea
              className="mt-2 min-h-28 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-300 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
              id="event-description"
              placeholder="Describe the event"
            />
          </div>
          <div className="sm:col-span-2">
            <button className={`${primaryButtonClass} cursor-not-allowed opacity-50`} disabled type="button">
              Event submission API not connected
            </button>
          </div>
        </form>
      </PreviewForm>
    </>
  )
}

export function ReviewQueuePage() {
  return (
    <>
      <PageHeader
        eyebrow="Reviewer workspace"
        title="Review queue"
        description="Submitted records will be available for review by an authorized reviewer."
      />
      <EmptyState
        description="No review data is loaded. Review permissions and event APIs are not active yet."
        icon={<ClipboardCheck aria-hidden="true" size={22} />}
        title="Review queue is empty"
      />
    </>
  )
}

export function VerificationPage() {
  return (
    <>
      <PageHeader
        eyebrow="Public verification"
        title="Find a vehicle passport"
        description="Search by VIN or use a passport QR link to view the public, privacy-filtered record."
      />
      <PreviewForm
        description="The search interface is prepared, but VIN and QR lookup APIs are not connected yet."
        title="Passport lookup"
      >
        <form className="space-y-5">
          <FormField
            hint="A VIN identifies a lookup target; it does not prove a vehicle's authenticity."
            label="Vehicle identification number (VIN)"
            placeholder="Enter a 17-character VIN"
          />
          <button className={`${primaryButtonClass} cursor-not-allowed opacity-50`} disabled type="button">
            <Search aria-hidden="true" size={17} />
            Verification API not connected
          </button>
        </form>
      </PreviewForm>
      <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-500">
        A blockchain anchor can help detect changes to a stored record. It does
        not independently prove that the original information was true.
      </p>
    </>
  )
}

export function ContributorManagementPage() {
  return (
    <>
      <PageHeader
        eyebrow="Administrator workspace"
        title="Contributor applications"
        description="Authorized administrators will review applications and assign permitted event categories."
      />
      <EmptyState
        description="Contributor applications and approval actions are not connected yet."
        icon={<Users aria-hidden="true" size={22} />}
        title="No contributor data loaded"
      />
    </>
  )
}

export function UserManagementPage() {
  return (
    <>
      <PageHeader
        eyebrow="Administrator workspace"
        title="User access"
        description="Account activation is enforced by the administrator API; this user-list screen is not connected yet."
      />
      <EmptyState
        description="User records are not loaded here yet. Account activation changes can be made through the protected API."
        icon={<Users aria-hidden="true" size={22} />}
        title="User data unavailable"
      />
    </>
  )
}

export function AuditLogPage() {
  return (
    <>
      <PageHeader
        eyebrow="Administrator workspace"
        title="Audit log"
        description="Important system actions will be recorded with actor, target, time, and outcome."
      />
      <EmptyState
        description="Audit log queries are not connected yet. No sample audit entries are shown."
        icon={<CheckCircle2 aria-hidden="true" size={22} />}
        title="No audit data loaded"
      />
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
