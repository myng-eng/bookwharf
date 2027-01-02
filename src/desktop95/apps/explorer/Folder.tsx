// A folder window, and Explorer, which adds the tree and shows one folder after another in place.
import { type DragEvent, type KeyboardEvent, type MouseEvent, useRef, useState } from 'react'
import { BOOKS_DRAG, BOOK_DRAG, FOLDERS, type FolderId, type Item, type Order, childFolders, contents, isFolder, kilobytes, sorted, stamp } from '../../core/files'
import { Icon, SortMark, TOOLS } from '../../ui/icons'
import { HOLDING, RESTING, SEABED } from '../../ui/locker'
import { usePicture } from '../../ui/Pixels'
import { AVAILABILITY } from '../../core/model'
import { usePref } from '../../core/prefs'
import { NONE, type Selection, banded, choose } from '../../core/select'
import { useStore } from '../../core/store'
import { type Win, closeWindow, openWindow, setArg } from '../../shell/wm'
import { useBand } from '../../ui/Band'
import { fileCommands, sheetOf, useFileMenu } from '../../shell/FileMenu'
import { openBooks } from '../chartroom/openBooks'
import { Frame } from '../../shell/Frame'
import { About } from '../help/About'
import { Select } from '../../ui/Select'
import { type Entry, MenuBar } from '../../ui/Menu'

type Look = 'large' | 'small' | 'list' | 'details'
const LOOKS: Record<Look, string> = { large: 'Large Icons', small: 'Small Icons', list: 'List', details: 'Details' }
const ORDERS: Record<Order, string> = { name: 'by Name', author: 'by Author', treasure: 'by Treasure', left: 'by Work Left', type: 'by Type', size: 'by Size', date: 'by Date' }
const COLUMNS: Record<Order, string> = { name: 'Name', author: 'Author', treasure: 'Treasure', left: 'Work Left', size: 'Size', type: 'Type', date: 'Modified' }
/** Only book files have these. */
const BOOK_ONLY: Order[] = ['author', 'treasure', 'left']
const EDITS = ['cut', 'copy', 'paste', 'undo', 'delete', 'properties'] as const
const EDIT_NAMES = { cut: 'Cut', copy: 'Copy', paste: 'Paste', undo: 'Undo', delete: 'Delete', properties: 'Properties' }

export function FolderWindow({ win, active, onOpen }: { win: Win; active: boolean; onOpen: (item: Item) => void }) {
  const { data } = useStore()
  const explorer = win.app === 'explorer'
  const id: FolderId = isFolder(win.arg) ? win.arg : 'c'
  const holding = usePicture(HOLDING, 140, 56), resting = usePicture(RESTING, 360, 150), seabed = usePicture(SEABED, 46, 20)
  const folder = FOLDERS[id]
  const [look, setLook] = usePref<Look>(explorer ? 'look:explorer' : 'look:folder', explorer ? 'details' : 'large')
  const [toolbar, setToolbar] = usePref(explorer ? 'toolbar:explorer' : 'toolbar:folder', explorer)
  const [statusbar, setStatusbar] = usePref('statusbar', true)
  const [order, setOrder] = useState<{ by: Order; reverse: boolean }>({ by: 'name', reverse: false })
  const [selection, setSelection] = useState<Selection>(NONE)
  const before = useRef<string[]>([])
  const [about, setAbout] = useState(false)
  const band = useBand('[data-band]', (hits) => setSelection({ ids: banded(before.current, hits), anchor: hits[0] ?? '' }), (hits, pane) => {
    // Delete and Enter then work on what was boxed.
    const hit = hits[0] === undefined ? undefined : pane.querySelector<HTMLElement>(`[data-band="${CSS.escape(hits[0])}"]`)
    ;(hit ?? pane).focus({ preventScroll: true })
  })

  const items = sorted(contents(id, data), order.by, order.reverse)
  const ids = items.map((i) => i.id)
  const selected = items.filter((i) => selection.ids.includes(i.id))
  const isPicked = (item: Item) => selection.ids.includes(item.id)
  const pick = (item: Item, keys?: { toggle?: boolean; range?: boolean }) => setSelection((was) => choose(was, ids, item.id, keys))
  const columns = (Object.keys(COLUMNS) as Order[]).filter((o) => id === 'books' || !BOOK_ONLY.includes(o))
  const orders = (Object.keys(ORDERS) as Order[]).filter((o) => id === 'books' || !BOOK_ONLY.includes(o))
  const go = (next: FolderId) => {
    setSelection(NONE)
    if (explorer) setArg(win.key, next)
    else openWindow('folder', next)
  }
  const open = (item: Item) => (item.folder ? go(item.folder) : onOpen(item))
  const file = useFileMenu(open)
  const { books } = fileCommands(selected)
  const openSelected = selected.length === 1 ? () => open(selected[0]) : books.length ? () => openBooks(books.map((b) => b.id)) : undefined
  const remove = books.length ? () => file.remove(books) : undefined
  const properties = sheetOf(selected) && (() => file.properties(selected))
  const selectAll = items.length ? () => setSelection({ ids, anchor: ids[0] }) : undefined
  const up = folder.parent && (() => go(folder.parent!))
  const sortBy = (by: Order) => setOrder({ by, reverse: order.by === by && !order.reverse })

  const menus: { label: string; items: Entry[] }[] = [
    { label: 'File', items: [
      { label: 'Open', run: openSelected },
      { label: 'Add Intel...', run: books.length ? () => file.intel(books) : undefined },
      null,
      { label: 'New', key: 2 }, { label: 'Delete', key: 0, run: remove }, { label: 'Rename', key: 4 }, { label: 'Properties', key: 1, run: properties },
      null,
      { label: 'Close', run: () => closeWindow(win.key) },
    ] },
    { label: 'Edit', items: [{ label: 'Undo' }, null, { label: 'Cut', key: 2 }, { label: 'Copy' }, { label: 'Paste' }, null, { label: 'Select All', key: 7, run: selectAll }] },
    { label: 'View', items: [
      { label: 'Toolbar', checked: toolbar, run: () => setToolbar(!toolbar) },
      { label: 'Status Bar', key: 7, checked: statusbar, run: () => setStatusbar(!statusbar) },
      null,
      ...(Object.keys(LOOKS) as Look[]).map((l): Entry => ({ label: LOOKS[l], dot: look === l, run: () => setLook(l) })),
      null,
      { label: 'Arrange Icons', key: 8, items: orders.map((o): Entry => ({ label: ORDERS[o], key: 3, dot: order.by === o, run: () => setOrder({ by: o, reverse: false }) })) },
      { label: 'Options...' },
    ] },
    ...(explorer ? [{ label: 'Tools', items: [{ label: 'Find', run: () => openWindow('find') }, { label: 'Go to...' }] as Entry[] }] : []),
    { label: 'Help', items: [{ label: 'Help Topics', run: () => openWindow('help') }, null, { label: 'About', run: () => setAbout(true) }] },
  ]

  // Arrows walk the files and Shift extends. Enter opens, Backspace goes up.
  const onKeys = (e: KeyboardEvent) => {
    if (e.key === 'Backspace' && up) return up()
    if (e.key === 'Delete' && remove) return remove()
    if (e.key === 'Enter' && e.altKey && properties) { e.preventDefault(); return properties() }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && selectAll) { e.preventDefault(); return selectAll() }
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]
    if (!step) return
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-item]')]
    const at = all.indexOf(document.activeElement as HTMLElement) + step
    if (!all[at]) return
    e.preventDefault()
    all[at].focus()
    pick(items[at], { range: e.shiftKey })
  }
  const press = (item: Item) => ({
    'data-item': true,
    'data-band': item.id,
    'aria-pressed': isPicked(item),
    // Tab into the files selects, as the arrows do. A pointer selects in onClick, with its modifiers.
    onFocus: (e: { target: Element }) => { if (e.target.matches(':focus-visible') && !isPicked(item)) pick(item) },
    // A click selects and a double click opens. Enter arrives as a click with no count.
    onClick: (e: { detail: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) =>
      (e.detail === 0 ? (isPicked(item) && books.length > 1 ? openBooks(books.map((b) => b.id), item.id) : open(item)) : pick(item, { toggle: e.ctrlKey || e.metaKey, range: e.shiftKey })),
    onDoubleClick: (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) open(item) },
    // A right click on a file outside the selection moves the selection to it.
    onContextMenu: (e: MouseEvent) => {
      if (!isPicked(item)) pick(item)
      file.show(e, isPicked(item) ? selected : [item])
    },
    // Only a book file can be dragged, to the Chart Room. One in the Recycle Bin has to be restored first.
    draggable: item.icon === 'bk' && !item.binned,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(BOOK_DRAG, item.id)
      // Dragging one of a selection takes them all.
      if (isPicked(item) && books.length > 1) e.dataTransfer.setData(BOOKS_DRAG, books.map((b) => b.id).join('\n'))
      e.dataTransfer.effectAllowed = 'copy'
    },
  })
  const cell = (item: Item, column: Order) => {
    if (column === 'author') return item.author
    if (column === 'treasure') return item.treasure === undefined ? '' : AVAILABILITY[item.treasure].label
    if (column === 'left') return item.left === undefined ? '' : item.left || 'Finished'
    if (column === 'size') return item.bytes ? kilobytes(item.bytes) : ''
    if (column === 'type') return item.type
    return item.modified ? stamp(item.modified) : ''
  }

  const bytes = (selected.length ? selected : items).reduce((n, i) => n + (i.bytes ?? 0), 0)
  const view = items.length === 0 ? null : look === 'details' ? (
    <table className={id === 'books' ? 'details books' : 'details'}>
      <thead><tr>
        {columns.map((o) => (
          <th key={o} scope="col" className={o} aria-sort={order.by === o ? (order.reverse ? 'descending' : 'ascending') : undefined}>
            <button type="button" onClick={() => sortBy(o)}>{COLUMNS[o]}{order.by === o && <SortMark reverse={order.reverse} />}</button>
          </th>
        ))}
      </tr></thead>
      <tbody>{items.map((i) => (
        <tr key={i.id}>
          <td><button type="button" className={isPicked(i) ? 'item picked' : 'item'} {...press(i)}><Icon name={i.icon} size={16} /><span>{i.name}</span></button></td>
          {columns.slice(1).map((o) => <td key={o} className={o}>{cell(i, o)}</td>)}
        </tr>
      ))}</tbody>
    </table>
  ) : (
    <ul className={`icons ${look}`}>
      {items.map((i) => (
        <li key={i.id}>
          <button type="button" className={isPicked(i) ? 'item picked' : 'item'} {...press(i)}>
            <Icon name={i.icon} size={look === 'large' ? 32 : 16} /><span>{i.name}</span>
          </button>
        </li>
      ))}
    </ul>
  )

  // The Locker's files lie under water. Its table of details stays plain, to be read.
  const under = id === 'bin' && (look !== 'details' || !items.length)
  const files = (
    <div className={under ? `pane files locker${items.length ? '' : ' empty'}` : 'pane files'}
      style={under ? { backgroundImage: `${items.length ? holding : resting}, ${seabed}` } : undefined} onKeyDown={onKeys} tabIndex={items.length ? -1 : 0}
      onPointerDown={(e) => {
        if ((e.target as Element).closest('button') || e.button !== 0) return
        before.current = e.ctrlKey || e.metaKey ? selection.ids : []
        setSelection(before.current.length ? selection : NONE)
        band.start(e)
      }}>
      {under && !items.length && <p>Nothing lies below.</p>}
      {view}
      {band.element}
    </div>
  )
  return (
    <>
    <Frame win={win} active={active} icon={explorer ? 'explorer' : folder.icon} title={explorer ? `Exploring - ${folder.name}` : folder.name}>
      <MenuBar menus={menus} />
      {toolbar && (
        <div className="toolbar">
          <div className="combo"><Icon name={folder.icon} size={16} />
            <Select label="Folder" value={id} onChange={(v) => go(v as FolderId)} options={(Object.keys(FOLDERS) as FolderId[]).map((k) => [k, FOLDERS[k].name] as const)} />
          </div>
          <button type="button" className="tool gap" data-tip="Up One Level" aria-label="Up One Level" disabled={!up} onClick={() => up && up()}><Icon name="up" size={16} /></button>
          {EDITS.map((t, n) => {
            const run = t === 'delete' ? remove : t === 'properties' ? properties : undefined
            return <button key={t} type="button" className={n === 0 || n === 3 || n === 4 ? 'tool gap' : 'tool'} data-tip={EDIT_NAMES[t]} aria-label={EDIT_NAMES[t]} disabled={!run} onClick={run}>{TOOLS[t]}</button>
          })}
          {(Object.keys(LOOKS) as Look[]).map((l, n) => (
            <button key={l} type="button" className={n === 0 ? 'tool gap' : 'tool'} data-tip={LOOKS[l]} aria-label={LOOKS[l]} aria-pressed={look === l} onClick={() => setLook(l)}>{TOOLS[l]}</button>
          ))}
        </div>
      )}
      {explorer ? (
        <div className="split">
          <div className="side"><p className="head">All Folders</p><div className="pane"><Tree at={id} go={go} /></div></div>
          <div className="main"><p className="head">Contents of '{folder.name}'</p>{files}</div>
        </div>
      ) : files}
      {statusbar && (
        <p className="statusbar">
          <span>{selected.length ? `${selected.length} object(s) selected` : `${items.length} object(s)`}</span>
          <span>{(selected.length === 1 && selected[0].note) || (bytes > 0 && kilobytes(bytes))}</span>
        </p>
      )}
    </Frame>
    {file.element}
    {about && <About onClose={() => setAbout(false)} />}
    </>
  )
}

function Tree({ at, go }: { at: FolderId; go: (id: FolderId) => void }) {
  const [shut, setShut] = usePref<FolderId[]>('shut', ['network'])
  const branch = (id: FolderId) => {
    const inside = childFolders(id)
    const open = !shut.includes(id)
    return (
      <li key={id}>
        {inside.length > 0
          ? <button type="button" className="twist" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${FOLDERS[id].name}`}
            onClick={() => setShut(open ? [...shut, id] : shut.filter((k) => k !== id))}>{open ? '-' : '+'}</button>
          : <span className="twist none" />}
        <button type="button" className={at === id ? 'item picked' : 'item'} aria-current={at === id || undefined} onClick={() => go(id)}>
          <Icon name={FOLDERS[id].icon} size={16} /><span>{FOLDERS[id].name}</span>
        </button>
        {inside.length > 0 && open && <ul>{inside.map(branch)}</ul>}
      </li>
    )
  }
  return <ul className="tree">{branch('desktop')}</ul>
}
