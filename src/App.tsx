import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type AwardFilters, type Filters, NO_AWARD_FILTERS, NO_FILTERS, type ViewMode } from './model'
import { type Route, useRoute } from './nav'
import { usePref } from './prefs'
import { useStore, watchPage } from './store'
import { AwardForm, Awards } from './views/Awards'
import { BookForm } from './views/BookForm'
import { Books } from './views/Books'
import { BulkForm } from './views/BulkForm'
import { Settings } from './views/Settings'

const pageName = ({ page, id }: Route) => {
  if (page === 'settings') return 'Settings'
  const one = page === 'books' ? 'book' : 'award'
  if (!id) return page === 'books' ? 'Books' : 'Awards'
  if (page === 'books' && id === 'bulk') return 'Bulk add books'
  return id === 'new' ? `Add ${one}` : `Edit ${one}`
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

  useEffect(watchPage, [])
  useLayoutEffect(() => {
    document.title = `${pageName(route)} | Bookwharf`
    if (first.current) {
      first.current = false
      return
    }
    // A new record puts focus in its title field already.
    if (!main.current?.contains(document.activeElement)) main.current?.focus({ preventScroll: true })
    // A record opens in a window, so its list behind stays where it was.
    scrollTo(0, listScroll.current[route.page] ?? 0)
  }, [route])

  const nav = (page: string, label: string) => (
    <a href={`#/${page}`} aria-current={route.page === page ? 'page' : undefined}>{label}</a>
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
        <p className="alert" role="alert"><span>{status.message}</span> {route.page !== 'settings' && <a href="#/settings">Fix in Settings</a>}</p>
      )}
      {status.state === 'offline' && (
        <p className="alert calm" role="status">You are offline. Changes are kept in this browser and saved when you reconnect.</p>
      )}
      <main ref={main} tabIndex={-1}>
        {route.page === 'books' && <Books mode={mode} setMode={setMode} filters={filters} setFilters={setFilters} />}
        {route.page === 'awards' && <Awards mode={mode} setMode={setMode} filters={awardFilters} setFilters={setAwardFilters} />}
        {route.page === 'settings' && <Settings />}
      </main>
      {route.page === 'books' && route.id === 'bulk' && <BulkForm />}
      {route.page === 'books' && route.id && route.id !== 'bulk' && <BookForm key={route.id} id={route.id} />}
      {route.page === 'awards' && route.id && <AwardForm key={route.id} id={route.id} mode={mode} />}
    </>
  )
}
