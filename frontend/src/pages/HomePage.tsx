import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  HardDrive,
  Lock,
  Search,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { SafeImage } from '../components/ui';
import { fetchHealth } from '../lib/api';
import type { HealthResponse } from '../types/dvp';

const HERO_IMAGE = '/src/assets/images/hero_vehicle_passport_1796912834673.jpg';
const BAY_IMAGE = '/src/assets/images/inspection_service_bay_1796912834783.jpg';
const VIN_IMAGE = '/src/assets/images/vehicle_vin_plate_1796912835319.jpg';

const LIFECYCLE_STEPS = [
  {
    index: '01.',
    title: 'Register by VIN',
    description:
      'An owner creates a passport profile linked to a 17-character vehicle identification number.',
  },
  {
    index: '02.',
    title: 'Submit supporting records',
    description:
      'Owners and approved workshops submit maintenance, mileage, and inspection events with private evidence.',
  },
  {
    index: '03.',
    title: 'Human evidence review',
    description:
      'An authorized reviewer inspects the submission and supporting documents before approving.',
  },
  {
    index: '04.',
    title: 'Check record integrity',
    description:
      'Approved events are hashed and anchored on-chain so public lookups detect post-anchor edits.',
  },
];

function formatHealthState(val: string | undefined) {
  switch (val) {
    case 'connected':
      return { label: 'Connected', ok: true };
    case 'unavailable':
      return { label: 'Unavailable', ok: false };
    case 'misconfigured':
      return { label: 'Misconfigured', ok: false };
    case 'not_configured':
      return { label: 'Not configured', ok: false };
    default:
      return { label: 'Checking', ok: true };
  }
}

export default function HomePage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [vinInput, setVinInput] = useState('');
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [hash]);

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then((res) => setHealth(res))
      .catch(() => setHealth(null));
    return () => controller.abort();
  }, []);

  function handleQuickLookup(e: FormEvent) {
    e.preventDefault();
    const trimmed = vinInput.trim().toUpperCase();
    if (!trimmed) return;
    navigate(`/verify?vin=${encodeURIComponent(trimmed)}`);
  }

  const dbState = formatHealthState(health?.database.status);
  const storageState = formatHealthState(health?.storage.status);

  return (
    <PublicLayout>
      <main>
        {/* Hero Split */}
        <section className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 lg:px-10 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left column: Proposition + Primary CTA + Quick VIN Lookup */}
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-xs font-medium tracking-wide text-accent">
                  Digital Vehicle Passport System
                </p>
                <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:leading-[1.1] text-balance">
                  Every vehicle has a story. Make its history verifiable.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-7 text-muted">
                  Bring reviewable maintenance, inspection, mileage, and ownership-status records into one traceable lifecycle dossier—backed by cryptographic integrity checks while keeping private owner details off-chain.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <Link
                    to="/verify"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent whitespace-nowrap shrink-0"
                  >
                    <Search size={16} aria-hidden="true" />
                    <span>Verify a vehicle</span>
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex min-h-11 items-center gap-1.5 px-2 py-2 text-sm font-medium text-ink transition-colors hover:text-accent whitespace-nowrap shrink-0"
                  >
                    <span>Create owner account</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Quick VIN Search Bar */}
              <div className="mt-10 border-t border-hairline pt-6">
                <form onSubmit={handleQuickLookup} className="flex flex-col gap-2.5 sm:flex-row">
                  <label htmlFor="hero-vin-input" className="sr-only">
                    17-character Vehicle Identification Number
                  </label>
                  <input
                    id="hero-vin-input"
                    type="text"
                    value={vinInput}
                    onChange={(e) => setVinInput(e.target.value.toUpperCase())}
                    maxLength={17}
                    minLength={17}
                    pattern="[A-HJ-NPR-Z0-9]{17}"
                    required
                    placeholder="Enter 17-character VIN (e.g. VF1AG7H1M5J028931)"
                    className="min-h-11 min-w-0 flex-1 rounded-lg border border-hairline-strong bg-surface px-3.5 py-2.5 font-mono text-sm uppercase text-ink placeholder:normal-case placeholder:font-sans placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-sm font-medium text-white dark:text-slate-900 transition-colors duration-150 hover:bg-navy-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent whitespace-nowrap shrink-0"
                  >
                    <span>Check VIN</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </form>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>A valid-looking VIN does not prove vehicle identity or legal ownership.</span>
                  <button
                    type="button"
                    onClick={() => setVinInput('VF1AG7H1M5J028931')}
                    className="font-medium text-accent hover:underline whitespace-nowrap shrink-0"
                  >
                    Try sample VIN
                  </button>
                </div>
              </div>
            </div>

            {/* Right column: Full-height architectural automotive image with measured scrim */}
            <div className="lg:col-span-6">
              <div className="relative h-72 overflow-hidden rounded-xl border border-hairline bg-surface sm:h-96 lg:h-full lg:min-h-[460px]">
                <SafeImage
                  src={HERO_IMAGE}
                  alt="Electric grand tourer in a modern vehicle inspection bay"
                  fallbackTitle="Digital Vehicle Passport Inspection Studio"
                  className="h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono">
                    <span>VIN VF1AG7H1M5J028931</span>
                    <span aria-hidden="true">·</span>
                    <span>4 Verified Events</span>
                    <span aria-hidden="true">·</span>
                    <span>SHA-256 Anchored</span>
                  </div>
                  <p className="mt-1.5 font-display text-lg font-semibold text-white">
                    One vehicle. Traceable lifecycle history.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Architectural Provenance Strip directly below hero split */}
          <div className="mt-12 grid grid-cols-1 gap-6 border-t border-hairline pt-8 sm:grid-cols-2 lg:grid-cols-4">
            {LIFECYCLE_STEPS.map((step) => (
              <div key={step.index} className="flex flex-col">
                <span className="font-mono text-xs font-medium text-accent tabular-nums">
                  {step.index}
                </span>
                <h2 className="mt-2 font-display text-base font-semibold text-ink">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-muted">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* About & Architecture Showcase */}
        <section
          id="about-platform"
          aria-labelledby="about-heading"
          className="scroll-mt-16 border-t border-hairline bg-surface py-16 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-wide text-accent">
                Platform architecture
              </p>
              <h2
                id="about-heading"
                className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl text-balance"
              >
                Designed for privacy-preserving provenance
              </h2>
              <p className="mt-3 text-base leading-7 text-muted">
                Vehicle records are frequently scattered across disconnected paper receipts and siloed workshops. DVPS consolidates submissions into a single reviewable timeline without exposing private documents publicly.
              </p>
            </div>

            {/* Asymmetric Bento Capability Grid */}
            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Feature 1: Inspection Bay Visual + Lifecycle Tracking */}
              <article className="overflow-hidden rounded-xl border border-hairline bg-canvas lg:col-span-7 flex flex-col">
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-hairline">
                  <SafeImage
                    src={BAY_IMAGE}
                    alt="Technician reviewing alignment diagnostics in a service bay"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8">
                  <div className="flex items-center gap-2 text-xs font-medium text-accent">
                    <FileCheck2 size={15} aria-hidden="true" />
                    <span>Structured event review</span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-semibold text-ink">
                    Lifecycle event tracking with evidence verification
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Owners and approved workshops submit maintenance, odometer, inspection, and ownership-status events alongside invoices or diagnostic files. Authorized reviewers verify evidence and check odometer progression before records enter the public passport.
                  </p>
                  <div className="mt-5">
                    <Link
                      to="/how-it-works"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                    >
                      <span>Explore the review workflow</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>

              {/* Feature 2 & 3 stacked cleanly on right */}
              <div className="flex flex-col gap-6 lg:col-span-5">
                <article className="overflow-hidden rounded-xl border border-hairline bg-canvas">
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-hairline">
                    <SafeImage
                      src={VIN_IMAGE}
                      alt="Laser-etched aluminum chassis VIN identification plate"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-6">
                    <div className="flex items-center gap-2 text-xs font-medium text-accent">
                      <ShieldCheck size={15} aria-hidden="true" />
                      <span>Cryptographic integrity</span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                      Tamper-evident hash anchoring
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      Approved events are hashed with SHA-256 and anchored on-chain so later public lookups can confirm a record has not changed since approval.
                    </p>
                  </div>
                </article>

                <article className="flex-1 rounded-xl border border-hairline bg-canvas p-6">
                  <div className="flex items-center gap-2 text-xs font-medium text-accent">
                    <Lock size={15} aria-hidden="true" />
                    <span>Off-chain privacy boundary</span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                    Privacy-filtered public lookup
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted">
                    Prospective buyers can scan a passport QR code or search by VIN without an account. Owner identities, registration numbers, engine numbers, and uploaded invoices remain strictly private.
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* Live Service Health & Role Access Overview */}
        <section className="border-t border-hairline bg-canvas py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium tracking-wide text-accent">
                  Registry infrastructure
                </p>
                <h2 className="mt-1.5 font-display text-xl font-semibold text-ink">
                  Connected services & role workspaces
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Separate dedicated workspaces for vehicle owners, authorized service workshops, independent reviewers, and platform administrators.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
                <div className="rounded-lg border border-hairline bg-surface p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted">
                    <Server size={15} aria-hidden="true" />
                    <span>Backend API</span>
                  </div>
                  <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <CheckCircle2
                      size={15}
                      className={health ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}
                      aria-hidden="true"
                    />
                    <span>{health ? 'Connected' : 'Checking'}</span>
                  </p>
                </div>

                <div className="rounded-lg border border-hairline bg-surface p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted">
                    <Database size={15} aria-hidden="true" />
                    <span>PostgreSQL Registry</span>
                  </div>
                  <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <CheckCircle2
                      size={15}
                      className={dbState.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}
                      aria-hidden="true"
                    />
                    <span>{dbState.label}</span>
                  </p>
                </div>

                <div className="rounded-lg border border-hairline bg-surface p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted">
                    <HardDrive size={15} aria-hidden="true" />
                    <span>Evidence Storage</span>
                  </div>
                  <p className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <CheckCircle2
                      size={15}
                      className={storageState.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}
                      aria-hidden="true"
                    />
                    <span>{storageState.label}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="border-t border-hairline bg-surface py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col justify-between gap-8 rounded-xl bg-slate-900 p-8 text-white dark:border dark:border-hairline sm:p-10 lg:flex-row lg:items-center lg:p-12">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
                  Inspect a public vehicle passport before you decide
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
                  Search by 17-character VIN or open a passport QR link to examine approved lifecycle events and cryptographic verification status. No account required.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/verify"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-500 px-5 py-2.5 text-sm font-medium text-slate-950 transition-colors hover:bg-teal-400 whitespace-nowrap shrink-0"
                >
                  <Search size={16} aria-hidden="true" />
                  <span>Verify a vehicle</span>
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Create owner account
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicLayout>
  );
}
