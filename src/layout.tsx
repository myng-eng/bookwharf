import { type ReactNode, type Ref, useCallback, useEffect, useId, useRef, useState } from 'react'
import { store, useStore } from './store'
import type { Status } from './sync'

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
        onClick={(e) => { if ((e.target as Element).closest('a, button')) panel.current?.hidePopover() }}>{children}</div>
    </>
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
      <p className="box-title" aria-hidden="true">Bookwharf</p>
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
