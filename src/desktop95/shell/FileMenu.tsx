// The right-click menu on files, and the boxes its commands ask through.
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { addIntel, deleteBooks, getBench } from '../core/bench'
import type { Item } from '../core/files'
import { EBOOK_STATUS, VIA_TYPES, type Via, languageName, newVia, safeUrl } from '../core/model'
import { store } from '../core/store'
import { openWindow, scale } from './wm'
import { ViaSlip } from '../apps/chartroom/ViaSlip'
import { openBooks } from '../apps/chartroom/openBooks'
import { Dialog } from '../ui/Dialog'
import { ToTheLocker, sendDown } from '../apps/locker/Locker'
import { type Entry, List, useOutside } from '../ui/Menu'

const isBook = (i: Item) => i.icon === 'bk' && !i.binned

/** The book files among these, and what can be done to them. */
export function fileCommands(items: Item[]) {
  return { books: items.filter(isBook), one: items.length === 1 && isBook(items[0]) ? items[0] : undefined }
}

/** The one file among these that has a property sheet: a book or an award that is not in the Locker. */
export const sheetOf = (items: Item[]) => (items.length === 1 && !items[0].binned && (items[0].icon === 'bk' || items[0].icon === 'awd') ? items[0] : undefined)

function shipLink(item: Item | undefined): Entry {
  const book = item && store.getSnapshot().data.books.records.find((b) => b.id === item.id)
  const links = (book?.ebooks ?? []).flatMap((e) => {
    const url = safeUrl(e.link)
    return url ? [{ url, label: `${e.language ? languageName(e.language) : 'Ship'}, ${EBOOK_STATUS[e.status]}` }] : []
  })
  const go = (url: string) => () => void window.open(url, '_blank', 'noopener,noreferrer')
  if (links.length > 1) return { label: 'Open Ship Link', key: 5, items: links.map((l) => ({ label: l.label, run: go(l.url) })) }
  return { label: 'Open Ship Link', key: 5, run: links[0] && go(links[0].url) }
}

interface Shown { x: number; y: number; items: Item[]; from: HTMLElement }

export function useFileMenu(open: (item: Item) => void) {
  const [menu, setMenu] = useState<Shown | null>(null)
  const [deleting, setDeleting] = useState<Item[] | null>(null)
  const [tagging, setTagging] = useState<Item[] | null>(null)
  const ref = useOutside(!!menu, () => setMenu(null))

  const remove = (items: Item[]) => { const { books } = fileCommands(items); if (books.length) setDeleting(books) }
  const intel = (items: Item[]) => { const { books } = fileCommands(items); if (books.length) setTagging(books) }
  const properties = (items: Item[]) => { const one = sheetOf(items); if (one) openWindow(one.icon === 'bk' ? 'properties' : 'award', one.id) }

  /** Shows the menu for these files at the pointer, or under the file for the keyboard's menu key. */
  const show = (e: { clientX: number; clientY: number; currentTarget: Element; preventDefault: () => void }, items: Item[]) => {
    e.preventDefault()
    const from = e.currentTarget as HTMLElement
    const bounds = from.getBoundingClientRect()
    const x = e.clientX || bounds.left, y = e.clientY || bounds.bottom
    setMenu({ x: Math.min(x / scale, innerWidth / scale - 320), y: Math.min(y / scale, innerHeight / scale - 170), items, from })
  }

  const entries = (items: Item[]): Entry[] => {
    if (items.every((i) => i.binned)) return [{ label: 'Restore', run: () => items.forEach((i) => store.restore(i.binned!, i.id)) }]
    const { books, one } = fileCommands(items)
    if (!books.length) {
      return [{ label: 'Open', run: items.length === 1 ? () => open(items[0]) : undefined }, null, { label: 'Delete' }, null, { label: 'Properties', key: 1, run: sheetOf(items) && (() => properties(items)) }]
    }
    return [
      { label: 'Open', run: () => openBooks(books.map((b) => b.id)) },
      shipLink(one),
      null,
      { label: 'Add Intel...', run: () => intel(books) },
      { label: 'Delete', run: () => remove(books) },
      null,
      { label: 'Properties', key: 1, run: one && (() => properties(books)) },
    ]
  }

  const element = (
    <>
      {menu && createPortal(
        <div className="textmenu" ref={ref} style={{ left: menu.x, top: menu.y }} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => e.stopPropagation()}>
          {/* Focus goes back to the file first, so a window the command opens can then take it. */}
          <List items={entries(menu.items)} onDone={() => { menu.from.focus(); setMenu(null) }} />
        </div>, document.body)}
      {deleting && <ConfirmDelete items={deleting} onClose={() => setDeleting(null)} />}
      {tagging && <AddIntel items={tagging} onClose={() => setTagging(null)} />}
    </>
  )
  return { show, remove, intel, properties, element }
}

function ConfirmDelete({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const unsaved = items.some((i) => getBench().drafts[i.id])
  return (
    <Dialog title={items.length === 1 ? 'Confirm File Delete' : 'Confirm Multiple File Delete'} onClose={onClose}>
      <div className="body">
        <ToTheLocker>
          <p>Send {items.length === 1 ? items[0].name : `these ${items.length} files`} to Davy Jones' Locker?</p>
          {unsaved && <p>Unsaved changes will be lost.</p>}
        </ToTheLocker>
        <div className="buttons center">
          <button type="button" className="button default" onClick={() => { deleteBooks(items.map((i) => i.id)); onClose(); sendDown(items.length === 1 ? items[0].name : `${items.length} files`) }}>Yes</button>
          <button type="button" className="button" onClick={onClose}>No</button>
        </div>
      </div>
    </Dialog>
  )
}

function AddIntel({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const [via, setVia] = useState<Via>(() => newVia('personal'))
  return (
    <Dialog title="Add Intel" onClose={onClose}>
      <form className="body" onSubmit={(e) => { e.preventDefault(); addIntel(items.map((i) => i.id), via); onClose() }}>
        <p>Add to {items.length === 1 ? items[0].name : `${items.length} books`}:</p>
        <div className="radios" role="radiogroup" aria-label="Kind of Intel">
          {(Object.keys(VIA_TYPES) as Via['type'][]).map((t) => (
            <label key={t} className="check"><input type="radio" name="intel" checked={via.type === t} onChange={() => setVia(newVia(t))} />{VIA_TYPES[t]}</label>
          ))}
        </div>
        <ViaSlip via={via} onChange={setVia} />
        <div className="buttons center">
          <button type="submit" className="button default" disabled={via.type === 'award' && !via.awardId}>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  )
}
