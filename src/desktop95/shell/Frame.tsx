import { type KeyboardEvent as ReactKeys, type PointerEvent as ReactPointer, type ReactNode, useEffect, useRef } from 'react'
import { GLYPHS, Icon, type IconName } from '../ui/icons'
import { type Win, closeWindow, focusWindow, hasHelp, isSheet, minimize, place, resize, scale, toggleMax } from './wm'

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']

/** Follows the pointer from a press until it lifts. */
export function drag(e: ReactPointer, move: (dx: number, dy: number) => void, end?: (cancelled: boolean) => void) {
  if (e.button !== 0) return
  const from = { x: e.clientX, y: e.clientY }
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)
  const onMove = (m: PointerEvent) => move((m.clientX - from.x) / scale, (m.clientY - from.y) / scale)
  const stop = (last: PointerEvent) => {
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerup', stop)
    target.removeEventListener('pointercancel', stop)
    end?.(last.type === 'pointercancel')
  }
  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerup', stop)
  target.addEventListener('pointercancel', stop)
}

/** One window: title bar with its three buttons, sides to resize by, then whatever the program shows. */
export function Frame({ win, title, icon, active, onClose, box, children }: {
  win: Win; title: string; icon: IconName; active: boolean
  /** Replaces plain closing, for a program that has something to ask first. */
  onClose?: () => void
  /** Draws it as a fixed box this wide, as a property sheet is, whatever the program. */
  box?: number
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const close = onClose ?? (() => closeWindow(win.key))
  const sheet = box !== undefined || isSheet(win.app)
  const last = useRef<Element>(null)
  useEffect(() => {
    const el = ref.current
    if (!active || !el || el.contains(document.activeElement)) return
    ;(el.querySelector<HTMLElement>('[data-first]') ?? el).focus({ preventScroll: true })
  }, [active])

  // A change of view can take away what had the keyboard. The window keeps it.
  useEffect(() => {
    const el = ref.current
    if (!active || !el || !last.current || last.current.isConnected || document.activeElement !== document.body) return
    ;(el.querySelector<HTMLElement>('[data-first]') ?? el).focus({ preventScroll: true })
  })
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
    if (!step || win.max || e.target !== e.currentTarget || (sheet && e.shiftKey)) return
    e.preventDefault()
    const [dx, dy] = step
    place(win.key, e.shiftKey ? resize(win, 'se', dx, dy) : { ...win, x: win.x + dx, y: win.y + dy })
  }
  return (
    <section ref={ref} data-key={win.key} tabIndex={-1} role="dialog" aria-label={title} hidden={win.min}
      className={`frame${sheet ? ' sheet' : ''}${active ? ' active' : ''}${win.max ? ' max' : ''}`}
      style={win.max ? { zIndex: win.z } : { left: win.x, top: win.y, width: box ?? win.w, height: sheet ? undefined : win.h, zIndex: win.z }}
      onPointerDownCapture={() => focusWindow(win.key)} onFocus={(e) => { last.current = e.target; focusWindow(win.key) }}
      onKeyDown={(e) => {
        // A message box or a menu inside handles its own Escape first.
        // Escape is a property sheet's Cancel, even from inside a field.
        const busy = sheet ? 'dialog, [role=menu]' : 'dialog, [role=menu], input, textarea, [role=combobox]'
        if (e.key !== 'Escape' || e.defaultPrevented || (e.target as Element).closest(busy)) return
        e.preventDefault()
        close()
      }}>
      <div className="titlebar" tabIndex={0} aria-label={`${title}. Arrow keys move${sheet ? '' : ', Shift and arrow keys resize'}.`}
        onPointerDown={move} onKeyDown={onTitleKeys} onDoubleClick={(e) => { if (!sheet && !(e.target as Element).closest('button')) toggleMax(win.key) }}>
        <Icon name={icon} size={16} />
        <p>{title}</p>
        {box === undefined && hasHelp(win.app) && <button type="button" className="icon" aria-label="Help" disabled><span>?</span></button>}
        {!sheet && <>
          <button type="button" className="icon" aria-label="Minimize" data-tip="Minimize" onClick={() => minimize(win.key)}><span>{GLYPHS.min}</span></button>
          <button type="button" className="icon" aria-label={win.max ? 'Restore' : 'Maximize'} data-tip={win.max ? 'Restore' : 'Maximize'}
            onClick={() => toggleMax(win.key)}><span>{win.max ? GLYPHS.restore : GLYPHS.max}</span></button>
        </>}
        <button type="button" className="icon close" aria-label="Close" data-tip="Close" onClick={close}><span>{GLYPHS.close}</span></button>
      </div>
      {children}
      {!win.max && !sheet && EDGES.map((edge) => <div key={edge} className={`edge ${edge}`} aria-hidden="true" onPointerDown={size(edge)} />)}
    </section>
  )
}
