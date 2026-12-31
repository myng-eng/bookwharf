import { type PointerEvent as ReactPointer, useEffect, useState } from 'react'
import { Menu, SAVE_STATE } from '../layout'
import type { ViewMode } from '../model'
import { usePref } from '../prefs'
import { useStore } from '../store'
import { AwardApp, BookApp } from '../views/RecordApps'
import { BulkForm } from '../views/BulkForm'
import { Folder } from '../views/Folder'
import { Pix, type PixName } from '../views/Pixel'
import { Settings } from '../views/Settings'
import { Wizard } from '../views/Wizard'
import { type Win, cascadeAll, closeWindow, focusWindow, minimize, minimizeAll, openWindow, setArg, topOf, useWindows } from '../wm'
import { useContextMenu } from './ContextMenu'
import { Frame, drag } from './Frame'

const PROGRAMS: { id: string; label: string; icon: PixName; open: () => void }[] = [
  { id: 'books', label: 'Books', icon: 'ri-folder', open: () => openWindow('books') },
  { id: 'awards', label: 'Awards', icon: 'ri-folder', open: () => openWindow('awards') },
  { id: 'wizard', label: 'Import from Amazon', icon: 'ri-wizard', open: () => openWindow('wizard') },
  { id: 'settings', label: 'Settings', icon: 'ri-settings', open: () => openWindow('settings') },
]

type Spots = Record<string, { x: number; y: number }>

/** The icons on the desktop. Drag to move; double click or Enter opens. */
function Icons() {
  const [spots, setSpots] = usePref<Spots>('icons', {})
  const [picked, setPicked] = useState('')
  const [context, contextMenu] = useContextMenu()
  return (
    <div className="desk" onPointerDown={(e) => { if (e.target === e.currentTarget) setPicked('') }}
      onContextMenu={(e) => context(e, [
        { label: 'New book', run: () => openWindow('book', 'new') },
        { label: 'New award', run: () => openWindow('award', 'new') },
        { label: 'Cascade windows', run: cascadeAll },
        { label: 'Minimize all windows', run: minimizeAll },
        { label: 'Arrange icons', run: () => setSpots({}) },
      ])}>
      {PROGRAMS.map((p, i) => {
        const at = spots[p.id] ?? { x: 8, y: 8 + i * 88 }
        const move = (e: ReactPointer) => {
          setPicked(p.id)
          drag(e, (dx, dy) => {
            if (Math.abs(dx) + Math.abs(dy) < 4) return
            setSpots({ ...spots, [p.id]: { x: Math.max(0, Math.min(innerWidth - 90, at.x + dx)), y: Math.max(0, Math.min(innerHeight - 130, at.y + dy)) } })
          })
        }
        return (
          <button key={p.id} type="button" className={picked === p.id ? 'deskicon picked' : 'deskicon'} style={{ left: at.x, top: at.y }}
            onPointerDown={move} onClick={(e) => { if (e.detail === 0) p.open() }} onDoubleClick={p.open}
            onContextMenu={(e) => { setPicked(p.id); context(e, [{ label: 'Open', run: p.open }]) }}>
            <Pix name={p.icon} size={40} />
            <span>{p.label}</span>
          </button>
        )
      })}
      {contextMenu}
    </div>
  )
}

export function Desktop() {
  const windows = useWindows()
  const [mode, setMode] = usePref<ViewMode>('mode', 'original')
  const { status } = useStore()
  const top = topOf(windows)
  useEffect(() => { document.title = 'Bookwharf 95' }, [])

  return (
    <div className="screen">
      <main className="workspace">
        <Icons />
        {windows.map((win) => <Program key={win.key} win={win} active={top?.key === win.key} mode={mode} setMode={setMode} />)}
      </main>
      {/* Saving is silent while it works. A problem gets a balloon that says what to do. */}
      {(status.state === 'error' || status.state === 'offline') && (
        <div className="balloon" role="alert">
          <p>{status.state === 'error' ? status.message : 'You are offline. Changes are kept in this browser and saved when you reconnect.'}</p>
          {status.state === 'error' && <button type="button" className="button" onClick={() => openWindow('settings', 'data')}>Fix in Settings</button>}
        </div>
      )}
      <Taskbar windows={windows} active={top?.key} />
    </div>
  )
}

/** Which program runs in a window. */
function Program({ win, active, mode, setMode }: { win: Win; active: boolean; mode: ViewMode; setMode: (m: ViewMode) => void }) {
  if (win.app === 'book') return <BookApp win={win} active={active} mode={mode} />
  if (win.app === 'award') return <AwardApp win={win} active={active} mode={mode} />
  if (win.app === 'wizard') return <Wizard win={win} active={active} />
  if (win.app === 'books' || win.app === 'awards') {
    return (
      <Frame win={win} active={active} icon="ri-folder" title={win.app === 'books' ? 'Books' : 'Awards'}>
        <Folder kind={win.app} mode={mode} setMode={setMode} />
      </Frame>
    )
  }
  if (win.app === 'bulk') {
    return (
      <Frame win={win} active={active} icon="ri-bk" title="Bulk add books">
        <div className="doc"><BulkForm onClose={() => closeWindow(win.key)} /></div>
      </Frame>
    )
  }
  return (
    <Frame win={win} active={active} icon="ri-settings" title="Settings">
      <div className="doc"><Settings tab={win.arg} onTab={(tab) => setArg(win.key, tab)} /></div>
    </Frame>
  )
}

function Taskbar({ windows, active }: { windows: Win[]; active?: string }) {
  const { status } = useStore()
  const [titles, setTitles] = useState<Record<string, { title: string; icon: string }>>({})
  // Each window names itself in its title bar; the taskbar reads it from there.
  useEffect(() => {
    const next = Object.fromEntries(windows.map((w) => {
      const bar = document.querySelector(`[data-key="${CSS.escape(w.key)}"] > .titlebar`)
      return [w.key, { title: bar?.querySelector('p')?.textContent ?? w.app, icon: bar?.querySelector('use')?.getAttribute('href')?.slice(1) ?? 'ri-doc' }]
    }))
    if (JSON.stringify(next) !== JSON.stringify(titles)) setTitles(next)
  })
  return (
    <nav className="taskbar" aria-label="Taskbar">
      <Menu className="task start" panel="startmenu" button={<><Pix name="ri-computer" />Start</>}>
        <span className="banner" aria-hidden="true">Bookwharf 95</span>
        <div>
          {PROGRAMS.map((p) => <button key={p.id} type="button" className="item" onClick={p.open}><Pix name={p.icon} />{p.label}</button>)}
          <hr />
          <button type="button" className="item" onClick={() => openWindow('book', 'new')}><Pix name="ri-bk" />New book</button>
          <button type="button" className="item" onClick={() => openWindow('bulk')}><Pix name="ri-bk" />Bulk add books</button>
          <button type="button" className="item" onClick={() => openWindow('award', 'new')}><Pix name="ri-awd" />New award</button>
          <hr />
          <button type="button" className="item" onClick={cascadeAll}>Cascade windows</button>
          <button type="button" className="item" onClick={minimizeAll}>Minimize all windows</button>
        </div>
      </Menu>
      <div className="tasks">
        {windows.map((w) => (
          <button key={w.key} type="button" className="task" aria-pressed={active === w.key} title={titles[w.key]?.title}
            onClick={() => (active === w.key ? minimize(w.key) : focusWindow(w.key))}>
            <Pix name={(titles[w.key]?.icon ?? 'ri-doc') as PixName} /><span>{titles[w.key]?.title}</span>
          </button>
        ))}
      </div>
      <div className="tray">
        <button type="button" title={SAVE_STATE[status.state]} aria-label={`${SAVE_STATE[status.state]}. Open Settings`} onClick={() => openWindow('settings', 'data')}>
          <Pix name="ri-floppy" />
        </button>
        <Clock />
      </div>
    </nav>
  )
}

function Clock() {
  const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const [time, setTime] = useState(now)
  useEffect(() => {
    const tick = setInterval(() => setTime(now()), 10_000)
    return () => clearInterval(tick)
  }, [])
  return <p className="clock">{time}</p>
}
