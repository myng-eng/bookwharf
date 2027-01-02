// Putting books on the Chart Room's deck, one or a selection, asking first when it is many.
import { useSyncExternalStore } from 'react'
import { DECK_LIMIT, getBench, openAll, show } from '../../core/bench'
import { openWindow } from '../../shell/wm'
import { Dialog } from '../../ui/Dialog'

/** More than this many at once is asked about. */
const ASK = 10
type Ask = { ids: string[]; front: string } | { left: number } | null

let ask: Ask = null
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const set = (next: Ask) => {
  ask = next
  listeners.forEach((fn) => fn())
}

function go(ids: string[], front: string) {
  const left = openAll(ids, front)
  openWindow('bindery')
  set(left ? { left } : null)
}
export const openBindery = (id?: string) => {
  if (id) return go([id], id)
  show('home')
  openWindow('bindery')
}
/** `front` is the one left showing. */
export function openBooks(ids: string[], front = ids[ids.length - 1]) {
  if (!front) return
  if (ids.length > ASK) set({ ids, front })
  else go(ids, front)
}

export function OpenAsk() {
  const now = useSyncExternalStore(subscribe, () => ask)
  if (!now) return null
  const close = () => set(null)
  const room = DECK_LIMIT - getBench().open.length
  return (
    <Dialog title="Chart Room" onClose={close}>
      <div className="body">
        {'left' in now ? (
          <>
            <p>The deck holds {DECK_LIMIT} books. {now.left} {now.left === 1 ? 'was' : 'were'} not opened.</p>
            <div className="buttons center"><button type="button" className="button default" onClick={close}>OK</button></div>
          </>
        ) : (
          <>
            <p>Open {now.ids.length} books?</p>
            {now.ids.filter((id) => !getBench().open.includes(id)).length > room && <p>The deck has room for {room} more.</p>}
            <div className="buttons center">
              <button type="button" className="button default" onClick={() => go(now.ids, now.front)}>Yes</button>
              <button type="button" className="button" onClick={close}>No</button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}
