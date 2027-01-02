// The disk the shell shows: a few fixed folders, with the catalog as .bk and .awd files.
import type { Data } from './data'
import type { Award, Book } from './model'
import { shownName, diskName } from './names'
import { AVAILABILITY, availability } from './model'
import { work } from './work'

/** The names of the pictures a file or folder can have. Each is drawn in ui/icons.tsx. */
export type FileIcon = 'folder' | 'computer' | 'drive' | 'cpanel' | 'network' | 'bin' | 'backup' | 'display' | 'bk' | 'awd'
export interface Item {
  id: string
  name: string
  icon: FileIcon
  type: string
  /** Set on folders and drives that open. */
  folder?: FolderId
  bytes?: number
  modified?: string
  /** Set on book files. `treasure` is a place in AVAILABILITY, `left` the number of things missing. */
  author?: string
  treasure?: number
  left?: number
  /** Set on Control Panel items, which open a settings window. */
  applet?: Applet
  /** A file in the Recycle Bin, which opens by being put back. */
  binned?: 'books' | 'awards'
  /** Shown in the status bar while selected. */
  note?: string
}
export type Applet = 'network' | 'backup' | 'display'
export const FOLDERS = {
  desktop: { name: 'Desktop', icon: 'folder', parent: null },
  computer: { name: 'My Computer', icon: 'computer', parent: 'desktop' },
  a: { name: '3½ Floppy (A:)', icon: 'drive', parent: 'computer' },
  c: { name: '(C:)', icon: 'drive', parent: 'computer' },
  cpanel: { name: 'Control Panel', icon: 'cpanel', parent: 'computer' },
  awards: { name: 'Awards', icon: 'folder', parent: 'c' },
  books: { name: 'Books', icon: 'folder', parent: 'c' },
  programs: { name: 'Program Files', icon: 'folder', parent: 'c' },
  windows: { name: 'Windows', icon: 'folder', parent: 'c' },
  network: { name: 'Network Neighborhood', icon: 'network', parent: 'desktop' },
  bin: { name: "Davy Jones' Locker", icon: 'bin', parent: 'desktop' },
} as const satisfies Record<string, { name: string; icon: FileIcon; parent: string | null }>
export type FolderId = keyof typeof FOLDERS
export const isFolder = (id: string): id is FolderId => id in FOLDERS

/** What a dragged .bk file carries: the book's id. Nothing from outside the desktop has this type. */
export const BOOK_DRAG = 'application/x-bookwharf-bk'
/** With it, the ids of every book selected when one of them is dragged, one to a line. */
export const BOOKS_DRAG = 'application/x-bookwharf-bks'

export const childFolders = (id: FolderId) => (Object.keys(FOLDERS) as FolderId[]).filter((k) => FOLDERS[k].parent === id)

const folderItem = (id: FolderId): Item => ({
  id, folder: id, name: FOLDERS[id].name, icon: FOLDERS[id].icon,
  type: id === 'a' ? '3½ Inch Floppy Disk' : id === 'c' ? 'Local Disk' : 'File Folder',
})

/** The extension on screen. Saved files keep the stored one. */
export const SHOWN = { bk: 'tre', awd: 'bty' } as const
/** A name a disk would accept. */
export const fileName = (title: string, kind: keyof typeof SHOWN) => `${diskName(title) || 'Untitled'}.${SHOWN[kind]}`

const record = (r: Book | Award, extension: 'bk' | 'awd'): Item => ({
  id: r.id, name: fileName(extension === 'bk' ? shownName(r as Book, 'title') : r.title || r.altTitles[0] || '', extension), icon: extension, type: `${SHOWN[extension].toUpperCase()} File`,
  bytes: new TextEncoder().encode(JSON.stringify(r)).length, modified: r.updatedAt,
  ...(extension === 'bk' && bookColumns(r as Book)),
})

const bookColumns = (b: Book) => ({
  author: shownName(b, 'author'),
  treasure: AVAILABILITY.findIndex((a) => a.key === availability(b)),
  left: work(b).filter((w) => !w.done).length,
})

const APPLETS: Item[] = [
  { id: 'network', applet: 'network', name: 'Network', icon: 'network', type: 'Control Panel', note: 'Where your catalog is saved.' },
  { id: 'backup', applet: 'backup', name: 'Backup', icon: 'backup', type: 'Control Panel', note: 'A copy you keep yourself.' },
  { id: 'display', applet: 'display', name: 'Display', icon: 'display', type: 'Control Panel', note: 'The colours of the desktop.' },
]

export function contents(id: FolderId, data: Data): Item[] {
  if (id === 'cpanel') return APPLETS
  if (id === 'books') return data.books.records.map((b) => record(b, 'bk'))
  if (id === 'awards') return data.awards.records.map((a) => record(a, 'awd'))
  if (id === 'bin') {
    return (['books', 'awards'] as const).flatMap((kind) => Object.values(data[kind].bin ?? {})
      .filter((r) => data[kind].deleted[r.id] && !data[kind].records.some((o) => o.id === r.id))
      .map((r) => ({ ...record(r, kind === 'books' ? 'bk' : 'awd'), binned: kind, note: 'Double-click to restore.' })))
  }
  return childFolders(id).map(folderItem)
}

export type Order = 'name' | 'author' | 'treasure' | 'left' | 'type' | 'size' | 'date'
export function sorted(items: Item[], by: Order, reverse = false): Item[] {
  const name = (a: Item, b: Item) => a.name.localeCompare(b.name, undefined, { numeric: true })
  const compare: Record<Order, (a: Item, b: Item) => number> = {
    name,
    author: (a, b) => (a.author ?? '').localeCompare(b.author ?? '') || name(a, b),
    treasure: (a, b) => (a.treasure ?? 0) - (b.treasure ?? 0) || name(a, b),
    left: (a, b) => (a.left ?? 0) - (b.left ?? 0) || name(a, b),
    type: (a, b) => a.type.localeCompare(b.type) || name(a, b),
    size: (a, b) => (a.bytes ?? 0) - (b.bytes ?? 0) || name(a, b),
    date: (a, b) => (a.modified ?? '').localeCompare(b.modified ?? '') || name(a, b),
  }
  // Folders stay ahead of files, as on a disk.
  return [...items].sort((a, b) => Number(!a.folder) - Number(!b.folder) || (reverse ? -1 : 1) * compare[by](a, b))
}

export const kilobytes = (bytes: number) => `${Math.max(1, Math.ceil(bytes / 1024)).toLocaleString('en-US')}KB`
export const stamp = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit', hour: 'numeric', minute: '2-digit' }).replace(',', '')
