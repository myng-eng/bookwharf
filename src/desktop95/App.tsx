import { useEffect } from 'react'
import { type SourceId, arrival } from './courier'
import { watchPage } from './store'
import { noteReceived } from './shell/Courier'
import { deliver } from './bench'
import { shownName } from './names'
import { openBindery } from './shell/Bindery'
import { readPref, writePref } from './prefs'
import { Desktop } from './shell/Desktop'
import type { Book } from './model'
import { closeWindow, openWindow, rescale } from './wm'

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
takeAddress()
addEventListener('hashchange', takeAddress)

export function App() {
  useEffect(watchPage, [])
  return <Desktop />
}
