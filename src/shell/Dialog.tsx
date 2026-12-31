import { type ReactNode, useEffect, useRef } from 'react'
import { GLYPHS } from '../icons'

/** A modal box with its own title bar. Escape and the close button both cancel. */
export function Dialog({ title, onClose, sheet, children }: {
  title: string; onClose: () => void
  /** A property sheet: wider, with the period's help button, greyed until there is help. */
  sheet?: boolean; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    // The default button, not the first one in the box, takes the keyboard.
    el.querySelector<HTMLElement>('.button.default:not(:disabled)')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} className={sheet ? 'dialog sheet' : 'dialog'} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="titlebar">
        <p>{title}</p>
        {sheet && <button type="button" className="cap" aria-label="Help" disabled>?</button>}
        <button type="button" className="cap" aria-label="Close" onClick={onClose}>{GLYPHS.close}</button>
      </div>
      {children}
    </dialog>
  )
}
