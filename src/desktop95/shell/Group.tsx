import { type ReactNode, useId } from 'react'

/** A titled box. Drawn here because browsers disagree on where a fieldset puts its legend. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="group" role="group" aria-labelledby={id}>
      <span className="caption" id={id}>{title}</span>
      {children}
    </div>
  )
}
