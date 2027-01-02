// Packages waiting in the Chart Room: see what each holds, say where it goes, unpack it.
import { useId, useState } from 'react'
import { discard, repack, unpackTo, useBench } from '../../core/bench'
import { SOURCES } from '../../core/courier'
import { BOOK_DRAG, fileName } from '../../core/files'
import { Icon } from '../../ui/icons'
import type { Book } from '../../core/model'
import { shownName } from '../../core/names'
import { type Package, contentsOf, suggest, without } from '../../core/packages'
import { findBooks } from '../../core/search'
import { useStore } from '../../core/store'
import { Dialog } from '../../ui/Dialog'
import { LastUnpacked, ShipmentSheet, many } from './Shipment'
import { galleon } from '../../ui/ship'
import { DOCK } from '../../ui/voyage'
import { Pixels, type Layer } from '../../ui/Pixels'

const NEW = 'new'
const DOCKED: Layer[] = [{ art: DOCK, view: [0, 0, 300, 140] }, { sprites: [{ sprite: galleon(96), x: 350, y: 154 }] }]
const fileOf = (b: Book) => fileName(shownName(b, 'title'), 'bk')
const nameOf = (p: Package) => p.book.title || 'Untitled'

function Finder({ books, onPick, onClose }: { books: Book[]; onPick: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState('')
  const found = findBooks(books, query).sort((a, b) => fileOf(a).localeCompare(fileOf(b)))
  const chosen = found.find((b) => b.id === picked) ?? found[0]
  return (
    <Dialog title="Deliver to Another Book" onClose={onClose}>
      <form className="body" onSubmit={(e) => { e.preventDefault(); if (chosen) onPick(chosen.id) }}>
        <label className="line"><span>Find:</span><input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="listview">
          <table>
            <thead><tr><th>Name</th><th>Author</th></tr></thead>
            <tbody>
              {found.map((b) => (
                <tr key={b.id} className={chosen?.id === b.id ? 'on' : ''} onClick={() => setPicked(b.id)} onDoubleClick={() => onPick(b.id)}>
                  <td><button type="button" onClick={() => setPicked(b.id)} aria-pressed={chosen?.id === b.id}>{fileOf(b)}</button></td>
                  <td>{shownName(b, 'author')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p role="status">{found.length} {found.length === 1 ? 'book' : 'books'} found.</p>
        <div className="buttons center">
          <button type="submit" className="button default" disabled={!chosen}>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  )
}

export function Packages({ onNothing }: { onNothing: () => void }) {
  const { open, drafts, packages, shipments, unpacked } = useBench()
  const { data } = useStore()
  const [at, setAt] = useState('')
  const [to, setTo] = useState<Record<string, string>>({})
  const [other, setOther] = useState<Record<string, string>>({})
  const [asking, setAsking] = useState<'find' | 'discard' | null>(null)
  const radios = useId()
  // A list that has just arrived is shown ahead of single books.
  const ship = shipments.find((s) => s.id === at) ?? (packages.some((p) => p.id === at) ? undefined : shipments.at(-1))
  const pack = ship ? undefined : (packages.find((p) => p.id === at) ?? packages[0])
  const list = (
    <div className="waiting">
      <p className="label">Waiting</p>
      <div className="list">
        {shipments.map((s) => (
          <button key={s.id} type="button" aria-pressed={s.id === ship?.id} onClick={() => setAt(s.id)}>
            <Icon name="clipper" size={16} /><span>{s.name}<br />{many(s.items.length, 'book')} · Dragnet</span>
          </button>
        ))}
        {packages.map((p) => (
          <button key={p.id} type="button" aria-pressed={p.id === pack?.id} onClick={() => setAt(p.id)}>
            <Icon name="package" size={16} /><span>{nameOf(p)}<br />{SOURCES.find((s) => s.id === p.source)?.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
  if (ship) return <div className="floor">{list}<ShipmentSheet key={ship.id} shipment={ship} /></div>
  if (!pack) {
    return unpacked
      ? <div className="floor"><div className="worksheet"><LastUnpacked /></div></div>
      : <div className="floor empty dock"><div className="scene"><Pixels width={420} height={196} layers={DOCKED} /></div><p>No crates are waiting. Send a book page with Carrier Gull, or haul in a list with Dragnet.</p></div>
  }

  const books = data.books.records
  // A new book still on the bench can take a package too.
  const bookOf = (id: string | undefined) => books.find((b) => b.id === id) ?? (id ? drafts[id]?.book : undefined)
  const nameFor = (id: string) => {
    const d = drafts[id]
    return d ? fileName(d.titles.find((r) => r.shown)?.text ?? '', 'bk') : fileOf(bookOf(id)!)
  }
  const match = suggest(pack.book, books)
  const onBench = open.filter((id) => bookOf(id) && id !== match?.id)
  const extra = other[pack.id]
  const choices = [
    ...(match ? [[match.id, `${fileOf(match)} (suggested)`]] : []),
    ...onBench.map((id) => [id, `${nameFor(id)} (on deck)`]),
    ...(extra && bookOf(extra) && extra !== match?.id && !onBench.includes(extra) ? [[extra, fileOf(bookOf(extra)!)]] : []),
    [NEW, 'A new book'],
  ]
  const dest = choices.some(([id]) => id === to[pack.id]) ? to[pack.id] : (match?.id ?? NEW)
  const contents = contentsOf(pack.book)
  const choose = (id: string) => {
    setOther({ ...other, [pack.id]: id })
    setTo({ ...to, [pack.id]: id })
  }
  return (
    <div className="floor"
      onDragOver={(e) => { if (e.dataTransfer.types.includes(BOOK_DRAG)) e.preventDefault() }}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(BOOK_DRAG)
        if (books.some((b) => b.id === id)) choose(id)
      }}>
      {list}
      <div className="worksheet">
        <section className="sec">
          <h2 className="shead">Contents</h2>
          {contents.map((c) => (
            <div className="pitem" key={c.key}>
              <span>{c.label}:</span>
              <input readOnly aria-label={c.label} value={c.value} />
              <button type="button" className="button x" aria-label={`Leave out ${c.label.toLowerCase()}`} onClick={() => repack({ ...pack, book: without(pack.book, c.key) })}>✕</button>
            </div>
          ))}
          {!contents.length && <p>This crate is empty.</p>}
        </section>
        <section className="sec">
          <h2 className="shead">Deliver to</h2>
          {choices.map(([id, text]) => (
            <label key={id} className="check"><input type="radio" name={radios} checked={dest === id} onChange={() => setTo({ ...to, [pack.id]: id })} />{text}</label>
          ))}
          <div className="buttons start-buttons"><button type="button" className="button" disabled={!books.length} onClick={() => setAsking('find')}>Choose Another...</button></div>
        </section>
        {unpacked && <LastUnpacked />}
        <div className="buttons">
          <button type="button" className="button default" disabled={!contents.length}
            onClick={() => { if (!unpackTo(pack.id, dest === NEW ? undefined : bookOf(dest))) onNothing() }}>Unpack on Deck</button>
          <button type="button" className="button" onClick={() => setAsking('discard')}>Discard Crate</button>
        </div>
      </div>
      {asking === 'find' && <Finder books={books} onClose={() => setAsking(null)}
        onPick={(id) => { choose(id); setAsking(null) }} />}
      {asking === 'discard' && (
        <Dialog title="Chart Room" onClose={() => setAsking(null)}>
          <div className="body">
            <p>Discard the crate for {nameOf(pack)}?</p>
            <div className="buttons center">
              <button type="button" className="button" onClick={() => { discard(pack.id); setAsking(null) }}>Discard</button>
              <button type="button" className="button default" onClick={() => setAsking(null)}>Cancel</button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
