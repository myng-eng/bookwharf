// The Books and Awards folders. Books are .bk files and awards .awd files, opened by their own programs.
import { type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from 'react'
import { removeAward, removeBook } from '../actions'
import { Cover, Flag, Select, counted } from '../fields'
import { Menu, SAVE_STATE, useConfirm, useFetching } from '../layout'
import {
  AVAILABILITY, type Availability, type Filters, NO_FILTERS, RESULTS, VIA_TYPES, type ViewMode, availability, booksOf, coverUrl,
  languageName, selectAwards, selectBooks, shownAuthor, shownTitle, textLang,
} from '../model'
import { usePref } from '../prefs'
import { useStore } from '../store'
import { type Action, useContextMenu } from '../shell/ContextMenu'
import { openPath, openWindow } from '../wm'
import { Pix, type PixName } from './Pixel'

type Look = 'icons' | 'thumbs' | 'details'
const LOOKS: Record<Look, string> = { icons: 'Large icons', thumbs: 'Thumbnails', details: 'Details' }
const STATUS = Object.fromEntries(AVAILABILITY.map((a) => [a.key, a.label])) as Record<Availability, string>

interface File {
  id: string
  name: string
  lang?: string
  language: string
  icon: PixName
  cover?: string
  /** Cells after the name in the details view, one per column. */
  cells: React.ReactNode[]
  tone?: Availability
  about: string
}

export function Folder({ kind, mode, setMode }: { kind: 'books' | 'awards'; mode: ViewMode; setMode: (m: ViewMode) => void }) {
  const { data, connection, status } = useStore()
  const books = data.books.records
  const awards = data.awards.records
  const isBooks = kind === 'books'
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [awardSort, setAwardSort] = useState<{ sort: 'title' | 'books' | 'added'; reverse: boolean }>({ sort: 'title', reverse: false })
  const [look, setLook] = usePref<Look>(`look:${kind}`, 'details')
  const [tree, setTree] = usePref('tree', true)
  const [finding, setFinding] = useState(false)
  const [picked, setPicked] = useState('')
  const [ask, dialog] = useConfirm()
  const [context, contextMenu] = useContextMenu()
  const search = useRef<HTMLInputElement>(null)
  const waiting = useFetching(kind)
  const set = (part: Partial<Filters>) => setFilters((f) => ({ ...f, ...part }))

  // "/" jumps to the search box of the window that has the keyboard.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      if ((e.target as Element).closest('input, textarea, select')) return
      if (!search.current?.closest('.frame')?.classList.contains('active')) return
      e.preventDefault()
      search.current.focus()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const files: File[] = isBooks
    ? selectBooks(books, awards, filters, mode).map((b) => {
      const title = shownTitle(b, mode).text || 'Untitled'
      const author = shownAuthor(b, mode).text
      const tone = availability(b)
      const year = b.vias.flatMap((v) => (v.type === 'award' && v.year ? [v.year] : [])).sort().at(-1) ?? ''
      return {
        id: b.id, name: `${title}.bk`, lang: textLang(title, b.language), language: b.language, icon: 'ri-bk', cover: coverUrl(b), tone,
        cells: [
          <span key="a" lang={textLang(author, b.language)}>{author}</span>,
          year,
          <span key="s"><span className={`swatch tone-${tone}`} aria-hidden="true" />{STATUS[tone]}</span>,
        ],
        about: [title, author, STATUS[tone], b.language && languageName(b.language)].filter(Boolean).join(' · '),
      }
    })
    : selectAwards(awards, books, { query: filters.query, language: filters.language, year: filters.year, ...awardSort }, mode).map((a) => {
      const title = shownTitle(a, mode).text || 'Untitled award'
      const n = booksOf(books, a.id).length
      return {
        id: a.id, name: `${title}.awd`, lang: textLang(title, a.language), language: a.language, icon: 'ri-awd',
        cells: [n, a.language ? languageName(a.language) : ''],
        about: `${title} · ${counted(n, 'book')}`,
      }
    })

  const one = isBooks ? 'book' : 'award'
  const total = isBooks ? books.length : awards.length
  const selected = files.find((f) => f.id === picked)
  const open = (id: string, edit = false) => openPath(`#/${kind}/${id}${edit ? '/edit' : ''}`)
  const remove = async (id: string) => {
    const book = books.find((b) => b.id === id)
    const award = awards.find((a) => a.id === id)
    if (isBooks && book) await removeBook(book, ask)
    if (!isBooks && award) await removeAward(award, ask)
  }
  const actions = (id: string): Action[] => [
    { label: 'Open', run: () => open(id) },
    { label: 'Edit', run: () => open(id, true) },
    { label: 'Delete', run: () => void remove(id) },
  ]
  const create: Action[] = isBooks
    ? [{ label: 'New book', run: () => openWindow('book', 'new') }, { label: 'Bulk add books', run: () => openWindow('bulk') }, { label: 'Import from Amazon', run: () => openWindow('wizard') }]
    : [{ label: 'New award', run: () => openWindow('award', 'new') }]

  const columns: { label: string; sort?: string }[] = isBooks
    ? [{ label: 'Name', sort: 'title' }, { label: 'Author', sort: 'author' }, { label: 'Year' }, { label: 'Status' }]
    : [{ label: 'Name', sort: 'title' }, { label: 'Books', sort: 'books' }, { label: 'Language' }]
  const sorts: Record<string, string> = isBooks
    ? { added: 'Newest added', title: 'Title', author: 'Author' }
    : { title: 'Title', books: 'Most books', added: 'Newest added' }
  const sort = isBooks ? filters.sort : awardSort.sort
  const reverse = isBooks ? filters.reverse : awardSort.reverse
  const sortBy = (next: string, flip = sort === next && !reverse) => {
    if (isBooks) set({ sort: next as Filters['sort'], reverse: flip })
    else setAwardSort({ sort: next as typeof awardSort.sort, reverse: flip })
  }
  const narrowed = [filters.language, filters.year, ...(isBooks ? [filters.via, filters.award, filters.result] : [])].filter(Boolean).length
  const unique = (list: string[]) => [...new Set(list)].filter(Boolean)
  const byName = (list: [string, string][]) => Object.fromEntries(list.sort((a, b) => a[1].localeCompare(b[1])))
  const languages = byName(unique(isBooks ? books.flatMap((b) => [b.language, ...b.ebooks.map((e) => e.language)]) : awards.map((a) => a.language))
    .map((l) => [l, languageName(l)]))
  const years = Object.fromEntries(unique(books.flatMap((b) => b.vias.map((v) => (v.type === 'award' ? v.year : '')))).sort().reverse().map((y) => [y, y]))

  // A click selects and a double click opens. Enter opens too.
  const pick = (id: string) => ({
    'data-file': true,
    onClick: (e: MouseEvent) => (e.detail === 0 ? open(id) : setPicked(id)),
    onDoubleClick: () => open(id),
    onFocus: () => setPicked(id),
    onContextMenu: (e: MouseEvent) => { setPicked(id); context(e, actions(id)) },
  })
  const arrows = (e: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]
    if (e.key === 'Delete' && selected) return void remove(selected.id)
    if (!step) return
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-file]')]
    const next = all[all.indexOf(document.activeElement as HTMLElement) + step]
    if (!next) return
    e.preventDefault()
    next.focus()
  }

  const path = `C:\\Bookwharf\\${isBooks ? 'Books' : 'Awards'}${isBooks && filters.status ? `\\${STATUS[filters.status]}` : ''}`
  const folders: { label: string; n: number; on: boolean; sub?: boolean; run: () => void }[] = [
    { label: 'Books', n: books.length, on: isBooks && !filters.status, run: () => (isBooks ? set({ status: '' }) : openWindow('books')) },
    ...(isBooks ? AVAILABILITY.map((a) => ({
      label: a.label, n: books.filter((b) => availability(b) === a.key).length, on: filters.status === a.key, sub: true, run: () => set({ status: a.key }),
    })) : []),
    { label: 'Awards', n: awards.length, on: !isBooks, run: () => openWindow('awards') },
  ]

  return (
    <>
      <div className="menubar">
        <Menu className="item" button="File">
          {create.map((a) => <button key={a.label} type="button" className="item" onClick={a.run}>{a.label}</button>)}
          <hr />
          {selected
            ? actions(selected.id).map((a) => <button key={a.label} type="button" className="item" onClick={a.run}>{a.label}</button>)
            : <p className="item off">No file selected</p>}
        </Menu>
        <Menu className="item" button="View">
          <button type="button" className="item" onClick={() => setTree(!tree)}>{tree ? 'Hide' : 'Show'} folders</button>
          <hr />
          {(Object.keys(LOOKS) as Look[]).filter((l) => isBooks || l !== 'thumbs').map((l) => (
            <button key={l} type="button" className="item" aria-current={look === l || undefined} onClick={() => setLook(l)}>{LOOKS[l]}</button>
          ))}
          <hr />
          {(['original', 'latin'] as const).map((m) => (
            <button key={m} type="button" className="item" aria-current={mode === m || undefined} onClick={() => setMode(m)}>
              {m === 'original' ? 'Original names' : 'Latin names'}
            </button>
          ))}
        </Menu>
      </div>
      <div className="toolbar">
        <button type="button" className="button" onClick={create[0].run}>{create[0].label}</button>
        <label className="grow"><span>Find:</span>
          <input ref={search} type="search" placeholder={isBooks ? 'Title, author or award' : 'Award or sub prize'} value={filters.query} onChange={(e) => set({ query: e.target.value })} />
        </label>
        <label><span>Sort:</span>
          <select value={sort} onChange={(e) => sortBy(e.target.value, false)}>
            {Object.entries(sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <button type="button" className="button" aria-expanded={finding} onClick={() => setFinding(!finding)}>Filters{narrowed > 0 && ` (${narrowed})`}</button>
      </div>
      {finding && (
        <fieldset className="filters">
          <legend>Show only</legend>
          <Select label="Language" empty="Any" value={filters.language} onChange={(language) => set({ language })} options={languages} />
          {isBooks && <Select label="Found via" empty="Any" value={filters.via} onChange={(via) => set({ via })} options={VIA_TYPES} />}
          {isBooks && <Select label="Award" empty="Any" value={filters.award} onChange={(award) => set({ award })}
            options={byName(awards.map((a) => [a.id, shownTitle(a, mode).text || 'Untitled award']))} />}
          <Select label="Award year" empty="Any" value={filters.year} onChange={(year) => set({ year })} options={years} />
          {isBooks && <Select label="Award result" empty="Any" value={filters.result} onChange={(result) => set({ result })} options={RESULTS} />}
          <button type="button" className="button" disabled={!narrowed} onClick={() => set({ language: '', via: '', award: '', year: '', result: '' })}>Clear</button>
        </fieldset>
      )}
      <p className="address"><span>Address</span><span className="path">{path}</span></p>
      <div className="explorer">
        {tree && (
          <nav className="tree" aria-label="Folders">
            <ul>
              {folders.map((f) => (
                <li key={f.label} className={f.sub ? 'sub' : undefined}>
                  <button type="button" aria-current={f.on || undefined} onClick={f.run}><Pix name="ri-folder" />{f.label} <span className="n">({f.n})</span></button>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="files" onKeyDown={arrows} onClick={(e) => { if (e.target === e.currentTarget) setPicked('') }}
          onContextMenu={(e) => context(e, [...create, ...(Object.keys(LOOKS) as Look[]).filter((l) => isBooks || l !== 'thumbs').map((l) => ({ label: `View: ${LOOKS[l]}`, run: () => setLook(l) }))])}>
          {isBooks && !connection && total > 0 && <p className="notice">These books are only in this browser. <a href="#/settings/data">Connect GitHub</a> to save them.</p>}
          {total === 0 && (waiting ?? (
            <div className="empty">
              <h2>This folder is empty</h2>
              <p>{isBooks ? 'Add a book, or connect GitHub in Settings to load your catalog.' : 'Add an award here, or while adding a book.'}</p>
              <div className="actions">
                <button type="button" className="button" onClick={create[0].run}>{create[0].label}</button>
                {!connection && <button type="button" className="button" onClick={() => openWindow('settings', 'data')}>Open Settings</button>}
              </div>
            </div>
          ))}
          {total > 0 && files.length === 0 && <div className="empty"><h2>No {one} matches</h2><p>Check the spelling, or remove a filter.</p></div>}
          {files.length > 0 && look === 'details' && (
            <table className={`details ${kind}`}>
              <thead><tr>{columns.map((c) => (
                <th key={c.label} scope="col" aria-sort={c.sort && sort === c.sort ? (reverse ? 'descending' : 'ascending') : undefined}>
                  {c.sort
                    ? <button type="button" onClick={() => sortBy(c.sort!)}>{c.label}{sort === c.sort && <span aria-hidden="true">{reverse ? ' ▼' : ' ▲'}</span>}</button>
                    : <span>{c.label}</span>}
                </th>
              ))}</tr></thead>
              <tbody>{files.map((f) => (
                <tr key={f.id} className={picked === f.id ? 'picked' : undefined}
                  onClick={() => setPicked(f.id)} onDoubleClick={() => open(f.id)} onContextMenu={(e) => { setPicked(f.id); context(e, actions(f.id)) }}>
                  <td>
                    <button type="button" data-file onFocus={() => setPicked(f.id)} onClick={(e) => { if (e.detail === 0) open(f.id) }}>
                      <Pix name={f.icon} /><Flag code={f.language} decorative /><span lang={f.lang}>{f.name}</span>
                    </button>
                  </td>
                  {f.cells.map((cell, i) => <td key={i}>{cell}</td>)}
                </tr>
              ))}</tbody>
            </table>
          )}
          {files.length > 0 && look !== 'details' && (
            <ul className={`icons ${look}`}>
              {files.map((f) => (
                <li key={f.id}>
                  <button type="button" className={picked === f.id ? 'file picked' : 'file'} title={f.about} {...pick(f.id)}>
                    {look === 'thumbs'
                      ? <span className="thumb"><Cover src={f.cover} fallback={<Pix name={f.icon} size={48} />} /></span>
                      : <Pix name={f.icon} size={40} />}
                    <span className="label" lang={f.lang}>{f.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="statusbar">
        <span>{counted(files.length, 'object')}{files.length !== total && ` of ${total}`}</span>
        <span className="wide">{selected?.about}</span>
        <span>{SAVE_STATE[status.state]}</span>
      </p>
      {contextMenu}
      {dialog}
    </>
  )
}
