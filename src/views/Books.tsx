import { useId, useState } from 'react'
import { Choice, External, Select, Written, counted } from '../fields'
import {
  AVAILABILITY, type Award, type Availability, type Book, EBOOK_STATUS, type Filters, NO_FILTERS, RESULTS, VIA_TYPES, type Via,
  type ViewMode, availability, languageName, selectBooks, shownAuthor, shownTitle,
} from '../model'
import { usePref } from '../prefs'
import { useStore } from '../store'

export const VIEW_MODES: Record<ViewMode, string> = { original: 'Original', latin: 'Latin' }

function ViaLine({ via, awards, mode }: { via: Via; awards: Award[]; mode: ViewMode }) {
  if (via.type === 'award') {
    const award = awards.find((a) => a.id === via.awardId)
    const rest = [via.year, via.subPrize, RESULTS[via.result].toLowerCase()].filter(Boolean).join(', ')
    if (!award) return <>Award not chosen, {rest}</>
    return <><Written shown={shownTitle(award, mode)} language={award.language} what="title" />, {rest}</>
  }
  if (via.type === 'social') return <External href={via.link}>{via.source || VIA_TYPES.social}</External>
  return <>{via.note || VIA_TYPES.personal}</>
}

function Card({ book, awards, mode }: { book: Book; awards: Award[]; mode: ViewMode }) {
  const title = shownTitle(book, mode)
  const author = shownAuthor(book, mode)
  return (
    <li className="card">
      <h3>
        <a href={`#/books/${book.id}`}>
          {title.text ? <Written shown={title} language={book.language} what="title" /> : 'Untitled'}
        </a>
      </h3>
      <p>
        {author.text && <Written shown={author} language={book.language} what="author" />}
        {author.text && book.language && ', '}
        {book.language && languageName(book.language)}
      </p>
      {book.vias.length > 0 && (
        <p className="quiet">Via {book.vias.map((v, i) => (
          <span key={v.id}>{i > 0 && '; '}<ViaLine via={v} awards={awards} mode={mode} /></span>
        ))}</p>
      )}
      {book.ebooks.length > 0 && (
        <ul className="editions" aria-label="Ebooks">
          {book.ebooks.map((e) => (
            <li key={e.id}>
              <External href={e.link}>{e.language ? `${languageName(e.language)} ebook` : 'Ebook'}</External>
              <strong>{EBOOK_STATUS[e.status]}</strong>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

export function Books({ mode, setMode, filters, setFilters }: {
  mode: ViewMode; setMode: (m: ViewMode) => void; filters: Filters; setFilters: (f: Filters) => void
}) {
  const { data, status, connection } = useStore()
  const books = data.books.records
  const awards = data.awards.records
  const [collapsed, setCollapsed] = usePref<Availability[]>('collapsed', [])
  const [open, setOpen] = useState(false)
  const searchId = useId()
  const set = (part: Partial<Filters>) => setFilters({ ...filters, ...part })

  const shown = selectBooks(books, awards, filters, mode)
  const active = (['language', 'via', 'award', 'year', 'result'] as const).filter((k) => filters[k]).length
  const filtering = active > 0 || filters.query.trim() !== ''
  const languages = [...new Set(books.flatMap((b) => [b.language, ...b.ebooks.map((e) => e.language)]))].filter(Boolean)
  const years = [...new Set(books.flatMap((b) => b.vias.flatMap((v) => (v.type === 'award' && v.year ? [v.year] : []))))].sort().reverse()
  const byName = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort((a, b) => a[1].localeCompare(b[1])))

  return (
    <>
      <div className="controls">
        <div className="controls-main">
          <h1>Books</h1>
          <a className="button primary" href="#/books/new">Add book</a>
          <div className="field search">
            <label htmlFor={searchId}>Search titles, authors and awards</label>
            <input id={searchId} type="search" value={filters.query} onChange={(e) => set({ query: e.target.value })} />
          </div>
          <Choice legend="Show names in" value={mode} onChange={setMode} options={VIEW_MODES} />
          <button type="button" className="button filter-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            Filter and sort{active > 0 && ` (${active})`}
          </button>
        </div>
        <div className={open ? 'filters open' : 'filters'}>
          <Select label="Language" empty="Any" value={filters.language} onChange={(language) => set({ language })}
            options={byName(Object.fromEntries(languages.map((l) => [l, languageName(l)])))} />
          <Select label="Via" empty="Any" value={filters.via} onChange={(via) => set({ via })} options={VIA_TYPES} />
          <Select label="Award" empty="Any" value={filters.award} onChange={(award) => set({ award })}
            options={byName(Object.fromEntries(awards.map((a) => [a.id, shownTitle(a, mode).text || 'Untitled award'])))} />
          <Select label="Award year" empty="Any" value={filters.year} onChange={(year) => set({ year })}
            options={Object.fromEntries(years.map((y) => [`${y}`, y]))} />
          <Select label="Award result" empty="Any" value={filters.result} onChange={(result) => set({ result })} options={RESULTS} />
          <Select label="Sort by" value={filters.sort} onChange={(sort) => set({ sort: sort as Filters['sort'] })}
            options={{ added: 'Newest added', title: 'Title', author: 'Author' }} />
        </div>
        {filtering && (
          <p className="result" role="status">
            {shown.length} of {counted(books.length, 'book')}{' '}
            <button type="button" className="button" onClick={() => {
              setFilters({ ...NO_FILTERS, sort: filters.sort })
              document.getElementById(searchId)?.focus()
            }}>Clear search and filters</button>
          </p>
        )}
        {!connection && books.length > 0 && (
          <p>These books are only in this browser. <a href="#/settings">Connect GitHub</a> to save them.</p>
        )}
      </div>

      {books.length === 0 ? (
        <div className="empty">
          {connection && !status.pulled && status.state === 'saving' ? <p role="status">Fetching your books from GitHub.</p>
            : connection && !status.pulled && status.state !== 'pending' ? (
              // An error's reason is already in the bar at the top of the page.
              <p>Your books could not be fetched. {status.state === 'offline' && status.message} <a href="#/settings">Open Settings</a> to try again.</p>
            ) : (
              <>
                <h2>No books logged yet</h2>
                <p>Add a book with where you found it, its title, author and language, then whether an ebook exists.</p>
                {!connection && <p>If you already have a catalog, <a href="#/settings">connect GitHub</a> to load it.</p>}
              </>
            )}
        </div>
      ) : AVAILABILITY.map(({ key, label, meaning }) => {
        const group = shown.filter((b) => availability(b) === key)
        const isOpen = !collapsed.includes(key)
        return (
          <section key={key} className={`band band-${key}`} aria-labelledby={`h-${key}`}>
            <h2 id={`h-${key}`}>
              <button type="button" aria-expanded={isOpen} aria-controls={`l-${key}`}
                onClick={() => setCollapsed(isOpen ? [...collapsed, key] : collapsed.filter((k) => k !== key))}>
                <span className="fold" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                <span className="band-name">{label}</span> <span className="count">{group.length}</span>
              </button>
            </h2>
            <div id={`l-${key}`} hidden={!isOpen}>
              <p className="quiet">{meaning}</p>
              {group.length > 0
                ? <ul className="cards">{group.map((b) => <Card key={b.id} book={b} awards={awards} mode={mode} />)}</ul>
                : <p>{filtering ? 'No matches here.' : 'No books here.'}</p>}
            </div>
          </section>
        )
      })}
    </>
  )
}
