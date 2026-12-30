import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { External } from './fields'
import { type Filters, NO_FILTERS, type ViewMode } from './model'
import { usePref } from './prefs'
import { useStore, watchPage } from './store'
import type { Status } from './sync'
import { AwardForm, Awards } from './views/Awards'
import { BookForm } from './views/BookForm'
import { Books } from './views/Books'
import { Settings } from './views/Settings'

const readRoute = () => {
  const [page = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/')
  return ['books', 'awards', 'settings'].includes(page) ? { page, id } : { page: 'books', id: '' }
}
const pageName = ({ page, id }: { page: string; id: string }) => {
  if (page === 'settings') return 'Settings'
  const one = page === 'books' ? 'book' : 'award'
  if (!id) return page === 'books' ? 'Books' : 'Awards'
  return id === 'new' ? `Add ${one}` : `Edit ${one}`
}
const STATUS: Record<Status['state'], string> = {
  local: 'Not connected', pending: 'Saving soon', saving: 'Saving', saved: 'Saved', offline: 'Offline', error: 'Error',
}

export function App() {
  const [route, setRoute] = useState(readRoute)
  const [mode, setMode] = usePref<ViewMode>('mode', 'original')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const { status, connection } = useStore()
  const listScroll = useRef(0)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)

  useEffect(watchPage, [])
  useEffect(() => {
    const onHash = () => {
      setRoute((old) => {
        if (old.page === 'books' && !old.id) listScroll.current = scrollY
        return readRoute()
      })
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  useLayoutEffect(() => {
    document.title = `${pageName(route)} | Bookwharf`
    if (first.current) {
      first.current = false
      return
    }
    main.current?.focus({ preventScroll: true })
    scrollTo(0, route.page === 'books' && !route.id ? listScroll.current : 0)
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
        <a className={`sync sync-${status.state}`} href="#/settings">
          <span className="sr">Sync status: </span><span role="status">{STATUS[status.state]}</span>
        </a>
      </header>
      {status.state === 'error' && <p className="alert" role="alert">{status.message}</p>}
      <main ref={main} tabIndex={-1}>
        {route.page === 'books' && !route.id && (
          <Books mode={mode} setMode={setMode} filters={filters} setFilters={setFilters} />
        )}
        {route.page === 'books' && route.id && <BookForm key={route.id} id={route.id} />}
        {route.page === 'awards' && !route.id && <Awards mode={mode} />}
        {route.page === 'awards' && route.id && <AwardForm key={route.id} id={route.id} mode={mode} />}
        {route.page === 'settings' && <Settings />}
      </main>
      <footer>
        {connection
          ? <p>Catalog kept in <External href={`https://github.com/${connection.repo}`}>{connection.repo}</External></p>
          : <p>Catalog kept in this browser only</p>}
      </footer>
    </>
  )
}
