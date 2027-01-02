// The row of books along the foot of the Deck, and the list of all of them.
import { useLayoutEffect, useRef, useState } from 'react'
import { visibleTabs } from '../../core/deck'
import { NONE, type Selection, banded, choose } from '../../core/select'
import { useBand } from '../../ui/Band'
import { Dialog } from '../../ui/Dialog'

interface Books {
  ids: string[]
  active: string
  name: (id: string) => string
  unsaved: (id: string) => boolean
}

export function DeckTabs({ ids, active, name, unsaved, onPick, onClose, onMore }: Books & {
  onPick: (id: string) => void; onClose: (id: string) => void; onMore: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const row = ref.current!
    const measure = () => setWidth(row.clientWidth)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(row)
    return () => watch.disconnect()
  }, [])
  const { shown, more } = visibleTabs(ids, active, width)
  return (
    <div ref={ref} className={more ? 'booktabs over' : 'booktabs'} role="tablist" aria-label="Books on deck">
      {shown.map((k) => (
        <span key={k} className={k === active ? 'on' : ''}>
          <button type="button" role="tab" aria-selected={k === active} data-tip={name(k)} onClick={() => onPick(k)}>
            <span>{name(k).replace(/\.tre$/, '')}</span>{unsaved(k) && ' ●'}
          </button>
          <button type="button" className="shut" aria-label={`Close ${name(k)}`} onClick={() => onClose(k)}>✕</button>
        </span>
      ))}
      {more && <span className="more"><button type="button" onClick={onMore}>More...</button></span>}
    </div>
  )
}

export function DeckList({ ids, active, name, unsaved, onGo, onClose, onCancel }: Books & {
  onGo: (id: string) => void; onClose: (ids: string[]) => void; onCancel: () => void
}) {
  const [selection, setSelection] = useState<Selection>({ ids: active ? [active] : [], anchor: active })
  const before = useRef<string[]>([])
  const band = useBand('[data-band]', (hits) => setSelection({ ids: banded(before.current, hits), anchor: hits[0] ?? '' }), (_, list) => list.focus({ preventScroll: true }))
  const chosen = ids.filter((k) => selection.ids.includes(k))
  return (
    <Dialog title="Books on Deck" onClose={onCancel}>
      <div className="body">
        <div className="decklist">
          <ul className="pane" tabIndex={-1}
            onPointerDown={(e) => {
              if ((e.target as Element).closest('button') || e.button !== 0) return
              before.current = e.ctrlKey || e.metaKey ? selection.ids : []
              setSelection(before.current.length ? selection : NONE)
              band.start(e)
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); return setSelection({ ids, anchor: ids[0] ?? '' }) }
              const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]
              if (!step) return
              const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-band]')]
              const at = all.indexOf(document.activeElement as HTMLElement) + step
              if (!all[at]) return
              e.preventDefault()
              all[at].focus()
              setSelection((was) => choose(was, ids, ids[at]!, { range: e.shiftKey }))
            }}>
            {ids.map((k) => (
              <li key={k}>
                <button type="button" data-band={k} className={selection.ids.includes(k) ? 'item picked' : 'item'} aria-pressed={selection.ids.includes(k)}
                  onClick={(e) => (e.detail === 0 ? onGo(k) : setSelection((was) => choose(was, ids, k, { toggle: e.ctrlKey || e.metaKey, range: e.shiftKey })))}
                  onDoubleClick={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) onGo(k) }}>
                  <span>{name(k)}{unsaved(k) && ' ●'}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="choices">
            <button type="button" className="button" disabled={chosen.length !== 1} onClick={() => onGo(chosen[0]!)}>Go To</button>
            <button type="button" className="button default" disabled={!chosen.length} onClick={() => onClose(chosen)}>Close</button>
            <button type="button" className="button" disabled={!ids.length} onClick={() => onClose(ids)}>Close All</button>
            <button type="button" className="button" onClick={onCancel}>Cancel</button>
          </div>
        </div>
        <p>{chosen.length} of {ids.length} {ids.length === 1 ? 'book' : 'books'} selected</p>
        {band.element}
      </div>
    </Dialog>
  )
}
