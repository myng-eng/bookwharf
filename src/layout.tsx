import { type ReactNode, type Ref, useCallback, useEffect, useId, useRef, useState } from 'react'
import { Choice } from './fields'
import type { ViewMode } from './model'
import { store, useStore } from './store'
import type { Status } from './sync'

const VIEW_MODES: Record<ViewMode, string> = { original: 'Original', latin: 'Latin' }
export const SAVE_STATE: Record<Status['state'], string> = {
  local: 'Kept in this browser only', pending: 'Waiting to save to GitHub', saving: 'Saving to GitHub', saved: 'Saved to GitHub',
  offline: 'Offline, kept in this browser', error: 'Not on GitHub yet, kept in this browser',
}

/** The one layout every page shares: a name on the left, its content on the right. Tone is only ever an availability colour. */
export function Section({ name, note, tone, count, open, onToggle, headingRef, children }: {
  name: string; note?: ReactNode; tone?: string; count?: number; open?: boolean; onToggle?: () => void
  headingRef?: Ref<HTMLHeadingElement>; children: ReactNode
}) {
  const id = useId()
  // A divider over a list: one row that folds it, stays in view while it scrolls, and has nothing to open when empty.
  const divider = onToggle !== undefined
  const empty = divider && count === 0
  const label = (
    <>
      {divider && <span className="fold" aria-hidden="true">{open ? '▾' : '▸'}</span>}
      <span className="name">{name}</span>
      {count !== undefined && <span className="count">{count}</span>}
    </>
  )
  const toggle = (button: HTMLButtonElement) => {
    const section = button.closest('section')!
    onToggle!()
    // Folding from a bar that has stuck to the top would leave the reader further down the page than the bar.
    requestAnimationFrame(() => { if (section.getBoundingClientRect().top < 0) section.scrollIntoView() })
  }
  return (
    <section className={`sec${divider ? ' divider' : ''}${empty ? ' none' : ''}${tone ? ` tone tone-${tone}` : ''}`} aria-labelledby={`${id}-h`}>
      <div className="strip"><div className="strip-in">
        <h2 id={`${id}-h`} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
          {divider && !empty
            ? <button type="button" aria-expanded={open} aria-controls={`${id}-b`} onClick={(e) => toggle(e.currentTarget)}>{label}</button>
            : label}
        </h2>
        {note && <p>{note}</p>}
      </div></div>
      {!empty && <div className="body" id={`${id}-b`} hidden={open === false}>{children}</div>}
    </section>
  )
}

export const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={d} /></svg>
)
export const ICONS = {
  panel: 'M3 4h18v16H3zM9 4v16', menu: 'M3 6h18M3 12h18M3 18h18', close: 'M5 5l14 14M19 5L5 19', plus: 'M12 5v14M5 12h14',
  stack: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 1 15-4 1z',
  gear: 'M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3',
  book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  medal: 'M6 15a6 6 0 1 0 12 0a6 6 0 1 0-12 0M8 3l3 6M16 3l-3 6M7 3h10',
  search: 'M5 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M16 16l5 5',
  down: 'M12 4v16M6 14l6 6 6-6', up: 'M12 20V4M6 10l6-6 6 6', filter: 'M3 5h18l-7 8v6l-4-2v-4z',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', list: 'M8 6h13M8 12h13M8 18h13M3 6h2M3 12h2M3 18h2',
  sliders: 'M3 7h18M3 17h18M9 4v6M15 14v6',
}

/** A button that opens a panel under itself. The panel closes on Escape, a click outside, or a choice of link. */
export function Menu({ label, className, panel: extra, button, children }: { label?: string; className: string; panel?: string; button: ReactNode; children: ReactNode }) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  /* The panel sits in the top layer, so it is placed under its button by hand, and closes if the page moves. */
  const place = (at: DOMRect) => {
    const el = panel.current!
    // A button low on the screen, as on the taskbar, opens its panel upwards.
    const up = at.bottom > innerHeight * 0.7
    el.style.top = up ? 'auto' : `${at.bottom + 2}px`
    el.style.bottom = up ? `${innerHeight - at.top + 2}px` : 'auto'
    el.style.left = `${Math.max(8, Math.min(at.left, document.documentElement.clientWidth - 260))}px`
    addEventListener('scroll', () => el.isConnected && el.hidePopover(), { once: true })
  }
  return (
    <>
      <button type="button" className={className} aria-label={label} title={label} popoverTarget={id}
        onClick={(e) => place(e.currentTarget.getBoundingClientRect())}>{button}</button>
      <div ref={panel} id={id} popover="auto" className={extra ? `menu ${extra}` : 'menu'}
        onClick={(e) => { if ((e.target as Element).closest('a')) panel.current?.hidePopover() }}>{children}</div>
    </>
  )
}

/** What the list below is, how many it holds, and a menu to show something else. */
export const ListHead = ({ icon, kind, title, count, children }: {
  icon: string; kind: string; title: string; count: string; children: ReactNode
}) => (
  <header className="listhead">
    <span className="mark"><Icon d={icon} /></span>
    <div>
      <p className="kind" aria-hidden="true">{kind}</p>
      <h1><Menu className="switch" button={<>{title} <span aria-hidden="true">▾</span></>}>{children}</Menu></h1>
    </div>
    <p className="total">{count}</p>
  </header>
)

export interface Chip { key: string; label: string; clear: () => void }
/** Search, sort, filters and name script. Books and Awards use the same bar; `children` are the filters. */
export function Toolbar({ hint, query, setQuery, mode, setMode, sort, setSort, sorts, reverse, setReverse, lead, group, view, chips, result, onClear, children }: {
  hint: string; query: string; setQuery: (q: string) => void; mode: ViewMode; setMode: (m: ViewMode) => void
  sort: string; setSort: (s: string) => void; sorts: Record<string, string>; reverse: boolean; setReverse: (r: boolean) => void
  lead?: ReactNode; group?: ReactNode; view?: ReactNode; chips: Chip[]; result?: string; onClear: () => void; children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const search = useRef<HTMLInputElement>(null)
  // "/" jumps to the search box, unless it is being typed somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      if ((e.target as Element).closest('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      search.current?.focus()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  const direction = reverse ? 'Restore the usual order' : 'Reverse the order'
  return (
    <div className="toolbar">
      <div className="bar">
        {lead && <div className="group lead">{lead}</div>}
        <div className="search">
          <Icon d={ICONS.search} />
          <label htmlFor={id} className="sr">Search</label>
          <input ref={search} id={id} type="search" placeholder={hint} value={query} onChange={(e) => setQuery(e.target.value)} />
          <kbd aria-hidden="true">/</kbd>
        </div>
        <div className="group">
          {group}
          <label className="sort"><span className="sr">Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <button type="button" className="tool" aria-pressed={reverse} aria-label={direction} title={direction} onClick={() => setReverse(!reverse)}>
            <Icon d={reverse ? ICONS.up : ICONS.down} />
          </button>
          <button type="button" className="tool" aria-expanded={open} aria-controls={`${id}-f`} onClick={() => setOpen(!open)}>
            <Icon d={ICONS.filter} /><span className="word">Filters</span>{chips.length > 0 && ` (${chips.length})`}
          </button>
        </div>
        <div className="group">
          <button type="button" className="tool names-toggle" title="Switch between original and Latin names"
            aria-label={mode === 'original' ? 'Original names. Show Latin' : 'Latin names. Show original'}
            onClick={() => setMode(mode === 'original' ? 'latin' : 'original')}>{mode === 'original' ? 'Orig' : 'Latin'}</button>
          <div className="names"><Choice legend="Names" hideLegend value={mode} onChange={setMode} options={VIEW_MODES} /></div>
          {view}
        </div>
      </div>
      <div className="filters" id={`${id}-f`} hidden={!open}>{children}</div>
      {result && (
        <div className="outcome">
          {/* The head shows the count; this says it aloud as it changes. */}
          <p role="status" className="sr">{result}</p>
          {chips.map((c) => (
            <button key={c.key} type="button" className="chip" onClick={() => { c.clear(); search.current?.focus() }}>
              <span className="sr">Remove filter </span>{c.label}<span aria-hidden="true" className="x">×</span>
            </button>
          ))}
          <button type="button" className="plain" onClick={() => { onClear(); search.current?.focus() }}>Clear all</button>
        </div>
      )}
    </div>
  )
}

/** The form's title and buttons. Stays in view at the top, under the window's title bar. */
export const FormHead = ({ title, submit, done, other, children }: {
  title: string; submit: string; done: boolean; other?: ReactNode; children?: ReactNode
}) => (
  <div className="formhead">
    <h1>{title}</h1>
    <p role="status">{children}</p>
    <div className="actions">
      {other}
      <button type="submit" className="button primary" disabled={!done}>{submit}</button>
    </div>
  </div>
)

interface Question { text: string; action: string; answer: (yes: boolean) => void }
/** Asks before something is lost. Escape and Cancel both mean no. */
export function useConfirm() {
  const [question, setQuestion] = useState<Question | null>(null)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (question && !ref.current?.open) ref.current?.showModal() }, [question])
  const close = (yes: boolean) => { ref.current?.close(); question?.answer(yes); setQuestion(null) }
  const ask = useCallback((text: string, action: string) =>
    new Promise<boolean>((answer) => setQuestion({ text, action, answer })), [])
  const dialog = question && (
    <dialog ref={ref} className="confirm" aria-label={question.action} onCancel={(e) => { e.preventDefault(); close(false) }}>
      <p>{question.text}</p>
      <div className="actions">
        <button type="button" className="button strong" onClick={() => close(true)}>{question.action}</button>
        <button type="button" className="button" autoFocus onClick={() => close(false)}>Cancel</button>
      </div>
    </dialog>
  )
  return [ask, dialog] as const
}

/** What an empty list shows while, or after, the first fetch from GitHub has not worked. */
export function useFetching(what: string) {
  const { status, connection } = useStore()
  if (!connection || status.pulled || status.state === 'pending') return null
  if (status.state === 'saving') return <div className="empty"><h2 role="status">Fetching your {what} from GitHub</h2></div>
  // The reason is already in the bar at the top of the page.
  return (
    <div className="empty">
      <h2>Your {what} could not be fetched</h2>
      <p>Nothing has been changed on GitHub.</p>
      <button type="button" className="button strong" onClick={() => void store.sync()}>Fetch again</button>
    </div>
  )
}
