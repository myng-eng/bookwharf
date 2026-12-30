import { useState } from 'react'
import { Area, External, Language, Lines, Link, TitleFields, Written } from '../fields'
import { type Award, type Book, RESULTS, type ViewMode, languageName, newAward, shownTitle } from '../model'
import { store, useStore } from '../store'

const linked = (books: Book[], id: string) =>
  books.flatMap((book) => book.vias.flatMap((via) => (via.type === 'award' && via.awardId === id ? [{ book, via }] : [])))
    .sort((a, b) => b.via.year.localeCompare(a.via.year))
const plural = (n: number) => `${n} ${n === 1 ? 'book' : 'books'}`

export function Awards({ mode }: { mode: ViewMode }) {
  const { data } = useStore()
  const awards = [...data.awards.records].sort((a, b) => shownTitle(a, mode).text.localeCompare(shownTitle(b, mode).text))
  return (
    <div className="page">
      <div className="head">
        <h1>Awards</h1>
        <a className="button primary" href="#/awards/new">Add award</a>
      </div>
      {awards.length === 0 && <p>No awards yet. Add one here, or while logging a book.</p>}
      <ul className="rows">
        {awards.map((a) => (
          <li key={a.id}>
            <h2><a href={`#/awards/${a.id}`}>
              {a.title ? <Written shown={shownTitle(a, mode)} language={a.language} what="title" /> : 'Untitled award'}
            </a></h2>
            <p className="quiet">
              {[a.language && languageName(a.language), plural(new Set(linked(data.books.records, a.id).map((l) => l.book.id)).size)].filter(Boolean).join(', ')}
              {a.link && <>, <External href={a.link}>reference</External></>}
            </p>
            {a.description && <p>{a.description}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AwardForm({ id, mode }: { id: string; mode: ViewMode }) {
  const { data } = useStore()
  const isNew = id === 'new'
  const [draft, setDraft] = useState<Award>(newAward)
  const [deleted, setDeleted] = useState(false)
  const stored = data.awards.records.find((a) => a.id === (isNew ? draft.id : id))
  const award = stored ?? (isNew ? draft : undefined)
  if (deleted) return null
  if (!award) {
    return <div className="page"><h1>Award not found</h1><p><a href="#/awards">Back to awards</a></p></div>
  }
  const set = (part: Partial<Award>) => {
    const next = { ...award, ...part }
    if (stored || next.title.trim()) store.put('awards', next)
    else setDraft(next)
  }
  const books = linked(data.books.records, award.id)
  const leave = () => { location.hash = '#/awards' }
  return (
    <form className="page" noValidate onSubmit={(e) => { e.preventDefault(); if (award.title.trim()) leave() }}>
      <h1>{isNew ? 'Add award' : 'Edit award'}</h1>
      <p className="hint">{stored ? 'Changes are kept as you type.' : 'The award is kept once it has a title.'}</p>
      <section className="part">
        <TitleFields record={award} onChange={set} />
        <Language value={award.language} onChange={(language) => set({ language })} />
        <Lines label="Sub prizes, one per line" value={award.subPrizes} onChange={(subPrizes) => set({ subPrizes })} />
        <Area label="Short description" value={award.description} onChange={(description) => set({ description })} />
        <Link label="Reference link" value={award.link} onChange={(link) => set({ link })} />
      </section>
      {stored && (
        <section className="part">
          <h2>Books found through this award</h2>
          {books.length === 0 ? <p>None yet.</p> : (
            <ul className="rows">
              {books.map(({ book, via }) => (
                <li key={via.id}>
                  <a href={`#/books/${book.id}`}><Written shown={shownTitle(book, mode)} language={book.language} what="title" /></a>
                  <span className="quiet"> {[via.year, via.subPrize, RESULTS[via.result].toLowerCase()].filter(Boolean).join(', ')}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <div className="actions finish">
        <button type="submit" className="button primary" disabled={!award.title.trim()}>Done</button>
        {stored && (
          <button type="button" className="button" disabled={books.length > 0} onClick={() => {
            if (!confirm(`Delete "${award.title}"?`)) return
            setDeleted(true)
            store.remove('awards', award.id)
            leave()
          }}>Delete award</button>
        )}
        {books.length > 0 && <p className="hint">To delete this award, first remove it from the books above.</p>}
      </div>
    </form>
  )
}
