import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info, Lock, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';

const PROCESS_STEPS = [
  {
    number: '01',
    title: 'Register a vehicle by VIN',
    description:
      'An owner creates an account and registers a vehicle using its 17-character vehicle identification number to establish a unique digital passport.',
  },
  {
    number: '02',
    title: 'Submit lifecycle records',
    description:
      'Owners and approved contributors submit maintenance, mileage, inspection, or ownership-status events alongside private supporting invoices and photographs.',
  },
  {
    number: '03',
    title: 'Review the submitted evidence',
    description:
      'An authorized reviewer inspects the event and supporting files, evaluates odometer progression, and records an approval or an explicit rejection reason.',
  },
  {
    number: '04',
    title: 'Anchor approved record integrity',
    description:
      'The backend hashes the approved record canonically with SHA-256 and anchors that digest on-chain. Personal details and evidence files remain off-chain.',
  },
  {
    number: '05',
    title: 'Verify the public passport',
    description:
      'Anyone can look up the privacy-filtered vehicle history by VIN or passport QR link and inspect the cryptographic integrity status of each approved event.',
  },
];

const PRIVATE_ITEMS = [
  'Owner identity, email, and contact information',
  'Registration plates and engine serial numbers',
  'Uploaded invoices, diagnostic PDFs, and photographs',
  'Internal reviewer notes and rejection reasons',
];

const CHAIN_ITEMS = [
  'Canonical SHA-256 cryptographic hash of an approved event',
  'Minimal non-personal event reference identifier',
  'Blockchain transaction hash and block confirmation number',
];

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
        <header className="max-w-3xl border-b border-hairline pb-8">
          <p className="text-xs font-medium tracking-wide text-accent">
            Traceable vehicle history
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl text-balance">
            How the Digital Vehicle Passport works
          </h1>
          <p className="mt-4 text-base leading-7 text-muted">
            DVPS separates private record management from public cryptographic integrity verification—allowing vehicle histories to remain auditable without exposing owner data.
          </p>
        </header>

        {/* 5-step editorial workflow */}
        <section aria-label="Passport workflow steps" className="mt-10 divide-y divide-hairline border-b border-hairline">
          {PROCESS_STEPS.map((step) => (
            <div
              key={step.number}
              className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-[80px_1fr] sm:items-baseline"
            >
              <span className="font-mono text-sm font-medium text-accent tabular-nums">
                {step.number}.
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-muted">{step.description}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Honest epistemic callout (all-around hairline border, no thick left bar) */}
        <aside className="mt-10 flex items-start gap-3.5 rounded-xl border border-hairline bg-subtle p-6">
          <Info size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              What an integrity match proves
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              A cryptographic match confirms that a record has not changed since its anchored version. It does not independently prove that the original submitted information was factually true, establish legal ownership, or replace an official government vehicle registry.
            </p>
          </div>
        </aside>

        {/* Private Registry vs On-Chain Proof */}
        <section aria-label="Data storage boundary" className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center gap-2 text-ink">
              <Lock size={18} className="text-accent" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">Private registry</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted">
              Stored in protected application storage and excluded from all public VIN or QR lookups.
            </p>
            <ul className="mt-5 space-y-3 border-t border-hairline pt-4">
              {PRIVATE_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                  <CheckCircle2
                    size={16}
                    className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center gap-2 text-ink">
              <ShieldCheck size={18} className="text-accent" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">Blockchain integrity proof</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted">
              Only a cryptographic digest and minimal reference are anchored; complete documents stay off-chain.
            </p>
            <ul className="mt-5 space-y-3 border-t border-hairline pt-4">
              {CHAIN_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-ink">
                  <ShieldCheck
                    size={16}
                    className="mt-0.5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Bottom action */}
        <section className="mt-10 flex flex-col items-start justify-between gap-5 rounded-xl border border-hairline bg-surface p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">
              Explore a public vehicle passport
            </h2>
            <p className="mt-1 text-sm text-muted">
              No account is required to inspect approved lifecycle records by VIN.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/verify"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <span>Verify a vehicle</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center rounded-lg border border-hairline-strong px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-subtle whitespace-nowrap shrink-0"
            >
              Create account
            </Link>
          </div>
        </section>
      </main>
    </PublicLayout>
  );
}
