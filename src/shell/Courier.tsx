// Web Courier: brings a page from the web into the catalog. Setup first, then the program and its settings.
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { bookmarklet } from '../amazon'
import { SOURCES } from '../courier'
import { Icon } from '../icons'
import { languageName } from '../model'
import { readPref, writePref } from '../prefs'
import { useSetting } from '../store'
import { hasTranslator, modelFor } from '../translate'
import { type Win, closeWindow, openWindow } from '../wm'
import { Dialog } from './Dialog'
import { Frame } from './Frame'
import { Group } from './Group'
import { MenuBar } from './Menu'
import { Languages, NO_TRANSLATOR, useLanguages } from './Translation'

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
      setCopied('This browser did not allow copying. Drag the button instead.')
    }
  }
  return (
    <>
      <p>1. Show your bookmarks bar: <b>Ctrl+Shift+B</b> (Mac: <b>⌘+Shift+B</b>).</p>
      <p>2. Drag this button onto the bar:</p>
      <p className="center">
        <a ref={link} className="button bookmarklet" draggable onClick={(e) => e.preventDefault()}><Icon name="courier" size={16} />Send to Courier (Amazon)</a>
      </p>
      <p>3. On an Amazon book page, click the bookmark. The desktop opens in a new tab with the book filled in.</p>
      <p>Cannot drag? Copy the address, make a new bookmark and paste it as its address.</p>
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

const STEPS = ['Welcome to Web Courier', 'Add the bookmark', 'Translation languages', 'Ready']

export function Setup({ win, active }: { win: Win; active: boolean }) {
  const [step, setStep] = useState(0)
  const [auto, setAuto] = useSetting('autoTranslate', false)
  const next = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (step) next.current?.focus() }, [step])
  const finish = () => {
    writePref('courierReady', true)
    closeWindow(win.key)
    openWindow('courier')
  }
  return (
    <Frame win={win} title="Web Courier Setup" icon="courier" active={active}>
      <div className="wizard">
        <div className="art" aria-hidden="true"><Icon name="courier" /><b>Web<br />Courier</b><span>Step {step + 1} of {STEPS.length}</span></div>
        <div className="steppage">
          <h2>{STEPS[step]}</h2>
          {step === 0 && <>
            <p>Web Courier brings a page you are reading on the web into your files.</p>
            <p>Setting up takes three steps:</p>
            <p>1. Add a bookmark to your browser.<br />2. Choose languages to translate into English.<br />3. Try it on a book page.</p>
          </>}
          {step === 1 && <Bookmark />}
          {step === 2 && <>
            <p>Titles and descriptions can be translated into English on your own computer. Each language is downloaded once.</p>
            <Languages />
            {hasTranslator()
              ? <label className="check"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />Translate new imports automatically</label>
              : <p>You can skip this step.</p>}
          </>}
          {step === 3 && <>
            <p>Web Courier is set up.</p>
            <Group title="Try it now"><p>Open any book page on Amazon and click <b>Send to Courier (Amazon)</b>.</p></Group>
            <p>To change languages or get the bookmark again, open <b>Start, Programs, Web Courier</b> and choose <b>Options</b>.</p>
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

/** The names of the languages ready to translate. Checked again when the window comes forward, after a download. */
function useReady(active: boolean) {
  const codes = useLanguages()
  const [ready, setReady] = useState<string[]>([])
  const key = codes.join()
  useEffect(() => {
    let current = true
    void Promise.all(key.split(',').map((c) => modelFor(c).then((is) => (is === 'available' ? languageName(c) : ''))))
      .then((names) => { if (current) setReady(names.filter(Boolean)) })
    return () => { current = false }
  }, [key, active])
  return ready
}

const when = (iso: string) => (iso ? new Date(iso).toLocaleDateString('en-US') : 'Nothing yet')

function Sources({ received }: { received?: boolean }) {
  return (
    <div className="listview">
      <table>
        <thead><tr><th>Source</th><th>{received ? 'Brings in' : 'Works on'}</th>{received && <th>Last received</th>}</tr></thead>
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
      <Message title="How to Use Web Courier" onClose={onClose}>
        <p>1. Open a book page on Amazon.</p>
        <p>2. Click <b>Send to Courier (Amazon)</b> on your bookmarks bar.</p>
        <p>3. The desktop opens in a new tab. Check the details and choose Save.</p>
      </Message>
    )
  }
  if (box === 'about') return <Message title="About Web Courier" onClose={onClose}><p>Web Courier for Desktop 95.</p></Message>
  return null
}

export function Courier({ win, active }: { win: Win; active: boolean }) {
  const [auto] = useSetting('autoTranslate', false)
  const [box, setBox] = useState<Box>(null)
  const ready = useReady(active)
  const menus = [
    { label: 'File', items: [{ label: 'Close', run: () => closeWindow(win.key) }] },
    { label: 'Options', items: [
      { label: 'Settings...', run: () => openWindow('courierSettings') },
      { label: 'Setup Wizard...', key: 6, run: () => openWindow('setup') },
    ] },
    { label: 'Help', items: [{ label: 'How to Use', run: () => setBox('use') }, null, { label: 'About Web Courier', run: () => setBox('about') }] },
  ]
  return (
    <Frame win={win} title="Web Courier" icon="courier" active={active}>
      <MenuBar menus={menus} />
      <div className="program">
        <div className="intro">
          <Icon name="courier" />
          <p>{win.arg === 'unread'
            ? <span role="alert"><b>Nothing could be read from that page.</b><br />Click the bookmark on a book page.</span>
            : <><b>Ready to receive.</b><br />Click your bookmark on a supported page.</>}</p>
        </div>
        <Group title="Sources">
          <Sources received />
          <div className="buttons start-buttons">
            <button type="button" className="button" onClick={() => setBox('bookmark')}>Get Bookmark...</button>
            <button type="button" className="button" onClick={() => setBox('use')}>How to Use</button>
          </div>
        </Group>
        <Group title="Translation">
          {hasTranslator()
            ? <p>Automatic translation: {auto ? 'On' : 'Off'}<br />Languages ready: {ready.join(', ') || 'None yet'}</p>
            : <p>{NO_TRANSLATOR}</p>}
          <div className="buttons start-buttons">
            <button type="button" className="button" data-first onClick={() => openWindow('courierSettings')}>Settings...</button>
          </div>
        </Group>
      </div>
      <div className="statusbar"><span>{SOURCES.length} source</span><span /></div>
      <Boxes box={box} onClose={() => setBox(null)} />
    </Frame>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: Record<T, string>; value: T; onChange: (tab: T) => void }) {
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
  const [tab, setTab] = useState<'translation' | 'sources'>('translation')
  const [auto, setAuto] = useSetting('autoTranslate', false)
  const [wanted, setWanted] = useState<boolean | null>(null)
  const [box, setBox] = useState<Box>(null)
  const onClose = () => closeWindow(win.key)
  const changed = wanted !== null && wanted !== auto
  const apply = () => { if (changed) setAuto(wanted); setWanted(null) }
  return (
    <Frame win={win} title="Web Courier Settings" icon="courier" active={active}>
      <form onSubmit={(e) => { e.preventDefault(); apply(); onClose() }}>
        <Tabs tabs={{ translation: 'Translation', sources: 'Sources' }} value={tab} onChange={setTab} />
        <div className="page" role="tabpanel">
          {tab === 'translation' ? <>
            {hasTranslator() && <label className="check"><input type="checkbox" checked={wanted ?? auto} onChange={(e) => setWanted(e.target.checked)} />Translate new imports automatically</label>}
            <Group title="Languages into English"><Languages /></Group>
            <p>Translation runs on your computer. Downloads are kept by the browser.</p>
          </> : <>
            <Sources />
            <div className="buttons"><button type="button" className="button" onClick={() => setBox('bookmark')}>Get Bookmark...</button></div>
            <Group title="About Amazon">
              <p>Reads the title, author, language, description and Kindle link from the page in your own browser.</p>
              <p>If Amazon changes its pages, some fields may arrive empty.</p>
            </Group>
          </>}
        </div>
        <div className="buttons">
          <button type="submit" className="button default" data-first>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button" disabled={!changed} onClick={apply}>Apply</button>
        </div>
      </form>
      <Boxes box={box} onClose={() => setBox(null)} />
    </Frame>
  )
}
