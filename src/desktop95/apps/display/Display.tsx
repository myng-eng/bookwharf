// Display Properties: the colour scheme, tried on a small desktop before it is applied.
import { useState } from 'react'
import { SCHEMES, type Scheme, currentScheme, schemeOf, setScheme } from '../../core/scheme'
import { Frame } from '../../shell/Frame'
import { type Win, closeWindow } from '../../shell/wm'
import { Select } from '../../ui/Select'

export function Display({ win, active }: { win: Win; active: boolean }) {
  const [applied, setApplied] = useState(currentScheme)
  const [picked, setPicked] = useState<Scheme>(applied)
  const onClose = () => closeWindow(win.key)
  const apply = () => { setScheme(picked); setApplied(picked) }
  return (
    <Frame win={win} title="Display Properties" icon="display" active={active}>
      <form onSubmit={(e) => { e.preventDefault(); apply(); onClose() }}>
        <div className="tabs" aria-hidden="true"><span>Appearance</span></div>
        <div className="page">
          <div className="sample" data-scheme={picked} aria-hidden="true">
            <div className="frame"><div className="titlebar"><p>Inactive Window</p></div><div className="pane" /></div>
            <div className="frame active"><div className="titlebar"><p>Active Window</p></div><div className="pane">Window text<br /><span>Selected</span></div></div>
          </div>
          <div className="line"><span>Scheme:</span><Select label="Scheme" value={picked} options={SCHEMES.map((s) => s)} onChange={(v) => setPicked(schemeOf(v))} /></div>
          <p>Kept on this device only.</p>
        </div>
        <div className="buttons">
          <button type="submit" className="button default" data-first>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button" disabled={picked === applied} onClick={apply}>Apply</button>
        </div>
      </form>
    </Frame>
  )
}
