import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { letterOf, pick } from '../core/mnemonic'
import { Icon, type IconName } from './icons'
import { scale } from '../shell/wm'

/** A row of a menu. With neither `run` nor `items` it is greyed out. `null` draws a line. */
export type Entry = {
  label: string
  /** The letter underlined, by position. */
  key?: number
  icon?: IconName
  run?: () => void
  items?: Entry[]
  checked?: boolean
  dot?: boolean
  /** Somebody's own words: no letter is underlined, and a long line is cut short. */
  plain?: boolean
} | null

export const Mnemonic = ({ text, at = 0 }: { text: string; at?: number }) => <>{text.slice(0, at)}<u>{text[at]}</u>{text.slice(at + 1)}</>

/** Arrows move, Right opens a submenu, Left and Escape go back. An underlined letter chooses its line. */
export function List({ items, onDone, onBack, icon = 16, className = '' }: {
  items: Entry[]; onDone: () => void; onBack?: () => void; icon?: 16 | 32; className?: string
}) {
  const [sub, setSub] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const rows = () => [...ref.current!.querySelectorAll<HTMLButtonElement>(':scope > .row > button:not(:disabled)')]
  useEffect(() => { (rows()[0] ?? ref.current)?.focus() }, [])
  // A submenu with no room to the right opens to the left, and one too low moves up.
  useLayoutEffect(() => {
    const el = ref.current!
    if (!el.classList.contains('sub')) return
    const box = el.getBoundingClientRect()
    if (box.right > innerWidth) Object.assign(el.style, { left: 'auto', right: '100%' })
    if (box.bottom > innerHeight) el.style.marginTop = `${(innerHeight - box.bottom) / scale}px`
  }, [])
  const onKeyDown = (e: KeyboardEvent) => {
    const all = rows()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') all[(at + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus()
    else if (e.key === 'ArrowRight' && all[at]?.getAttribute('aria-haspopup')) all[at].click()
    else if (e.key === 'ArrowLeft' && onBack) onBack()
    else if (e.key === 'Escape') (onBack ?? onDone)()
    // An open menu takes every letter, whether or not a line has it.
    else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const hit = pick(all.map((b) => b.dataset.letter ?? ''), at, e.key)
      if (hit) all[hit.at].focus()
      if (hit?.choose) all[hit.at].click()
    }
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <div ref={ref} className={`menu ${className}`} role="menu" tabIndex={-1} onKeyDown={onKeyDown}>
      {items.map((item, i) => item === null ? <hr key={i} /> : (
        <div key={i} className="row" onPointerEnter={() => setSub(item.items ? i : null)}>
          <button type="button" role={item.checked === undefined && item.dot === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.checked ?? item.dot} aria-haspopup={item.items ? 'menu' : undefined} aria-expanded={item.items ? sub === i : undefined}
            disabled={!item.run && !item.items} data-letter={item.plain ? undefined : letterOf(item.label, item.key)}
            onClick={() => {
              if (item.items) return setSub(i)
              onDone()
              item.run!()
            }}>
            <span className="mark">{item.icon ? <Icon name={item.icon} size={icon} /> : item.checked ? '✓' : item.dot ? '•' : ''}</span>
            {item.plain ? <span className="text cut">{item.label}</span> : <span className="text"><Mnemonic text={item.label} at={item.key} /></span>}
            <span className="arrow">{item.items ? '▶' : ''}</span>
          </button>
          {item.items && sub === i && <List items={item.items} onDone={onDone} className="sub"
            onBack={() => { setSub(null); ref.current?.querySelectorAll<HTMLButtonElement>(':scope > .row > button')[items.slice(0, i).filter(Boolean).length]?.focus() }} />}
        </div>
      ))}
    </div>
  )
}

/** Closes what is open when the press lands outside it. */
export function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) close() }
    addEventListener('pointerdown', onDown, true)
    return () => removeEventListener('pointerdown', onDown, true)
  }, [open])
  return ref
}

export function MenuBar({ menus }: { menus: { label: string; items: Entry[] }[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const ref = useOutside(open !== null, () => setOpen(null))
  const done = () => {
    ref.current?.querySelectorAll<HTMLButtonElement>(':scope > div > button')[open ?? 0]?.focus()
    setOpen(null)
  }
  // Left and Right go along the bar, taking an open menu with them. A submenu has used its own by now.
  const onKeyDown = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by || e.altKey || e.ctrlKey || e.metaKey) return
    const titles = [...ref.current!.querySelectorAll<HTMLButtonElement>(':scope > div > button')]
    const from = open ?? titles.indexOf(document.activeElement as HTMLButtonElement)
    const to = (from + by + menus.length) % menus.length
    e.preventDefault()
    if (open === null) titles[to].focus()
    else setOpen(to)
  }
  return (
    <div className="menubar" ref={ref} onKeyDown={onKeyDown}>
      {menus.map((m, i) => (
        <div key={m.label}>
          <button type="button" aria-haspopup="menu" aria-expanded={open === i} data-letter={letterOf(m.label)} onClick={() => setOpen(open === i ? null : i)}
            onPointerEnter={() => { if (open !== null) setOpen(i) }}>
            <Mnemonic text={m.label} />
          </button>
          {open === i && <List items={m.items} onDone={done} />}
        </div>
      ))}
    </div>
  )
}
