import { useEffect, useRef } from 'react'
import { ICONS, Icon } from '../layout'
import { AVAILABILITY, type Filters, type ViewMode, availability, booksOf, languageName, shownTitle } from '../model'
import { useStore } from '../store'
import { Pix, type PixName } from './Pixel'

export interface Nav {
  /** The list on screen: 'books', 'awards' or 'settings'. */
  list: string
  mode: ViewMode
  filters: Filters
  /** Goes to the books of one availability, one language, or all of them. */
  showBooks: (part: Partial<Filters>) => void
}

function Item({ label, icon, swatch, count, current, onClick, href, small }: {
  label: string; icon?: PixName; swatch?: string; count?: number; current?: boolean; onClick?: () => void; href?: string; small?: boolean
}) {
  const inside = (
    <>
      {icon && <Pix name={icon} />}
      {swatch && <span className={`swatch tone-${swatch}`} aria-hidden="true" />}
      <span className="what">{label}</span>
      {count !== undefined && <span className="n">{count}</span>}
    </>
  )
  const props = { className: small ? 'item sub' : 'item', title: label, onClick }
  return href
    ? <a {...props} href={href} aria-current={current ? 'page' : undefined}>{inside}</a>
    : <button type="button" {...props} aria-current={current || undefined}>{inside}</button>
}

/** Everything that changes what the page shows. Folded, it keeps the icons and counts. */
export function Sidebar({ nav, folded, toggle, toggleLabel, toggleIcon }: {
  nav: Nav; folded: boolean; toggle: () => void; toggleLabel: string; toggleIcon: string
}) {
  const { data } = useStore()
  const books = data.books.records
  const { list, mode, filters, showBooks } = nav
  const onBooks = list === 'books'
  const languages = [...new Set(books.map((b) => b.language))].filter(Boolean)
    .map((code) => ({ code, n: books.filter((b) => b.language === code).length }))
    .sort((a, b) => b.n - a.n)
  const awards = data.awards.records
    .map((a) => ({ id: a.id, name: shownTitle(a, mode).text || 'Untitled award', n: booksOf(books, a.id).length }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className={folded ? 'side folded' : 'side'}>
      <div className="side-head">
        <a className="brand" href="#/books" aria-label="Bookwharf" onClick={() => showBooks({})}>{folded ? 'B' : 'Bookwharf'}</a>
        <button type="button" className="item fold-toggle" aria-label={toggleLabel} title={toggleLabel} onClick={toggle}><Icon d={toggleIcon} /></button>
      </div>
      <nav className="side-body" aria-label="Main">
        <div className="side-group">
          <a className="item add" href="#/books/new" title="Add book"><Pix name="ri-doc" /><span className="what">Add book</span></a>
          <Item label="Bulk add" icon="ri-floppy" href="#/books/bulk" />
        </div>
        <div className="side-group">
          <h2><Pix name="ri-folder" />Books</h2>
          <Item label="All books" icon="ri-computer" count={books.length} current={onBooks && !filters.status && !filters.language} onClick={() => showBooks({})} />
          {AVAILABILITY.map((a) => (
            <Item key={a.key} label={a.label} swatch={a.key} count={books.filter((b) => availability(b) === a.key).length}
              current={onBooks && filters.status === a.key} onClick={() => showBooks({ status: a.key })} />
          ))}
        </div>
        <div className="side-group">
          <div className="side-title">
            <h2><Pix name="ri-folder" />Awards</h2>
            <a className="item" href="#/awards/new" aria-label="Add award" title="Add award"><Icon d={ICONS.plus} /></a>
          </div>
          <Item label="All awards" icon="ri-folder" count={awards.length} current={list === 'awards'} href="#/awards" />
          {!folded && awards.map((a) => <Item key={a.id} small label={a.name} count={a.n} href={`#/awards/${a.id}`} />)}
        </div>
        {!folded && languages.length > 0 && (
          <div className="side-group">
            <h2><Pix name="ri-folder" />Languages</h2>
            {languages.map(({ code, n }) => (
              <Item key={code} label={languageName(code)} count={n} current={onBooks && filters.language === code} onClick={() => showBooks({ language: code })} />
            ))}
          </div>
        )}
      </nav>
      <div className="side-foot">
        <Item label="Settings" icon="ri-doc" current={list === 'settings'} href="#/settings" />
      </div>
    </div>
  )
}

/** On a narrow screen the sidebar is a drawer, opened from a bar at the top. */
export function Drawer({ nav, open, setOpen }: { nav: Nav; open: boolean; setOpen: (open: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (open && !ref.current!.open) ref.current!.showModal()
    if (!open) ref.current!.close()
  }, [open])
  return (
    <>
      <div className="topbar">
        <button type="button" className="item" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Icon d={ICONS.menu} /></button>
        <a className="brand" href="#/books">Bookwharf</a>
      </div>
      <dialog ref={ref} className="drawer" aria-label="Menu" onClose={() => setOpen(false)}
        // A choice closes the drawer; so does a click on the dimmed page beside it.
        onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).closest('a, .item')) setOpen(false) }}>
        {open && <Sidebar nav={nav} folded={false} toggle={() => setOpen(false)} toggleLabel="Close menu" toggleIcon={ICONS.close} />}
      </dialog>
    </>
  )
}
