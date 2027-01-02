// The yellow tip of the period, for anything marked with data-tip. With data-tip-focus, keyboard focus shows it too.
import { useEffect, useState } from 'react'
import { scale } from '../shell/wm'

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
    const focus = (e: FocusEvent) => {
      const el = e.target
      if (!(el instanceof Element) || !el.matches('[data-tip-focus]:focus-visible')) return
      const box = el.getBoundingClientRect()
      hide()
      setTip({ text: el.getAttribute('data-tip')!, x: box.right / scale, y: box.top / scale })
    }
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    document.addEventListener('pointermove', move)
    events.forEach((name) => document.addEventListener(name, hide, true))
    return () => {
      hide()
      document.removeEventListener('pointermove', move)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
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
