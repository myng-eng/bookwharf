import type { KeyboardEvent } from 'react'

/** Up and down move the keyboard between the rows of a list whose rows each hold a button. */
export function rowKeys(e: KeyboardEvent<HTMLElement>) {
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (!step) return
  e.preventDefault()
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('td button')]
  rows[rows.indexOf(document.activeElement as HTMLElement) + step]?.focus()
}
