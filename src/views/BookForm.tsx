import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Area, AuthorFields, Check, Choice, Language, Link, Select, Text, TitleFields } from '../fields'
import {
  AVAILABILITY, type Award, type AwardResult, type Book, EBOOK_STATUS, type Ebook, RESULTS, VIA_TYPES, type Via, availability,
  isLatin, newAward, newBook, newEbook, newVia,
} from '../model'
import { readPref, writePref } from '../prefs'
import { store, useStore } from '../store'

function QuickAward({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState('')
  const [language, setLanguage] = useState('')
  const add = () => {
    const award = { ...newAward(), title: title.trim(), titleLatin: isLatin(title), language }
    store.put('awards', award)
    onDone(award.id)
  }
  // Enter adds the award. Left alone, it would submit the book form around it and drop the award.
  // While a Japanese or Chinese keyboard is composing, Enter only confirms the characters.
  const onEnter = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return
    e.preventDefault()
    if (title.trim()) add()
  }
  return (
    <div className="quick" onKeyDown={onEnter}>
      <div className="row">
        <Text label="New award title" value={title} onChange={setTitle} autoFocus />
        <Language value={language} onChange={setLanguage} />
      </div>
      <div className="actions">
        <button type="button" className="button" disabled={!title.trim()} onClick={add}>Add award</button>
        <button type="button" className="button" onClick={onCancel}>Cancel</button>
      </div>
      <p className="hint">Sub prizes, description and link can be filled in later under Awards.</p>
    </div>
  )
}

function ViaFields({ via, awards, onChange }: { via: Via; awards: Award[]; onChange: (v: Via) => void }) {
  const [adding, setAdding] = useState(false)
  const picker = useRef<HTMLDivElement>(null)
  if (via.type === 'social') {
    return (
      <div className="row">
        <Text label="Where" placeholder="Site, account or person" value={via.source} onChange={(source) => onChange({ ...via, source })} />
        <Link label="Post link" value={via.link} onChange={(link) => onChange({ ...via, link })} />
      </div>
    )
  }
  if (via.type === 'personal') return <Text label="Note" value={via.note} onChange={(note) => onChange({ ...via, note })} />
  const award = awards.find((a) => a.id === via.awardId)
  const names = [...awards].sort((a, b) => a.title.localeCompare(b.title))
    .map((a) => [a.id, a.title + (a.altTitle ? ` (${a.altTitle})` : '')])
  const close = (focus: 'select' | 'button', awardId?: string) => {
    flushSync(() => {
      setAdding(false)
      if (awardId) onChange({ ...via, awardId })
    })
    picker.current?.querySelector<HTMLElement>(focus)?.focus()
  }
  return (
    <>
      {adding
        ? <QuickAward onCancel={() => close('button')} onDone={(awardId) => close('select', awardId)} />
        : (
          <div className="with-button" ref={picker}>
            <Select label="Award name" empty="Choose an award" value={award ? via.awardId : ''} options={Object.fromEntries(names)}
              onChange={(awardId) => onChange({ ...via, awardId })} />
            <button type="button" className="button" onClick={() => setAdding(true)}>New award</button>
          </div>
        )}
      <div className="row">
        <Text label="Year" inputMode="numeric" value={via.year} onChange={(year) => onChange({ ...via, year: year.trim() })} />
        <Text label="Sub prize" options={award?.subPrizes} value={via.subPrize} onChange={(subPrize) => onChange({ ...via, subPrize })} />
        <Select label="Result" value={via.result} options={RESULTS} onChange={(r) => onChange({ ...via, result: r as AwardResult })} />
      </div>
    </>
  )
}

export function BookForm({ id }: { id: string }) {
  const { data, status } = useStore()
  const isNew = id === 'new'
  // A new book stays a local draft until it has a title, then moves into the catalog.
  const [draft, setDraft] = useState<Book>(() => (isNew && readPref<Book | null>('draft', null)) || newBook())
  const stored = data.books.records.find((b) => b.id === (isNew ? draft.id : id))
  const [deleted, setDeleted] = useState(false)
  // Where keyboard focus goes when the entry that held it is removed.
  const viaHeading = useRef<HTMLHeadingElement>(null)
  const ebooksHeading = useRef<HTMLHeadingElement>(null)
  const book = stored ?? (isNew ? draft : undefined)
  const title = isNew ? 'Add book' : 'Edit book'
  useEffect(() => { if (stored && isNew) writePref('draft', null) }, [stored, isNew])

  if (deleted) return null
  if (!book) {
    return (
      <div className="page">
        <h1>Book not found</h1>
        <p>{status.state === 'saving' ? 'Still fetching from GitHub.' : 'It may have been deleted on another device.'}</p>
        <p><a href="#/books">Back to books</a></p>
      </div>
    )
  }
  const set = (part: Partial<Book>) => {
    const next = { ...book, ...part }
    if (stored || next.title.trim()) store.put('books', next)
    else {
      setDraft(next)
      writePref('draft', next)
    }
  }
  const setVia = (v: Via) => set({ vias: book.vias.map((x) => (x.id === v.id ? v : x)) })
  const setEbook = (eid: string, part: Partial<Ebook>) =>
    set({ ebooks: book.ebooks.map((x) => (x.id === eid ? { ...x, ...part } : x)) })
  const group = AVAILABILITY.find((a) => a.key === availability(book))!
  const leave = () => { location.hash = '#/books' }

  return (
    <form className="page" noValidate onSubmit={(e) => { e.preventDefault(); if (book.title.trim()) leave() }}>
      <h1>{title}</h1>
      <p className="hint">{stored ? 'Changes are kept as you type.' : 'The book joins your catalog once it has a title.'}</p>

      <section className="part">
        <h2 ref={viaHeading} tabIndex={-1}>Via</h2>
        {book.vias.map((v) => (
          <fieldset className="entry" key={v.id}>
            <legend>{VIA_TYPES[v.type]}</legend>
            <ViaFields via={v} awards={data.awards.records} onChange={setVia} />
            <button type="button" className="button" onClick={() => {
              set({ vias: book.vias.filter((x) => x.id !== v.id) })
              viaHeading.current?.focus()
            }}>
              Remove<span className="sr"> {VIA_TYPES[v.type]} via</span>
            </button>
          </fieldset>
        ))}
        <p id="via-add">{book.vias.length ? 'Found it somewhere else too?' : 'Where did you find it?'}</p>
        <div className="actions" role="group" aria-labelledby="via-add">
          {(Object.keys(VIA_TYPES) as Via['type'][]).map((t) => (
            <button key={t} type="button" className="button" onClick={() => set({ vias: [...book.vias, newVia(t)] })}>{VIA_TYPES[t]}</button>
          ))}
        </div>
      </section>

      <section className="part">
        <h2>Book</h2>
        <TitleFields record={book} onChange={set} />
        {stored && !book.title.trim() && <p className="problem" role="alert">This book has no title. It is listed as Untitled.</p>}
        <AuthorFields record={book} onChange={set} />
        <Language value={book.language} onChange={(language) => set({ language })} />
      </section>

      <section className="part">
        <h2 ref={ebooksHeading} tabIndex={-1}>Ebooks</h2>
        <p>Availability: <strong>{group.label}</strong>. {group.meaning}.</p>
        {book.ebooks.map((e, i) => (
          <fieldset className="entry" key={e.id}>
            <legend>Ebook {i + 1}</legend>
            <Choice legend="Status" value={e.status} options={EBOOK_STATUS} onChange={(s) => setEbook(e.id, { status: s })} />
            <div className="row">
              <Language value={e.language} onChange={(language) => setEbook(e.id, { language })} />
              <Link value={e.link} onChange={(link) => setEbook(e.id, { link })} />
            </div>
            <details>
              <summary>Title and author of this ebook{e.title && `: ${e.title}`}</summary>
              <TitleFields record={e} onChange={(p) => setEbook(e.id, p)} />
              <AuthorFields record={e} onChange={(p) => setEbook(e.id, p)} />
            </details>
            <button type="button" className="button" onClick={() => {
              set({ ebooks: book.ebooks.filter((x) => x.id !== e.id) })
              ebooksHeading.current?.focus()
            }}>
              Remove<span className="sr"> ebook {i + 1}</span>
            </button>
          </fieldset>
        ))}
        {book.ebooks.length === 0 && (
          <Check label="I checked, and there is no ebook edition" checked={book.noEbook} onChange={(noEbook) => set({ noEbook })} />
        )}
        <div className="actions">
          <button type="button" className="button" onClick={() => set({ noEbook: false, ebooks: [...book.ebooks, newEbook(book)] })}>Add ebook</button>
        </div>
      </section>

      <section className="part">
        <h2>Notes</h2>
        <Area label="Notes about this book" value={book.notes} onChange={(notes) => set({ notes })} />
      </section>

      <div className="actions finish">
        <button type="submit" className="button primary" disabled={!book.title.trim()}>Done</button>
        <button type="button" className="button" onClick={() => {
          if (!confirm(stored ? `Delete "${book.title || 'Untitled'}"?` : 'Discard this draft?')) return
          setDeleted(true)
          writePref('draft', null)
          if (stored) store.remove('books', book.id)
          leave()
        }}>{stored ? 'Delete book' : 'Discard draft'}</button>
        {!book.title.trim() && <p className="hint">Enter a title to finish.</p>}
      </div>
    </form>
  )
}
