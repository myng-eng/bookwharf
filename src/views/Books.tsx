import { type CSSProperties, type MouseEvent, useCallback, useState, useSyncExternalStore } from 'react'
import { Cover, EBOOK_TONE, External, Flag, NoLatin, Select, StatusTag, Written, counted } from '../fields'
import { type Chip, ICONS, Icon, Menu, SAVE_STATE, Toolbar, useFetching } from '../layout'
import {
  AVAILABILITY, type Availability, type Award, type Book, type Ebook, type Filters, NO_FILTERS, RESULTS, VIA_TYPES, type Via, EBOOK_STATUS,
  type ViewMode, type GroupBy, availability, coverUrl, groupBooks, languageName, selectBooks, shownAuthor, shownTitle,
} from '../model'
import { usePref } from '../prefs'
import { go } from '../nav'
import { Pix } from './Pixel'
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
const GROUPS: Record<GroupBy, string> = { none: 'No groups', status: 'By status', year: 'By award year', language: 'By language', author: 'By author' }
export type View = 'icons' | 'details'

/** What makes a row or icon selectable. */
type Pick = (id: string) => { onClick: (e: MouseEvent) => void; onDoubleClick: () => void }

/** Wide enough for the preview pane. win95.css uses the same width. */
const WIDE = '(min-width: 64rem)'
/** Narrow enough that the list drops its author and year. win95.css uses the same width. */
const PHONE = '(max-width: 40rem)'
function useMedia(query: string) {
  return useSyncExternalStore(useCallback((changed: () => void) => {
    const list = matchMedia(query)
    list.addEventListener('change', changed)
    return () => list.removeEventListener('change', changed)
  }, [query]), () => matchMedia(query).matches)
}

/** A book as an icon: its cover, flag and medal, with the title underneath. */
function Tile({ book, mode, selected, pick }: { book: Book; mode: ViewMode; selected: boolean; pick: Pick }) {
  const title = shownTitle(book, mode)
  const author = shownAuthor(book, mode)
  const status = availability(book)
  const name = title.text ? <Written shown={title} language={book.language} /> : 'Untitled'
  // One medal a book: its best result.
  const results = book.vias.flatMap((v) => (v.type === 'award' ? [v.result] : []))
  const best = (['winner', 'shortlisted', 'longlisted'] as const).find((r) => results.includes(r))
  return (
    <li className={`tile under tone-${status}${selected ? ' picked' : ''}`} {...pick(book.id)} title={`${title.text || 'Untitled'} · ${STATUS[status]}`}>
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

/** The selected book, to read about without opening it. */
function Preview({ book, awards, mode }: { book: Book; awards: Award[]; mode: ViewMode }) {
  const title = shownTitle(book, mode)
  const author = shownAuthor(book, mode)
  const status = availability(book)
  return (
    <aside className="preview" aria-label="Selected book">
      <Cover src={coverUrl(book)} />
      <h2><Written shown={{ ...title, text: title.text || 'Untitled' }} language={book.language} /></h2>
      {author.text && <p><Written shown={author} language={book.language} /></p>}
      <hr />
      <p><StatusTag tone={status}>{STATUS[status]}</StatusTag></p>
      {book.language && <p><Flag code={book.language} decorative /> {languageName(book.language)}</p>}
      {book.vias.length > 0 && <ul aria-label="Found via">{book.vias.map((v) => <li key={v.id}><ViaLine via={v} awards={awards} mode={mode} /></li>)}</ul>}
      {book.ebooks.length > 0 && (
        <ul aria-label="Ebooks">
          {book.ebooks.map((e) => <li key={e.id}><EbookLink ebook={e} /> <StatusTag tone={EBOOK_TONE[e.status]}>{EBOOK_STATUS[e.status]}</StatusTag></li>)}
        </ul>
      )}
      <div className="actions">
        <a className="button" href={`#/books/${book.id}`}>Open</a>
        <a className="button" href={`#/books/${book.id}/edit`}>Properties</a>
      </div>
    </aside>
  )
}

interface Group { key: string; name: string; tone?: string; books: Book[] }

/** One table, with a folding row over each group. */
function Details({ groups, mode, selected, pick, shut, toggle, sort, reverse, sortBy }: {
  groups: (Group | { key: ''; books: Book[] })[]; mode: ViewMode; selected?: string; pick: Pick; shut: string[]; toggle: (key: string) => void
  sort: Filters['sort']; reverse: boolean; sortBy: (sort: Filters['sort']) => void
}) {
  const head = (key: 'title' | 'author', label: string) => (
    <th scope="col" className={key === 'author' ? 'by' : undefined} aria-sort={sort === key ? (reverse ? 'descending' : 'ascending') : undefined}>
      <button type="button" onClick={() => sortBy(key)}>{label}{sort === key && <span aria-hidden="true">{reverse ? ' ▼' : ' ▲'}</span>}</button>
    </th>
  )
  // A spanning cell must not reach past the columns on show, or the table makes room for hidden ones.
  const span = useMedia(PHONE) ? 2 : 4
  return (
    <table className="details">
      <thead><tr>{head('title', 'Title')}{head('author', 'Author')}<th scope="col" className="year">Year</th><th scope="col" className="state">Status</th></tr></thead>
      {groups.map((g) => {
        const open = !shut.includes(g.key)
        return (
          <tbody key={g.key}>
            {'name' in g && (
              <tr className={g.tone ? `band tone-${g.tone}` : 'band'}>
                <th colSpan={span} scope="colgroup">
                  <button type="button" aria-expanded={open} onClick={() => toggle(g.key)}>
                    <span aria-hidden="true">{open ? '⊟' : '⊞'}</span> {g.name} ({g.books.length})
                  </button>
                </th>
              </tr>
            )}
            {open && g.books.map((book) => {
              const title = shownTitle(book, mode)
              const author = shownAuthor(book, mode)
              const status = availability(book)
              const years = book.vias.flatMap((v) => (v.type === 'award' && v.year ? [v.year] : [])).sort()
              return (
                <tr key={book.id} className={selected === book.id ? 'picked' : undefined} {...pick(book.id)}>
                  <td>
                    <a href={`#/books/${book.id}`}>
                      <Pix name="ri-doc" /><Flag code={book.language} decorative />{title.text ? <Written shown={title} language={book.language} /> : 'Untitled'}
                    </a>
                    <NoLatin title={title} author={author} edit={`#/books/${book.id}/edit`} />
                  </td>
                  <td className="by">{author.text && <Written shown={author} language={book.language} />}</td>
                  <td className="year">{years[years.length - 1]}</td>
                  <td className="state"><span className={`swatch tone-${status}`} aria-hidden="true" />{STATUS[status]}</td>
                </tr>
              )
            })}
          </tbody>
        )
      })}
    </table>
  )
}

export function Books({ mode, setMode, filters, setFilters, view, setView }: {
  mode: ViewMode; setMode: (m: ViewMode) => void; filters: Filters; setFilters: (f: Filters) => void
  view: View; setView: (v: View) => void
}) {
  const { data, connection, status } = useStore()
  const books = data.books.records
  const awards = data.awards.records
  const [group, setGroup] = usePref<GroupBy>('group', 'status')
  const [shut, setShut] = usePref<string[]>('collapsedBooks', [])
  const [size, setSize] = usePref('coverSize', 110)
  const [chosen, setChosen] = useState('')
  const wide = useMedia(WIDE)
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
  const groups = group === 'none' ? [{ key: '' as const, books: shown }] : groupBooks(shown, group, mode)
  const toggle = (key: string) => setShut(shut.includes(key) ? shut.filter((k) => k !== key) : [...shut, key])
  const onShelf = groups.filter((g) => !shut.includes(g.key)).flatMap((g) => g.books)
  const selected = onShelf.find((b) => b.id === chosen) ?? onShelf[0]
  // With the pane beside the list, a click selects and a double click opens. Enter, a tap and a new tab work as links.
  const pick: Pick = (id) => ({
    onClick: (e) => {
      if (!wide || e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey || (e.target as Element).closest('button')) return
      e.preventDefault()
      setChosen(id)
    },
    onDoubleClick: () => { if (wide) go(`/books/${id}`) },
  })
  // An availability with nothing in it is not a failed search.
  const searching = chips.some((c) => c.key !== 'status') || filters.query.trim() !== ''
  return (
    <>
      <h1 className="sr">{filters.status ? STATUS[filters.status] : 'All books'}</h1>
      <Toolbar hint="Title, author or award" query={filters.query} setQuery={(query) => set({ query })} mode={mode} setMode={setMode}
        sort={filters.sort} setSort={(sort) => set({ sort: sort as Filters['sort'], reverse: false })}
        sorts={{ added: 'Newest added', title: 'Title', author: 'Author' }}
        reverse={filters.reverse} setReverse={(reverse) => set({ reverse })}
        chips={chips} onClear={clear} result={filtering ? `${shown.length} of ${counted(books.length, 'book')}` : undefined}
        lead={<a className="button" href="#/books/new">Add book</a>}
        group={(
          <label className="sort"><span className="sr">Group</span>
            <select value={group} onChange={(e) => setGroup(e.target.value as GroupBy)}>
              {Object.entries(GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        )}
        view={(
          <>
            <div className="views" role="group" aria-label="View">
              {(['icons', 'details'] as const).map((v) => (
                <button key={v} type="button" className="tool" aria-pressed={view === v} aria-label={`${v === 'icons' ? 'Icons' : 'Details'} view`}
                  title={v === 'icons' ? 'Icons' : 'Details'} onClick={() => setView(v)}><Icon d={v === 'icons' ? ICONS.grid : ICONS.list} /></button>
              ))}
            </div>
            {view === 'icons' && (
              <Menu label="Display" className="tool" button={<Icon d={ICONS.sliders} />}>
                <label className="size">Icon size
                  <input type="range" min="80" max="200" step="10" value={size} onChange={(e) => setSize(Number(e.target.value))} />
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
      <div className="explorer">
        <div className="list well">
          {!connection && <p className="notice">These books are only in this browser. <a href="#/settings/data">Connect GitHub</a> to save them.</p>}
          {shown.length === 0 && (
            <div className="empty">
              <h2>{searching ? 'No book matches' : 'No book here'}</h2>
              {searching && <p>Check the spelling, or remove a filter.</p>}
            </div>
          )}
          {shown.length > 0 && view === 'details' && (
            <Details groups={groups} mode={mode} selected={wide ? selected?.id : undefined} pick={pick} shut={shut} toggle={toggle}
              sort={filters.sort} reverse={filters.reverse} sortBy={(sort) => set({ sort, reverse: filters.sort === sort && !filters.reverse })} />
          )}
          {shown.length > 0 && view === 'icons' && groups.map((g) => {
            const open = !shut.includes(g.key)
            return (
              <section key={g.key} aria-label={'name' in g ? g.name : 'Books'}>
                {'name' in g && (
                  <h2 className={g.tone ? `band tone-${g.tone}` : 'band'}>
                    <button type="button" aria-expanded={open} onClick={() => toggle(g.key)}>
                      <span aria-hidden="true">{open ? '⊟' : '⊞'}</span> {g.name} ({g.books.length})
                    </button>
                  </h2>
                )}
                {open && (
                  <ul className="shelf" style={{ '--cover': `${size}px` } as CSSProperties}>
                    {g.books.map((b) => <Tile key={b.id} book={b} mode={mode} selected={wide && selected?.id === b.id} pick={pick} />)}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
        {wide && selected && <Preview book={selected} awards={awards} mode={mode} />}
      </div>
      <p className="statusbar">
        <span>{counted(shown.length, 'object')}{filtering && ` of ${books.length}`}</span>
        <span>{books.filter((b) => availability(b) === 'inharbor').length} in harbor</span>
        <span>{SAVE_STATE[status.state]}</span>
      </p>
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
