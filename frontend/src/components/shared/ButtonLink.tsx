import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type ButtonLinkProps = {
  children: ReactNode
  className?: string
  to: string
  variant?: 'primary' | 'secondary' | 'accent' | 'onPrimary'
}

const buttonStyles = {
  primary:
    'bg-primary text-on-primary hover:bg-secondary focus-visible:outline-primary',
  secondary:
    'border border-border-strong bg-surface text-on-surface hover:bg-surface-subtle focus-visible:outline-accent-dark',
  accent:
    'bg-accent-dark text-on-primary hover:bg-primary focus-visible:outline-accent-dark',
  onPrimary:
    'border border-primary-soft bg-transparent text-on-primary hover:bg-secondary focus-visible:outline-on-primary',
} as const

export function ButtonLink({
  children,
  className = '',
  to,
  variant = 'primary',
}: ButtonLinkProps) {
  return (
    <Link
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 ${buttonStyles[variant]} ${className}`.trim()}
      to={to}
    >
      {children}
    </Link>
  )
}
