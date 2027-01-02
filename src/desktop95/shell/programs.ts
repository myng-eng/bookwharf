// Every program the desktop can open, one entry each. The window manager reads this, so nothing here may import
// a component: a big program names its own in `load`, and the rest are listed in apps/<program>/views.ts.
import { FOLDERS, type FolderId, isFolder } from '../core/files'
import type { Award, Book } from '../core/model'
import { awardSheetTitle, propertiesTitle } from '../apps/properties/title'
import type { IconName } from '../ui/icons'
import type { View } from './views'

export interface Program {
  /** Its window's title, and its name on the desktop and in the Start menu. */
  title: string
  icon: IconName
  size: [width: number, height: number]
  /** Fetches what draws it when its window first opens. Without this it comes with the desktop, from views.ts. */
  load?: () => Promise<View>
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
  caption?: (arg: string, books: Book[], awards: Award[]) => { title: string; icon: IconName }
  /** Its line in the Start menu: under Programs in `order`, or under Find. */
  start?: { place: 'Programs' | 'Find'; order?: number; label?: string }
  /** It has a desktop icon. Desktop icons follow the order of this list. A list of folders gives one each. */
  desktop?: true | FolderId[]
  /** The desktop icon that stands for its window, when that is not its own. */
  shortcut?: (arg: string) => string
}

const folder = (arg: string) => FOLDERS[isFolder(arg) ? arg : 'c']
const gull = () => 'courier'
const courier = () => import('../apps/carriergull/Courier')

const list = {
  folder: { title: 'Folder', icon: 'folder', size: [430, 300], each: true,
    caption: (arg) => ({ title: folder(arg).name, icon: folder(arg).icon }),
    desktop: ['computer', 'network', 'bin', 'books', 'awards'], shortcut: (arg) => arg },
  bindery: { title: 'Chart Room', icon: 'bindery', size: [900, 560],
    load: () => import('../apps/chartroom/Bindery').then((m) => m.Bindery), max: true, desktop: true, start: { place: 'Programs', order: 4 } },
  courier: { title: 'Carrier Gull', icon: 'courier', size: [430, 400],
    load: () => courier().then((m) => m.Courier), desktop: true, start: { place: 'Programs', order: 2 } },
  phrasebook: { title: 'Pollyglot', icon: 'phrasebook', size: [360, 420],
    load: () => import('../apps/pollyglot/Phrasebook').then((m) => m.Phrasebook), desktop: true, start: { place: 'Programs', order: 3 } },
  clipper: { title: 'Dragnet', icon: 'clipper', size: [500, 520],
    load: () => import('../apps/dragnet/Clipper').then((m) => m.Clipper), desktop: true, start: { place: 'Programs', order: 5 } },
  inspection: { title: 'Hull Inspection', icon: 'inspection', size: [520, 440],
    load: () => import('../apps/inspection/Inspection').then((m) => m.Inspection), start: { place: 'Programs', order: 6 } },
  ledger: { title: "Ship's Ledger", icon: 'ledger', size: [660, 420],
    load: () => import('../apps/ledger/Ledger').then((m) => m.Ledger), desktop: true, start: { place: 'Programs', order: 7 } },
  explorer: { title: 'Explorer', icon: 'explorer', size: [760, 420], arg: 'books',
    caption: (arg) => ({ title: `Exploring - ${folder(arg).name}`, icon: 'explorer' }), start: { place: 'Programs', order: 1 } },
  find: { title: 'Find: All Files', icon: 'find', size: [460, 340], start: { place: 'Find', label: 'Files or Folders...' } },
  run: { title: 'Run', icon: 'run', size: [347, 170], sheet: true },
  network: { title: 'Network', icon: 'network', size: [366, 420], sheet: true, help: true },
  backup: { title: 'Backup', icon: 'backup', size: [366, 330], sheet: true, help: true },
  display: { title: 'Display Properties', icon: 'display', size: [366, 340], sheet: true },
  setup: { title: 'Carrier Gull Setup', icon: 'courier', size: [500, 350],
    load: () => courier().then((m) => m.Setup), sheet: true, shortcut: gull },
  courierSettings: { title: 'Carrier Gull Settings', icon: 'courier', size: [390, 400],
    load: () => courier().then((m) => m.CourierSettings), sheet: true, help: true, shortcut: gull },
  flight: { title: 'Receiving Crate', icon: 'courier', size: [430, 220],
    load: () => courier().then((m) => m.Flight), sheet: true, shortcut: gull },
  properties: { title: 'Properties', icon: 'bk', size: [366, 400], sheet: true, each: true,
    caption: (arg, books) => ({ title: propertiesTitle(books.find((b) => b.id === arg)), icon: 'bk' }) },
  award: { title: 'Properties', icon: 'awd', size: [460, 400], sheet: true, each: true,
    caption: (arg, _, awards) => ({ title: awardSheetTitle(awards.find((a) => a.id === arg)), icon: 'awd' }) },
  help: { title: 'Help Topics', icon: 'help', size: [380, 390], sheet: true },
  topic: { title: 'Bookwharf Help', icon: 'help', size: [380, 320] },
  welcome: { title: 'Welcome', icon: 'help', size: [440, 270], sheet: true, start: { place: 'Programs', order: 6 } },
  sink: { title: 'Deleting...', icon: 'bin', size: [360, 186], sheet: true },
} satisfies Record<string, Program>

export type App = keyof typeof list
export const PROGRAMS: Record<App, Program> = list
export const APPS = Object.keys(list) as App[]
