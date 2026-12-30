import { EBOOK_TONE, External, Flag, NoLatin, Select, StatusTag, Written, counted } from '../fields'
import { type Chip, Section, Toolbar, useFetching } from '../layout'
import {
  type Award, type Availability, type Book, type Ebook, EBOOK_STATUS, type Filters, NO_FILTERS, RESULTS, VIA_TYPES, type Via,
  type ViewMode, bookGroups, languageFlag, languageName, selectBooks, shownAuthor, shownTitle,
} from '../model'
import { usePref } from '../prefs'
import { useStore } from '../store'

/** A result. The medal is solid, half or empty. Beside the word it is decoration; alone, on a card, it stands for it. */
const Result = ({ result, bare }: { result: keyof typeof RESULTS; bare?: boolean }) => (
  <span className={bare ? 'result medal' : 'result'} title={bare ? RESULTS[result] : undefined}>
    <svg viewBox="0 0 13 16" aria-hidden="true">
      <path d="M2 0h3l2 5H5zM11 0H8L6 5h2z" />
      <circle cx="6.5" cy="10.5" r="4.6" className={result === 'winner' ? 'solid' : 'ring'} />
      {result === 'shortlisted' && <path d="M6.5 5.9a4.6 4.6 0 0 0 0 9.2z" />}
    </svg>
    {bare ? <span className="sr">{RESULTS[result]} </span> : RESULTS[result]}
  </span>
)

export function ViaLine({ via, awards, mode, bare }: { via: Via; awards: Award[]; mode: ViewMode; bare?: boolean }) {
  if (via.type === 'award') {
    const award = awards.find((a) => a.id === via.awardId)
    return (
      <>
        {via.result && <Result result={via.result} bare={bare} />}
        {award ? <Written shown={shownTitle(award, mode)} language={award.language} /> : 'Award not chosen'}
        {via.year && `\u00a0${via.year}`}{/* Never a year alone on a line. */}
        {via.subPrize && `, ${via.subPrize}`}
      </>
    )
  }
  if (via.type === 'social') return <External href={via.link}>{via.source || VIA_TYPES.social}</External>
  return <>{via.note || VIA_TYPES.personal}</>
}

/** An ebook's link, naming its language; the flag beside the words is only decoration. */
export const EbookLink = ({ ebook }: { ebook: Ebook }) => (
  <External href={ebook.link}>
    {/* One element, so flag and words stay together when there is no link around them. */}
    <span className="edition">
      {ebook.language && <Flag code={ebook.language} decorative />}
      {ebook.language && ebook.language !== 'other' ? `${languageName(ebook.language)} ebook` : 'Ebook'}
    </span>
  </External>
)

function Card({ book, awards, mode }: { book: Book; awards: Award[]; mode: ViewMode }) {
  const title = shownTitle(book, mode)
  const author = shownAuthor(book, mode)
  const flagged = Boolean(languageFlag(book.language))
  return (
    <li className="card">
      <div className="head">
        <div>
          <h3>
            <a href={`#/books/${book.id}`}>
              {title.text ? <Written shown={title} language={book.language} /> : 'Untitled'}
            </a>
          </h3>
          {(author.text || (book.language && !flagged)) && (
            <p>
              {author.text && <Written shown={author} language={book.language} />}
              {/* A language with no flag is named in words, after the author. */}
              {book.language && !flagged && <> <Flag code={book.language} /></>}
            </p>
          )}
        </div>
        {flagged && <Flag code={book.language} />}
      </div>
      <NoLatin title={title} author={author} edit={`#/books/${book.id}/edit`} />
      {book.ebooks.length > 0 && (
        <ul className="editions" aria-label="Ebooks">
          {book.ebooks.map((e) => (
            <li key={e.id}>
              <EbookLink ebook={e} />
              <StatusTag tone={EBOOK_TONE[e.status]}>{EBOOK_STATUS[e.status]}</StatusTag>
            </li>
          ))}
        </ul>
      )}
      {book.vias.length > 0 && (
        <ul className="quiet found" aria-label="Found via">
          {book.vias.map((v) => <li key={v.id}><ViaLine via={v} awards={awards} mode={mode} bare /></li>)}
        </ul>
      )}
    </li>
  )
}

export function Books({ mode, setMode, filters, setFilters }: {
  mode: ViewMode; setMode: (m: ViewMode) => void; filters: Filters; setFilters: (f: Filters) => void
}) {
  const { data, connection } = useStore()
  const books = data.books.records
  const awards = data.awards.records
  const [collapsed, setCollapsed] = usePref<Availability[]>('collapsed', [])
  const set = (part: Partial<Filters>) => setFilters({ ...filters, ...part })

  const shown = selectBooks(books, awards, filters, mode)
  const languages = [...new Set(books.flatMap((b) => [b.language, ...b.ebooks.map((e) => e.language)]))].filter(Boolean)
  const years = [...new Set(books.flatMap((b) => b.vias.flatMap((v) => (v.type === 'award' && v.year ? [v.year] : []))))].sort().reverse()
  const byName = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort((a, b) => a[1].localeCompare(b[1])))
  const awardNames = byName(Object.fromEntries(awards.map((a) => [a.id, shownTitle(a, mode).text || 'Untitled award'])))
  const chips: Chip[] = ([
    ['language', 'Language', languageName(filters.language)], ['via', 'Found via', VIA_TYPES[filters.via as Via['type']]],
    ['award', 'Award', awardNames[filters.award]], ['year', 'Award year', filters.year], ['result', 'Result', RESULTS[filters.result as keyof typeof RESULTS]],
  ] as const).filter(([k]) => filters[k]).map(([k, name, value]) => ({ key: k, label: `${name}: ${value}`, clear: () => set({ [k]: '' }) }))
  const filtering = chips.length > 0 || filters.query.trim() !== ''
  const clear = () => setFilters({ ...NO_FILTERS, sort: filters.sort })

  if (books.length === 0) return <><h1 className="sr">Books</h1><Empty /></>
  return (
    <>
      <h1 className="sr">Books</h1>
      <Toolbar hint="Title, author or award" query={filters.query} setQuery={(query) => set({ query })} mode={mode} setMode={setMode}
        add={{ href: '#/books/new', label: 'Add book' }} also={{ href: '#/books/bulk', label: 'Bulk add' }} chips={chips} onClear={clear}
        result={filtering ? `${shown.length} of ${counted(books.length, 'book')}` : undefined}>
        <Select label="Language" empty="Any" value={filters.language} onChange={(language) => set({ language })}
          options={byName(Object.fromEntries(languages.map((l) => [l, languageName(l)])))} />
        <Select label="Found via" empty="Any" value={filters.via} onChange={(via) => set({ via })} options={VIA_TYPES} />
        <Select label="Award" empty="Any" value={filters.award} onChange={(award) => set({ award })} options={awardNames} />
        <Select label="Award year" empty="Any" value={filters.year} onChange={(year) => set({ year })}
          options={Object.fromEntries(years.map((y) => [`${y}`, y]))} />
        <Select label="Award result" empty="Any" value={filters.result} onChange={(result) => set({ result })} options={RESULTS} />
        <Select label="Sort by" value={filters.sort} onChange={(sort) => set({ sort: sort as Filters['sort'] })}
          options={{ added: 'Newest added', title: 'Title', author: 'Author' }} />
      </Toolbar>
      <div className="list">
        {!connection && <p className="notice">These books are only in this browser. <a href="#/settings">Connect GitHub</a> to save them.</p>}
        {shown.length === 0 && (
          <div className="empty"><h2>No book matches</h2><p>Check the spelling, or remove a filter.</p></div>
        )}
        {bookGroups(shown).map(({ key, label, books: group }) => {
          if (filtering && !group.length) return null
          const isOpen = !collapsed.includes(key)
          return (
            <Section key={key} name={label} tone={key} count={group.length} open={isOpen}
              onToggle={() => setCollapsed(isOpen ? [...collapsed, key] : collapsed.filter((k) => k !== key))}>
              <ul className="cards">{group.map((b) => <Card key={b.id} book={b} awards={awards} mode={mode} />)}</ul>
            </Section>
          )
        })}
      </div>
    </>
  )
}

function Empty() {
  const { connection } = useStore()
  const waiting = useFetching('books')
  if (waiting) return waiting
  return (
    <div className="empty cta">
      <h2>No books logged yet</h2>
      <p>Add a book with its title, author and language, where you found it, then whether an ebook exists.</p>
      <div className="actions">
        <a className="button primary" href="#/books/new">Add book</a>
        <a className="button" href="#/books/bulk">Bulk add</a>
      </div>
      {!connection && <p>If you already have a catalog, <a href="#/settings">connect GitHub</a> to load it.</p>}
    </div>
  )
}
