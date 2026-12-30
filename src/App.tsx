import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CloseTab } from './closetab'
import { type AwardFilters, type Filters, NO_AWARD_FILTERS, NO_FILTERS, type ViewMode } from './model'
import { type Route, currentEntry, useRoute } from './nav'
import { usePref } from './prefs'
import { useStore, watchPage } from './store'
import { AwardForm, Awards } from './views/Awards'
import { BookForm } from './views/BookForm'
import { Books } from './views/Books'
import { BulkForm } from './views/BulkForm'
import { Import } from './views/Import'
import { Info } from './views/Info'
import { Settings } from './views/Settings'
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

  const nav = (page: string, label: string) => (
    <a href={`#/${page}`} aria-current={list === page ? 'page' : undefined}><span>{label}</span></a>
  )
  return (
    <>
      <header className="top">
        <a className="brand" href="#/books">Bookwharf</a>
        <nav aria-label="Main">
          {nav('books', 'Books')}
          {nav('awards', 'Awards')}
          {nav('settings', 'Settings')}
        </nav>
      </header>
      {/* Saving is silent while it works. A problem gets a bar that says what to do. */}
      {status.state === 'error' && (
        <p className="alert" role="alert"><span>{status.message}</span> {route.tab !== 'data' && <a href="#/settings/data">Fix in Settings</a>}</p>
      )}
      {status.state === 'offline' && (
        <p className="alert calm" role="status">You are offline. Changes are kept in this browser and saved when you reconnect.</p>
      )}
      <main ref={main} tabIndex={-1}>
        {list === 'books' && <Books mode={mode} setMode={setMode} filters={filters} setFilters={setFilters} />}
        {list === 'awards' && <Awards mode={mode} setMode={setMode} filters={awardFilters} setFilters={setAwardFilters} />}
        {list === 'settings' && <Settings tab={route.tab} />}
        {route.page === 'import' && <Import data={route.id} />}
      </main>
      {route.page === 'books' && route.id === 'bulk' && <BulkForm />}
      {route.page === 'books' && route.id && route.id !== 'bulk' && form && <BookForm key={route.id} id={route.id} />}
      {route.page === 'awards' && route.id && form && <AwardForm key={route.id} id={route.id} />}
      {(route.page === 'books' || route.page === 'awards') && route.id && route.id !== 'bulk' && !form && (
        <Info page={route.page} id={route.id} mode={mode} filters={filters} awardFilters={awardFilters} />
      )}
      <CloseTab />
    </>
  )
}
