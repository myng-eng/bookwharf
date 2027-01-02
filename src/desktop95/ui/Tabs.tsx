import type { KeyboardEvent, ReactNode } from 'react'

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: Record<T, ReactNode>; value: T; onChange: (tab: T) => void }) {
  const keys = Object.keys(tabs) as T[]
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = keys[(keys.indexOf(value) + step + keys.length) % keys.length]
    onChange(next)
    e.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
  }
  return (
    <div className="tabs" role="tablist" onKeyDown={onKeyDown}>
      {keys.map((k) => (
        <button key={k} type="button" role="tab" data-tab={k} aria-selected={value === k} tabIndex={value === k ? 0 : -1} onClick={() => onChange(k)}>{tabs[k]}</button>
      ))}
    </div>
  )
}
