// Start, Run: opens a program, a folder or a book by what is typed.
import { useState } from 'react'
import { FOLDERS, type FolderId } from '../../core/files'
import { runTarget } from '../../core/run'
import { useStore } from '../../core/store'
import { Frame } from '../../shell/Frame'
import { APPS, type App, PROGRAMS } from '../../shell/programs'
import { OPEN } from '../../shell/views'
import { type Win, closeWindow, openWindow } from '../../shell/wm'
import { Dialog } from '../../ui/Dialog'
import { Icon } from '../../ui/icons'
import { openBindery } from '../chartroom/openBooks'

/** Whatever has a desktop icon, a Start menu line or a place in Control Panel can be run. */
const names = () => [
  ...APPS.filter((app) => PROGRAMS[app].desktop === true || PROGRAMS[app].start || app === 'network' || app === 'backup')
    .map((app) => ({ name: PROGRAMS[app].title, id: app as string })),
  { name: 'Find', id: 'find' },
  ...(Object.keys(FOLDERS) as FolderId[]).filter((id) => id !== 'desktop').map((id) => ({ name: FOLDERS[id].name, id: `folder:${id}` })),
]

export function Run({ win, active }: { win: Win; active: boolean }) {
  const onClose = () => closeWindow(win.key)
  const { data } = useStore()
  const [text, setText] = useState('')
  const [missing, setMissing] = useState(false)

  const run = () => {
    const to = runTarget(text, names(), data.books.records)
    if (to.kind === 'missing') return setMissing(true)
    onClose()
    if (to.kind === 'book') openBindery(to.id)
    else if (to.kind === 'find') openWindow('find', to.query)
    else if (to.id.startsWith('folder:')) openWindow('folder', to.id.slice('folder:'.length))
    else {
      const app = to.id as App
      ;(OPEN[app] ?? (() => openWindow(app, PROGRAMS[app].arg)))()
    }
  }

  return (
    <>
      <Frame win={win} title="Run" icon="run" active={active}>
        <form className="run" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run() }}>
          <div className="intro"><Icon name="run" /><p>Type the name of a program, folder or book, and it will be opened for you.</p></div>
          <label className="line"><span>Open:</span><input data-first value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></label>
          <div className="buttons">
            <button type="submit" className="button default" disabled={!text.trim()}>OK</button>
            <button type="button" className="button" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </Frame>
      {missing && (
        <Dialog title={text.trim()} onClose={() => setMissing(false)}>
          <div className="body">
            <p>Cannot find "{text.trim()}". Make sure the name is spelled correctly, and then try again.</p>
            <div className="buttons center"><button type="button" className="button default" onClick={() => setMissing(false)}>OK</button></div>
          </div>
        </Dialog>
      )}
    </>
  )
}
