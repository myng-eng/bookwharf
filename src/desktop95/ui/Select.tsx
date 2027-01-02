// The drop-down list of the period. A browser's own list cannot be styled, so this draws one.
import { type KeyboardEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { scale } from '../shell/wm'

export function Select({ value, options, onChange, label, icons = {} }: {
  value: string; options: (readonly [value: string, text: string])[]; onChange: (value: string) => void
  /** For a list with no visible label of its own. */
  label?: string
  /** A small picture before the words of some options. */
  icons?: Record<string, ReactNode>
}) {
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLSpanElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const id = useId()
  const chosen = Math.max(0, options.findIndex(([v]) => v === value))

  const show = () => {
    setOn(chosen)
    setOpen(true)
  }
  const pick = (i: number) => {
    setOpen(false)
    if (options[i] && options[i][0] !== value) onChange(options[i][0])
  }

  // Drawn above everything, so no window or dialog box cuts it off. Below the box, or above when there is no room.
  useLayoutEffect(() => {
    const el = list.current
    if (!open || !el) return
    el.showPopover?.()
    const box = button.current!.parentElement!.getBoundingClientRect()
    el.style.width = `${box.width / scale}px`
    const height = el.offsetHeight
    const below = box.bottom / scale
    el.style.left = `${box.left / scale}px`
    el.style.top = `${below + height > innerHeight / scale ? Math.max(0, box.top / scale - height) : below}px`
  }, [open])
  useLayoutEffect(() => {
    if (open) list.current?.children[on]?.scrollIntoView({ block: 'nearest' })
  }, [open, on])
  // A list left floating while the page under it moves would point at nothing.
  useEffect(() => {
    if (!open) return
    // Only when the box has moved: focusing it can report a scroll that changes nothing under the list.
    const where = () => JSON.stringify(button.current!.getBoundingClientRect())
    const from = where()
    const shut = () => { if (where() !== from) setOpen(false) }
    addEventListener('scroll', shut, true)
    addEventListener('resize', shut)
    return () => {
      removeEventListener('scroll', shut, true)
      removeEventListener('resize', shut)
    }
  }, [open])

  /** The next option starting with what has been typed. */
  const find = (key: string) => {
    const now = Date.now()
    const text = (now - typed.current.at < 600 ? typed.current.text : '') + key.toLowerCase()
    typed.current = { text, at: now }
    const from = (open ? on : chosen) + (text.length > 1 ? 0 : 1)
    const i = options.map((_, k) => (from + k) % options.length).find((k) => options[k][1].toLowerCase().startsWith(text))
    if (i === undefined) return
    if (open) setOn(i)
    else pick(i)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const move = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8, Home: -options.length, End: options.length }[e.key]
    const to = (i: number) => Math.max(0, Math.min(options.length - 1, i))
    if (!open && (e.key === 'F4' || e.key === 'Enter' || e.key === ' ' || (e.altKey && e.key === 'ArrowDown'))) show()
    // Closed, the arrows change the value where it stands, as they did.
    else if (move !== undefined) {
      if (open) setOn(to(on + move))
      else pick(to(chosen + move))
    } else if (open && (e.key === 'Enter' || e.key === ' ' || e.key === 'F4')) pick(on)
    else if (open && e.key === 'Escape') setOpen(false)
    else if (open && e.key === 'Tab') return pick(on)
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) find(e.key)
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    // Inside a <label>, a click here would otherwise be passed on to the box and open the list again.
    <span className="dropdown" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false) }}>
      <button ref={button} type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open}
        aria-controls={open ? id : undefined} aria-activedescendant={open ? `${id}-${on}` : undefined}
        onKeyDown={onKeyDown} onKeyUp={(e) => { if (e.key === ' ') e.preventDefault() }}
        // Safari does not focus a clicked button, and the list closes on losing focus.
        onClick={() => { button.current!.focus(); if (open) setOpen(false); else show() }}>
        <span>{icons[options[chosen]?.[0] ?? '']}{options[chosen]?.[1]}</span>
      </button>
      {open && (
        <span ref={list} id={id} className="droplist" role="listbox" popover="manual" tabIndex={-1} onKeyDown={onKeyDown}
          onMouseDown={(e) => { if (e.target !== e.currentTarget) e.preventDefault() }} onClick={(e) => e.preventDefault()}>
          {options.map(([v, text], i) => (
            <span key={v} id={`${id}-${i}`} role="option" aria-selected={i === on}
              onPointerMove={() => setOn(i)} onClick={() => { button.current!.focus(); pick(i) }}>{icons[v]}{text}</span>
          ))}
        </span>
      )}
    </span>
  )
}
