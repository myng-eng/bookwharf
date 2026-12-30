import { useState } from 'react'
import { Area, External, Language, Lines, Link, NameFields, Select, Written, counted } from '../fields'
import { type Chip, FormHead, SAVE_STATE, Section, Toolbar, useConfirm, useFetching } from '../layout'
import {
  AVAILABILITY, type Award, type AwardFilters, type Book, NO_AWARD_FILTERS, RESULTS, type ViewMode, availability, booksOf, languageName,
  newAward, selectAwards, shownTitle, tidyNames,
} from '../model'
import { parseDraft } from '../data'
import { back } from '../nav'
import { readPref, usePref, writePref } from '../prefs'
import { store, useStore } from '../store'
import { Window, WindowControls } from '../window'

const linked = (books: Book[], id: string) =>
  books.flatMap((book) => book.vias.flatMap((via) => (via.type === 'award' && via.awardId === id ? [{ book, via }] : [])))
    .sort((a, b) => b.via.year.localeCompare(a.via.year))

/** How far the books of one award have got, in the same colours and order as the Books page. */
function Depth({ books }: { books: Book[] }) {
  const parts = AVAILABILITY.map((a) => ({ ...a, n: books.filter((b) => availability(b) === a.key).length })).filter((a) => a.n)
  return (
    <div className="depth">
      <div className="depth-bar" aria-hidden="true">{parts.map((p) => <i key={p.key} className={`tone-${p.key}`} style={{ flexGrow: p.n }} />)}</div>
      <p><strong>{counted(books.length, 'book')}</strong>: {parts.map((p) => `${p.n} ${p.label.toLowerCase()}`).join(', ')}</p>
    </div>
  )
}

function AwardCard({ award, books, mode }: { award: Award; books: Book[]; mode: ViewMode }) {
  return (
    <li className="card">
      <h3><a href={`#/awards/${award.id}`}>
        {award.title ? <Written shown={shownTitle(award, mode)} language={award.language} what="title" /> : 'Untitled award'}
      </a></h3>
      {(award.language || award.link) && (
        <p>{award.language && languageName(award.language)}{award.language && award.link && ', '}{award.link && <External href={award.link}>website</External>}</p>
      )}
      {award.description && <p className="quiet">{award.description}</p>}
      {books.length > 0 && <Depth books={books} />}
    </li>
  )
}

export function Awards({ mode, setMode, filters, setFilters }: {
  mode: ViewMode; setMode: (m: ViewMode) => void; filters: AwardFilters; setFilters: (f: AwardFilters) => void
}) {
  const { data } = useStore()
  const [collapsed, setCollapsed] = usePref<string[]>('collapsedAwards', [])
  const awards = data.awards.records
  const books = data.books.records
  const set = (part: Partial<AwardFilters>) => setFilters({ ...filters, ...part })
  const shown = selectAwards(awards, books, filters, mode)
  const languages = [...new Set(awards.map((a) => a.language))].filter(Boolean).sort((a, b) => languageName(a).localeCompare(languageName(b)))
  const years = [...new Set(books.flatMap((b) => b.vias.flatMap((v) => (v.type === 'award' && v.year ? [v.year] : []))))].sort().reverse()
  const chips: Chip[] = ([['language', 'Language', languageName(filters.language)], ['year', 'Award year', filters.year]] as const)
    .filter(([k]) => filters[k]).map(([k, name, value]) => ({ key: k, label: `${name}: ${value}`, clear: () => set({ [k]: '' }) }))
  const filtering = chips.length > 0 || filters.query.trim() !== ''
  const waiting = useFetching('awards')
  if (awards.length === 0) {
    return (
      <>
        <h1 className="sr">Awards</h1>
        {waiting ?? (
          <div className="empty cta">
            <h2>No awards yet</h2>
            <p>Add one here, or while logging a book.</p>
            <a className="button primary" href="#/awards/new">Add award</a>
          </div>
        )}
      </>
    )
  }
  const groups = [
    { key: 'with', name: 'With books', note: 'You logged a book from it', list: shown.filter((a) => booksOf(books, a.id).length) },
    { key: 'without', name: 'No books yet', note: 'Nothing logged from it', list: shown.filter((a) => !booksOf(books, a.id).length) },
  ]
  return (
    <>
      <h1 className="sr">Awards</h1>
      <Toolbar hint="Award or sub prize" query={filters.query} setQuery={(query) => set({ query })} mode={mode} setMode={setMode}
        add={{ href: '#/awards/new', label: 'Add award' }} chips={chips} onClear={() => setFilters({ ...NO_AWARD_FILTERS, sort: filters.sort })}
        result={filtering ? `${shown.length} of ${counted(awards.length, 'award')}` : undefined}>
        <Select label="Language" empty="Any" value={filters.language} onChange={(language) => set({ language })}
          options={Object.fromEntries(languages.map((l) => [l, languageName(l)]))} />
        <Select label="Award year" empty="Any" value={filters.year} onChange={(year) => set({ year })}
          options={Object.fromEntries(years.map((y) => [`${y}`, y]))} />
        <Select label="Sort by" value={filters.sort} onChange={(sort) => set({ sort: sort as AwardFilters['sort'] })}
          options={{ title: 'Title', books: 'Most books', added: 'Newest added' }} />
      </Toolbar>
      <div className="list">
        {shown.length === 0 && <div className="empty"><h2>No award matches</h2><p>Check the spelling, or remove a filter.</p></div>}
        {groups.filter((g) => g.list.length).map((g) => {
          const isOpen = !collapsed.includes(g.key)
          return (
            <Section key={g.key} name={g.name} note={g.note} count={g.list.length} open={isOpen}
              onToggle={() => setCollapsed(isOpen ? [...collapsed, g.key] : collapsed.filter((k) => k !== g.key))}>
              <ul className="cards">{g.list.map((a) => <AwardCard key={a.id} award={a} books={booksOf(books, a.id)} mode={mode} />)}</ul>
            </Section>
          )
        })}
      </div>
    </>
  )
}

export function AwardForm({ id, mode }: { id: string; mode: ViewMode }) {
  const { data, status } = useStore()
  const [ask, dialog] = useConfirm()
  const isNew = id === 'new'
  // A new award stays a local draft until Save puts it in the catalog.
  const [draft, setDraft] = useState<Award>(() => (isNew && parseDraft('awards', readPref('awardDraft', null))) || newAward())
  const [deleted, setDeleted] = useState(false)
  const stored = data.awards.records.find((a) => a.id === (isNew ? draft.id : id))
  const award = stored ?? (isNew ? draft : undefined)
  if (deleted) return null
  if (!award) {
    return (
      <Window label="Award not found" onClose={() => back('#/awards')}>
        <div className="empty"><WindowControls /><h1>Award not found</h1><p><a href="#/awards">Back to awards</a></p></div>
      </Window>
    )
  }
  const set = (part: Partial<Award>) => {
    const next = { ...award, ...part }
    if (stored) store.put('awards', next)
    else {
      setDraft(next)
      writePref('awardDraft', next)
    }
  }
  const books = linked(data.books.records, award.id)
  const leave = () => back('#/awards')
  const save = () => {
    if (!award.title.trim()) return
    if (!stored) {
      store.put('awards', tidyNames(award))
      writePref('awardDraft', null)
    } else if (JSON.stringify(tidyNames(award)) !== JSON.stringify(award)) {
      store.put('awards', tidyNames(award))
    }
    leave()
  }
  // Closing keeps everything: an edit is tidied like Done, and a new award stays a draft.
  const close = () => (stored && award.title.trim() ? save() : leave())
  const cancel = async () => {
    const untouched = JSON.stringify({ ...award, id: '', createdAt: '', updatedAt: '' }) === JSON.stringify({ ...newAward(), id: '', createdAt: '', updatedAt: '' })
    if (!untouched && !(await ask('Discard what you entered for this award?', 'Discard'))) return
    setDeleted(true)
    writePref('awardDraft', null)
    leave()
  }
  const remove = async () => {
    const users = [...new Set(books.map(({ book }) => book))]
    const entries = users.length
      ? ` ${counted(users.length, 'book')} will lose the "Found via" entry for it, with its year, sub prize and result. The ${users.length === 1 ? 'book itself stays' : 'books themselves stay'}.`
      : ''
    if (!(await ask(`Delete "${award.title || 'Untitled award'}"?${entries} This also removes it on your other devices.`, 'Delete award'))) return
    setDeleted(true)
    for (const book of users) store.put('books', { ...book, vias: book.vias.filter((v) => v.type !== 'award' || v.awardId !== award.id) })
    store.remove('awards', award.id)
    leave()
  }
  return (
    <Window label={isNew ? 'Add award' : 'Edit award'} onClose={close}>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); save() }}>
        <FormHead title={isNew ? 'Add award' : 'Edit award'} submit={isNew ? 'Save' : 'Done'} done={!!award.title.trim()} other={isNew
          ? <button type="button" className="button" onClick={() => void cancel()}>Cancel</button>
          : <button type="button" className="button" onClick={() => void remove()}>Delete award</button>}>
          {!award.title.trim() ? 'Enter a title to save this award.' : !isNew && SAVE_STATE[status.state]}
        </FormHead>
        <Section name="Award" note="Add alt titles for translations or romanizations. The Latin view shows the first Latin one.">
          <NameFields record={award} fields={['title']} onChange={set} first={isNew && !award.title} />
          <div className="pair">
            <Language value={award.language} onChange={(language) => set({ language })} />
            <Link label="Website" value={award.link} onChange={(link) => set({ link })} />
          </div>
          <Area label="Short description" rows={2} value={award.description} onChange={(description) => set({ description })} />
        </Section>
        <Section name="Sub prizes" note="Offered as choices when you log a book.">
          <Lines label="One per line" value={award.subPrizes} onChange={(subPrizes) => set({ subPrizes })} />
        </Section>
        {stored && (
          <Section name="Books" note="Logged from this award." count={books.length}>
            {books.length === 0 ? <p className="quiet">None yet. Choose this award under Found via when you log a book.</p> : (
              <ul className="lines">
                {books.map(({ book, via }) => (
                  <li key={via.id}>
                    <a href={`#/books/${book.id}`}><Written shown={shownTitle(book, mode)} language={book.language} what="title" /></a>
                    <span className="quiet">{[via.year, via.subPrize, via.result && RESULTS[via.result].toLowerCase()].filter(Boolean).join(', ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
        {dialog}
      </form>
    </Window>
  )
}
