import { useEffect } from 'react'
import { watchPage } from './store'
import { Desktop } from './shell/Desktop'
import { openWindow, rescale } from './wm'

rescale()
// A first visit starts with the books on screen.
if (!localStorage.getItem('bookwharf95:pref:windows')) openWindow('folder', 'books')

export function App() {
  useEffect(watchPage, [])
  return <Desktop />
}
