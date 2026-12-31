import { type PointerEvent as ReactPointer, useEffect, useRef, useState } from 'react'
import { BOOK_DRAG, FOLDERS, type FolderId, type Item, isFolder } from '../files'
import { Icon, type IconName } from '../icons'
import { usePref } from '../prefs'
import { store, useStore } from '../store'
import type { Status } from '../sync'
import { type Win, area, focusWindow, minimize, openWindow, rescale, topOf, useWindows } from '../wm'
import { Courier, CourierSettings, Setup, openCourier } from './Courier'
import { Bindery, openBindery } from './Bindery'
import { Clipper, openClipper } from './Clipper'
import { Dialog } from './Dialog'
import { Phrasebook, openPhrasebook } from './Phrasebook'
import { TextMenu } from './TextMenu'
import { Tooltip } from './Tooltip'
import { FolderWindow } from './Folder'
import { drag } from './Frame'
import { type Entry, List, useOutside } from './Menu'
import { OpenWith } from './OpenWith'
import { Backup, Network, SaveFailed } from './Settings'

const ICONS: { id: string; label: string; icon: IconName; run: () => void }[] = [
  { id: 'computer', label: 'My Computer', icon: 'computer', run: () => openWindow('folder', 'computer') },
  { id: 'network', label: 'Network Neighborhood', icon: 'network', run: () => openWindow('folder', 'network') },
  { id: 'bin', label: 'Recycle Bin', icon: 'bin', run: () => openWindow('folder', 'bin') },
  { id: 'books', label: 'Books', icon: 'folder', run: () => openWindow('folder', 'books') },
  { id: 'awards', label: 'Awards', icon: 'folder', run: () => openWindow('folder', 'awards') },
  { id: 'bindery', label: 'The Bindery', icon: 'bindery', run: () => openBindery() },
  { id: 'courier', label: 'Web Courier', icon: 'courier', run: openCourier },
  { id: 'phrasebook', label: 'Phrasebook', icon: 'phrasebook', run: () => openPhrasebook() },
  { id: 'clipper', label: 'List Clipper', icon: 'clipper', run: openClipper },
]
type Spots = Record<string, { x: number; y: number }>

/** The icons on the desktop. Drag to move; double click or Enter opens. */
function Icons() {
  const [spots, setSpots] = usePref<Spots>('spots', {})
  const [picked, setPicked] = useState('')
  return (
    <div className="desk" onPointerDown={(e) => { if (e.target === e.currentTarget) setPicked('') }}>
      {ICONS.map((i, n) => {
        // A new column when the screen is too short for one.
        const rows = Math.max(1, Math.floor((area().h - 4) / 72))
        const at = spots[i.id] ?? { x: 2 + Math.floor(n / rows) * 80, y: 4 + (n % rows) * 72 }
        const open = i.run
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
    { label: 'Phrasebook', icon: 'phrasebook', run: () => openPhrasebook() },
    { label: 'The Bindery', icon: 'bindery', run: () => openBindery() },
    { label: 'List Clipper', icon: 'clipper', run: openClipper },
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
  bindery: { title: 'The Bindery', icon: 'bindery' },
  phrasebook: { title: 'Phrasebook', icon: 'phrasebook' },
  clipper: { title: 'List Clipper', icon: 'clipper' },
} as const
const VIEWS = { network: Network, backup: Backup, courier: Courier, setup: Setup, courierSettings: CourierSettings, bindery: Bindery, phrasebook: Phrasebook, clipper: Clipper }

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
  // A file held over a window's button brings that window up, so it can be dropped there.
  const hover = useRef(0)
  const stay = () => clearTimeout(hover.current)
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
            <button key={w.key} type="button" className="button task" aria-pressed={active === w.key} data-tip={title}
              onClick={() => (active === w.key ? minimize(w.key) : focusWindow(w.key))}
              onDragEnter={(e) => {
                // Moving between the icon and the text inside the button is not a new visit.
                if (!e.dataTransfer.types.includes(BOOK_DRAG) || e.currentTarget.contains(e.relatedTarget as Node | null)) return
                stay()
                hover.current = window.setTimeout(() => focusWindow(w.key), 500)
              }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) stay() }}
              onDrop={stay}>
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
    <p className="tray" data-tip={note}>
      <Icon name="volume" size={16} /><span>{time}</span><span className="sr">. {note}</span>
    </p>
  )
}

export function Desktop() {
  const windows = useWindows()
  const [file, setFile] = useState('')
  const [binned, setBinned] = useState<Item | null>(null)
  const open = (item: Item) => {
    if (item.binned) setBinned(item)
    else if (item.applet) openWindow(item.applet)
    else if (item.icon === 'bk') openBindery(item.id)
    else setFile(item.name)
  }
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
      {binned && (
        <Dialog title="Recycle Bin" onClose={() => setBinned(null)}>
          <div className="body">
            <p>Restore {binned.name}?</p>
            <div className="buttons center">
              <button type="button" className="button default" onClick={() => { store.restore(binned.binned!, binned.id); setBinned(null) }}>Restore</button>
              <button type="button" className="button" onClick={() => setBinned(null)}>Cancel</button>
            </div>
          </div>
        </Dialog>
      )}
      <TextMenu />
      <Tooltip />
      {!networkShown && !file && <SaveFailed onNetwork={() => openWindow('network')} />}
    </div>
  )
}
