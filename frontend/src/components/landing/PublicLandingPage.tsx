import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  ArrowRight,
  CarFront,
  ClipboardCheck,
  Database,
  Fingerprint,
  Link2,
  LockKeyhole,
  Menu,
  QrCode,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ButtonLink } from '../shared/ButtonLink'
import { SurfaceCard } from '../shared/SurfaceCard'
import { getApiHealth, type ApiHealth } from '../../services/health'
import { useAuth } from '../../auth/useAuth'

const features = [
  {
    icon: ClipboardCheck,
    title: 'Lifecycle event tracking',
    description:
      'Keep maintenance, mileage, inspection, and ownership-status records in a reviewable vehicle history.',
    iconClass: 'bg-primary-soft text-on-primary-soft',
  },
  {
    icon: Link2,
    title: 'Blockchain-backed integrity',
    description:
      'Approved event records can be hashed and anchored so later checks can detect changes to the anchored version.',
    iconClass: 'bg-accent-soft text-on-accent-soft',
  },
  {
    icon: QrCode,
    title: 'Privacy-filtered public lookup',
    description:
      'Look up approved vehicle history by VIN or passport QR link without exposing owner details or evidence files.',
    iconClass: 'bg-info-soft text-on-info-soft',
  },
]

const workflow = [
  {
    step: 'STEP 1',
    title: 'Register by VIN',
    description:
      'An owner creates a passport profile linked to a vehicle identification number.',
  },
  {
    step: 'STEP 2',
    title: 'Submit supporting records',
    description:
      'Owners and approved contributors submit lifecycle events with private evidence.',
  },
  {
    step: 'STEP 3',
    title: 'Review the event',
    description:
      'A reviewer checks the submission and its evidence before approval.',
  },
  {
    step: 'STEP 4',
    title: 'Check record integrity',
    description:
      'An approved event can be anchored, then checked against its recorded hash.',
  },
]

export function PublicSiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, loading, logout } = useAuth()

  function closeMenu() {
    setMenuOpen(false)
  }

  async function handleLogout() {
    setLogoutError(null)
    setLoggingOut(true)
    try {
      await logout()
      closeMenu()
      navigate('/', { replace: true })
    } catch {
      setLogoutError('Unable to sign out. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface">
      <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-gutter-md px-gutter-md lg:px-gutter-xl">
        <Link
          aria-label="Digital Vehicle Passport home"
          className="flex shrink-0 items-center gap-gutter-sm text-primary"
          onClick={closeMenu}
          to="/"
        >
          <span className="flex size-9 items-center justify-center rounded-md bg-primary text-on-primary">
            <Fingerprint aria-hidden="true" size={20} />
          </span>
          <span className="flex flex-col">
            <span className="font-headline text-title-md leading-tight">DVPS</span>
            <span className="hidden font-label text-label-sm leading-none text-on-surface-muted sm:block">
              Vehicle Passport Registry
            </span>
          </span>
        </Link>

        <nav
          aria-label="Public navigation"
          className="hidden items-center gap-gutter-lg md:flex"
        >
          <Link
            className={`py-5 font-label text-label-lg ${
              pathname === '/'
                ? 'border-b-2 border-accent-dark text-primary'
                : 'text-on-surface-muted transition-colors duration-state-change hover:text-primary'
            }`}
            onClick={closeMenu}
            to="/"
          >
            Home
          </Link>
          <Link
            className="font-label text-label-lg text-on-surface-muted transition-colors duration-state-change hover:text-primary"
            onClick={closeMenu}
            to="/#about-platform"
          >
            About the Platform
          </Link>
          <Link
            className={`font-label text-label-lg transition-colors duration-state-change hover:text-primary ${
              pathname === '/how-it-works'
                ? 'text-primary'
                : 'text-on-surface-muted'
            }`}
            onClick={closeMenu}
            to="/how-it-works"
          >
            How it works
          </Link>
          <Link
            className={`font-label text-label-lg transition-colors duration-state-change hover:text-primary ${
              pathname.startsWith('/verify')
                ? 'text-primary'
                : 'text-on-surface-muted'
            }`}
            onClick={closeMenu}
            to="/verify"
          >
            Verify vehicle
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <span className="hidden max-w-36 truncate font-label text-label-md text-on-surface-muted lg:inline">
                {user.fullName}
              </span>
              <ButtonLink className="px-3 sm:px-4" to="/dashboard">
                Dashboard
              </ButtonLink>
              <button
                className="hidden min-h-11 rounded-md border border-border-strong px-3 py-2 font-label text-label-md text-primary transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark sm:inline-flex"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                type="button"
              >
                {loggingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </>
          ) : loading ? (
            <span aria-label="Checking sign-in status" className="min-w-24" />
          ) : (
            <>
              <ButtonLink
                className="hidden px-3 sm:inline-flex"
                to="/login"
                variant="secondary"
              >
                Sign in
              </ButtonLink>
              <ButtonLink className="px-3 sm:px-4" to="/register">
                Get started
              </ButtonLink>
            </>
          )}
          <button
            aria-controls="public-primary-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex size-11 items-center justify-center rounded-md border border-border-strong text-primary transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark md:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
        </div>

        <nav
          aria-label="Mobile public navigation"
          className={`${menuOpen ? 'flex' : 'hidden'} absolute left-0 right-0 top-full flex-col gap-1 border-x border-b border-border bg-surface p-3 shadow-card md:hidden`}
          id="public-primary-navigation"
        >
          <Link
            className="rounded-md px-3 py-2.5 font-label text-label-lg text-primary hover:bg-surface-subtle"
            to="/"
            onClick={closeMenu}
          >
            Home
          </Link>
          <Link
            className="rounded-md px-3 py-2.5 font-label text-label-lg text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
            to="/#about-platform"
            onClick={closeMenu}
          >
            About the Platform
          </Link>
          <Link
            className="rounded-md px-3 py-2.5 font-label text-label-lg text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
            to="/how-it-works"
            onClick={closeMenu}
          >
            How it works
          </Link>
          <Link
            className="rounded-md px-3 py-2.5 font-label text-label-lg text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
            onClick={closeMenu}
            to="/verify"
          >
            Verify vehicle
          </Link>
          {user ? (
            <>
              <Link
                className="rounded-md px-3 py-2.5 font-label text-label-lg text-primary hover:bg-surface-subtle"
                onClick={closeMenu}
                to="/dashboard"
              >
                Dashboard
              </Link>
              <p className="px-3 py-2 font-label text-label-sm text-on-surface-muted">
                Signed in as {user.fullName}
              </p>
              <button
                className="rounded-md px-3 py-2.5 text-left font-label text-label-lg text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                type="button"
              >
                {loggingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </>
          ) : loading ? null : (
            <>
              <Link
                className="rounded-md px-3 py-2.5 font-label text-label-lg text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
                onClick={closeMenu}
                to="/login"
              >
                Sign in
              </Link>
              <Link
                className="rounded-md px-3 py-2.5 font-label text-label-lg text-primary hover:bg-surface-subtle"
                onClick={closeMenu}
                to="/register"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
      {logoutError && (
        <p
          aria-live="polite"
          className="mx-auto max-w-7xl px-gutter-md pb-2 font-body text-body-sm text-rose-200"
          role="alert"
        >
          {logoutError}
        </p>
      )}
    </header>
  )
}

function FeatureCard({
  description,
  icon: Icon,
  iconClass,
  title,
}: {
  description: string
  icon: LucideIcon
  iconClass: string
  title: string
}) {
  return (
    <SurfaceCard className="flex flex-col gap-3">
      <span className={`flex size-10 items-center justify-center rounded-md ${iconClass}`}>
        <Icon aria-hidden="true" size={20} />
      </span>
      <h3 className="font-title text-title-lg text-primary">{title}</h3>
      <p className="font-body text-body-md leading-6 text-on-surface-muted">
        {description}
      </p>
    </SurfaceCard>
  )
}

function ServiceStatus({ health, error }: { health?: ApiHealth; error?: string }) {
  const apiStatus = health ? 'Connected' : error ? 'Unavailable' : 'Checking'
  const databaseStatus = formatDatabaseStatus(health?.database.status ?? 'checking')
  const storageStatus = formatStorageStatus(health?.storage.status ?? 'checking')

  return (
    <section
      aria-labelledby="system-status-title"
      className="border-y border-border bg-surface py-gutter-xl"
      id="system-status"
    >
      <div className="mx-auto grid max-w-7xl gap-gutter-lg px-gutter-md md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:items-center lg:px-gutter-xl">
        <div>
          <p className="font-label text-label-sm uppercase tracking-wide text-accent-dark">
            Service health
          </p>
          <h2
            className="mt-2 font-headline text-headline-md text-primary"
            id="system-status-title"
          >
            System status
          </h2>
          <p className="mt-2 font-body text-body-md leading-6 text-on-surface-muted">
            Availability indicators for the API and connected services.
          </p>
          {error && (
            <p className="mt-3 text-body-sm text-danger" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatusCard
            icon={<Activity aria-hidden="true" size={18} />}
            label="Backend API"
            value={apiStatus}
            healthy={Boolean(health)}
          />
          <StatusCard
            icon={<Database aria-hidden="true" size={18} />}
            label="PostgreSQL"
            value={databaseStatus}
            healthy={databaseStatus === 'Connected'}
          />
          <StatusCard
            icon={<ShieldCheck aria-hidden="true" size={18} />}
            label="Private evidence storage"
            value={storageStatus}
            healthy={storageStatus === 'Connected'}
          />
        </div>
      </div>
    </section>
  )
}

function StatusCard({
  healthy,
  icon,
  label,
  value,
}: {
  healthy: boolean
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-md border border-border bg-background p-4">
      <div className="flex items-center gap-2 text-on-surface-muted">
        {icon}
        <span className="font-label text-label-md">{label}</span>
      </div>
      <p
        className={`mt-3 font-label text-label-lg ${healthy ? 'text-success' : 'text-warning'}`}
      >
        {value}
      </p>
    </div>
  )
}

export function PublicSiteFooter() {
  return (
    <footer className="border-t border-border bg-surface py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-gutter-md px-gutter-md sm:flex-row sm:flex-wrap sm:items-center lg:px-gutter-xl">
        <Link
          aria-label="Digital Vehicle Passport home"
          className="flex items-center gap-gutter-sm text-on-surface"
          to="/"
        >
          <Fingerprint aria-hidden="true" className="text-primary" size={20} />
          <span className="font-label text-label-md">
            Digital Vehicle Passport System
          </span>
        </Link>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-gutter-lg">
          <Link
            className="font-body text-body-sm text-on-surface-muted hover:text-primary"
            to="/#about-platform"
          >
            About the Platform
          </Link>
          <Link
            className="font-body text-body-sm text-on-surface-muted hover:text-primary"
            to="/how-it-works"
          >
            How it works
          </Link>
          <Link
            className="font-body text-body-sm text-on-surface-muted hover:text-primary"
            to="/verify"
          >
            Verify vehicle
          </Link>
          <Link
            className="font-body text-body-sm text-on-surface-muted hover:text-primary"
            to="/login"
          >
            Sign in
          </Link>
          <Link
            className="font-body text-body-sm text-on-surface-muted hover:text-primary"
            to="/dashboard"
          >
            Open workspace
          </Link>
        </nav>
        <p className="w-full max-w-2xl font-body text-body-sm leading-5 text-on-surface-muted lg:ml-auto lg:w-auto lg:max-w-md lg:text-right">
          An integrity match indicates a match with an anchored record; it does
          not prove that the original information is factually true.
        </p>
      </div>
    </footer>
  )
}

export function PublicLandingPage() {
  const [health, setHealth] = useState<ApiHealth>()
  const [healthError, setHealthError] = useState<string>()
  const { hash, pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (hash) {
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }

    if (pathname === '/') {
      window.scrollTo({ top: 0 })
    }
  }, [hash, pathname])

  useEffect(() => {
    const controller = new AbortController()
    getApiHealth(controller.signal).then(
      (result) => {
        setHealth(result)
        setHealthError(undefined)
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setHealthError(
            error instanceof Error ? error.message : 'Unable to reach the API.',
          )
        }
      },
    )
    return () => controller.abort()
  }, [])

  function handleQuickLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const vin = formData.get('vin')
    if (typeof vin === 'string' && vin.trim()) {
      navigate(`/verify?vin=${encodeURIComponent(vin.trim().toUpperCase())}`)
    }
  }

  return (
    <div className="public-site min-h-screen">
      <PublicSiteHeader />
      <main>
        <section className="border-b border-border bg-surface py-section" id="home">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-gutter-xl px-gutter-md lg:grid-cols-12 lg:px-gutter-xl">
            <div className="flex flex-col gap-gutter-lg lg:col-span-6">
              <p className="inline-flex items-center gap-2 self-start rounded-full bg-accent-soft px-3 py-1 text-on-accent-soft">
                <ShieldCheck aria-hidden="true" size={16} />
                <span className="font-label text-label-md">
                  Tamper-evident vehicle lifecycle records
                </span>
              </p>
              <h1 className="font-display text-display-lg-mobile text-primary lg:text-display-lg">
                Every vehicle has a story. Make its history verifiable.
              </h1>
              <p className="max-w-prose font-body text-body-lg leading-7 text-on-surface-muted">
                A digital vehicle passport brings reviewable maintenance,
                inspection, mileage, and ownership-status records into one
                traceable history.
              </p>
              <div className="flex flex-wrap items-center gap-gutter-md">
                <ButtonLink to="/verify">
                  <Search aria-hidden="true" size={18} />
                  Verify a vehicle
                </ButtonLink>
                <ButtonLink to="/register" variant="secondary">
                  Create owner account
                  <ArrowRight aria-hidden="true" size={17} />
                </ButtonLink>
              </div>
              <form
                className="mt-2 flex flex-col gap-2 rounded-lg border border-border bg-background p-gutter-md sm:flex-row"
                onSubmit={handleQuickLookup}
              >
                <label className="sr-only" htmlFor="quick-vin-lookup">
                  Vehicle identification number
                </label>
                <input
                  autoComplete="off"
                  className="min-h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-3 py-2.5 font-mono text-mono-md uppercase text-on-surface placeholder:text-on-surface-muted focus:border-accent-dark focus:outline-none focus:ring-2 focus:ring-accent-soft"
                  id="quick-vin-lookup"
                  maxLength={17}
                  minLength={17}
                  name="vin"
                  pattern="[A-HJ-NPR-Z0-9a-hj-npr-z]{17}"
                  placeholder="Enter a 17-character VIN"
                  required
                  type="text"
                />
                <button
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-accent-dark px-4 py-2.5 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark"
                  type="submit"
                >
                  Check VIN
                  <ArrowRight aria-hidden="true" size={17} />
                </button>
              </form>
              <p className="font-body text-body-sm leading-5 text-on-surface-muted">
                A valid-looking VIN is not proof of vehicle identity or
                ownership.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl border border-border bg-background p-gutter-md shadow-card sm:p-gutter-lg">
                <div className="rounded-lg border border-border bg-surface p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-label text-label-sm uppercase tracking-wide text-on-surface-muted">
                        A record, step by step
                      </p>
                      <h2 className="mt-2 font-title text-title-lg text-primary">
                        One vehicle. Reviewable history.
                      </h2>
                    </div>
                    <span className="flex size-10 items-center justify-center rounded-md bg-primary-soft text-primary">
                      <CarFront aria-hidden="true" size={21} />
                    </span>
                  </div>
                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-md border border-border bg-background p-3">
                      <CarFront aria-hidden="true" className="text-primary" size={19} />
                      <p className="mt-3 font-label text-label-md text-on-surface">
                        Vehicle profile
                      </p>
                    </div>
                    <div className="rounded-md border border-border bg-background p-3">
                      <ClipboardCheck
                        aria-hidden="true"
                        className="text-accent-dark"
                        size={19}
                      />
                      <p className="mt-3 font-label text-label-md text-on-surface">
                        Reviewed events
                      </p>
                    </div>
                    <div className="rounded-md border border-border bg-background p-3">
                      <ShieldCheck
                        aria-hidden="true"
                        className="text-success"
                        size={19}
                      />
                      <p className="mt-3 font-label text-label-md text-on-surface">
                        Integrity check
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 flex items-start gap-3 rounded-md bg-accent-soft p-4 text-on-accent-soft">
                    <LockKeyhole aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
                    <p className="font-body text-body-sm leading-5">
                      Personal details and evidence stay off-chain. Only
                      approved record hashes are anchored for integrity checks.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="about-platform-title"
          className="scroll-mt-16 py-section"
          id="about-platform"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-gutter-xl px-gutter-md lg:px-gutter-xl">
            <div className="max-w-2xl">
              <p className="font-label text-label-sm uppercase tracking-wide text-accent-dark">
                A shared, reviewable vehicle history
              </p>
              <h2
                className="mt-2 font-headline text-headline-lg text-primary"
                id="about-platform-title"
              >
                About the Platform
              </h2>
            </div>
            <div className="grid max-w-4xl grid-cols-1 gap-gutter-lg sm:grid-cols-2">
              <article>
                <h3 className="font-title text-title-md text-primary">
                  What it is
                </h3>
                <p className="mt-2 font-body text-body-md leading-6 text-on-surface-muted">
                  The Digital Vehicle Passport System brings a vehicle’s
                  maintenance, mileage, inspection, and ownership-status
                  records into one digital history.
                </p>
              </article>
              <article>
                <h3 className="font-title text-title-md text-primary">
                  The problem it solves
                </h3>
                <p className="mt-2 font-body text-body-md leading-6 text-on-surface-muted">
                  Vehicle records can be scattered across disconnected
                  documents and sources. DVPS makes submitted records
                  reviewable and approved history easier to check.
                </p>
              </article>
            </div>
            <div>
              <h3 className="mb-gutter-md font-title text-title-lg text-primary">
                Objectives and benefits
              </h3>
              <p className="mb-gutter-lg max-w-3xl font-body text-body-md leading-6 text-on-surface-muted">
                The platform aims to make lifecycle records easier to organize,
                review, and verify. A traceable history can help owners maintain
                records and help prospective buyers or other interested parties
                make more informed decisions.
              </p>
            </div>
            <div className="grid grid-cols-1 items-stretch gap-gutter-lg md:grid-cols-3">
              {features.map((feature) => (
                <FeatureCard key={feature.title} {...feature} />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
              <article className="rounded-lg border border-border bg-surface p-6 shadow-card">
                <h3 className="font-title text-title-lg text-primary">
                  How the platform works
                </h3>
                <p className="mt-2 font-body text-body-md leading-6 text-on-surface-muted">
                  An owner registers a vehicle by VIN. Owners and approved
                  contributors submit lifecycle events with supporting
                  evidence, reviewers assess those submissions, and approved
                  summaries can be checked through public verification.
                </p>
                <Link
                  className="mt-4 inline-flex items-center gap-2 font-label text-label-lg text-accent-dark hover:text-primary"
                  to="/how-it-works"
                >
                  See the full process
                  <ArrowRight aria-hidden="true" size={17} />
                </Link>
              </article>
              <article className="rounded-lg border border-border bg-surface p-6 shadow-card">
                <h3 className="font-title text-title-lg text-primary">
                  Blockchain and record integrity
                </h3>
                <p className="mt-2 font-body text-body-md leading-6 text-on-surface-muted">
                  A cryptographic hash of an approved record can be anchored
                  to help reveal later changes to that record. Personal
                  information and supporting evidence stay off-chain. An
                  integrity match does not prove that the original submission
                  was factually true.
                </p>
              </article>
              <article className="rounded-lg border border-border bg-surface p-6 shadow-card md:col-span-2">
                <h3 className="font-title text-title-lg text-primary">
                  Who can use the platform
                </h3>
                <p className="mt-2 font-body text-body-md leading-6 text-on-surface-muted">
                  Vehicle owners can create and manage passports; approved
                  contributors can submit records; reviewers can assess
                  submissions; and the public can view privacy-filtered
                  vehicle history without an account. Access to management and
                  review tools depends on the user’s role.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section
          className="border-y border-border bg-surface py-section"
          id="how-it-works"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-gutter-xl px-gutter-md lg:px-gutter-xl">
            <div className="max-w-2xl">
              <p className="font-label text-label-sm uppercase tracking-wide text-accent-dark">
                From registration to verification
              </p>
              <h2 className="mt-2 font-headline text-headline-lg text-primary">
                How the Digital Vehicle Passport works
              </h2>
              <p className="mt-3 font-body text-body-md leading-6 text-on-surface-muted">
                A structured path from a vehicle profile to a public integrity
                check.
              </p>
            </div>
            <ol className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-4">
              {workflow.map(({ description, step, title }) => (
                <li
                  className="rounded-lg border border-border bg-background p-5"
                  key={step}
                >
                  <span className="font-mono text-mono-sm text-accent-dark">
                    {step}
                  </span>
                  <h3 className="mt-2 font-title text-title-md text-primary">
                    {title}
                  </h3>
                  <p className="mt-2 font-body text-body-sm leading-5 text-on-surface-muted">
                    {description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <ServiceStatus error={healthError} health={health} />

        <section className="py-section">
          <div className="mx-auto max-w-7xl px-gutter-md lg:px-gutter-xl">
            <div className="flex flex-col justify-between gap-gutter-lg rounded-xl bg-primary p-8 text-on-primary lg:flex-row lg:items-center lg:p-12">
              <div className="max-w-2xl">
                <h2 className="font-headline text-headline-lg text-on-primary">
                  Check a vehicle passport before you decide
                </h2>
                <p className="mt-3 font-body text-body-md leading-6 text-primary-soft">
                  Search by VIN or use a passport QR link to review public
                  vehicle details and approved event summaries. No account is
                  needed for public verification.
                </p>
              </div>
              <div className="flex flex-wrap gap-gutter-md">
                <ButtonLink
                  to="/verify"
                  variant="secondary"
                >
                  <Search aria-hidden="true" size={17} />
                  Verify a vehicle
                </ButtonLink>
                <ButtonLink
                  to="/register"
                  variant="onPrimary"
                >
                  Create owner account
                </ButtonLink>
              </div>
            </div>
          </div>
        </section>
      </main>
      <PublicSiteFooter />
    </div>
  )
}

function formatDatabaseStatus(
  status: ApiHealth['database']['status'] | 'checking',
): string {
  switch (status) {
    case 'connected':
      return 'Connected'
    case 'unavailable':
      return 'Unavailable'
    case 'not_configured':
      return 'Not configured'
    case 'checking':
      return 'Checking'
  }
}

function formatStorageStatus(
  status: ApiHealth['storage']['status'] | 'checking',
): string {
  switch (status) {
    case 'connected':
      return 'Connected'
    case 'unavailable':
      return 'Unavailable'
    case 'misconfigured':
      return 'Bucket misconfigured'
    case 'not_configured':
      return 'Not configured'
    case 'checking':
      return 'Checking'
  }
}
