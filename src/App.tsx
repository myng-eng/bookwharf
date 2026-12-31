import { useEffect } from 'react'
import { arrival } from './courier'
import { watchPage } from './store'
import { noteReceived } from './shell/Courier'
import { receive } from './shell/Incoming'
import { Desktop } from './shell/Desktop'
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
  receive({ source: came.source, book: came.book })
  openWindow('incoming')
}
takeAddress()
addEventListener('hashchange', takeAddress)

export function App() {
  useEffect(watchPage, [])
  return <Desktop />
}
