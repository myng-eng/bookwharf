import { useEffect } from 'react'
import { CloseTab } from './closetab'
import { watchPage } from './store'
import { Desktop } from './shell/Desktop'
import { PixelSprite } from './views/Pixel'
import { openPath } from './wm'

/** The address only says what to open, as the bookmarklet's does. It is cleared once that is done. */
function takeAddress() {
  if (!location.hash) return
  openPath(location.hash)
  history.replaceState(null, '', location.pathname + location.search)
}
takeAddress()
addEventListener('hashchange', takeAddress)
// Links between files open windows without touching the address.
addEventListener('click', (e) => {
  const link = (e.target as Element).closest?.('a[href^="#/"]')
  if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault()
  openPath(link.getAttribute('href')!)
})
// A first visit starts with the books on screen.
if (!localStorage.getItem('bookwharf95:pref:windows')) openPath('#/books')

export function App() {
  useEffect(watchPage, [])
  return (
    <>
      <PixelSprite />
      <Desktop />
      <CloseTab />
    </>
  )
}
