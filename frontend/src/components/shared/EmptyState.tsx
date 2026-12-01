import type { ReactNode } from 'react'

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 px-6 py-12 text-center sm:px-10">
      <span className="mx-auto grid size-12 place-items-center rounded-xl bg-slate-800 text-cyan-300">
        {icon}
      </span>
      <h2 className="mt-5 text-lg font-semibold text-white">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-400">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </section>
  )
}
