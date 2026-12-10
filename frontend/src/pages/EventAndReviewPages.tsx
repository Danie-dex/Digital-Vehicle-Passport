import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { EmptyState, EventStatusLabel, PageHeader } from '../components/ui';
import {
  anchorEvent,
  extractErrorMessage,
  fetchAnchorableEvents,
  fetchMileageAnomalies,
  fetchMyContributorApplication,
  fetchReviewHistory,
  fetchReviewQueue,
  fetchVehicleById,
  formatFileSize,
  getEvidenceDownloadUrl,
  resolveMileageAnomaly,
  reviewEvent,
  submitContributorApplication,
  submitLifecycleEvent,
} from '../lib/api';
import { CONTRIBUTOR_TYPE_LABELS, EVENT_TYPES, EVENT_TYPE_LABELS } from '../lib/demoData';
import type {
  ContributorApplication,
  EventType,
  LifecycleEvent,
  MileageAnomaly,
  Vehicle,
} from '../types/dvp';

export function NewEventPage() {
  const { vehicleId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const supersedesEventId = searchParams.get('supersedesEventId') ?? undefined;
  const isOwnerOrAdmin = Boolean(user?.roles.some((r) => r === 'OWNER' || r === 'ADMIN'));
  const isContribOnly = Boolean(user?.roles.includes('CONTRIBUTOR') && !isOwnerOrAdmin);

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [vin, setVin] = useState('');
  const [eventType, setEventType] = useState<EventType>('MAINTENANCE');
  const [permittedTypes, setPermittedTypes] = useState<EventType[]>(EVENT_TYPES);
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [mileageKm, setMileageKm] = useState('');
  const [locationText, setLocationText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isContribOnly) return;
    let active = true;
    fetchMyContributorApplication()
      .then((app) => {
        if (!active) return;
        const allowed =
          app?.applicationStatus === 'APPROVED' ? app.eventPermissions : [];
        setPermittedTypes(allowed);
        if (allowed.length > 0) setEventType(allowed[0]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isContribOnly]);

  useEffect(() => {
    if (!vehicleId) return;
    let active = true;
    fetchVehicleById(vehicleId)
      .then((v) => {
        if (active) {
          setVehicle(v);
          setVin(v.vin);
        }
      })
      .catch((err) => active && setError(extractErrorMessage(err, 'Unable to load vehicle.')));
    return () => {
      active = false;
    };
  }, [vehicleId]);

  function handleFileChange(fileList: FileList | null) {
    const selected = Array.from(fileList ?? []);
    if (selected.length > 5) {
      setError('Attach no more than five evidence files.');
      setFiles([]);
      return;
    }
    if (selected.some((f) => f.size > 10 * 1024 * 1024)) {
      setError('Each evidence file must be 10 MB or smaller.');
      setFiles([]);
      return;
    }
    setError(null);
    setFiles(selected);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!vehicleId && vin.trim().length !== 17) {
      setError('Enter a valid 17-character vehicle VIN.');
      return;
    }
    if (files.length === 0) {
      setError('Attach at least one supporting evidence file.');
      return;
    }
    setSubmitting(true);
    try {
      await submitLifecycleEvent({
        ...(vehicleId ? { vehicleId } : { vin: vin.trim().toUpperCase() }),
        event: {
          eventType,
          eventDate,
          description: description.trim(),
          ...(mileageKm ? { mileageKm: Number(mileageKm) } : {}),
          ...(locationText.trim() ? { locationText: locationText.trim() } : {}),
          ...(supersedesEventId ? { supersedesEventId } : {}),
        },
        evidence: files,
      });
      navigate(vehicleId ? `/vehicles/${vehicleId}` : '/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to submit this lifecycle event.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Lifecycle submission"
        title={supersedesEventId ? 'Submit a record correction' : 'Submit lifecycle event'}
        description={
          vehicle
            ? `Submitting record for ${vehicle.modelYear ?? ''} ${vehicle.make} ${vehicle.model} (${vehicle.vin}).`
            : 'Record a maintenance, inspection, mileage, or ownership event with supporting evidence.'
        }
        actions={
          <Link
            to={vehicleId ? `/vehicles/${vehicleId}` : '/dashboard'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline-strong px-3.5 py-2 text-sm font-medium text-ink hover:bg-subtle"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Cancel</span>
          </Link>
        }
      />

      <section className="max-w-3xl rounded-xl border border-hairline bg-surface p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="grid gap-5 sm:grid-cols-2">
          {!vehicleId && (
            <div className="sm:col-span-2">
              <label htmlFor="evt-vin" className="block text-sm font-medium text-ink">
                Vehicle identification number (VIN)
              </label>
              <input
                id="evt-vin"
                type="text"
                required
                minLength={17}
                maxLength={17}
                pattern="[A-HJ-NPR-Z0-9a-hj-npr-z]{17}"
                value={vin}
                onChange={(e) => setVin(e.target.value.toUpperCase())}
                placeholder="17-character VIN"
                className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 font-mono text-sm uppercase text-ink focus:border-accent focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="evt-type" className="block text-sm font-medium text-ink">
              Event category
            </label>
            <select
              id="evt-type"
              value={eventType}
              onChange={(e) => setEventType(e.target.value as EventType)}
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            >
              {permittedTypes.map((type) => (
                <option key={type} value={type}>
                  {EVENT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="evt-date" className="block text-sm font-medium text-ink">
              Event date
            </label>
            <input
              id="evt-date"
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="evt-mileage" className="block text-sm font-medium text-ink">
              Odometer reading in km (optional)
            </label>
            <input
              id="evt-mileage"
              type="number"
              min={0}
              value={mileageKm}
              onChange={(e) => setMileageKm(e.target.value)}
              placeholder="e.g. 28450"
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink tabular-nums focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="evt-location" className="block text-sm font-medium text-ink">
              Service location (optional)
            </label>
            <input
              id="evt-location"
              type="text"
              maxLength={160}
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              placeholder="Workshop or city"
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="evt-desc" className="block text-sm font-medium text-ink">
              Description of work or inspection
            </label>
            <textarea
              id="evt-desc"
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize performed work, parts replaced, or inspection findings."
              className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="evt-files" className="block text-sm font-medium text-ink">
              Supporting evidence files (PDF or images, max 5 files · 10 MB each)
            </label>
            <label
              htmlFor="evt-files"
              className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-hairline-strong bg-canvas px-4 py-6 text-center transition-colors hover:border-accent"
            >
              <Upload size={20} className="text-accent" aria-hidden="true" />
              <span className="mt-2 text-sm font-medium text-ink">
                Choose invoices, inspection reports, or photos
              </span>
              <span className="mt-1 text-xs text-muted">
                Stored privately for reviewer verification; never exposed publicly
              </span>
              <input
                id="evt-files"
                type="file"
                multiple
                onChange={(e) => handleFileChange(e.target.files)}
                className="sr-only"
              />
            </label>
            {files.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-muted">
                {files.map((f) => (
                  <li key={f.name}>
                    {f.name} ({formatFileSize(f.size)})
                  </li>
                ))}
              </ul>
            )}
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
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting ? 'Submitting…' : 'Submit for review'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function ContributorApplyPage() {
  const [app, setApp] = useState<ContributorApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [orgName, setOrgName] = useState('');
  const [contribType, setContribType] =
    useState<ContributorApplication['contributorType']>('WORKSHOP');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchMyContributorApplication()
      .then((res) => {
        if (active) {
          setApp(res);
          if (res) {
            setOrgName(res.organizationName);
            setContribType(res.contributorType);
          }
        }
      })
      .catch((err) => active && setError(extractErrorMessage(err, 'Unable to load status.')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const updated = await submitContributorApplication({
        organizationName: orgName.trim(),
        contributorType: contribType,
      });
      setApp(updated);
      setSuccess('Your contributor application has been submitted for administrator review.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to submit application.'));
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmitForm = !app || app.applicationStatus === 'REJECTED';

  return (
    <div>
      <PageHeader
        eyebrow="Contributor access"
        title="Apply as an authorized contributor"
        description="Workshops, inspection centers, and dealers can apply to submit lifecycle records for customer vehicles."
      />

      {loading ? (
        <p className="text-sm text-muted">Loading application status…</p>
      ) : (
        <div className="max-w-2xl space-y-6">
          {app && (
            <section className="rounded-xl border border-hairline bg-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-ink">
                  {app.organizationName}
                </h2>
                <span className="text-xs font-medium text-accent">
                  {app.applicationStatus}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {CONTRIBUTOR_TYPE_LABELS[app.contributorType]} · Applied{' '}
                {new Date(app.createdAt).toLocaleDateString()}
              </p>
              {app.eventPermissions.length > 0 && (
                <p className="mt-3 text-xs text-muted">
                  Permitted event types:{' '}
                  <span className="font-medium text-ink">
                    {app.eventPermissions.map((p) => EVENT_TYPE_LABELS[p]).join(', ')}
                  </span>
                </p>
              )}
              {app.rejectionReason && (
                <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">
                  Decline reason: {app.rejectionReason}
                </p>
              )}
            </section>
          )}

          {canSubmitForm ? (
            <section className="rounded-xl border border-hairline bg-surface p-6 sm:p-8">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="contrib-org" className="block text-sm font-medium text-ink">
                    Organization name
                  </label>
                  <input
                    id="contrib-org"
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. Nordic Precision Service Bay"
                    className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="contrib-type" className="block text-sm font-medium text-ink">
                    Organization category
                  </label>
                  <select
                    id="contrib-type"
                    value={contribType}
                    onChange={(e) =>
                      setContribType(e.target.value as ContributorApplication['contributorType'])
                    }
                    className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                  >
                    {Object.entries(CONTRIBUTOR_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {error && (
                  <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
                    {error}
                  </p>
                )}
                {success && (
                  <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
                    {success}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {submitting
                    ? 'Submitting…'
                    : app
                      ? 'Resubmit application'
                      : 'Submit application'}
                </button>
              </form>
            </section>
          ) : (
            <p className="rounded-xl border border-hairline bg-surface p-5 text-sm text-muted">
              {app?.applicationStatus === 'PENDING'
                ? 'Your application is awaiting administrator review.'
                : app?.applicationStatus === 'SUSPENDED'
                  ? 'Your contributor access is currently suspended. Contact an administrator for assistance.'
                  : 'Your contributor access is active for the event categories listed above.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function ReviewQueuePage() {
  const [pending, setPending] = useState<LifecycleEvent[]>([]);
  const [history, setHistory] = useState<LifecycleEvent[]>([]);
  const [anchorable, setAnchorable] = useState<LifecycleEvent[]>([]);
  const [anomalies, setAnomalies] = useState<MileageAnomaly[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [rejectionNotes, setRejectionNotes] = useState<Record<string, string>>({});
  const [anomalyNotes, setAnomalyNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadAll(search?: string, eventType?: string) {
    setLoading(true);
    setError(null);
    try {
      const [q, h, a, m] = await Promise.all([
        fetchReviewQueue({ search: search || undefined, eventType: eventType || undefined }),
        fetchReviewHistory({ search: search || undefined, eventType: eventType || undefined }),
        fetchAnchorableEvents(),
        fetchMileageAnomalies(),
      ]);
      setPending(q);
      setHistory(h);
      setAnchorable(a);
      setAnomalies(m);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load review queue.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll(searchTerm, eventTypeFilter);
  }, [searchTerm, eventTypeFilter]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setSearchTerm(searchInput);
  }

  async function handleReview(eventId: string, status: 'APPROVED' | 'REJECTED') {
    const reason = (rejectionNotes[eventId] ?? '').trim();
    if (status === 'REJECTED' && reason.length < 5) {
      setError('Enter a rejection reason of at least 5 characters.');
      return;
    }
    setError(null);
    setNotice(null);
    setBusyId(eventId);
    try {
      await reviewEvent(eventId, {
        status,
        ...(status === 'REJECTED' ? { rejectionReason: reason } : {}),
      });
      setNotice(
        status === 'APPROVED'
          ? 'Lifecycle event approved and queued for anchoring.'
          : 'Lifecycle event rejected with reviewer note.'
      );
      await loadAll(searchTerm, eventTypeFilter);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save review decision.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleAnchor(eventId: string) {
    setError(null);
    setNotice(null);
    setBusyId(eventId);
    try {
      await anchorEvent(eventId);
      setNotice('Event hash anchored on-chain.');
      await loadAll(searchTerm, eventTypeFilter);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to anchor this event.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleAnomaly(anomalyId: string, status: 'RESOLVED' | 'DISMISSED') {
    setError(null);
    setNotice(null);
    setBusyId(anomalyId);
    try {
      await resolveMileageAnomaly(anomalyId, {
        status,
        reviewNote: (anomalyNotes[anomalyId] ?? '').trim() || undefined,
      });
      setNotice(`Mileage alert marked as ${status.toLowerCase()}.`);
      await loadAll(searchTerm, eventTypeFilter);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update mileage alert.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Reviewer workbench"
        title="Submission review & anchoring queue"
        description="Inspect supporting evidence, approve or reject submissions, anchor approved hashes, and resolve mileage alerts."
      />

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{notice}</span>
        </p>
      )}

      {/* Search & Filter */}
      <form
        onSubmit={handleSearch}
        className="mb-6 grid gap-3 rounded-xl border border-hairline bg-surface p-4 md:grid-cols-[minmax(0,1fr)_220px_auto]"
      >
        <input
          type="text"
          aria-label="Search submissions"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search VIN, vehicle, applicant, or description"
          className="rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        />
        <select
          aria-label="Filter by event type"
          value={eventTypeFilter}
          onChange={(e) => setEventTypeFilter(e.target.value)}
          className="rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2 text-sm text-ink focus:border-accent focus:outline-none"
        >
          <option value="">All event types</option>
          {EVENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {EVENT_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-navy-hover"
        >
          <Search size={15} aria-hidden="true" />
          <span>Filter</span>
        </button>
      </form>

      {/* Pending Queue */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-ink">
          Pending submissions ({pending.length})
        </h2>

        {loading ? (
          <p className="text-sm text-muted">Loading review queue…</p>
        ) : pending.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck size={20} aria-hidden="true" />}
            title="No events awaiting review"
            description="New lifecycle event submissions with private evidence will appear here."
          />
        ) : (
          pending.map((evt) => (
            <article
              key={evt.id}
              className="rounded-xl border border-hairline bg-surface p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-ink">
                    {EVENT_TYPE_LABELS[evt.eventType] ?? evt.eventType} · {evt.vehicle.make}{' '}
                    {evt.vehicle.model}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-accent">{evt.vehicle.vin}</p>
                </div>
                <p className="text-xs text-muted tabular-nums">
                  Submitted {new Date(evt.submittedAt).toLocaleString()} by {evt.submittedBy.fullName}
                </p>
              </div>

              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-ink">
                {evt.description}
              </p>

              <p className="mt-2 text-xs text-muted tabular-nums">
                Event date: {new Date(evt.eventDate).toLocaleDateString()}
                {evt.mileageKm !== null ? ` · Odometer: ${evt.mileageKm.toLocaleString()} km` : ''}
                {evt.locationText ? ` · Location: ${evt.locationText}` : ''}
              </p>

              {evt.evidenceFiles.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-3">
                  {evt.evidenceFiles.map((file) => (
                    <li key={file.id}>
                      <a
                        href={getEvidenceDownloadUrl(evt.id, file.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-accent hover:border-accent"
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

              <div className="mt-5 border-t border-hairline pt-4">
                <label
                  htmlFor={`reject-${evt.id}`}
                  className="block text-xs font-medium text-ink"
                >
                  Rejection reason (required if rejecting)
                </label>
                <textarea
                  id={`reject-${evt.id}`}
                  rows={2}
                  maxLength={2000}
                  value={rejectionNotes[evt.id] ?? ''}
                  onChange={(e) =>
                    setRejectionNotes((prev) => ({ ...prev, [evt.id]: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />

                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void handleReview(evt.id, 'APPROVED')}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                  >
                    Approve submission
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void handleReview(evt.id, 'REJECTED')}
                    className="rounded-lg border border-hairline-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-subtle disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Ready for Anchoring */}
      <section className="mt-10">
        <h2 className="font-display text-base font-semibold text-ink">
          Approved events ready for blockchain anchoring
        </h2>
        {anchorable.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            No approved events are currently awaiting blockchain anchoring.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {anchorable.map((evt) => (
              <article
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hairline bg-surface p-4"
              >
                <div>
                  <p className="text-sm font-medium text-ink">
                    {EVENT_TYPE_LABELS[evt.eventType] ?? evt.eventType} · {evt.vehicle.make}{' '}
                    {evt.vehicle.model}
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted">
                    VIN {evt.vehicle.vin} · {new Date(evt.eventDate).toLocaleDateString()}
                  </p>
                  {evt.canonicalHash && (
                    <p className="mt-1.5 break-all font-mono text-[11px] text-muted">
                      SHA-256 {evt.canonicalHash}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleAnchor(evt.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2 text-xs font-medium text-ink hover:border-accent hover:text-accent disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  <span>
                    {busyId === evt.id
                      ? 'Anchoring…'
                      : evt.status === 'ANCHOR_FAILED'
                        ? 'Retry anchor'
                        : 'Anchor event'}
                  </span>
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Mileage Alerts */}
      <section className="mt-10">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
          <AlertTriangle size={17} className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>Open mileage alerts</span>
        </h2>
        {anomalies.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No open mileage alerts.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {anomalies.map((anom) => (
              <article
                key={anom.id}
                className="rounded-xl border border-hairline bg-surface p-5"
              >
                <p className="text-sm font-semibold text-ink">
                  {anom.event.vehicle.make} {anom.event.vehicle.model} · VIN{' '}
                  <span className="font-mono">{anom.event.vehicle.vin}</span>
                </p>
                <p className="mt-1 text-sm text-muted tabular-nums">
                  {anom.event.mileageKm?.toLocaleString()} km recorded on{' '}
                  {new Date(anom.event.eventDate).toLocaleDateString()}. Compare against neighboring readings; out-of-order entries can also trigger this alert.
                </p>
                <label
                  htmlFor={`anom-${anom.id}`}
                  className="mt-3 block text-xs font-medium text-ink"
                >
                  Review note
                </label>
                <input
                  id={`anom-${anom.id}`}
                  type="text"
                  maxLength={2000}
                  value={anomalyNotes[anom.id] ?? ''}
                  onChange={(e) =>
                    setAnomalyNotes((prev) => ({ ...prev, [anom.id]: e.target.value }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void handleAnomaly(anom.id, 'RESOLVED')}
                    className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                  >
                    Mark reviewed
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void handleAnomaly(anom.id, 'DISMISSED')}
                    className="rounded-lg border border-hairline-strong px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50"
                  >
                    Dismiss alert
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Previous Review Decisions */}
      <section className="mt-10">
        <h2 className="font-display text-base font-semibold text-ink">
          Previous review decisions
        </h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No reviewed submissions available.</p>
        ) : (
          <div className="mt-3 divide-y divide-hairline rounded-xl border border-hairline bg-surface">
            {history.slice(0, 10).map((evt) => (
              <div
                key={evt.id}
                className="flex flex-wrap items-start justify-between gap-3 p-4"
              >
                <div>
                  <p className="text-sm font-medium text-ink">
                    {EVENT_TYPE_LABELS[evt.eventType] ?? evt.eventType} · {evt.vehicle.make}{' '}
                    {evt.vehicle.model}
                  </p>
                  <p className="mt-1 text-xs text-muted tabular-nums">
                    VIN {evt.vehicle.vin}
                    {evt.reviewedAt
                      ? ` · Reviewed ${new Date(evt.reviewedAt).toLocaleString()}`
                      : ''}
                    {evt.reviewedBy ? ` by ${evt.reviewedBy.fullName}` : ''}
                  </p>
                  {evt.rejectionReason && (
                    <p className="mt-1.5 text-xs text-rose-700 dark:text-rose-300">
                      Rejection reason: {evt.rejectionReason}
                    </p>
                  )}
                </div>
                <EventStatusLabel status={evt.status} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
