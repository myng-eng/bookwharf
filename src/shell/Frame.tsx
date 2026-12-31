import { type KeyboardEvent as ReactKeys, type PointerEvent as ReactPointer, type ReactNode, useEffect, useRef } from 'react'
import { Pix, type PixName } from '../views/Pixel'
import { type Win, closeWindow, focusWindow, minimize, place, resize, toggleMax } from '../wm'

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']

/** Follows the pointer from a press until it lifts. */
export function drag(e: ReactPointer, move: (dx: number, dy: number) => void) {
  if (e.button !== 0) return
  const from = { x: e.clientX, y: e.clientY }
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)
  const onMove = (m: PointerEvent) => move(m.clientX - from.x, m.clientY - from.y)
  const stop = () => {
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', stop)
    target.removeEventListener('pointercancel', stop)
  }
  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', stop)
  target.addEventListener('pointercancel', stop)
}

/** One window: title bar with its three buttons, sides to resize by, then whatever the program shows. */
export function Frame({ win, title, icon, active, onClose, children }: {
  win: Win; title: string; icon: PixName; active: boolean
  /** Replaces plain closing, for a program that has something to ask first. */
  onClose?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const close = onClose ?? (() => closeWindow(win.key))
  useEffect(() => {
    const el = ref.current
    if (!active || !el || el.contains(document.activeElement)) return
    ;(el.querySelector<HTMLElement>('[data-first]') ?? el).focus({ preventScroll: true })
  }, [active])

  const move = (e: ReactPointer) => {
    if (win.max || (e.target as Element).closest('button')) return
    const start = win
    drag(e, (dx, dy) => place(win.key, { ...start, x: start.x + dx, y: start.y + dy }))
  }
  const size = (edge: string) => (e: ReactPointer) => {
    const start = win
    drag(e, (dx, dy) => place(win.key, resize(start, edge, dx, dy)))
  }
  // The title bar takes arrows to move, and Shift with arrows to resize.
  const onTitleKeys = (e: ReactKeys) => {
    const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key]
    if (!step || win.max || e.target !== e.currentTarget) return
    e.preventDefault()
    const [dx, dy] = step
    place(win.key, e.shiftKey ? resize(win, 'se', dx, dy) : { ...win, x: win.x + dx, y: win.y + dy })
  }
  return (
    <section ref={ref} data-key={win.key} tabIndex={-1} role="dialog" aria-label={title} hidden={win.min}
      className={`frame${active ? ' active' : ''}${win.max ? ' max' : ''}`}
      style={win.max ? { zIndex: win.z } : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z }}
      onPointerDownCapture={() => focusWindow(win.key)} onFocus={() => focusWindow(win.key)}
      onKeyDown={(e) => {
        // A message box or a menu inside handles its own Escape first.
        if (e.key !== 'Escape' || e.defaultPrevented || (e.target as Element).closest('dialog, [popover], input, textarea, select')) return
        e.preventDefault()
        close()
      }}>
      <div className="titlebar" tabIndex={0} aria-label={`${title}. Arrow keys move, Shift and arrow keys resize.`}
        onPointerDown={move} onKeyDown={onTitleKeys} onDoubleClick={(e) => { if (!(e.target as Element).closest('button')) toggleMax(win.key) }}>
        <Pix name={icon} />
        <p>{title}</p>
        <button type="button" className="icon" aria-label="Minimize" title="Minimize" onClick={() => minimize(win.key)}><span><Pix name="rg-min" size={10} /></span></button>
        <button type="button" className="icon" aria-label={win.max ? 'Restore' : 'Maximize'} title={win.max ? 'Restore' : 'Maximize'}
          onClick={() => toggleMax(win.key)}><span><Pix name={win.max ? 'rg-restore' : 'rg-max'} size={10} /></span></button>
        <button type="button" className="icon close" aria-label="Close" title="Close" onClick={close}><span><Pix name="rg-close" size={10} /></span></button>
      </div>
      {children}
      {!win.max && EDGES.map((edge) => <div key={edge} className={`edge ${edge}`} aria-hidden="true" onPointerDown={size(edge)} />)}
    </section>
  )
}
