import { useEffect, useState } from 'react'

export interface Route { page: string; id: string }
const readRoute = (): Route => {
  const [page = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/')
  return ['books', 'awards', 'settings'].includes(page) ? { page, id } : { page: 'books', id: '' }
}
export const go = (path: string) => { location.hash = path }

// Each history entry remembers how many in-app pages lie behind it, also across a reload.
const depth = () => (history.state as { depth?: number } | null)?.depth
let last = depth() ?? 0
if (depth() === undefined) history.replaceState({ depth: 0 }, '')
addEventListener('hashchange', () => {
  if (depth() === undefined) history.replaceState({ depth: last + 1 }, '')
  last = depth()!
})
/** The previous screen, or `fallback` when the app was opened right here. */
export const back = (fallback: string) => (depth() ? history.back() : go(fallback))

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
