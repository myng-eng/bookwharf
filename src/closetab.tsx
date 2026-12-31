// A tab the bookmarklet opened is an extra one, so finishing there offers to close it.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { store, useStore } from './store'

/** Kept per tab, and across a reload. */
const MARK = 'bookwharf95:from-amazon'
let offer: { saved?: string } | null = null
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const setOffer = (next: typeof offer) => {
  offer = next
  listeners.forEach((fn) => fn())
}

export const markTab = () => sessionStorage.setItem(MARK, '1')
/** Asks once, and only in such a tab. `saved` is the title that was saved, absent when nothing was. */
export function offerClose(saved?: string) {
  if (!sessionStorage.getItem(MARK)) return
  sessionStorage.removeItem(MARK)
  setOffer({ saved })
}

export function CloseTab() {
  const shown = useSyncExternalStore(subscribe, () => offer)
  const { status, connection } = useStore()
  const [refused, setRefused] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  // Closing the tab would cut off a save on its way to GitHub, so it is sent at once and waited for.
  const toSend = !!shown && shown.saved !== undefined && !!connection
  const sending = toSend && (status.state === 'pending' || status.state === 'saving')
  useEffect(() => {
    if (!shown) return
    ref.current?.showModal()
    if (toSend) void store.sync()
  }, [shown])
  if (!shown) return null

  const stay = () => {
    ref.current?.close()
    setOffer(null)
  }
  const text = refused ? 'The browser would not close this tab. Close it yourself to go back to Amazon.'
    : sending ? 'Saving to GitHub…'
    : toSend && status.state === 'offline' ? 'You are offline. The book is kept in this browser and sent to GitHub later.'
    : toSend && status.state === 'error' ? `Not on GitHub yet. ${status.message}`
    : 'Close this tab to go back to Amazon.'
  const heading = shown.saved === undefined ? 'Nothing saved' : `Saved "${shown.saved}"`
  return (
    <dialog ref={ref} className="confirm" aria-label={heading} onCancel={(e) => { e.preventDefault(); stay() }}>
      <h2>{heading}</h2>
      <p role="status">{text}</p>
      <div className="actions">
        <button type="button" className="button strong" disabled={sending} onClick={() => {
          window.close()
          // Still here a moment later means the browser ignored it.
          setTimeout(() => setRefused(true), 500)
        }}>Close tab</button>
        <button type="button" className="button" autoFocus onClick={stay}>Stay here</button>
      </div>
    </dialog>
  )
}
