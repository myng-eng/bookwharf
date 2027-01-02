// The Welcome window: a tip, the first things to do, and whether to show it again.
import { useEffect, useState } from 'react'
import { TIPS } from '../../core/help'
import { readPref, usePref, writePref } from '../../core/prefs'
import { Frame } from '../../shell/Frame'
import { type Win, closeWindow, openWindow } from '../../shell/wm'
import { Icon } from '../../ui/icons'
import { openBindery } from '../chartroom/openBooks'

export function Welcome({ win, active }: { win: Win; active: boolean }) {
  // One tip further on each visit.
  const [tip, setTip] = useState(() => readPref('tip', 0) % TIPS.length)
  useEffect(() => writePref('tip', (tip + 1) % TIPS.length), [tip])
  const [wanted, setWanted] = usePref('welcome', true)
  const onClose = () => closeWindow(win.key)
  const then = (run: () => void) => () => { onClose(); run() }
  return (
    <Frame win={win} title="Welcome" icon="help" active={active}>
      <div className="welcome">
        <h2>Welcome to <b>Bookwharf</b></h2>
        <div className="tipbox">
          <Icon name="tip" />
          <div><p><b>Did you know...</b></p><p role="status">{TIPS[tip]}</p></div>
        </div>
        <div className="choices">
          <button type="button" className="button" onClick={then(() => openWindow('network'))}>Connect to GitHub</button>
          <button type="button" className="button" onClick={then(() => openBindery())}>Add a Book</button>
          <button type="button" className="button" onClick={then(() => openWindow('help'))}>Help</button>
          <button type="button" className="button" onClick={() => setTip((tip + 1) % TIPS.length)}>Next Tip</button>
          <button type="button" className="button default" data-first onClick={onClose}>Close</button>
        </div>
        <label className="check"><input type="checkbox" checked={wanted} onChange={(e) => setWanted(e.target.checked)} />Show this Welcome Screen next time</label>
      </div>
    </Frame>
  )
}
