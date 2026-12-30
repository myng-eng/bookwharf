import { useEffect, useState } from 'react'

export interface Route { page: string; id: string }
const readRoute = (): Route => {
  const [page = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/')
  return ['books', 'awards', 'settings'].includes(page) ? { page, id } : { page: 'books', id: '' }
}
export const go = (path: string) => { location.hash = path }

/** The page in the address bar. `leaving` runs with the old route before each change. */
export function useRoute(leaving: (old: Route) => void) {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const onHash = () => setRoute((old) => {
      leaving(old)
      return readRoute()
    })
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  return route
}
