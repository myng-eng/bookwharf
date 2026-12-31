import { useEffect, useRef, useState } from 'react'

export interface Action { label: string; run: () => void; off?: boolean }
export interface At { x: number; y: number; actions: Action[] }

/** A right-click menu. It closes on a choice, Escape or a click elsewhere. */
export function useContextMenu() {
  const [at, setAt] = useState<At | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!at || !el) return
    el.showPopover()
    el.style.left = `${Math.min(at.x, innerWidth - el.offsetWidth - 4)}px`
    el.style.top = `${Math.min(at.y, innerHeight - el.offsetHeight - 4)}px`
    el.querySelector('button')?.focus()
  }, [at])
  const open = (e: { preventDefault: () => void; stopPropagation: () => void; clientX: number; clientY: number }, actions: Action[]) => {
    e.preventDefault()
    e.stopPropagation()
    setAt({ x: e.clientX, y: e.clientY, actions })
  }
  const menu = at && (
    <div ref={ref} popover="auto" className="menu context" onToggle={(e) => { if (e.newState === 'closed') setAt(null) }}
      onContextMenu={(e) => e.preventDefault()}>
      {at.actions.map((a) => (
        <button key={a.label} type="button" className="item" disabled={a.off} onClick={() => { setAt(null); a.run() }}>{a.label}</button>
      ))}
    </div>
  )
  return [open, menu] as const
}
