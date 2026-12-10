import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  Check,
  Copy,
  Download,
  FilePlus2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { EmptyState, EventStatusLabel, PageHeader } from '../components/ui';
import {
  anchorEvent,
  extractErrorMessage,
  fetchVehicleById,
  fetchVehicleEvents,
  fetchVehicles,
  formatFileSize,
  getEvidenceDownloadUrl,
  registerVehicle,
} from '../lib/api';
import { EVENT_TYPE_LABELS } from '../lib/demoData';
import type { LifecycleEvent, Vehicle } from '../types/dvp';

export function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchVehicles()
      .then((res) => {
        if (active) {
          setVehicles(res.vehicles);
          setNextCursor(res.nextCursor);
        }
      })
      .catch((err) => active && setError(extractErrorMessage(err, 'Unable to load vehicles.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function handleLoadMore() {
    if (!nextCursor) return;
    setLoadingMore(true);
    setError(null);
    try {
      const res = await fetchVehicles({ cursor: nextCursor });
      setVehicles((prev) => [...prev, ...res.vehicles]);
      setNextCursor(res.nextCursor);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load more vehicles.'));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Owner workspace"
        title="Vehicle passports"
        description="Registered vehicles associated with your account."
        actions={
          <Link
            to="/vehicles/new"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
          >
            <Car size={16} aria-hidden="true" />
            <span>Register a vehicle</span>
          </Link>
        }
      />

      {error && (
        <p role="alert" className="mb-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-muted">Loading vehicles…</p>
      ) : vehicles.length === 0 ? (
        <EmptyState
          icon={<Car size={20} aria-hidden="true" />}
          title="No vehicles registered yet"
          description="Register a vehicle by its 17-character VIN to start its private passport profile."
          action={
            <Link
              to="/vehicles/new"
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Register a vehicle
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {vehicles.map((v) => (
              <Link
                key={v.id}
                to={`/vehicles/${v.id}`}
                className="group rounded-xl border border-hairline bg-surface p-5 transition-colors hover:border-accent"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-ink group-hover:text-accent">
                    {v.modelYear ? `${v.modelYear} ` : ''}
                    {v.make} {v.model}
                  </h2>
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {v.status}
                  </span>
                </div>
                <p className="mt-2 font-mono text-xs tracking-wider text-muted">{v.vin}</p>
                <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3 text-xs text-muted tabular-nums">
                  <span>Added {new Date(v.createdAt).toLocaleDateString()}</span>
                  <span className="font-medium text-accent">Open dossier →</span>
                </div>
              </Link>
            ))}
          </div>

          {nextCursor && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void handleLoadMore()}
              className="mt-5 rounded-lg border border-hairline-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-subtle disabled:opacity-60"
            >
              {loadingMore ? 'Loading…' : 'Load more'}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function NewVehiclePage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const maxYear = new Date().getFullYear() + 1;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const fd = new FormData(e.currentTarget);
    const str = (name: string) => {
      const val = fd.get(name);
      return typeof val === 'string' ? val.trim() : '';
    };
    const yearRaw = str('modelYear');

    try {
      const created = await registerVehicle({
        vin: str('vin').toUpperCase(),
        make: str('make'),
        model: str('model'),
        ...(yearRaw ? { modelYear: Number(yearRaw) } : {}),
        ...(str('bodyType') ? { bodyType: str('bodyType') } : {}),
        ...(str('color') ? { color: str('color') } : {}),
        ...(str('registrationNumber') ? { registrationNumber: str('registrationNumber') } : {}),
        ...(str('engineNumber') ? { engineNumber: str('engineNumber') } : {}),
      });
      navigate(`/vehicles/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to register this vehicle.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Owner workspace"
        title="Register a vehicle"
        description="Create a digital passport profile using the 17-character VIN and vehicle details."
        actions={
          <Link
            to="/vehicles"
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline-strong px-3.5 py-2 text-sm font-medium text-ink hover:bg-subtle"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to vehicles</span>
          </Link>
        }
      />

      <section className="max-w-3xl rounded-xl border border-hairline bg-surface p-6 sm:p-8">
        <h2 className="font-display text-base font-semibold text-ink">Vehicle specifications</h2>
        <p className="mt-1 text-sm text-muted">
          A valid-looking VIN does not independently prove identity, authenticity, or legal ownership.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="veh-vin" className="block text-sm font-medium text-ink">
              Vehicle identification number (VIN)
            </label>
            <input
              id="veh-vin"
              name="vin"
              type="text"
              required
              minLength={17}
              maxLength={17}
              pattern="[A-HJ-NPR-Z0-9a-hj-npr-z]{17}"
              placeholder="17-character VIN"
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 font-mono text-sm uppercase text-ink placeholder:normal-case placeholder:font-sans placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            <p className="mt-1 text-xs text-muted">
              Enter 17 characters. Letters I, O, and Q are not used in standard VINs.
            </p>
          </div>

          <div>
            <label htmlFor="veh-make" className="block text-sm font-medium text-ink">
              Make
            </label>
            <input
              id="veh-make"
              name="make"
              type="text"
              required
              maxLength={100}
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div>
            <label htmlFor="veh-model" className="block text-sm font-medium text-ink">
              Model
            </label>
            <input
              id="veh-model"
              name="model"
              type="text"
              required
              maxLength={100}
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div>
            <label htmlFor="veh-year" className="block text-sm font-medium text-ink">
              Model year (optional)
            </label>
            <input
              id="veh-year"
              name="modelYear"
              type="number"
              min={1886}
              max={maxYear}
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div>
            <label htmlFor="veh-body" className="block text-sm font-medium text-ink">
              Body type (optional)
            </label>
            <input
              id="veh-body"
              name="bodyType"
              type="text"
              maxLength={80}
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="veh-color" className="block text-sm font-medium text-ink">
              Exterior color (optional)
            </label>
            <input
              id="veh-color"
              name="color"
              type="text"
              maxLength={80}
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {/* Private details separator */}
          <div className="border-t border-hairline pt-5 sm:col-span-2">
            <h3 className="font-display text-sm font-semibold text-ink">Private registry details</h3>
            <p className="mt-1 text-xs text-muted">
              Registration and engine numbers are visible only to authorized account holders, never in public VIN or QR lookups.
            </p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="veh-reg" className="block text-sm font-medium text-ink">
                  Registration number (optional)
                </label>
                <input
                  id="veh-reg"
                  name="registrationNumber"
                  type="text"
                  maxLength={80}
                  className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="veh-engine" className="block text-sm font-medium text-ink">
                  Engine number (optional)
                </label>
                <input
                  id="veh-engine"
                  name="engineNumber"
                  type="text"
                  maxLength={100}
                  className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>
          </div>

          {error && (
            <p role="alert" className="sm:col-span-2 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting ? 'Registering…' : 'Create vehicle passport'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function VehicleDetailPage() {
  const { vehicleId } = useParams();
  const { user } = useAuth();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [events, setEvents] = useState<LifecycleEvent[]>([]);
  const [loadingVehicle, setLoadingVehicle] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [anchoringId, setAnchoringId] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicleId) return;
    let active = true;
    fetchVehicleById(vehicleId)
      .then((res) => active && setVehicle(res))
      .catch((err) => active && setVehicleError(extractErrorMessage(err, 'Unable to load vehicle.')))
      .finally(() => active && setLoadingVehicle(false));

    fetchVehicleEvents(vehicleId)
      .then((res) => active && setEvents(res))
      .catch((err) => active && setEventsError(extractErrorMessage(err, 'Unable to load events.')))
      .finally(() => active && setLoadingEvents(false));

    return () => {
      active = false;
    };
  }, [vehicleId]);

  async function copyLink() {
    if (!vehicle) return;
    const url = `${window.location.origin}/verify/${vehicle.passportToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleAnchor(eventId: string) {
    setEventsError(null);
    setAnchoringId(eventId);
    try {
      const updated = await anchorEvent(eventId);
      setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
    } catch (err) {
      setEventsError(extractErrorMessage(err, 'Unable to anchor this event.'));
    } finally {
      setAnchoringId(null);
    }
  }

  const canAnchor = Boolean(user?.roles.some((r) => r === 'ADMIN' || r === 'REVIEWER'));

  return (
    <div>
      <PageHeader
        eyebrow="Vehicle passport"
        title={vehicle ? `${vehicle.modelYear ?? ''} ${vehicle.make} ${vehicle.model}`.trim() : 'Passport details'}
        description="Private vehicle specifications, ownership records, and shareable public verification link."
        actions={
          vehicle ? (
            <>
              <Link
                to={`/vehicles/${vehicle.id}/events/new`}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover whitespace-nowrap"
              >
                <FilePlus2 size={16} aria-hidden="true" />
                <span>Submit event</span>
              </Link>
              <Link
                to="/vehicles"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-hairline-strong px-3.5 py-2 text-sm font-medium text-ink hover:bg-subtle whitespace-nowrap"
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Back</span>
              </Link>
            </>
          ) : undefined
        }
      />

      {loadingVehicle ? (
        <p className="text-sm text-muted">Loading vehicle passport…</p>
      ) : vehicleError || !vehicle ? (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {vehicleError ?? 'Vehicle data is unavailable.'}
        </p>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          {/* Left Main Dossier */}
          <section className="rounded-xl border border-hairline bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-5">
              <p className="font-mono text-sm font-medium tracking-wider text-accent">
                VIN {vehicle.vin}
              </p>
              <p className="text-xs font-medium text-muted">
                {vehicle.modelYear ?? 'Year not provided'} · {vehicle.status}
              </p>
            </div>

            <dl className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3">
              {[
                { label: 'Make', val: vehicle.make },
                { label: 'Model', val: vehicle.model },
                { label: 'Body type', val: vehicle.bodyType },
                { label: 'Color', val: vehicle.color },
                { label: 'Registration number', val: vehicle.registrationNumber, mono: true },
                { label: 'Engine number', val: vehicle.engineNumber, mono: true },
                {
                  label: 'Registered',
                  val: new Date(vehicle.createdAt).toLocaleDateString(),
                  tabular: true,
                },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-muted">{item.label}</dt>
                  <dd
                    className={`mt-1 text-sm font-medium text-ink ${
                      item.mono ? 'font-mono' : ''
                    } ${item.tabular ? 'tabular-nums' : ''}`}
                  >
                    {item.val || 'Not provided'}
                  </dd>
                </div>
              ))}
            </dl>

            {/* Ownership Access */}
            <div className="mt-7 border-t border-hairline pt-6">
              <h2 className="font-display text-sm font-semibold text-ink">Ownership access</h2>
              <ul className="mt-2.5 space-y-1.5">
                {vehicle.owners
                  .filter((o) => o.status === 'ACTIVE' && !o.validTo)
                  .map((o) => (
                    <li
                      key={`${o.userId}-${o.validFrom}`}
                      className="text-sm text-muted tabular-nums"
                    >
                      {o.relationshipType.replaceAll('_', ' ')} · Active since{' '}
                      {new Date(o.validFrom).toLocaleDateString()}
                    </li>
                  ))}
              </ul>
            </div>

            {/* Lifecycle History */}
            <div className="mt-7 border-t border-hairline pt-6">
              <h2 className="font-display text-base font-semibold text-ink">
                Lifecycle history
              </h2>

              {loadingEvents ? (
                <p className="mt-3 text-sm text-muted">Loading vehicle events…</p>
              ) : eventsError ? (
                <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">
                  {eventsError}
                </p>
              ) : events.length === 0 ? (
                <p className="mt-3 text-sm text-muted">
                  No lifecycle events have been submitted yet.
                </p>
              ) : (
                <ol className="mt-4 divide-y divide-hairline border-y border-hairline">
                  {events.map((evt) => {
                    const hasSuperseding = events.some(
                      (other) =>
                        other.supersedesEventId === evt.id &&
                        [
                          'PENDING_REVIEW',
                          'APPROVED',
                          'ANCHOR_PENDING',
                          'ANCHORED',
                          'ANCHOR_FAILED',
                        ].includes(other.status)
                    );
                    const canCorrect =
                      ['APPROVED', 'ANCHOR_PENDING', 'ANCHORED', 'ANCHOR_FAILED'].includes(
                        evt.status
                      ) && !hasSuperseding;

                    return (
                      <li key={evt.id} className="py-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-semibold text-ink">
                              {EVENT_TYPE_LABELS[evt.eventType] ?? evt.eventType.replaceAll('_', ' ')}
                            </h3>
                            <p className="mt-1 text-xs text-muted tabular-nums">
                              {new Date(evt.eventDate).toLocaleDateString()} · Submitted by{' '}
                              {evt.submittedBy.fullName}
                              {evt.mileageKm !== null
                                ? ` · ${evt.mileageKm.toLocaleString()} km`
                                : ''}
                            </p>
                          </div>
                          <EventStatusLabel status={evt.status} />
                        </div>

                        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink">
                          {evt.description}
                        </p>

                        {evt.rejectionReason && (
                          <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">
                            Reviewer note: {evt.rejectionReason}
                          </p>
                        )}

                        {evt.anomalies.length > 0 && (
                          <p className="mt-2 flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <AlertTriangle size={14} aria-hidden="true" />
                            <span>
                              Mileage alert flagged for human review; this is not a fraud finding.
                            </span>
                          </p>
                        )}

                        {evt.canonicalHash && (
                          <p className="mt-2.5 break-all font-mono text-[11px] text-muted">
                            Canonical SHA-256: {evt.canonicalHash}
                          </p>
                        )}

                        {evt.blockchainAnchors[0] && (
                          <p className="mt-1 break-all font-mono text-[11px] text-muted">
                            Anchor {evt.blockchainAnchors[0].status.toLowerCase()}
                            {evt.blockchainAnchors[0].transactionHash
                              ? ` · tx ${evt.blockchainAnchors[0].transactionHash}`
                              : ''}
                            {evt.blockchainAnchors[0].blockNumber
                              ? ` · block #${evt.blockchainAnchors[0].blockNumber.toLocaleString()}`
                              : ''}
                          </p>
                        )}

                        {evt.evidenceFiles.length > 0 && (
                          <ul className="mt-3 flex flex-wrap gap-3">
                            {evt.evidenceFiles.map((file) => (
                              <li key={file.id}>
                                <a
                                  href={getEvidenceDownloadUrl(evt.id, file.id)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                                >
                                  <Download size={13} aria-hidden="true" />
                                  <span>
                                    {file.originalFileName} ({formatFileSize(file.sizeBytes)})
                                  </span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-4">
                          {canAnchor &&
                            (evt.status === 'APPROVED' || evt.status === 'ANCHOR_FAILED') && (
                              <button
                                type="button"
                                disabled={anchoringId !== null}
                                onClick={() => void handleAnchor(evt.id)}
                                className="inline-flex items-center gap-1.5 rounded-md border border-hairline-strong bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent disabled:opacity-50"
                              >
                                <RefreshCw size={13} aria-hidden="true" />
                                <span>
                                  {anchoringId === evt.id ? 'Anchoring…' : 'Anchor event'}
                                </span>
                              </button>
                            )}
                          {canCorrect && (
                            <Link
                              to={`/vehicles/${vehicle.id}/events/new?supersedesEventId=${encodeURIComponent(
                                evt.id
                              )}`}
                              className="text-xs font-medium text-accent hover:underline"
                            >
                              Submit a correction
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </section>

          {/* Right QR Sidebar */}
          <aside className="h-fit rounded-xl border border-hairline bg-surface p-6 text-center">
            <h2 className="font-display text-base font-semibold text-ink">
              Public passport link
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-muted">
              Scanning or opening this link displays only privacy-filtered vehicle details.
            </p>
            <div className="mx-auto mt-5 inline-block rounded-lg border border-hairline bg-white p-3">
              <QRCodeSVG
                value={`${window.location.origin}/verify/${vehicle.passportToken}`}
                size={180}
                bgColor="#ffffff"
                fgColor="#0f172a"
                title={`QR code for ${vehicle.vin}`}
              />
            </div>

            <button
              type="button"
              onClick={() => void copyLink()}
              className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-hairline-strong bg-canvas px-4 py-2 text-xs font-medium text-ink hover:bg-subtle"
            >
              {copied ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>Passport link copied</span>
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  <span>Copy passport link</span>
                </>
              )}
            </button>

            <Link
              to={`/verify/${vehicle.passportToken}`}
              className="mt-3 block text-xs font-medium text-accent hover:underline"
            >
              Open public passport →
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
