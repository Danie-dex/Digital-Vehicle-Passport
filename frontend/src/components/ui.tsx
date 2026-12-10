import { useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  XCircle,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { EventStatus, IntegrityStatus } from '../types/dvp';
import { formatEventStatus } from '../lib/api';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      className={`inline-flex items-center gap-2 rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors duration-150 hover:border-hairline-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent whitespace-nowrap shrink-0 ${className}`}
    >
      {theme === 'light' ? (
        <>
          <Moon size={14} aria-hidden="true" />
          <span>Dark mode</span>
        </>
      ) : (
        <>
          <Sun size={14} aria-hidden="true" />
          <span>Light mode</span>
        </>
      )}
    </button>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-subtle px-6 py-10 text-center ${className}`}
      >
        <ShieldCheck size={28} className="text-accent" aria-hidden="true" />
        <p className="mt-3 font-display text-sm font-semibold text-ink">
          {fallbackTitle ?? alt}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function IntegrityStatusLabel({ status }: { status: IntegrityStatus }) {
  switch (status) {
    case 'VERIFIED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Verified match</span>
        </span>
      );
    case 'ANCHORED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>Anchored</span>
        </span>
      );
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <Clock size={14} aria-hidden="true" />
          <span>Anchor pending</span>
        </span>
      );
    case 'UNVERIFIED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <Clock size={14} aria-hidden="true" />
          <span>Approved off-chain</span>
        </span>
      );
    case 'MISMATCH':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
          <ShieldAlert size={14} aria-hidden="true" />
          <span>Hash mismatch</span>
        </span>
      );
    case 'FAILED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
          <XCircle size={14} aria-hidden="true" />
          <span>Anchor failed</span>
        </span>
      );
  }
}

export function EventStatusLabel({ status }: { status: EventStatus }) {
  const label = formatEventStatus(status);
  if (status === 'ANCHORED' || status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 size={14} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'PENDING_REVIEW' || status === 'ANCHOR_PENDING') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <Clock size={14} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
      <AlertTriangle size={14} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-5 border-b border-hairline pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium tracking-wide text-accent">{eyebrow}</p>
        <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl text-balance">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-dashed border-hairline-strong bg-surface px-6 py-12 text-center sm:px-10">
      <span className="mx-auto grid size-11 place-items-center rounded-lg bg-subtle text-accent">
        {icon}
      </span>
      <h2 className="mt-4 font-display text-base font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-muted">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </section>
  );
}
