import { type ReactNode, useEffect, useRef } from 'react'
import { GLYPHS } from '../icons'

/** A modal box with its own title bar. Escape and the close button both cancel. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} className="dialog" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="titlebar">
        <p>{title}</p>
        <button type="button" className="cap" aria-label="Close" onClick={onClose}>{GLYPHS.close}</button>
      </div>
      {children}
    </dialog>
  )
}
