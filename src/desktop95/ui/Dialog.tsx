import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { GLYPHS } from './icons'
import { area } from '../shell/wm'
import { drag } from '../shell/Frame'

/** A modal message box, moved by its title bar. Escape and the close button both cancel. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [at, setAt] = useState({ x: 0, y: 0 })
  // A layout effect, so the box closes while still on the page and the browser hands the keyboard back.
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    // The default button, not the first one in the box, takes the keyboard.
    el.querySelector<HTMLElement>('.button.default:not(:disabled)')?.focus()
    return () => el.close()
  }, [])
  // It starts in the middle, so half the screen each way keeps the title bar in reach.
  const within = (v: number, size: number) => Math.max(-size / 2, Math.min(size / 2, v))
  return (
    <dialog ref={ref} className="dialog" aria-label={title} style={{ translate: `${at.x}px ${at.y}px` }}
      onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="titlebar" onPointerDown={(e) => {
        if ((e.target as Element).closest('button')) return
        drag(e, (dx, dy) => setAt({ x: within(at.x + dx, area().w), y: within(at.y + dy, area().h) }))
      }}>
        <p>{title}</p>
        <button type="button" className="cap" aria-label="Close" onClick={onClose}>{GLYPHS.close}</button>
      </div>
      {children}
    </dialog>
  )
}
