import { ArrowRight, Check, Database, Fingerprint, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PublicSiteFooter, PublicSiteHeader } from '../components/landing/PublicLandingPage'
import { ButtonLink } from '../components/shared/ButtonLink'
import { SurfaceCard } from '../components/shared/SurfaceCard'

const steps = [
  {
    title: 'Register a vehicle by VIN',
    description:
      'An owner creates an account and registers a vehicle using its vehicle identification number to establish a unique digital passport.',
  },
  {
    title: 'Submit lifecycle records',
    description:
      'Owners and approved contributors submit maintenance, mileage, inspection, or ownership-status events with private supporting evidence.',
  },
  {
    title: 'Review the submitted evidence',
    description:
      'An authorized reviewer checks the event and evidence, considers mileage history, and records an approval or a rejection reason.',
  },
  {
    title: 'Anchor approved record integrity',
    description:
      'The backend can hash an approved record and anchor that hash with a minimal reference. Personal information and evidence stay off-chain.',
  },
  {
    title: 'Verify the public passport',
    description:
      'Anyone can look up the privacy-filtered vehicle history by VIN or public passport link and see the integrity status of approved events.',
  },
]

const privateRecords = [
  'Owner identity and contact information',
  'Registration and engine numbers',
  'Uploaded invoices, reports, and photographs',
  'Internal reviewer notes and rejection reasons',
]

const anchoredRecords = [
  'Cryptographic hash of an approved event',
  'Minimal non-personal event reference',
  'Anchor and confirmation details when available',
]

export function HowItWorksPage() {
  return (
    <div className="public-site min-h-screen">
      <PublicSiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col gap-gutter-xl px-gutter-md py-section lg:px-gutter-xl">
        <header className="max-w-3xl">
          <p className="font-label text-label-sm uppercase tracking-wide text-accent-dark">
            A traceable vehicle history
          </p>
          <h1 className="mt-2 font-headline text-headline-lg text-primary sm:text-display-lg-mobile">
            How the Digital Vehicle Passport works
          </h1>
          <p className="mt-4 font-body text-body-lg leading-7 text-on-surface-muted">
            DVPS combines private vehicle record management with cryptographic
            blockchain anchoring to make approved lifecycle events traceable and
            tamper-evident.
          </p>
        </header>

        <section aria-label="Digital vehicle passport process" className="grid gap-gutter-md">
          {steps.map((step, index) => (
            <SurfaceCard
              className="flex flex-col gap-gutter-md sm:flex-row sm:items-start"
              key={step.title}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-mono text-mono-md text-on-primary">
                {index + 1}
              </span>
              <div>
                <h2 className="font-title text-title-lg text-primary">{step.title}</h2>
                <p className="mt-2 font-body text-body-md leading-6 text-on-surface-muted">
                  {step.description}
                </p>
              </div>
            </SurfaceCard>
          ))}
        </section>

        <aside className="flex gap-3 rounded-lg border border-info bg-info-soft p-5 text-on-info-soft">
          <ShieldCheck aria-hidden="true" className="mt-0.5 shrink-0" size={21} />
          <div>
            <h2 className="font-title text-title-md">
              What an integrity match proves
            </h2>
            <p className="mt-2 font-body text-body-md leading-6">
              A match indicates the record has not changed from its anchored
              version. It does not independently prove that the original
              information was factually true, verify ownership, or make DVPS an
              official government vehicle registry.
            </p>
          </div>
        </aside>

        <section aria-label="Where vehicle passport data is stored" className="grid gap-gutter-md md:grid-cols-2">
          <SurfaceCard>
            <div className="flex items-center gap-2 text-primary">
              <LockKeyhole aria-hidden="true" size={19} />
              <h2 className="font-title text-title-md">Private registry</h2>
            </div>
            <p className="mt-2 font-body text-body-sm leading-5 text-on-surface-muted">
              These details remain in protected application storage and are not
              included in public verification.
            </p>
            <ul className="mt-4 space-y-3">
              {privateRecords.map((record) => (
                <li className="flex items-start gap-2 text-body-sm text-on-surface" key={record}>
                  <Check aria-hidden="true" className="mt-0.5 shrink-0 text-success" size={16} />
                  {record}
                </li>
              ))}
            </ul>
          </SurfaceCard>
          <SurfaceCard>
            <div className="flex items-center gap-2 text-accent-dark">
              <Database aria-hidden="true" size={19} />
              <h2 className="font-title text-title-md">Blockchain integrity proof</h2>
            </div>
            <p className="mt-2 font-body text-body-sm leading-5 text-on-surface-muted">
              Only a cryptographic proof and minimal reference are anchored; the
              complete event and supporting documents remain off-chain.
            </p>
            <ul className="mt-4 space-y-3">
              {anchoredRecords.map((record) => (
                <li className="flex items-start gap-2 text-body-sm text-on-surface" key={record}>
                  <Fingerprint aria-hidden="true" className="mt-0.5 shrink-0 text-accent-dark" size={16} />
                  {record}
                </li>
              ))}
            </ul>
          </SurfaceCard>
        </section>

        <section className="flex flex-col items-start justify-between gap-gutter-md rounded-lg border border-border bg-surface p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-title text-title-lg text-primary">
              Explore a public vehicle passport
            </h2>
            <p className="mt-1 font-body text-body-md text-on-surface-muted">
              No account is needed to verify a vehicle by VIN.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/verify">
              Verify a vehicle
              <ArrowRight aria-hidden="true" size={17} />
            </ButtonLink>
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-border-strong px-4 py-2 font-label text-label-lg text-on-surface transition-colors hover:bg-surface-subtle"
              to="/register"
            >
              Create an account
            </Link>
          </div>
        </section>
      </main>
      <PublicSiteFooter />
    </div>
  )
}
