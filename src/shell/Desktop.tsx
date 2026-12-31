import { type PointerEvent as ReactPointer, useEffect, useState } from 'react'
import { FOLDERS, type FolderId, type Item, isFolder } from '../files'
import { Icon, type IconName } from '../icons'
import { usePref } from '../prefs'
import { useStore } from '../store'
import type { Status } from '../sync'
import { type Win, area, focusWindow, minimize, openWindow, rescale, topOf, useWindows } from '../wm'
import { Courier, CourierSettings, Setup, openCourier } from './Courier'
import { Incoming } from './Incoming'
import { FolderWindow } from './Folder'
import { drag } from './Frame'
import { type Entry, List, useOutside } from './Menu'
import { OpenWith } from './OpenWith'
import { Backup, Network, SaveFailed } from './Settings'

const ICONS: { id: FolderId; label: string; icon: IconName }[] = [
  { id: 'computer', label: 'My Computer', icon: 'computer' },
  { id: 'network', label: 'Network Neighborhood', icon: 'network' },
  { id: 'bin', label: 'Recycle Bin', icon: 'bin' },
  { id: 'books', label: 'Books', icon: 'folder' },
  { id: 'awards', label: 'Awards', icon: 'folder' },
]
type Spots = Record<string, { x: number; y: number }>

/** The icons on the desktop. Drag to move; double click or Enter opens. */
function Icons() {
  const [spots, setSpots] = usePref<Spots>('spots', {})
  const [picked, setPicked] = useState('')
  return (
    <div className="desk" onPointerDown={(e) => { if (e.target === e.currentTarget) setPicked('') }}>
      {ICONS.map((i, n) => {
        const at = spots[i.id] ?? { x: 2, y: 4 + n * 76 }
        const open = () => openWindow('folder', i.id)
        const move = (e: ReactPointer) => {
          setPicked(i.id)
          drag(e, (dx, dy) => {
            if (Math.abs(dx) + Math.abs(dy) < 3) return
            const room = area()
            setSpots({ ...spots, [i.id]: { x: Math.max(0, Math.min(room.w - 76, at.x + dx)), y: Math.max(0, Math.min(room.h - 60, at.y + dy)) } })
          })
        }
        return (
          <button key={i.id} type="button" className={picked === i.id ? 'deskicon picked' : 'deskicon'} style={{ left: at.x, top: at.y }}
            onPointerDown={move} onFocus={() => setPicked(i.id)} onClick={(e) => { if (e.detail === 0) open() }} onDoubleClick={open}>
            <Icon name={i.icon} />
            <span>{i.label}</span>
          </button>
        )
      })}
    </div>
  )
}

const START: Entry[] = [
  { label: 'Programs', icon: 'programs', items: [
    { label: 'Accessories', icon: 'programs', items: [{ label: '(Empty)' }] },
    { label: 'StartUp', icon: 'folder', items: [{ label: '(Empty)' }] },
    { label: 'MS-DOS Prompt', icon: 'terminal' },
    { label: 'Explorer', icon: 'explorer', run: () => openWindow('explorer', 'books') },
    { label: 'Web Courier', icon: 'courier', run: openCourier },
  ] },
  { label: 'Documents', icon: 'documents', items: [{ label: '(Empty)' }] },
  { label: 'Settings', icon: 'settings', items: [
    { label: 'Control Panel', icon: 'cpanel', run: () => openWindow('folder', 'cpanel') },
    { label: 'Taskbar...', icon: 'app' },
  ] },
  { label: 'Find', icon: 'find', items: [{ label: '(Empty)' }] },
  { label: 'Help', icon: 'help' },
  { label: 'Run...', icon: 'run' },
  null,
  { label: 'Shut Down...', key: 2, icon: 'shutdown' },
]

const PROGRAMS = {
  network: { title: 'Network', icon: 'network' },
  backup: { title: 'Backup', icon: 'backup' },
  courier: { title: 'Web Courier', icon: 'courier' },
  setup: { title: 'Web Courier Setup', icon: 'courier' },
  courierSettings: { title: 'Web Courier Settings', icon: 'courier' },
  incoming: { title: 'New book - Web Courier', icon: 'courier' },
} as const
const VIEWS = { network: Network, backup: Backup, courier: Courier, setup: Setup, courierSettings: CourierSettings, incoming: Incoming }

const titleOf = (w: Win) => {
  if (w.app !== 'folder' && w.app !== 'explorer') return PROGRAMS[w.app]
  const id: FolderId = isFolder(w.arg) ? w.arg : 'c'
  return w.app === 'explorer' ? { title: `Exploring - ${FOLDERS[id].name}`, icon: 'explorer' as const } : { title: FOLDERS[id].name, icon: FOLDERS[id].icon }
}
const SAVE_STATE: Record<Status['state'], string> = {
  local: 'Kept in this browser only', pending: 'Waiting to save to GitHub', saving: 'Saving to GitHub', saved: 'Saved to GitHub',
  offline: 'Offline, kept in this browser', error: 'Not on GitHub, kept in this browser',
}

function Taskbar({ windows, active }: { windows: Win[]; active?: string }) {
  const [start, setStart] = useState(false)
  const ref = useOutside(start, () => setStart(false))
  const { status } = useStore()
  return (
    <nav className="taskbar" aria-label="Taskbar">
      <div ref={ref}>
        <button type="button" className="button start" aria-haspopup="menu" aria-expanded={start} onClick={() => setStart(!start)}>
          <Icon name="computer" size={16} />Start
        </button>
        {start && (
          <div className="startmenu">
            <span className="banner" aria-hidden="true">Desktop <b>95</b></span>
            <List items={START} icon={32} onDone={() => setStart(false)} />
          </div>
        )}
      </div>
      <div className="tasks">
        {windows.map((w) => {
          const { title, icon } = titleOf(w)
          return (
            <button key={w.key} type="button" className="button task" aria-pressed={active === w.key} title={title}
              onClick={() => (active === w.key ? minimize(w.key) : focusWindow(w.key))}>
              <Icon name={icon} size={16} /><span>{title}</span>
            </button>
          )
        })}
      </div>
      <Tray note={SAVE_STATE[status.state]} />
    </nav>
  )
}

function Tray({ note }: { note: string }) {
  const now = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const [time, setTime] = useState(now)
  useEffect(() => {
    const tick = setInterval(() => setTime(now()), 10_000)
    return () => clearInterval(tick)
  }, [])
  return (
    <p className="tray" title={note}>
      <Icon name="volume" size={16} /><span>{time}</span><span className="sr">. {note}</span>
    </p>
  )
}

export function Desktop() {
  const windows = useWindows()
  const [file, setFile] = useState('')
  const open = (item: Item) => (item.applet ? openWindow(item.applet) : setFile(item.name))
  const networkShown = windows.some((w) => w.app === 'network' && !w.min)
  const top = topOf(windows)
  useEffect(() => {
    addEventListener('resize', rescale)
    return () => removeEventListener('resize', rescale)
  }, [])
  return (
    <div className="screen">
      <main className="workspace">
        <Icons />
        {windows.map((w) => {
          const props = { win: w, active: top?.key === w.key }
          if (w.app !== 'folder' && w.app !== 'explorer') {
            const View = VIEWS[w.app]
            return <View key={w.key} {...props} />
          }
          return <FolderWindow key={w.key} {...props} onOpen={open} />
        })}
      </main>
      <Taskbar windows={windows} active={top?.key} />
      {file && <OpenWith name={file} onClose={() => setFile('')} />}
      {!networkShown && !file && <SaveFailed onNetwork={() => openWindow('network')} />}
    </div>
  )
}
