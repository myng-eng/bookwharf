// The yellow tip of the period, for anything marked with data-tip.
import { useEffect, useState } from 'react'
import { scale } from '../wm'

export function Tooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null)
  useEffect(() => {
    let timer = 0, over: Element | null = null, x = 0, y = 0
    const hide = () => {
      clearTimeout(timer)
      setTip(null)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      x = e.clientX / scale
      y = e.clientY / scale
      const next = e.target instanceof Element ? e.target.closest('[data-tip]') : null
      if (next === over) return
      over = next
      hide()
      if (next) timer = window.setTimeout(() => setTip({ text: next.getAttribute('data-tip')!, x, y }), 500)
    }
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    document.addEventListener('pointermove', move)
    events.forEach((name) => document.addEventListener(name, hide, true))
    return () => {
      hide()
      document.removeEventListener('pointermove', move)
      events.forEach((name) => document.removeEventListener(name, hide, true))
    }
  }, [])
  if (!tip) return null
  // Kept on screen: it opens to the left of the pointer near the right edge, and above it near the bottom.
  const left = tip.x > innerWidth / scale / 2, up = tip.y > innerHeight / scale - 50
  return (
    <div className="tooltip" role="tooltip" style={{
      ...(left ? { right: innerWidth / scale - tip.x } : { left: tip.x }),
      ...(up ? { bottom: innerHeight / scale - tip.y + 4 } : { top: tip.y + 18 }),
    }}>{tip.text}</div>
  )
}
