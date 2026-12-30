import { type ReactNode, type Ref, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { Choice } from './fields'
import type { ViewMode } from './model'
import { store, useStore } from './store'
import type { Status } from './sync'
import { WindowControls } from './window'

export const VIEW_MODES: Record<ViewMode, string> = { original: 'Original', latin: 'Latin' }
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

/** Wide enough for a side column. styles.css uses the same width. */
const WIDE = '(min-width: 64rem)'
const watchWide = (changed: () => void) => {
  const query = matchMedia(WIDE)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}
const useWide = () => useSyncExternalStore(watchWide, () => matchMedia(WIDE).matches)

export interface Chip { key: string; label: string; clear: () => void }
/** Search, filters, name script and the add button. Books and Awards use the same one. A side column when wide. */
export function Toolbar({ hint, query, setQuery, mode, setMode, add, also, chips, result, onClear, children }: {
  hint: string; query: string; setQuery: (q: string) => void; mode: ViewMode; setMode: (m: ViewMode) => void
  add: { href: string; label: string }; also?: { href: string; label: string }; chips: Chip[]; result?: string; onClear: () => void; children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const search = useRef<HTMLInputElement>(null)
  const wide = useWide()
  // Tab order follows the screen: the add button leads the side column and ends the top row.
  const adds = (
    <div className="adds">
      <a className="button primary add" href={add.href}>{add.label}</a>
      {also && <a className="button" href={also.href}>{also.label}</a>}
    </div>
  )
  return (
    <div className="toolbar">
      <div className="tools">
        {wide && adds}
        <div className="search">
          <label htmlFor={id}>Search</label>
          <input ref={search} id={id} type="search" placeholder={hint} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {!wide && (
          <button type="button" className="button filter-toggle" aria-expanded={open} aria-controls={`${id}-f`} onClick={() => setOpen(!open)}>
            Filter and sort{chips.length > 0 && ` (${chips.length})`}
          </button>
        )}
        <div className="names"><Choice legend="Names" value={mode} onChange={setMode} options={VIEW_MODES} /></div>
        {!wide && adds}
      </div>
      <div className="filters" id={`${id}-f`} hidden={!wide && !open}>{children}</div>
      {result && (
        <div className="result">
          <p role="status">{result}</p>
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

/** The form's title and buttons. Stays in view at the top, with the window's icons in the far corner. */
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
    <WindowControls />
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
