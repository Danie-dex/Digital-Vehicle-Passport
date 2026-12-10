import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../lib/api';
import type { UserRole } from '../types/dvp';
import { ThemeToggle } from '../components/ui';

const PREVIEW_ROLES: Array<{ role: Exclude<UserRole, 'VISITOR'>; label: string }> = [
  { role: 'OWNER', label: 'Vehicle Owner' },
  { role: 'CONTRIBUTOR', label: 'Service Contributor' },
  { role: 'REVIEWER', label: 'Event Reviewer' },
  { role: 'ADMIN', label: 'Administrator' },
];

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isLogin = mode === 'login';
  const navigate = useNavigate();
  const { login, register, enterPreviewSession, loading: authLoading } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (isLogin) {
        await login({ email, password });
      } else {
        await register({ fullName, email, password });
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          isLogin ? 'Unable to sign in.' : 'Unable to create your account.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handlePreview(role: Exclude<UserRole, 'VISITOR'>) {
    enterPreviewSession(role);
    navigate(role === 'ADMIN' ? '/admin/overview' : '/dashboard', { replace: true });
  }

  return (
    <main className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-8 text-ink">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to home</span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="mx-auto my-8 w-full max-w-md">
        <section className="rounded-xl border border-hairline bg-surface p-6 sm:p-8">
          <p className="text-xs font-medium tracking-wide text-accent">
            {isLogin ? 'Welcome back' : 'Create owner account'}
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
            {isLogin ? 'Sign in to DVPS' : 'Register for a passport account'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {isLogin
              ? 'Access your vehicles, submitted lifecycle events, and verification tools.'
              : 'Create an account to register vehicles by VIN and manage lifecycle records.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {!isLogin && (
              <div>
                <label htmlFor="auth-fullname" className="block text-sm font-medium text-ink">
                  Full name
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Elena Vance"
                  className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-ink">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.org"
                className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-ink">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  required
                  minLength={isLogin ? undefined : 12}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
              {!isLogin && (
                <p className="mt-1.5 text-xs text-muted">Use at least 12 characters.</p>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || authLoading}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60"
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

          <p className="mt-5 text-center text-sm text-muted">
            {isLogin ? 'New to Digital Vehicle Passport?' : 'Already registered?'}{' '}
            <Link
              to={isLogin ? '/register' : '/login'}
              className="font-medium text-accent hover:underline"
            >
              {isLogin ? 'Create account' : 'Sign in'}
            </Link>
          </p>

          {/* Interactive Role Preview Bar */}
          <div className="mt-6 border-t border-hairline pt-5">
            <p className="text-xs font-medium text-muted">
              Explore workspace UI without an account
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {PREVIEW_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => handlePreview(item.role)}
                  className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent text-left"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      <p className="text-center text-xs text-muted">
        Administrator?{' '}
        <Link to="/admin/login" className="font-medium text-accent hover:underline">
          Open admin sign-in
        </Link>
      </p>
    </main>
  );
}

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { loginAdministrator, enterPreviewSession } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginAdministrator({ email, password });
      navigate('/admin/overview', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to sign in to the administrator console.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-8 text-ink">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to home</span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="mx-auto my-8 w-full max-w-md">
        <section className="rounded-xl border border-hairline bg-surface p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-medium text-accent">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>Administrator access</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
            Sign in to the admin console
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Use an authorized administrator account to manage contributors, review queues, and audit records.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-sm font-medium text-ink">
                Email address
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="administrator@organization.org"
                className="mt-1.5 w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-ink">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-hairline-strong bg-canvas px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-navy px-4 py-2.5 text-sm font-medium text-white dark:text-slate-900 transition-colors hover:bg-navy-hover disabled:cursor-wait disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="mt-6 border-t border-hairline pt-5">
            <button
              type="button"
              onClick={() => {
                enterPreviewSession('ADMIN');
                navigate('/admin/overview', { replace: true });
              }}
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Preview Admin Console UI with sample data
            </button>
          </div>
        </section>
      </div>

      <p className="text-center text-xs text-muted">
        Not an administrator?{' '}
        <Link to="/login" className="font-medium text-accent hover:underline">
          Use standard sign-in
        </Link>
      </p>
    </main>
  );
}
