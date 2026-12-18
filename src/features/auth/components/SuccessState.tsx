import type { ReactNode } from 'react'

/** Centered confirmation (design: "authantication 9" — ✓ Password reset). */
export function SuccessState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="text-center" role="status">
      <span aria-hidden="true" className="mx-auto flex size-8 items-center justify-center rounded-full text-lg text-emerald-500">
        ✓
      </span>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">{body}</p>
      <div className="mt-4">{children}</div>
    </div>
  )
}
