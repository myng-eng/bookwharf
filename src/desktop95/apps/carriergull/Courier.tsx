// Carrier Gull: brings a page from the web into the catalog. Setup first, then the program and its settings.
import { type KeyboardEvent, useEffect, useRef, useState, type ReactNode } from 'react'
import { bookmarklet } from '../../core/amazon'
import { SOURCES } from '../../core/courier'
import { Icon } from '../../ui/icons'
import { readPref, writePref } from '../../core/prefs'
import { type Win, closeWindow, openWindow } from '../../shell/wm'
import { Dialog } from '../../ui/Dialog'
import { Frame } from '../../shell/Frame'
import { Group } from '../../ui/Group'
import { GullPanel, GullScene } from './GullScene'
import { MenuBar } from '../../ui/Menu'

export const openCourier = () => openWindow(readPref('courierReady', false) ? 'courier' : 'setup')
/** When a source last sent something. A page cannot tell whether its bookmark was added. */
export const noteReceived = (source: string) => writePref(`received:${source}`, new Date().toISOString())

/** The button that is dragged to the bookmarks bar, and Copy for those who cannot drag. */
function Bookmark() {
  const link = useRef<HTMLAnchorElement>(null)
  const [copied, setCopied] = useState('')
  const code = bookmarklet(location.origin + location.pathname)
  // Set by hand: React refuses javascript: addresses.
  useEffect(() => { link.current?.setAttribute('href', code) }, [code])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied('Copied.')
    } catch {
      setCopied('Cannot copy. Drag the button instead.')
    }
  }
  return (
    <>
      <p>1. Show your bookmarks bar: <b>Ctrl+Shift+B</b> (Mac: <b>⌘+Shift+B</b>).</p>
      <p>2. Drag this button onto the bar:</p>
      <p className="center">
        <a ref={link} className="button bookmarklet" draggable onClick={(e) => e.preventDefault()}><Icon name="courier" size={16} />Send to Gull (Amazon)</a>
      </p>
      <p>3. On an Amazon book page, click the bookmark. A crate arrives in the Chart Room.</p>
      <p>Cannot drag? Click Copy, then paste it as a new bookmark's address.</p>
      <div className="buttons start-buttons">
        <button type="button" className="button" onClick={() => void copy()}>Copy</button>
        <span role="status">{copied}</span>
      </div>
    </>
  )
}

function Message({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="body">
        {children}
        <div className="buttons center"><button type="button" className="button default" onClick={onClose}>OK</button></div>
      </div>
    </Dialog>
  )
}

const STEPS = ['Welcome to Carrier Gull', 'Add the bookmark', 'Ready']

export function Setup({ win, active }: { win: Win; active: boolean }) {
  const [step, setStep] = useState(0)
  const next = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (step) next.current?.focus() }, [step])
  const finish = () => {
    writePref('courierReady', true)
    closeWindow(win.key)
    openWindow('courier')
  }
  return (
    <Frame win={win} title="Carrier Gull Setup" icon="courier" active={active}>
      <div className="wizard">
        <div className="art" aria-hidden="true"><GullPanel /><span>Step {step + 1} of {STEPS.length}</span></div>
        <div className="steppage">
          <h2>{STEPS[step]}</h2>
          {step === 0 && <>
            <p>Carrier Gull sends book pages from the web to the Chart Room.</p>
            <p>Click Next to add its bookmark to your browser.</p>
          </>}
          {step === 1 && <Bookmark />}
          {step === 2 && <>
            <Group title="Try it now"><p>Open a book on Amazon and click <b>Send to Gull (Amazon)</b>.</p></Group>
            <p>To get the bookmark again, open <b>Carrier Gull</b>.</p>
          </>}
        </div>
      </div>
      <hr />
      <div className="buttons foot">
        <button type="button" className="button" disabled={!step} onClick={() => setStep(step - 1)}>&lt; Back</button>
        <button type="button" className="button default" data-first ref={next} onClick={() => (step === STEPS.length - 1 ? finish() : setStep(step + 1))}>
          {step === STEPS.length - 1 ? 'Finish' : 'Next >'}
        </button>
        <button type="button" className="button gap" onClick={() => closeWindow(win.key)}>Cancel</button>
      </div>
    </Frame>
  )
}

const when = (iso: string) => (iso ? new Date(iso).toLocaleDateString('en-US') : 'Never')

function Sources({ received }: { received?: boolean }) {
  return (
    <div className="listview">
      <table>
        <thead><tr><th>Source</th><th>{received ? 'Brings In' : 'Works On'}</th>{received && <th>Last Received</th>}</tr></thead>
        <tbody>
          {SOURCES.map((s) => (
            <tr key={s.id}>
              <td><Icon name="globe" size={16} />{s.name}</td>
              <td>{received ? s.brings : s.pages}</td>
              {received && <td>{when(readPref(`received:${s.id}`, ''))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type Box = 'bookmark' | 'use' | 'about' | null

function Boxes({ box, onClose }: { box: Box; onClose: () => void }) {
  if (box === 'bookmark') return <Message title="Amazon Bookmark" onClose={onClose}><Bookmark /></Message>
  if (box === 'use') {
    return (
      <Message title="How to Use Carrier Gull" onClose={onClose}>
        <p>1. Open a book page on Amazon.</p>
        <p>2. Click <b>Send to Gull (Amazon)</b> on your bookmarks bar.</p>
        <p>3. In the Chart Room, choose a book for the crate and unpack it.</p>
      </Message>
    )
  }
  if (box === 'about') return <Message title="About Carrier Gull" onClose={onClose}><p>Carrier Gull for Desktop 95.</p></Message>
  return null
}

/** How long the gull takes to bring a crate in. The page has already been read, so this is only for show. */
const FLIGHT_MS = 1200

export function Flight({ win, active }: { win: Win; active: boolean }) {
  useEffect(() => {
    const done = setTimeout(() => closeWindow(win.key), FLIGHT_MS)
    return () => clearTimeout(done)
  }, [win.key, win.arg])
  return (
    <Frame win={win} title="Receiving Crate" icon="courier" active={active}>
      <div className="receiving">
        <GullScene scene="flight" />
        <p role="status">Flying <b>{win.arg}</b> to the Chart Room...</p>
        <div className="meter" aria-hidden="true"><i style={{ animationDuration: `${FLIGHT_MS}ms` }} /></div>
      </div>
    </Frame>
  )
}

export function Courier({ win, active }: { win: Win; active: boolean }) {
  const [box, setBox] = useState<Box>(null)
  const menus = [
    { label: 'File', items: [{ label: 'Close', run: () => closeWindow(win.key) }] },
    { label: 'Options', items: [
      { label: 'Settings...', run: () => openWindow('courierSettings') },
      { label: 'Setup Wizard...', key: 6, run: () => openWindow('setup') },
    ] },
    { label: 'Help', items: [{ label: 'How to Use', run: () => setBox('use') }, null, { label: 'About Carrier Gull', run: () => setBox('about') }] },
  ]
  return (
    <Frame win={win} title="Carrier Gull" icon="courier" active={active}>
      <MenuBar menus={menus} />
      <div className="program">
        <GullScene scene={win.arg === 'unread' ? 'puzzled' : 'waiting'} />
        <p>{win.arg === 'unread'
          ? <span role="alert"><b>Cannot read that page.</b><br />Click the bookmark on a book page.</span>
          : <><b>Ready to receive.</b><br />Click the bookmark on an Amazon book page.</>}</p>
        <Group title="Sources">
          <Sources received />
          <div className="buttons start-buttons">
            <button type="button" className="button" onClick={() => setBox('bookmark')}>Get Bookmark...</button>
            <button type="button" className="button" onClick={() => setBox('use')}>How to Use</button>
          </div>
        </Group>
      </div>
      <div className="statusbar"><span>{SOURCES.length} source(s)</span><span /></div>
      <Boxes box={box} onClose={() => setBox(null)} />
    </Frame>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: Record<T, ReactNode>; value: T; onChange: (tab: T) => void }) {
  const keys = Object.keys(tabs) as T[]
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = keys[(keys.indexOf(value) + step + keys.length) % keys.length]
    onChange(next)
    e.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
  }
  return (
    <div className="tabs" role="tablist" onKeyDown={onKeyDown}>
      {keys.map((k) => (
        <button key={k} type="button" role="tab" data-tab={k} aria-selected={value === k} tabIndex={value === k ? 0 : -1} onClick={() => onChange(k)}>{tabs[k]}</button>
      ))}
    </div>
  )
}

export function CourierSettings({ win, active }: { win: Win; active: boolean }) {
  const [box, setBox] = useState<Box>(null)
  const onClose = () => closeWindow(win.key)
  return (
    <Frame win={win} title="Carrier Gull Settings" icon="courier" active={active}>
      <form onSubmit={(e) => { e.preventDefault(); onClose() }}>
        <Tabs tabs={{ sources: 'Sources' }} value="sources" onChange={() => {}} />
        <div className="page" role="tabpanel">
          <Sources />
          <div className="buttons"><button type="button" className="button" onClick={() => setBox('bookmark')}>Get Bookmark...</button></div>
          <Group title="About Amazon">
            <p>Reads title, author, language, description and Kindle link in your browser.</p>
            <p>Some may arrive empty if Amazon changes its pages.</p>
          </Group>
        </div>
        <div className="buttons">
          <button type="submit" className="button default" data-first>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button" disabled>Apply</button>
        </div>
      </form>
      <Boxes box={box} onClose={() => setBox(null)} />
    </Frame>
  )
}
