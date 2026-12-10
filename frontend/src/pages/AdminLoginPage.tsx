import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, Fingerprint, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { getApiErrorMessage } from '../services/api'

export function AdminLoginPage() {
  const navigate = useNavigate()
  const { user, loading, loginAdministrator } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && user?.roles.includes('ADMIN')) {
      navigate('/admin/overview', { replace: true })
    }
  }, [loading, navigate, user])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await loginAdministrator({ email, password })
      navigate('/admin/overview', { replace: true })
    } catch (loginError) {
      setError(
        getApiErrorMessage(
          loginError,
          'Unable to sign in to the administrator console.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 text-on-background">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link
            className="flex items-center gap-2 text-primary"
            to="/"
          >
            <span className="grid size-10 place-items-center rounded-md bg-primary text-on-primary">
              <Fingerprint aria-hidden="true" size={22} />
            </span>
            <span className="text-headline-md font-semibold">DVPS</span>
          </Link>
          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-label-sm text-on-accent-soft">
            <ShieldCheck aria-hidden="true" size={15} />
            Administrator access
          </span>
          <h1 className="mt-4 text-headline-lg font-bold text-primary">
            Sign in to the admin console
          </h1>
          <p className="mt-2 text-body-md text-on-surface-muted">
            Use an administrator account to manage the platform.
          </p>
        </div>

        <section className="rounded-xl border border-border bg-surface p-6 shadow-card sm:p-8">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                className="block text-label-md font-medium text-on-surface"
                htmlFor="admin-email"
              >
                Email address
              </label>
              <input
                autoComplete="username"
                className="mt-2 w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-body-md text-on-surface focus:border-accent-dark focus:outline-none focus:ring-2 focus:ring-accent-soft"
                id="admin-email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="administrator@organization.org"
                required
                type="email"
                value={email}
              />
            </div>
            <div>
              <label
                className="block text-label-md font-medium text-on-surface"
                htmlFor="admin-password"
              >
                Password
              </label>
              <div className="relative mt-2">
                <input
                  autoComplete="current-password"
                  className="w-full rounded-md border border-border-strong bg-surface px-3.5 py-2.5 pr-11 text-body-md text-on-surface focus:border-accent-dark focus:outline-none focus:ring-2 focus:ring-accent-soft"
                  id="admin-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                />
                <button
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 grid w-11 place-items-center text-on-surface-muted hover:text-primary"
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" size={18} />
                  ) : (
                    <Eye aria-hidden="true" size={18} />
                  )}
                </button>
              </div>
            </div>
            {error && (
              <p
                className="rounded-md border border-danger-soft bg-danger-soft p-3 text-body-sm text-on-danger-soft"
                role="alert"
              >
                {error}
              </p>
            )}
            <button
              className="inline-flex w-full items-center justify-center rounded-md bg-primary px-4 py-2.5 text-label-lg font-medium text-on-primary transition-colors duration-120 hover:bg-secondary disabled:cursor-wait disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <p className="mt-6 text-center text-body-sm text-on-surface-muted">
            Not an administrator?{' '}
            <Link className="font-medium text-accent-dark hover:underline" to="/login">
              Use the user sign-in
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}
