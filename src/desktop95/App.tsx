import { useEffect } from 'react'
import { type SourceId, arrival } from './core/courier'
import { store, watchPage } from './core/store'
import { greets } from './core/help'
import { noteReceived } from './apps/carriergull/open'
import { deliver } from './core/bench'
import { shownName } from './core/names'
import { openBindery } from './apps/chartroom/openBooks'
import { readPref, writePref } from './core/prefs'
import { paintScheme } from './core/scheme'
import { Desktop } from './shell/Desktop'
import type { Book } from './core/model'
import { closeWindow, openWindow, rescale } from './shell/wm'

paintScheme()
rescale()
// A first visit starts with the books on screen.
if (!localStorage.getItem('bookwharf95:pref:windows')) openWindow('folder', 'books')

/** The bookmarklet hands a page over in the address, which is cleared once read. */
function takeAddress() {
  const came = arrival(location.hash)
  if (!came) return
  history.replaceState(null, '', location.pathname + location.search)
  if (!came.book) {
    // Closed first, so that the window takes the new message.
    closeWindow('courier')
    return openWindow('courier', 'unread')
  }
  noteReceived(came.source)
  openBindery()
  deliver(came.source, came.book)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  closeWindow('flight')
  openWindow('flight', shownName(came.book, 'title'))
}
// A book that was waiting on the form Carrier Gull used to have becomes a package.
const waiting = readPref<{ source: SourceId; book: Book } | null>('incoming', null)
if (waiting?.book) {
  deliver(waiting.source, waiting.book)
  writePref('incoming', null)
}
// Looked at before the address is read and cleared: a page on its way in comes first.
const arriving = arrival(location.hash)
takeAddress()
const { data, connection } = store.getSnapshot()
if (!arriving && greets({ books: data.books.records.length, connected: !!connection, seen: readPref('welcomed', false), wanted: readPref('welcome', true) })) {
  writePref('welcomed', true)
  openWindow('welcome')
}
addEventListener('hashchange', takeAddress)

// F1 opens Help here, not the browser's own help page.
addEventListener('keydown', (e) => {
  if (e.key !== 'F1') return
  e.preventDefault()
  openWindow('help')
})

export function App() {
  useEffect(watchPage, [])
  return <Desktop />
}
