import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from './ui';

export function PublicHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth();

  const closeMenu = () => setMenuOpen(false);

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors duration-150 ${
      active
        ? 'text-ink underline decoration-accent decoration-2 underline-offset-8'
        : 'text-muted hover:text-ink hover:underline hover:decoration-hairline-strong hover:underline-offset-8'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Single-line Wordmark */}
        <Link
          to="/"
          onClick={closeMenu}
          className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          Digital Vehicle Passport
        </Link>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav aria-label="Public navigation" className="hidden items-center gap-7 md:flex">
          <Link to="/" onClick={closeMenu} className={navLinkClass(pathname === '/')}>
            Home
          </Link>
          <Link
            to="/#about-platform"
            onClick={closeMenu}
            className={navLinkClass(false)}
          >
            About
          </Link>
          <Link
            to="/how-it-works"
            onClick={closeMenu}
            className={navLinkClass(pathname === '/how-it-works')}
          >
            How it works
          </Link>
          <Link
            to="/verify"
            onClick={closeMenu}
            className={navLinkClass(pathname.startsWith('/verify'))}
          >
            Verify vehicle
          </Link>
        </nav>

        {/* Zone 3: 1 primary action + mobile menu button */}
        <div className="flex shrink-0 items-center gap-3">
          {user ? (
            <Link
              to="/dashboard"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent whitespace-nowrap shrink-0"
            >
              Open workspace
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white dark:text-slate-900 transition-colors duration-150 hover:bg-navy-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent whitespace-nowrap shrink-0"
            >
              Sign in
            </Link>
          )}

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-public-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex size-10 items-center justify-center rounded-lg border border-hairline text-ink hover:bg-subtle md:hidden"
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <nav
          id="mobile-public-nav"
          aria-label="Mobile navigation"
          className="border-t border-hairline bg-surface px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            <Link
              to="/"
              onClick={closeMenu}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-subtle"
            >
              Home
            </Link>
            <Link
              to="/#about-platform"
              onClick={closeMenu}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-subtle hover:text-ink"
            >
              About
            </Link>
            <Link
              to="/how-it-works"
              onClick={closeMenu}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-subtle hover:text-ink"
            >
              How it works
            </Link>
            <Link
              to="/verify"
              onClick={closeMenu}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-subtle hover:text-ink"
            >
              Verify vehicle
            </Link>
            <div className="mt-2 border-t border-hairline pt-3">
              {user ? (
                <Link
                  to="/dashboard"
                  onClick={closeMenu}
                  className="block rounded-lg bg-accent px-4 py-2.5 text-center text-sm font-medium text-white"
                >
                  Open workspace
                </Link>
              ) : (
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="block rounded-lg bg-navy px-4 py-2.5 text-center text-sm font-medium text-white dark:text-slate-900"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-hairline bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <div>
          <p className="font-display text-sm font-semibold text-ink">
            Digital Vehicle Passport
          </p>
          <p className="mt-1 max-w-xl text-xs leading-5 text-muted">
            An integrity match indicates a record has not changed since anchoring. It does not independently verify factual accuracy or legal ownership.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-muted">
          <Link to="/how-it-works" className="hover:text-ink whitespace-nowrap">
            How it works
          </Link>
          <Link to="/verify" className="hover:text-ink whitespace-nowrap">
            Verify vehicle
          </Link>
          <Link to="/register" className="hover:text-ink whitespace-nowrap">
            Register
          </Link>
          <Link to="/admin/login" className="hover:text-ink whitespace-nowrap">
            Admin console
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <PublicHeader />
      <div className="flex-1">{children}</div>
      <PublicFooter />
    </div>
  );
}
