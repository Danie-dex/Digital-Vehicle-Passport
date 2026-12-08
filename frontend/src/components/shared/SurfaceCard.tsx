import type { ReactNode } from 'react'

export function SurfaceCard({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <article
      className={`h-full rounded-lg border border-border bg-surface p-6 shadow-card ${className}`.trim()}
    >
      {children}
    </article>
  )
}
