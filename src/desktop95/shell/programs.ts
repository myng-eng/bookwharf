// Every program the desktop can open, one entry each. Only data here, so the window manager can read it:
// the component that draws a program is listed in its folder, in apps/<program>/views.ts.
import { FOLDERS, type FolderId, isFolder } from '../core/files'
import type { Book } from '../core/model'
import { propertiesTitle } from '../apps/properties/title'
import type { IconName } from '../ui/icons'

export interface Program {
  /** Its window's title, and its name on the desktop and in the Start menu. */
  title: string
  icon: IconName
  size: [width: number, height: number]
  /** A property sheet keeps its own size: it moves, but never resizes or maximizes. */
  sheet?: boolean
  /** Shows the help button of a property sheet. */
  help?: boolean
  /** Opens maximized. */
  max?: boolean
  /** One window for each argument, not one for the program. */
  each?: boolean
  /** What the desktop and the Start menu open it with. */
  arg?: string
  /** For a window whose title or icon follows what it shows. */
  caption?: (arg: string, books: Book[]) => { title: string; icon: IconName }
  /** Its line in the Start menu: under Programs in `order`, or under Find. */
  start?: { place: 'Programs' | 'Find'; order?: number; label?: string }
  /** It has a desktop icon. Desktop icons follow the order of this list. A list of folders gives one each. */
  desktop?: true | FolderId[]
  /** The desktop icon that stands for its window, when that is not its own. */
  shortcut?: (arg: string) => string
}

const folder = (arg: string) => FOLDERS[isFolder(arg) ? arg : 'c']
const gull = () => 'courier'

const list = {
  folder: { title: 'Folder', icon: 'folder', size: [430, 300], each: true,
    caption: (arg) => ({ title: folder(arg).name, icon: folder(arg).icon }),
    desktop: ['computer', 'network', 'bin', 'books', 'awards'], shortcut: (arg) => arg },
  bindery: { title: 'Chart Room', icon: 'bindery', size: [900, 560], max: true, desktop: true, start: { place: 'Programs', order: 4 } },
  courier: { title: 'Carrier Gull', icon: 'courier', size: [430, 400], desktop: true, start: { place: 'Programs', order: 2 } },
  phrasebook: { title: 'Pollyglot', icon: 'phrasebook', size: [360, 420], desktop: true, start: { place: 'Programs', order: 3 } },
  clipper: { title: 'Dragnet', icon: 'clipper', size: [500, 520], desktop: true, start: { place: 'Programs', order: 5 } },
  explorer: { title: 'Explorer', icon: 'explorer', size: [760, 420], arg: 'books',
    caption: (arg) => ({ title: `Exploring - ${folder(arg).name}`, icon: 'explorer' }), start: { place: 'Programs', order: 1 } },
  find: { title: 'Find: All Files', icon: 'find', size: [460, 340], start: { place: 'Find', label: 'Files or Folders...' } },
  network: { title: 'Network', icon: 'network', size: [366, 420], sheet: true, help: true },
  backup: { title: 'Backup', icon: 'backup', size: [366, 330], sheet: true, help: true },
  setup: { title: 'Carrier Gull Setup', icon: 'courier', size: [500, 350], sheet: true, shortcut: gull },
  courierSettings: { title: 'Carrier Gull Settings', icon: 'courier', size: [390, 400], sheet: true, help: true, shortcut: gull },
  flight: { title: 'Receiving Crate', icon: 'courier', size: [430, 220], sheet: true, shortcut: gull },
  properties: { title: 'Properties', icon: 'bk', size: [366, 400], sheet: true, each: true,
    caption: (arg, books) => ({ title: propertiesTitle(books.find((b) => b.id === arg)), icon: 'bk' }) },
  sink: { title: 'Deleting...', icon: 'bin', size: [360, 186], sheet: true },
} satisfies Record<string, Program>

export type App = keyof typeof list
export const PROGRAMS: Record<App, Program> = list
export const APPS = Object.keys(list) as App[]
