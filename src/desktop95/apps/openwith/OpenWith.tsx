import { useState } from 'react'
import { Icon } from '../../ui/icons'
import { Dialog } from '../../ui/Dialog'

// Stand-ins until the viewers for .bk and .awd files are built.
const PROGRAMS = ['Explorer', 'Notepad', 'Paint', 'WordPad']

export function OpenWith({ name, onClose }: { name: string; onClose: () => void }) {
  const [picked, setPicked] = useState('')
  const [tried, setTried] = useState(false)
  const extension = name.slice(name.lastIndexOf('.'))
  if (tried) {
    return (
      <Dialog title={picked} onClose={onClose}>
        <div className="body">
          <p>{picked} cannot open {name} yet. The viewer for {extension} files has not been built.</p>
          <div className="buttons center"><button type="button" className="button default" autoFocus onClick={onClose}>OK</button></div>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title="Open With" onClose={onClose}>
      <form className="body openwith" onSubmit={(e) => { e.preventDefault(); if (picked) setTried(true) }}>
        <p>Click the program you want to use to open the file '{name}'.</p>
        <label className="off">Description of '{extension}' files:<input disabled /></label>
        <fieldset>
          <legend>Choose the program you want to use:</legend>
          <div className="listbox">
            {PROGRAMS.map((p) => (
              <label key={p}>
                <input type="radio" name="program" checked={picked === p} onChange={() => setPicked(p)} onDoubleClick={() => setTried(true)} />
                <span><Icon name="app" size={16} />{p}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="check off"><input type="checkbox" disabled />Always use this program to open this file</label>
        <div className="buttons">
          <button type="submit" className="button default" disabled={!picked}>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button" disabled>Other...</button>
        </div>
      </form>
    </Dialog>
  )
}
