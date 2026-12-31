import type { CSSProperties } from 'react'
import { Choice, Cover, EBOOK_TONE, External, Flag, NoLatin, Select, StatusTag, Written, counted } from '../fields'
import { type Chip, ICONS, Icon, ListHead, Menu, Section, Toolbar, useFetching } from '../layout'
import {
  AVAILABILITY, type Availability, type Award, type Book, type Ebook, type Filters, NO_FILTERS, RESULTS, VIA_TYPES, type Via, EBOOK_STATUS, languageFlag,
  type ViewMode, type GroupBy, availability, coverUrl, groupBooks, initial, languageName, selectBooks, shownAuthor, shownTitle,
} from '../model'
import { usePref } from '../prefs'
import { useStore } from '../store'

// A rosette with a star cut out of it, and three glints around it.
const GOLD = 'M6.50 4.70 7.77 5.87 9.45 5.49 9.96 7.14 11.61 7.65 11.23 9.33 12.40 10.60 11.23 11.87 11.61 13.55 9.96 14.06 9.45 15.71 7.77 15.33 6.50 16.50 5.23 15.33 3.55 15.71 3.04 14.06 1.39 13.55 1.77 11.87 0.60 10.60 1.77 9.33 1.39 7.65 3.04 7.14 3.55 5.49 5.23 5.87zM6.50 7.20 7.38 9.59 9.92 9.69 7.93 11.26 8.62 13.71 6.50 12.30 4.38 13.71 5.07 11.26 3.08 9.69 5.62 9.59z'
const GLINTS = 'M13 2 13.41 3.89 15.30 4.30 13.41 4.71 13 6.60 12.59 4.71 10.70 4.30 12.59 3.89zM0 4.40 0.28 5.72 1.60 6 0.28 6.28 0 7.60 -0.28 6.28 -1.60 6 -0.28 5.72zM13.20 13.90 13.43 14.97 14.50 15.20 13.43 15.43 13.20 16.50 12.97 15.43 11.90 15.20 12.97 14.97z'

/** A result. The medal is a sparkling rosette for a winner, else half or empty. Beside the word it is decoration; alone, on a card, it stands for it. */
const Result = ({ result, bare }: { result: keyof typeof RESULTS; bare?: boolean }) => (
  <span className={bare ? 'result medal' : 'result'} title={bare ? RESULTS[result] : undefined}>
    <svg viewBox="-2.5 -1 18 18" aria-hidden="true">
      <path d="M2 0h3l2 5H5zM11 0H8L6 5h2z" />
      {result === 'winner'
        ? <><path d={GOLD} fillRule="evenodd" /><path d={GLINTS} /></>
        : <circle cx="6.5" cy="10.5" r="4.6" className="ring" />}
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

const STATUS = Object.fromEntries(AVAILABILITY.map((a) => [a.key, a.label])) as Record<Availability, string>

/** A book in the grid: its cover, or a tile in its availability colour when it has none. */
function Tile({ book, mode, over }: { book: Book; mode: ViewMode; over: boolean }) {
  const title = shownTitle(book, mode)
  const author = shownAuthor(book, mode)
  const status = availability(book)
  const name = title.text ? <Written shown={title} language={book.language} /> : 'Untitled'
  // One medal a book: its best result.
  const results = book.vias.flatMap((v) => (v.type === 'award' ? [v.result] : []))
  const best = (['winner', 'shortlisted', 'longlisted'] as const).find((r) => results.includes(r))
  return (
    <li className={`tile ${over ? 'over' : 'under'} tone-${status}`} data-letter={initial(title.text)} title={`${title.text || 'Untitled'} · ${STATUS[status]}`}>
      <div className="art"><Cover src={coverUrl(book)} fallback={<span className="blank" />} /></div>
      <span className="pins">
        {book.language && <span className="pin flagged"><Flag code={book.language} decorative /></span>}
        {results.length > 0 && (
          <span className={best === 'winner' ? 'pin medal-pin won' : 'pin medal-pin'} title={best ? RESULTS[best] : 'Award'}>
            {best ? <Result result={best} bare /> : <><Icon d={ICONS.medal} /><span className="sr">Award</span></>}
          </span>
        )}
      </span>
      <div className="caption">
        <h3><a href={`#/books/${book.id}`}>{name}</a></h3>
        {author.text && <p><Written shown={author} language={book.language} /></p>}
      </div>
      <p className="sr">{STATUS[status]}{book.language && `, ${languageName(book.language)}`}</p>
      <NoLatin title={title} author={author} edit={`#/books/${book.id}/edit`} />
    </li>
  )
}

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

const GROUPS: Record<GroupBy, string> = { none: 'No groups', status: 'By status', year: 'By award year', language: 'By language', author: 'By author' }
const VIEWS = { cards: 'Detail cards', grid: 'Cover grid', list: 'List' } as const

function Table({ books, mode }: { books: Book[]; mode: ViewMode }) {
  return (
    <table className="rows">
      <thead><tr><th scope="col">Title</th><th scope="col" className="by">Author</th><th scope="col">Status</th></tr></thead>
      <tbody>
        {books.map((book) => {
          const title = shownTitle(book, mode)
          const author = shownAuthor(book, mode)
          const status = availability(book)
          return (
            <tr key={book.id} data-letter={initial(title.text)}>
              <td>
                <a href={`#/books/${book.id}`}>
                  <Flag code={book.language} decorative />{title.text ? <Written shown={title} language={book.language} /> : 'Untitled'}
                </a>
                <NoLatin title={title} author={author} edit={`#/books/${book.id}/edit`} />
              </td>
              <td className="by">{author.text && <Written shown={author} language={book.language} />}</td>
              <td><StatusTag tone={status}>{STATUS[status]}</StatusTag></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** Jumps down a list sorted by name. Only the letters the list has are offered. */
function Rail({ letters }: { letters: string[] }) {
  const jump = (letter: string) => {
    const at = document.querySelector<HTMLElement>(`[data-letter="${letter}"]`)
    at?.scrollIntoView()
    at?.querySelector('a')?.focus({ preventScroll: true })
  }
  return (
    <nav className="rail-az" aria-label="Jump to a letter">
      {letters.map((l) => <button key={l} type="button" onClick={() => jump(l)}>{l}</button>)}
    </nav>
  )
}

export function Books({ mode, setMode, filters, setFilters, show }: {
  mode: ViewMode; setMode: (m: ViewMode) => void; filters: Filters; setFilters: (f: Filters) => void
  /** Shows every book, or those of one availability. */
  show: (status: Filters['status']) => void
}) {
  const { data, connection } = useStore()
  const books = data.books.records
  const awards = data.awards.records
  const [view, setView] = usePref<'cards' | 'grid' | 'list'>('view', 'grid')
  const [group, setGroup] = usePref<GroupBy>('group', 'status')
  const [shut, setShut] = usePref<string[]>('collapsedBooks', [])
  const [size, setSize] = usePref('coverSize', 140)
  const [titles, setTitles] = usePref<'over' | 'under'>('titles', 'over')
  const set = (part: Partial<Filters>) => setFilters({ ...filters, ...part })

  const shown = selectBooks(books, awards, filters, mode)
  const languages = [...new Set(books.flatMap((b) => [b.language, ...b.ebooks.map((e) => e.language)]))].filter(Boolean)
  const years = [...new Set(books.flatMap((b) => b.vias.flatMap((v) => (v.type === 'award' && v.year ? [v.year] : []))))].sort().reverse()
  const byName = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort((a, b) => a[1].localeCompare(b[1])))
  const awardNames = byName(Object.fromEntries(awards.map((a) => [a.id, shownTitle(a, mode).text || 'Untitled award'])))
  const chips: Chip[] = ([
    ['status', 'Status', filters.status && STATUS[filters.status]], ['language', 'Language', languageName(filters.language)],
    ['via', 'Found via', VIA_TYPES[filters.via as Via['type']]], ['award', 'Award', awardNames[filters.award]],
    ['year', 'Award year', filters.year], ['result', 'Result', RESULTS[filters.result as keyof typeof RESULTS]],
  ] as const).filter(([k]) => filters[k]).map(([k, name, value]) => ({ key: k, label: `${name}: ${value}`, clear: () => set({ [k]: '' }) }))
  const filtering = chips.length > 0 || filters.query.trim() !== ''
  const clear = () => setFilters({ ...NO_FILTERS, sort: filters.sort, reverse: filters.reverse })

  if (books.length === 0) return <><h1 className="sr">Books</h1><Empty /></>
  // The rail files books by title, so it is offered only when they are in that order.
  const letters = filters.sort === 'title' && shown.length > 20 ? [...new Set(shown.map((b) => initial(shownTitle(b, mode).text)))] : []
  const railed = letters.length > 1 && group === 'none'
  const draw = (list: Book[]) => view === 'cards'
    ? <ul className="cards padded">{list.map((b) => <Card key={b.id} book={b} awards={awards} mode={mode} />)}</ul>
    : view === 'grid'
      ? <ul className="shelf" style={{ '--cover': `${size}px` } as CSSProperties}>{list.map((b) => <Tile key={b.id} book={b} mode={mode} over={titles === 'over'} />)}</ul>
      : <Table books={list} mode={mode} />
  // An availability with nothing in it is not a failed search.
  const searching = chips.some((c) => c.key !== 'status') || filters.query.trim() !== ''
  return (
    <>
      <ListHead icon={ICONS.book} kind="Books" title={filters.status ? STATUS[filters.status] : 'All books'}
        count={filtering ? `${shown.length} of ${counted(books.length, 'book')}` : counted(books.length, 'book')}>
        <button type="button" className="item" onClick={() => show('')}>All books</button>
        {AVAILABILITY.map((a) => <button key={a.key} type="button" className="item" onClick={() => show(a.key)}>{a.label}</button>)}
        <a className="item" href="#/awards">All awards</a>
      </ListHead>
      <Toolbar hint="Title, author or award" query={filters.query} setQuery={(query) => set({ query })} mode={mode} setMode={setMode}
        sort={filters.sort} setSort={(sort) => set({ sort: sort as Filters['sort'], reverse: false })}
        sorts={{ added: 'Newest added', title: 'Title', author: 'Author' }}
        reverse={filters.reverse} setReverse={(reverse) => set({ reverse })}
        chips={chips} onClear={clear} result={filtering ? `${shown.length} of ${counted(books.length, 'book')}` : undefined}
        group={(
          <label className="sort"><span className="sr">Group</span>
            <select value={group} onChange={(e) => { setGroup(e.target.value as GroupBy) }}>
              {Object.entries(GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        )}
        view={(
          <>
            <div className="views" role="group" aria-label="View">
              {(['cards', 'grid', 'list'] as const).map((v) => (
                <button key={v} type="button" className="tool" aria-pressed={view === v} aria-label={VIEWS[v]}
                  title={VIEWS[v]} onClick={() => setView(v)}><Icon d={v === 'cards' ? 'M3 4h18v7H3zM3 14h18v6H3zM6 7.5h8' : ICONS[v]} /></button>
              ))}
            </div>
            {view === 'grid' && (
              <Menu label="Display" className="tool" button={<Icon d={ICONS.sliders} />}>
                <div className="titles"><Choice legend="Titles" value={titles} onChange={setTitles} options={{ over: 'On cover', under: 'Below' }} /></div>
                <label className="size">Cover size
                  <input type="range" min="100" max="220" step="10" value={size} onChange={(e) => setSize(Number(e.target.value))} />
                </label>
              </Menu>
            )}
          </>
        )}>
        <Select label="Language" empty="Any" value={filters.language} onChange={(language) => set({ language })}
          options={byName(Object.fromEntries(languages.map((l) => [l, languageName(l)])))} />
        <Select label="Found via" empty="Any" value={filters.via} onChange={(via) => set({ via })} options={VIA_TYPES} />
        <Select label="Award" empty="Any" value={filters.award} onChange={(award) => set({ award })} options={awardNames} />
        <Select label="Award year" empty="Any" value={filters.year} onChange={(year) => set({ year })}
          options={Object.fromEntries(years.map((y) => [`${y}`, y]))} />
        <Select label="Award result" empty="Any" value={filters.result} onChange={(result) => set({ result })} options={RESULTS} />
      </Toolbar>
      <div className={railed ? 'list railed' : 'list'}>
        {!connection && <p className="notice">These books are only in this browser. <a href="#/settings/data">Connect GitHub</a> to save them.</p>}
        {shown.length === 0 && (
          <div className="empty">
            <h2>{searching ? 'No book matches' : 'No book here'}</h2>
            {searching && <p>Check the spelling, or remove a filter.</p>}
          </div>
        )}
        {shown.length > 0 && (group === 'none' ? draw(shown) : groupBooks(shown, group, mode).map((g) => {
          const open = !shut.includes(g.key)
          return (
            <Section key={g.key} name={g.name} tone={g.tone} count={g.books.length} open={open}
              onToggle={() => setShut(open ? [...shut, g.key] : shut.filter((k) => k !== g.key))}>{draw(g.books)}</Section>
          )
        }))}
        {railed && <Rail letters={letters.sort((a, b) => (filters.reverse ? b.localeCompare(a) : a.localeCompare(b)))} />}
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
      {!connection && <p>If you already have a catalog, <a href="#/settings/data">connect GitHub</a> to load it.</p>}
    </div>
  )
}
