import { type PointerEvent as ReactPointer, useEffect, useRef, useState } from 'react'
import { recentBooks } from '../bench'
import { BOOK_DRAG, FOLDERS, type FolderId, type Item, fileName, isFolder } from '../files'
import { Icon, type IconName } from '../icons'
import type { Book } from '../model'
import { shownName } from '../names'
import { usePref } from '../prefs'
import { store, useStore } from '../store'
import type { Status } from '../sync'
import { type Win, area, cascadeAll, focusWindow, minimize, minimizeAll, openWindow, rescale, scale, topOf, useWindows } from '../wm'
import { Courier, CourierSettings, Flight, Setup, openCourier } from './Courier'
import { Bindery, openBindery } from './Bindery'
import { Clipper, openClipper } from './Clipper'
import { Dialog } from './Dialog'
import { Phrasebook, openPhrasebook } from './Phrasebook'
import { Sink } from './Locker'
import { TextMenu } from './TextMenu'
import { Tooltip } from './Tooltip'
import { Find } from './Find'
import { FolderWindow } from './Folder'
import { drag } from './Frame'
import { type Entry, List, useOutside } from './Menu'
import { OpenWith } from './OpenWith'
import { Properties, propertiesTitle } from './Properties'
import { Backup, Network, SaveFailed } from './Settings'

const ICONS: { id: string; label: string; icon: IconName; run: () => void }[] = [
  { id: 'computer', label: 'My Computer', icon: 'computer', run: () => openWindow('folder', 'computer') },
  { id: 'network', label: 'Network Neighborhood', icon: 'network', run: () => openWindow('folder', 'network') },
  { id: 'bin', label: "Davy Jones' Locker", icon: 'bin', run: () => openWindow('folder', 'bin') },
  { id: 'books', label: 'Books', icon: 'folder', run: () => openWindow('folder', 'books') },
  { id: 'awards', label: 'Awards', icon: 'folder', run: () => openWindow('folder', 'awards') },
  { id: 'bindery', label: 'Chart Room', icon: 'bindery', run: () => openBindery() },
  { id: 'courier', label: 'Carrier Gull', icon: 'courier', run: openCourier },
  { id: 'phrasebook', label: 'Parrot', icon: 'phrasebook', run: () => openPhrasebook() },
  { id: 'clipper', label: 'Dragnet', icon: 'clipper', run: openClipper },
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

const startEntries = (documents: Entry[]): Entry[] => [
  { label: 'Programs', icon: 'programs', items: [
    { label: 'Accessories', icon: 'programs', items: [{ label: '(Empty)' }] },
    { label: 'StartUp', icon: 'folder', items: [{ label: '(Empty)' }] },
    { label: 'MS-DOS Prompt', icon: 'terminal' },
    { label: 'Explorer', icon: 'explorer', run: () => openWindow('explorer', 'books') },
    { label: 'Carrier Gull', icon: 'courier', run: openCourier },
    { label: 'Parrot', icon: 'phrasebook', run: () => openPhrasebook() },
    { label: 'Chart Room', icon: 'bindery', run: () => openBindery() },
    { label: 'Dragnet', icon: 'clipper', run: openClipper },
  ] },
  { label: 'Documents', icon: 'documents', items: documents.length ? documents : [{ label: '(Empty)' }] },
  { label: 'Settings', icon: 'settings', items: [
    { label: 'Control Panel', icon: 'cpanel', run: () => openWindow('folder', 'cpanel') },
    { label: 'Taskbar...', icon: 'app' },
  ] },
  { label: 'Find', icon: 'find', items: [{ label: 'Files or Folders...', icon: 'find', run: () => openWindow('find') }] },
  { label: 'Help', icon: 'help' },
  { label: 'Run...', icon: 'run' },
  null,
  { label: 'Shut Down...', key: 2, icon: 'shutdown' },
]

const PROGRAMS = {
  network: { title: 'Network', icon: 'network' },
  backup: { title: 'Backup', icon: 'backup' },
  courier: { title: 'Carrier Gull', icon: 'courier' },
  setup: { title: 'Carrier Gull Setup', icon: 'courier' },
  courierSettings: { title: 'Carrier Gull Settings', icon: 'courier' },
  flight: { title: 'Receiving Crate', icon: 'courier' },
  sink: { title: 'Deleting...', icon: 'bin' },
  bindery: { title: 'Chart Room', icon: 'bindery' },
  phrasebook: { title: 'Parrot', icon: 'phrasebook' },
  clipper: { title: 'Dragnet', icon: 'clipper' },
  find: { title: 'Find: All Files', icon: 'find' },
  properties: { title: 'Properties', icon: 'bk' },
} as const
const VIEWS = { network: Network, backup: Backup, courier: Courier, setup: Setup, courierSettings: CourierSettings, bindery: Bindery, phrasebook: Phrasebook, clipper: Clipper, find: Find, properties: Properties, flight: Flight, sink: Sink }

const titleOf = (w: Win, books: Book[]) => {
  if (w.app === 'properties') return { title: propertiesTitle(books.find((b) => b.id === w.arg)), icon: 'bk' as const }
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
  const { status, data } = useStore()
  const [menu, setMenu] = useState<{ x: number } | null>(null)
  const menuRef = useOutside(!!menu, () => setMenu(null))
  // Read afresh each time the menu shows. A book since deleted drops out.
  const documents = !start ? [] : recentBooks().flatMap((id): Entry[] => {
    const book = data.books.records.find((b) => b.id === id)
    return book ? [{ label: fileName(shownName(book, 'title'), 'bk'), icon: 'bk', run: () => openBindery(id) }] : []
  })
  // A file held over a window's button brings that window up, so it can be dropped there.
  const hover = useRef(0)
  const stay = () => clearTimeout(hover.current)
  return (
    <nav className="taskbar" aria-label="Taskbar"
      onContextMenu={(e) => {
        e.preventDefault()
        if ((e.target as Element).closest('.startmenu, .taskmenu')) return
        setStart(false)
        // The keyboard's menu key gives no position.
        const x = e.clientX || (e.target as Element).getBoundingClientRect().left
        setMenu({ x: Math.max(0, Math.min(x / scale, innerWidth / scale - 180)) })
      }}>
      <div ref={ref}>
        <button type="button" className="button start" aria-haspopup="menu" aria-expanded={start} onClick={() => setStart(!start)}>
          <Icon name="computer" size={16} />Start
        </button>
        {start && (
          <div className="startmenu">
            <span className="banner" aria-hidden="true">Desktop <b>95</b></span>
            <List items={startEntries(documents)} icon={32} onDone={() => setStart(false)} />
          </div>
        )}
      </div>
      <div className="tasks">
        {windows.map((w) => {
          const { title, icon } = titleOf(w, data.books.records)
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
      {menu && (
        <div className="taskmenu" ref={menuRef} style={{ left: menu.x }}>
          <List onDone={() => setMenu(null)} items={[
            { label: 'Cascade', run: windows.length ? cascadeAll : undefined },
            { label: 'Tile Horizontally', key: 5 },
            { label: 'Tile Vertically', key: 5 },
            { label: 'Minimize All Windows', run: windows.some((w) => !w.min) ? minimizeAll : undefined },
            null,
            { label: 'Properties', key: 1 },
          ]} />
        </div>
      )}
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
        <Dialog title="Davy Jones' Locker" onClose={() => setBinned(null)}>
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
