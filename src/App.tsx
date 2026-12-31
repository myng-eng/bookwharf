import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CloseTab } from './closetab'
import { ICONS, Menu } from './layout'
import { AVAILABILITY, type AwardFilters, type Filters, NO_AWARD_FILTERS, NO_FILTERS, type ViewMode } from './model'
import { type Route, currentEntry, go, useRoute } from './nav'
import { usePref } from './prefs'
import { useStore, watchPage } from './store'
import { AwardForm, Awards } from './views/Awards'
import { BookForm } from './views/BookForm'
import { Books, type View } from './views/Books'
import { BulkForm } from './views/BulkForm'
import { Import } from './views/Import'
import { Info } from './views/Info'
import { Settings } from './views/Settings'
import { Drawer, type Nav, Sidebar } from './views/Sidebar'
import { Pix, PixelSprite } from './views/Pixel'
import { forgetFullScreen } from './window'

const pageName = ({ page, id, edit }: Route) => {
  if (page === 'settings') return 'Settings'
  if (page === 'import') return 'Add from Amazon'
  const one = page === 'books' ? 'book' : 'award'
  if (!id) return page === 'books' ? 'Books' : 'Awards'
  if (page === 'books' && id === 'bulk') return 'Bulk add books'
  if (id === 'new') return `Add ${one}`
  return edit ? `Edit ${one}` : one[0].toUpperCase() + one.slice(1)
}

export function App() {
  const [mode, setMode] = usePref<ViewMode>('mode', 'original')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [awardFilters, setAwardFilters] = useState<AwardFilters>(NO_AWARD_FILTERS)
  const { status } = useStore()
  const listScroll = useRef<Record<string, number>>({})
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  const route = useRoute((old) => { if (!old.id) listScroll.current[old.page] = scrollY })

  // A record's window keeps the list it was opened from behind it, also across links to other records.
  const list = route.id ? currentEntry().list : route.page
  const form = route.id === 'new' || route.edit

  useEffect(watchPage, [])
  useLayoutEffect(() => {
    if (!route.id) forgetFullScreen()
    document.title = `${pageName(route)} | Bookwharf`
    if (first.current) {
      first.current = false
      return
    }
    // A new record puts focus in its title field already.
    if (!main.current?.contains(document.activeElement)) main.current?.focus({ preventScroll: true })
    // A record opens in a window, so its list behind stays where it was.
    scrollTo(0, listScroll.current[list] ?? 0)
  }, [route])

  const [tree, setTree] = usePref('tree', true)
  const [view, setView] = usePref<View>('view95', 'details')
  const [drawer, setDrawer] = useState(false)
  const [small, setSmall] = useState(false)
  const [maximized, setMaximized] = usePref('maximized', false)
  // Each choice starts from the whole catalog, so what the sidebar counts is what appears.
  const showBooks = (part: Partial<Filters>) => {
    setFilters({ ...NO_FILTERS, sort: filters.sort, reverse: filters.reverse, ...part })
    setSmall(false)
    if (route.page !== 'books' || route.id) go('/books')
  }
  const nav: Nav = { list, mode, filters, showBooks }
  // A link or a menu choice brings a minimized window back.
  useEffect(() => setSmall(false), [route])
  const where = list === 'settings' ? 'Settings' : list === 'awards' ? 'All awards'
    : AVAILABILITY.find((a) => a.key === filters.status)?.label ?? 'All books'
  const goItems = (
    <>
      <button type="button" className="item" onClick={() => showBooks({})}>All books</button>
      {AVAILABILITY.map((a) => <button key={a.key} type="button" className="item" onClick={() => showBooks({ status: a.key })}>{a.label}</button>)}
      <a className="item" href="#/awards">All awards</a>
    </>
  )
  return (
    <div className={maximized ? 'desktop maximized' : 'desktop'}>
      <PixelSprite />
      <div className="appwindow" hidden={small}>
        <div className="titlebar">
          <Pix name="ri-computer" />
          <p>Bookwharf — {where}</p>
          <button type="button" className="icon" aria-label="Minimize" title="Minimize" onClick={() => setSmall(true)}><span><Pix name="rg-min" size={10} /></span></button>
          <button type="button" className="icon maximize" aria-label={maximized ? 'Restore' : 'Maximize'} title={maximized ? 'Restore' : 'Maximize'}
            onClick={() => setMaximized(!maximized)}><span><Pix name="rg-max" size={10} /></span></button>
        </div>
        <Drawer nav={nav} open={drawer} setOpen={setDrawer} />
        <div className="menubar">
          <Menu className="item" button="File">
            <a className="item" href="#/books/new">Add book</a>
            <a className="item" href="#/books/bulk">Bulk add</a>
            <a className="item" href="#/awards/new">Add award</a>
            <a className="item" href="#/settings">Settings</a>
          </Menu>
          <Menu className="item" button="View">
            <button type="button" className="item folders" onClick={() => setTree(!tree)}>{tree ? 'Hide' : 'Show'} folders</button>
            <button type="button" className="item" onClick={() => setView('icons')}>Icons</button>
            <button type="button" className="item" onClick={() => setView('details')}>Details</button>
            <button type="button" className="item" onClick={() => setMode('original')}>Original names</button>
            <button type="button" className="item" onClick={() => setMode('latin')}>Latin names</button>
          </Menu>
          <Menu className="item" button="Go">{goItems}</Menu>
        </div>
        {/* Saving is silent while it works. A problem gets a bar that says what to do. */}
        {status.state === 'error' && (
          <p className="alert" role="alert"><span>{status.message}</span> {route.tab !== 'data' && <a href="#/settings/data">Fix in Settings</a>}</p>
        )}
        {status.state === 'offline' && (
          <p className="alert calm" role="status">You are offline. Changes are kept in this browser and saved when you reconnect.</p>
        )}
        <div className="panes">
          {tree && (
            <aside className="tree">
              <Sidebar nav={nav} folded={false} toggle={() => setTree(false)} toggleLabel="Hide folders" toggleIcon={ICONS.close} />
            </aside>
          )}
          <main ref={main} tabIndex={-1}>
            {list === 'books' && <Books mode={mode} setMode={setMode} filters={filters} setFilters={setFilters} view={view} setView={setView} />}
            {list === 'awards' && <Awards mode={mode} setMode={setMode} filters={awardFilters} setFilters={setAwardFilters} />}
            {list === 'settings' && <Settings tab={route.tab} />}
            {route.page === 'import' && <Import data={route.id} />}
          </main>
        </div>
      </div>
      <nav className="taskbar" aria-label="Taskbar">
        <Menu className="task start" panel="startmenu" button={<><Pix name="ri-computer" />Start</>}>
          <span className="banner" aria-hidden="true">Bookwharf 95</span>
          <div>{goItems}<a className="item" href="#/settings">Settings</a></div>
        </Menu>
        <button type="button" className="task" aria-pressed={!small} onClick={() => setSmall(!small)}><Pix name="ri-folder" />{where}</button>
        <a className="task" href="#/awards"><Pix name="ri-floppy" />Awards</a>
        <Clock />
      </nav>
      {route.page === 'books' && route.id === 'bulk' && <BulkForm />}
      {route.page === 'books' && route.id && route.id !== 'bulk' && form && <BookForm key={route.id} id={route.id} />}
      {route.page === 'awards' && route.id && form && <AwardForm key={route.id} id={route.id} />}
      {(route.page === 'books' || route.page === 'awards') && route.id && route.id !== 'bulk' && !form && (
        <Info page={route.page} id={route.id} mode={mode} filters={filters} awardFilters={awardFilters} />
      )}
      <CloseTab />
    </div>
  )
}

function Clock() {
  const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const [time, setTime] = useState(now)
  useEffect(() => {
    const tick = setInterval(() => setTime(now()), 10_000)
    return () => clearInterval(tick)
  }, [])
  return <p className="clock">{time}</p>
}
