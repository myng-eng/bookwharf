// The dotted box dragged over empty space to select what it touches.
import { type PointerEvent as ReactPointer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { scale } from '../shell/wm'

interface Box { left: number; top: number; width: number; height: number }
/** How near an edge the pointer scrolls the pane, and how far each step goes. */
const EDGE = 12, STEP = 8

/**
 * Start it from the space's onPointerDown. `choose` hears which of the elements matching `selector` the box
 * touches, by their data-band, each time that changes; `done` hears it once more when the pointer lifts.
 */
export function useBand(selector: string, choose: (hits: string[]) => void, done: (hits: string[], space: HTMLElement) => void) {
  const [box, setBox] = useState<Box | null>(null)
  // A modal box covers the page, so the box is drawn inside it, measured from its corner.
  const host = useRef<Element>(null)
  const stop = useRef<() => void>(undefined)
  const start = (e: ReactPointer) => {
    const space = e.currentTarget as HTMLElement
    const edges = () => space.getBoundingClientRect()
    // A finger scrolls instead, and a press on a scrollbar is the scrollbar's.
    if (e.button !== 0 || e.pointerType === 'touch' || (e.target as Element).closest('button')) return
    if (e.clientX - edges().left >= space.clientWidth * scale || e.clientY - edges().top >= space.clientHeight * scale) return
    e.preventDefault()
    stop.current?.()
    host.current = space.closest('dialog')
    // Kept against the contents, so the box stays put as they scroll.
    const from = { x: e.clientX + space.scrollLeft * scale, y: e.clientY + space.scrollTop * scale }
    let at = { x: e.clientX, y: e.clientY }
    let hits: string[] = [], dragged = false
    const draw = () => {
      const r = edges()
      const x = from.x - space.scrollLeft * scale, y = from.y - space.scrollTop * scale
      if (!dragged && Math.abs(at.x - x) + Math.abs(at.y - y) < 3 * scale) return
      dragged = true
      const left = Math.max(r.left, Math.min(x, at.x)), right = Math.min(r.right, Math.max(x, at.x))
      const top = Math.max(r.top, Math.min(y, at.y)), bottom = Math.min(r.bottom, Math.max(y, at.y))
      const corner = host.current?.getBoundingClientRect()
      setBox({ left: (left - (corner?.left ?? 0)) / scale, top: (top - (corner?.top ?? 0)) / scale, width: Math.max(0, right - left) / scale, height: Math.max(0, bottom - top) / scale })
      // What has scrolled out of sight is still inside the box.
      const next = [...space.querySelectorAll<HTMLElement>(selector)].filter((el) => {
        const b = el.getBoundingClientRect()
        return b.left < Math.max(x, at.x) && b.right > Math.min(x, at.x) && b.top < Math.max(y, at.y) && b.bottom > Math.min(y, at.y)
      }).map((el) => el.dataset.band!)
      if (next.join() === hits.join()) return
      hits = next
      choose(hits)
    }
    const scrolling = setInterval(() => {
      if (!dragged) return
      const r = edges()
      const step = (v: number, low: number, high: number) => (v < low + EDGE ? -STEP : v > high - EDGE ? STEP : 0)
      const dx = step(at.x, r.left, r.right), dy = step(at.y, r.top, r.bottom)
      if (!dx && !dy) return
      space.scrollBy(dx, dy)
      draw()
    }, 40)
    const move = (m: PointerEvent) => { at = { x: m.clientX, y: m.clientY }; draw() }
    const end = () => {
      stop.current?.()
      done(hits, space)
    }
    stop.current = () => {
      clearInterval(scrolling)
      space.removeEventListener('pointermove', move)
      space.removeEventListener('pointerup', end)
      space.removeEventListener('pointercancel', end)
      setBox(null)
    }
    space.setPointerCapture(e.pointerId)
    space.addEventListener('pointermove', move)
    space.addEventListener('pointerup', end)
    space.addEventListener('pointercancel', end)
  }
  return { start, element: box && createPortal(<div className="band" aria-hidden="true" style={box} />, host.current ?? document.body) }
}
