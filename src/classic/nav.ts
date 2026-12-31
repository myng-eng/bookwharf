import { useEffect, useState } from 'react'

export interface Route { page: string; id: string; edit: boolean; tab?: string }
const readRoute = (): Route => {
  const [page = '', id = '', action = ''] = location.hash.replace(/^#\/?/, '').split('/')
  // A settings tab is part of the page, not a record to open in a window.
  if (page === 'settings') return { page, id: '', edit: false, tab: id }
  return ['books', 'awards', 'import'].includes(page)
    ? { page, id, edit: action === 'edit' }
    : { page: 'books', id: '', edit: false }
}
export const go = (path: string) => { location.hash = path }

/** What each history entry remembers, also across a reload. */
export interface Entry {
  /** In-app pages behind this one. */
  depth: number
  /** Window screens up to this one; 0 on a list. */
  win: number
  /** The page behind the window. It stays put while links are followed inside the window. */
  list: string
  /** The record a link was followed from, as "books/id" or "awards/id". */
  from?: string
}
const saved = () => history.state as Entry | null
const firstEntry = (): Entry => {
  const { page, id } = readRoute()
  return { depth: 0, win: id ? 1 : 0, list: page }
}
const nextEntry = (before: Entry, path: Route, now: Route): Entry => {
  const depth = before.depth + 1
  if (!now.id) return { depth, win: 0, list: now.page }
  if (!path.id) return { depth, win: 1, list: before.list }
  const from = now.edit ? before.from : path.edit ? undefined : `${path.page}/${path.id}`
  return { depth, win: before.win + 1, list: before.list, from }
}
if (!saved()?.list) history.replaceState(firstEntry(), '')
let last = { entry: saved()!, route: readRoute() }
addEventListener('hashchange', () => {
  const route = readRoute()
  if (!saved()?.list) history.replaceState(nextEntry(last.entry, last.route, route), '')
  last = { entry: saved()!, route }
})
export const currentEntry = () => saved() ?? last.entry

/** Shows another screen in place of this one, so Back and Close skip the one left. */
export const swap = (path: string) => {
  history.replaceState(currentEntry(), '', `#/${path}`)
  dispatchEvent(new HashChangeEvent('hashchange'))
}
/** The previous screen, or `fallback` when the app was opened right here. */
export const back = (fallback: string) => (currentEntry().depth ? history.back() : swap(fallback))
/** Leaves the window, however many screens it has been through, for the list behind it. */
export const closeWindow = () => {
  const { depth, win, list } = currentEntry()
  if (win && depth >= win) history.go(-win)
  else swap(list)
}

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
