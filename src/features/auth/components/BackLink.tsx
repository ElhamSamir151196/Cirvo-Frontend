import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** "← Back to sign in" (the arrow flips in Arabic). */
export function BackLink({ to, onClick, children }: { to?: string; onClick?: () => void; children: ReactNode }) {
  const content = (
    <>
      <span aria-hidden="true" className="inline-block rtl:rotate-180">
        ←
      </span>
      {children}
    </>
  )
  const className = 'inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800'

  return to ? (
    <Link to={to} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  )
}
