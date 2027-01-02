import { type PointerEvent as ReactPointer, useEffect, useRef, useState } from 'react'
import { recentBooks } from '../core/bench'
import { type Spot, type Spots, cellAt, dropped, layout, moved, packed } from './desktop'
import { BOOK_DRAG, FOLDERS, type FolderId, type Item, fileName, isFolder } from '../core/files'
import { Icon, type IconName } from '../ui/icons'
import type { Book } from '../core/model'
import { shownName } from '../core/names'
import { useSquawking } from '../core/parrotry'
import { usePref } from '../core/prefs'
import { banded } from '../core/select'
import { store, useStore } from '../core/store'
import type { Status } from '../core/sync'
import { type Win, area, cascadeAll, focusWindow, minimize, minimizeAll, openWindow, rescale, scale, strayed, topOf, useWindows } from './wm'
import { useBand } from '../ui/Band'
import { Courier, CourierSettings, Flight, Setup, openCourier } from '../apps/carriergull/Courier'
import { Bindery, openBindery } from '../apps/chartroom/Bindery'
import { Clipper, openClipper } from '../apps/dragnet/Clipper'
import { Dialog } from '../ui/Dialog'
import { Phrasebook, openPhrasebook } from '../apps/pollyglot/Phrasebook'
import { Sink } from '../apps/locker/Locker'
import { Squawk } from '../apps/pollyglot/Squawk'
import { TrayNote } from '../apps/pollyglot/TrayNote'
import { TextMenu } from './TextMenu'
import { OpenAsk } from '../apps/chartroom/openBooks'
import { WindowGuard } from './Crash'
import { Tooltip } from '../ui/Tooltip'
import { Find } from '../apps/find/Find'
import { FolderWindow } from '../apps/explorer/Folder'
import { drag } from './Frame'
import { type Entry, List, useOutside } from '../ui/Menu'
import { OpenWith } from '../apps/openwith/OpenWith'
import { Properties, propertiesTitle } from '../apps/properties/Properties'
import { Backup, Network, SaveFailed } from '../apps/network/Settings'

const ICONS: { id: string; label: string; icon: IconName; run: () => void }[] = [
  { id: 'computer', label: 'My Computer', icon: 'computer', run: () => openWindow('folder', 'computer') },
  { id: 'network', label: 'Network Neighborhood', icon: 'network', run: () => openWindow('folder', 'network') },
  { id: 'bin', label: "Davy Jones' Locker", icon: 'bin', run: () => openWindow('folder', 'bin') },
  { id: 'books', label: 'Books', icon: 'folder', run: () => openWindow('folder', 'books') },
  { id: 'awards', label: 'Awards', icon: 'folder', run: () => openWindow('folder', 'awards') },
  { id: 'bindery', label: 'Chart Room', icon: 'bindery', run: () => openBindery() },
  { id: 'courier', label: 'Carrier Gull', icon: 'courier', run: openCourier },
  { id: 'phrasebook', label: 'Pollyglot', icon: 'phrasebook', run: () => openPhrasebook() },
  { id: 'clipper', label: 'Dragnet', icon: 'clipper', run: openClipper },
]
// Arrange Icons leaves these first, whatever the order, then folders, then programs.
const SYSTEM = ['computer', 'network', 'bin']
const rank = (i: (typeof ICONS)[number]) => (SYSTEM.includes(i.id) ? 0 : i.icon === 'folder' ? 1 : 2)
type Shortcut = (typeof ICONS)[number]
const BY = {
  name: (a: Shortcut, b: Shortcut) => (rank(a) && rank(b) ? a.label.localeCompare(b.label) : rank(a) - rank(b)),
  type: (a: Shortcut, b: Shortcut) => rank(a) - rank(b) || (rank(a) ? a.label.localeCompare(b.label) : 0),
}

/** The icons on the desktop, one to a cell. Drag to move; double click or Enter opens. */
function Icons() {
  const [spots, setSpots] = usePref<Spots>('spots', {})
  const [auto, setAuto] = usePref('auto', false)
  const [saved, setOrder] = usePref<string[]>('order', [])
  const [picked, setPicked] = useState<string[]>([])
  const [ghost, setGhost] = useState<Spot | null>(null)
  const before = useRef<string[]>([])
  const band = useBand('[data-band]', (hits) => setPicked(banded(before.current, hits)), (_, desk) => desk.focus())
  const [menu, setMenu] = useState<Spot | null>(null)
  const menuRef = useOutside(!!menu, () => setMenu(null))
  const [, resized] = useState(0)
  useEffect(() => {
    // The new scale is set by another listener, so read the room after it.
    const again = () => requestAnimationFrame(() => resized((n) => n + 1))
    addEventListener('resize', again)
    return () => removeEventListener('resize', again)
  }, [])

  const room = area()
  const ids = ICONS.map((i) => i.id)
  const order = [...saved.filter((id) => ids.includes(id)), ...ids.filter((id) => !saved.includes(id))]
  const shown = auto ? packed(order, room) : layout(ids, spots, room)

  const arrange = (by: keyof typeof BY) => {
    const next = [...ICONS].sort(BY[by]).map((i) => i.id)
    setOrder(next)
    setSpots(packed(next, room))
  }
  const toggleAuto = () => {
    // Turning it on keeps the icons in the order they are seen; turning it off leaves them where they are.
    if (auto) setSpots(shown)
    else setOrder([...ids].sort((a, b) => cellAt(shown[a]!, room) - cellAt(shown[b]!, room)))
    setAuto(!auto)
  }
  const entries: Entry[] = [
    { label: 'Arrange Icons', key: 8, items: [
      { label: 'by Name', key: 3, run: () => arrange('name') },
      { label: 'by Type', key: 3, run: () => arrange('type') },
      { label: 'by Size', key: 4 },
      { label: 'by Date', key: 3 },
      null,
      { label: 'Auto Arrange', checked: auto, run: toggleAuto },
    ] },
    { label: 'Line up Icons', key: 3, run: () => setSpots(shown) },
    null,
    { label: 'Paste' },
    { label: 'Paste Shortcut', key: 6 },
    null,
    { label: 'New', key: 2 },
    null,
    { label: 'Properties', key: 1 },
  ]

  const open = (id: string) => ICONS.find((i) => i.id === id)!.run()

  const move = (id: string) => (e: ReactPointer) => {
    if (e.button !== 0) return
    const toggle = e.ctrlKey || e.metaKey
    if (toggle && picked.includes(id)) return setPicked(picked.filter((k) => k !== id))
    // Pressing one of a group holds the whole group, to drag it.
    const group = toggle ? [...picked, id] : picked.includes(id) ? picked : [id]
    setPicked(group)
    let by: Spot | null = null
    drag(e, (dx, dy) => {
      if (!by && Math.abs(dx) + Math.abs(dy) < 3) return
      by = { x: dx, y: dy }
      setGhost(by)
    }, (cancelled) => {
      setGhost(null)
      if (cancelled) return
      // A plain click on one of a group leaves just that one.
      if (!by) { if (!toggle) setPicked([id]); return }
      const held = [id, ...group.filter((k) => k !== id)]
      if (auto) setOrder(moved(order, held, { x: shown[id]!.x + by.x, y: shown[id]!.y + by.y }, room))
      else setSpots(dropped(held, by, spots, shown, room))
    })
  }

  return (
    <div className="desk" tabIndex={-1}
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget || e.button !== 0) return
        before.current = e.ctrlKey || e.metaKey ? picked : []
        setPicked(before.current)
        e.currentTarget.focus()
        band.start(e)
      }}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); setPicked(ids) }
      }}
      onContextMenu={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        setPicked([])
        setMenu({ x: Math.max(0, Math.min(e.clientX / scale, innerWidth / scale - 320)), y: Math.max(0, Math.min(e.clientY / scale, innerHeight / scale - 190)) })
      }}>
      {ICONS.map((i) => (
        <button key={i.id} type="button" data-band={i.id} className={picked.includes(i.id) ? 'deskicon picked' : 'deskicon'}
          aria-pressed={picked.includes(i.id)} style={{ left: shown[i.id]!.x, top: shown[i.id]!.y }}
          onPointerDown={move(i.id)} onFocus={(e) => { if (e.target.matches(':focus-visible') && !picked.includes(i.id)) setPicked([i.id]) }}
          onClick={(e) => { if (e.detail === 0) (picked.includes(i.id) ? picked : [i.id]).forEach(open) }}
          onDoubleClick={(e) => { if (!e.ctrlKey && !e.metaKey) i.run() }}>
          <Icon name={i.icon} />
          <span>{i.label}</span>
        </button>
      ))}
      {ghost && ICONS.filter((i) => picked.includes(i.id)).map((i) => (
        <div key={i.id} className="deskicon ghost" aria-hidden="true" style={{ left: shown[i.id]!.x + ghost.x, top: shown[i.id]!.y + ghost.y }}>
          <Icon name={i.icon} />
          <span>{i.label}</span>
        </div>
      ))}
      {band.element}
      {menu && (
        <div className="textmenu" ref={menuRef} style={{ left: menu.x, top: menu.y }} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => e.stopPropagation()}>
          <List items={entries} onDone={() => setMenu(null)} />
        </div>
      )}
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
    { label: 'Pollyglot', icon: 'phrasebook', run: () => openPhrasebook() },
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
  phrasebook: { title: 'Pollyglot', icon: 'phrasebook' },
  clipper: { title: 'Dragnet', icon: 'clipper' },
  find: { title: 'Find: All Files', icon: 'find' },
  properties: { title: 'Properties', icon: 'bk' },
} as const
const VIEWS = { network: Network, backup: Backup, courier: Courier, setup: Setup, courierSettings: CourierSettings, bindery: Bindery, phrasebook: Phrasebook, clipper: Clipper, find: Find, properties: Properties, flight: Flight, sink: Sink }

/** The desktop icon that stands for a window, if there is one. */
const iconOf = (w: Win) => (w.app === 'folder' ? w.arg : ['setup', 'courierSettings', 'flight'].includes(w.app) ? 'courier' : w.app)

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
            <button key={w.key} type="button" data-task={w.key} className="button task" aria-pressed={active === w.key} data-tip={title}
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
      <Tray state={status.state} />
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

const DISKS: Record<Status['state'], IconName> = {
  local: 'diskLocal', pending: 'diskPending', saving: 'diskSaving', saved: 'diskSaved', offline: 'diskOffline', error: 'diskError',
}

function Tray({ state }: { state: Status['state'] }) {
  const now = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const [time, setTime] = useState(now)
  const squawking = useSquawking()
  useEffect(() => {
    const tick = setInterval(() => setTime(now()), 10_000)
    return () => clearInterval(tick)
  }, [])
  return (
    <div className="tray">
      {squawking && (
        <button type="button" aria-label="Translate on hover is on. Open Pollyglot" data-tip="Translate on hover is on" data-tip-focus onClick={() => openPhrasebook()}>
          <Icon name="phrasebook" size={16} />
        </button>
      )}
      <button type="button" aria-label={`${SAVE_STATE[state]}. Open Network`} data-tip={SAVE_STATE[state]} data-tip-focus
        onClick={() => openWindow('network')}>
        <Icon name={DISKS[state]} size={16} />
      </button>
      <span>{time}</span>
    </div>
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
  // With no window left showing, the keyboard goes to its button if minimized, else to its icon.
  const was = useRef(windows)
  useEffect(() => {
    const gone = strayed(was.current, windows)
    was.current = windows
    const at = document.activeElement
    if (!gone || (at && at !== document.body && !at.closest('[hidden]'))) return
    const find = (selector: string) => document.querySelector<HTMLElement>(selector)
    const to = windows.some((w) => w.key === gone.key) ? find(`[data-task="${gone.key}"]`) : find(`[data-band="${iconOf(gone)}"]`)
    ;(to ?? find('.desk'))?.focus({ preventScroll: true })
  }, [windows])
  return (
    <div className="screen">
      <main className="workspace">
        <Icons />
        {windows.map((w) => {
          const props = { win: w, active: top?.key === w.key }
          const program = w.app === 'folder' || w.app === 'explorer' ? null : { View: VIEWS[w.app], ...PROGRAMS[w.app] }
          return (
            <WindowGuard key={w.key} {...props} title={program?.title ?? (w.app === 'explorer' ? 'Explorer' : 'Folder')} icon={program?.icon ?? 'folder'}>
              {program ? <program.View {...props} /> : <FolderWindow {...props} onOpen={open} />}
            </WindowGuard>
          )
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
      <TrayNote />
      <OpenAsk />
      <Tooltip />
      <Squawk />
      {!networkShown && !file && <SaveFailed onNetwork={() => openWindow('network')} />}
    </div>
  )
}
