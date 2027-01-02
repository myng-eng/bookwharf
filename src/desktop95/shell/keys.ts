// Keys that work from anywhere on the desktop: F3 Find, Ctrl+Esc Start, and Alt with a menu's letter.
import { useEffect, useRef } from 'react'
import { openWindow } from './wm'

const TYPING = 'textarea, select, [contenteditable="true"], [role=combobox], input:not([type=checkbox], [type=radio], [type=file])'

function find() {
  openWindow('find')
  // Also when Find was already on top, where nothing else would move the keyboard to its field.
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-key="find"] [data-first]')?.focus())
}

export function useHotkeys(toggleStart: () => void, closeStart: () => void) {
  const start = useRef({ toggleStart, closeStart })
  start.current = { toggleStart, closeStart }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return
      const typing = !!(e.target as Element).closest?.(TYPING)
      let act: (() => void) | undefined
      if (e.key === 'F3' && !e.ctrlKey && !e.altKey && !e.metaKey) act = () => { start.current.closeStart(); find() }
      else if (typing) return
      else if (e.key === 'Escape' && e.ctrlKey) act = () => start.current.toggleStart()
      // The physical key, since Option on a Mac turns a letter into another character.
      else if (e.altKey && !e.ctrlKey && !e.metaKey && /^Key[A-Z]$/.test(e.code)) {
        const letter = e.code.slice(3).toLowerCase()
        const title = document.querySelector<HTMLElement>(`.frame.active .menubar > div > button[data-letter="${letter}"]`)
        if (title) act = () => title.click()
      }
      if (!act) return
      e.preventDefault()
      e.stopPropagation()
      act()
    }
    // Ahead of the windows, whose Escape would otherwise close them.
    addEventListener('keydown', onKey, true)
    return () => removeEventListener('keydown', onKey, true)
  }, [])
}
