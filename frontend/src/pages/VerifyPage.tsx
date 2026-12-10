import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, Search, ShieldCheck } from 'lucide-react';
import { PublicHeader, PublicFooter } from '../components/PublicLayout';
import { IntegrityStatusLabel, PageHeader } from '../components/ui';
import {
  extractErrorMessage,
  formatEventStatus,
  verifyByPassportToken,
  verifyByVin,
} from '../lib/api';
import { EVENT_TYPE_LABELS, INTEGRITY_STATUS_GUIDE, SAMPLE_PASSPORTS } from '../lib/demoData';
import type { PublicPassport } from '../types/dvp';

export function VerifyContent({ embedded = false }: { embedded?: boolean }) {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialVin = searchParams.get('vin') ?? '';
  const [vin, setVin] = useState(initialVin);
  const [tokenInput, setTokenInput] = useState('');
  const [passport, setPassport] = useState<PublicPassport | null>(null);
  const [loading, setLoading] = useState(Boolean(token || initialVin));
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError(null);
    verifyByPassportToken(token)
      .then((res) => {
        if (active) setPassport(res);
      })
      .catch((err) => {
        if (active) {
          setPassport(null);
          setError(extractErrorMessage(err, 'Unable to load this public passport.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (token || !initialVin) return;
    let active = true;
    const normalized = initialVin.trim().toUpperCase();
    setVin(normalized);
    setLoading(true);
    setError(null);
    verifyByVin(normalized)
      .then((res) => {
        if (active) setPassport(res);
      })
      .catch((err) => {
        if (active) {
          setPassport(null);
          setError(extractErrorMessage(err, 'Unable to verify this VIN.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialVin, token]);

  async function handleVinSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setPassport(null);
    try {
      const res = await verifyByVin(vin);
      setPassport(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'No public vehicle passport found for this VIN.'));
    } finally {
      setLoading(false);
    }
  }

  function handleTokenSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (trimmed) {
      navigate(`/verify/${encodeURIComponent(trimmed)}`);
    }
  }

  async function loadSample(sampleVin: string) {
    setVin(sampleVin);
    setLoading(true);
    setError(null);
    try {
      const res = await verifyByVin(sampleVin);
      setPassport(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load sample passport.'));
    } finally {
      setLoading(false);
    }
  }

  async function copyShareUrl() {
    if (!passport) return;
    const url = `${window.location.origin}/verify/${encodeURIComponent(passport.passportToken)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className={embedded ? '' : 'mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-10'}>
      <PageHeader
        eyebrow="Public verification"
        title="Verify a vehicle passport"
        description="Search by 17-character VIN or open a passport QR token to inspect approved lifecycle records and cryptographic integrity."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Lookup Panel */}
        <section className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-5 h-fit">
          <h2 className="font-display text-base font-semibold text-ink">Passport lookup</h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Search public records by VIN. A valid-looking VIN does not prove vehicle authenticity or ownership.
          </p>

          <form onSubmit={handleVinSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="verify-vin" className="block text-sm font-medium text-ink">
                Vehicle identification number (VIN)
              </label>
              <input
                id="verify-vin"
                type="text"
                value={vin}
                onChange={(e) => setVin(e.target.value.toUpperCase())}
                maxLength={17}
                minLength={17}
                pattern="[A-HJ-NPR-Z0-9]{17}"
                placeholder="17-character VIN"
                required
                className="mt-2 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 font-mono text-sm uppercase text-ink placeholder:normal-case placeholder:font-sans placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              <Search size={16} aria-hidden="true" />
              <span>{loading ? 'Looking up…' : 'Find passport'}</span>
            </button>
          </form>

          {/* Sample VIN quick selectors */}
          <div className="mt-5 border-t border-hairline pt-4">
            <p className="text-xs font-medium text-muted">Quick sample passports</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {SAMPLE_PASSPORTS.map((sample) => (
                <button
                  key={sample.vin}
                  type="button"
                  onClick={() => void loadSample(sample.vin)}
                  className="rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent whitespace-nowrap"
                >
                  {sample.modelYear} {sample.make} {sample.model}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleTokenSubmit} className="mt-6 border-t border-hairline pt-5">
            <label htmlFor="verify-token" className="block text-sm font-medium text-ink">
              Public passport token
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="verify-token"
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste passport token"
                required
                className="min-w-0 flex-1 rounded-lg border border-hairline-strong bg-canvas px-3 py-2 font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg border border-hairline-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-subtle whitespace-nowrap shrink-0"
              >
                Open
              </button>
            </div>
          </form>
        </section>

        {/* Results Panel */}
        <div className="lg:col-span-7">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          {!passport && !loading && !error && (
            <div className="rounded-xl border border-dashed border-hairline-strong bg-surface p-10 text-center">
              <ShieldCheck size={28} className="mx-auto text-accent" aria-hidden="true" />
              <h2 className="mt-4 font-display text-base font-semibold text-ink">
                Enter a VIN or choose a sample vehicle
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-muted">
                The public passport displays approved lifecycle events, odometer progression, and SHA-256 blockchain integrity checks without revealing owner identity or private documents.
              </p>
            </div>
          )}

          {passport && (
            <section className="rounded-xl border border-hairline bg-surface p-6 sm:p-8">
              {/* Passport Header + QR */}
              <div className="flex flex-col gap-6 border-b border-hairline pb-6 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-accent">Public vehicle dossier</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                    {passport.modelYear ? `${passport.modelYear} ` : ''}
                    {passport.make} {passport.model}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted font-mono">
                    <span>VIN {passport.vin}</span>
                    <span aria-hidden="true">·</span>
                    <span>Status: {passport.status}</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-lg border border-hairline bg-canvas p-3 shrink-0">
                  <div className="rounded bg-white p-1.5">
                    <QRCodeSVG
                      value={`${window.location.origin}/verify/${encodeURIComponent(passport.passportToken)}`}
                      size={76}
                      level="M"
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                      title={`QR code for ${passport.vin}`}
                    />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-medium text-ink">Shareable passport</p>
                    <button
                      type="button"
                      onClick={() => void copyShareUrl()}
                      className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                    >
                      {copied ? (
                        <>
                          <Check size={13} aria-hidden="true" />
                          <span>Link copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} aria-hidden="true" />
                          <span>Copy link</span>
                        </>
                      )}
                    </button>
                    <Link
                      to={`/verify/${encodeURIComponent(passport.passportToken)}`}
                      className="mt-1 flex items-center gap-1 text-xs text-muted hover:text-ink"
                    >
                      <span>Direct link</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>

              {/* Spec Summary */}
              <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-muted">Body type</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {passport.bodyType || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Exterior color</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {passport.color || 'Not provided'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Passport status</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">{passport.status}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Record created</dt>
                  <dd className="mt-1 text-sm font-medium text-ink tabular-nums">
                    {new Date(passport.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>

              <p className="mt-5 border-t border-hairline pt-4 text-xs text-muted">
                Registration plates, engine serial numbers, uploaded invoices, and owner identities are excluded from this public dossier.
              </p>

              {/* Approved Lifecycle Timeline */}
              <div className="mt-7 border-t border-hairline pt-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-semibold text-ink">
                    Approved lifecycle events
                  </h3>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {passport.events.length} record{passport.events.length === 1 ? '' : 's'}
                  </span>
                </div>

                {passport.events.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">
                    No approved events are currently published for this vehicle.
                  </p>
                ) : (
                  <ol className="mt-4 divide-y divide-hairline border-y border-hairline">
                    {passport.events.map((evt) => (
                      <li key={evt.id} className="py-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-sm font-semibold text-ink">
                              {EVENT_TYPE_LABELS[evt.eventType] ?? evt.eventType.replaceAll('_', ' ')}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                              <span>{new Date(evt.eventDate).toLocaleDateString()}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatEventStatus(evt.status)}</span>
                              {evt.mileageKm !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">
                                    {evt.mileageKm.toLocaleString()} km
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <IntegrityStatusLabel status={evt.integrityStatus} />
                        </div>

                        {evt.summary && (
                          <p className="mt-2 text-sm leading-6 text-muted">{evt.summary}</p>
                        )}

                        {evt.canonicalHash && (
                          <div className="mt-2.5 space-y-1 font-mono text-[11px] text-muted">
                            <p className="break-all">SHA-256: {evt.canonicalHash}</p>
                            {evt.transactionHash && (
                              <p className="break-all">
                                Tx: {evt.transactionHash}
                                {evt.blockNumber ? ` · Block #${evt.blockNumber.toLocaleString()}` : ''}
                              </p>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Integrity Guide */}
              <div className="mt-8 border-t border-hairline pt-6">
                <h3 className="font-display text-sm font-semibold text-ink">
                  Integrity status reference
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {INTEGRITY_STATUS_GUIDE.map((item) => (
                    <div
                      key={item.status}
                      className="rounded-lg border border-hairline bg-canvas p-3"
                    >
                      <IntegrityStatusLabel status={item.status} />
                      <p className="mt-1.5 text-xs leading-5 text-muted">{item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <PublicHeader />
      <main className="flex-1">
        <VerifyContent />
      </main>
      <PublicFooter />
    </div>
  );
}
