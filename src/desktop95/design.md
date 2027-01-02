# Desktop '95 design

A mid-1990s desktop, reproduced at its own pixel sizes. Bookwharf shows in the `.tre` and `.bty` files and in its pirate wording. What the main app has and this look leaves out is listed in [missing.md](missing.md).

**Rule:** behave as the 1995 desktop did. Where a control of the period does nothing yet, grey it out. Do not add controls the period did not have.

**New purposes, 1995 parts:** a program may do what none did in 1995, such as checking the catalog, but it is built only from windows, controls and habits of the period, and modelled on a named program of the time (Hull Inspection on ScanDisk). Name that model here. If no 1995 control fits, ask the owner instead of inventing one.

**Theme follows function:** programs and things may have pirate names, but instructions, errors and help say plainly what happens. A joke never stands in for information.

**Artwork:** all drawn for this app. No Microsoft icons, logos or banner. The pictures are shown as 1995 bitmaps: a picture pixel to a screen pixel in the 16 VGA colours, with sky, sea and wood checked (`ui/pixel.ts`, `ui/Pixels.tsx`). Nothing is stretched to fit; the galleon is drawn at each size it is used (`ui/ship.ts`).

## Theme

Bookwharf is a pirate station. A book is treasure and an ebook is a ship that carries it, named by its language and flying that flag.

| Shown | Stored |
| --- | --- |
| Uncharted, No Ship, Ship Sighted, Treasure Home | `uncharted`, `landlocked`, `inharbor`, `sailed` |
| Evaded, Sighted, Captured (a ship) | `unavailable`, `published`, `sailed` |
| Intel: Bounty List, Tavern Rumour, Captain's Hunch | `vias`: `award`, `social`, `personal` |
| Ships, Captain's Log | `ebooks`, `notes` |
| Carrier Gull, Pollyglot, Dragnet, Chart Room | `courier`, `phrasebook`, `clipper`, `bindery` |
| `.tre`, `.bty` | `.bk`, `.awd` |
| Davy Jones' Locker | `Recycle Bin/` |
| Crate, Deck | `packages`, `bench` |
| Haul (a Dragnet list in progress) | `clipper` job |

Only the wording changes: code, saved files and this document's Data section keep the stored names.

## Look

- Tokens and bevels follow the [Retro UI kit](https://uicookies.com/retro-css/) by uiCookies, with a flat navy title bar and 16 by 14px caption buttons. Values are in `src/desktop95/win95.css`.
- 11px pixel MS Sans Serif recreation from [98.css](https://github.com/jdan/98.css) (MIT).
- The whole screen is enlarged so that one of its pixels covers 1, 2 or 3 screen pixels, as many as leave at least 800 by 500. Browser zoom keeps that size until the scale would drop under 1, and zooming further enlarges (`scaleFor` in `src/desktop95/shell/wm.ts`).
- Icons follow the rules under Icons.

## Icons

Draw every new icon with the kit in `ui/iconkit.ts`, which applies the first four rules by itself. Large ones (32px) go in `ui/large.ts`, small ones (16px) in `ui/icons.tsx`.

1. **Grid:** 32 by 32, whole pixels, no smoothing. The drawing fills 24 pixels or more one way.
2. **Colour:** the 16 VGA colours only. A colour in between is a check of two, such as `YW` for a folder.
3. **Light:** from the top left, always. Each solid has a soft edge and a lit side there, a shaded side and a black edge at the bottom right. No cast shadows, glows or gradients.
4. **Material:** say what a thing is made of (`metal`, `paper`, `card`, `wood`, `brass`, `leather`, `glass`...) and take its colours from `MATERIALS`. Do not pick colours for one icon. A new material needs a line there.
5. **Parts:** reuse `page`, `book`, `folder`, `monitor` and `lens`, so that a page looks the same in every icon. A file type is a page with its mark on it. A group of things is a folder with a badge at the bottom right.
6. **Idea:** one object, or one object and one badge, that says what the program does. Pirate things where the program has a pirate name, office things elsewhere. No words, and nothing invented after 1995.
7. **View:** straight from the front. Only thin things such as a map or a lens handle may slope.
8. **Small version:** the same object and main colours with less in it: no checks, no lines of writing thinner than 2 grid pixels. It has to read in the taskbar.
9. **Ours:** never traced or copied from Microsoft or another project.

To make one: `icon().folder().slab(13, 13, 18, 17, 'metal')`, then look at it at 32px and at five times that, beside its neighbours, on teal and on white. `ui/iconkit.test.ts` checks what can be counted. Toolbar symbols (`TOOLS`) and caption glyphs stay flat 16px symbols, and the floppy of the tray stays small only.

To ask an AI for one: "Draw a 32px icon for <program> with ui/iconkit.ts, following Icons in design.md. It shows <object>, made of <material>, with <badge>. Show it beside three icons we have."

## Screen

- **Desktop:** teal. My Computer, Network Neighborhood, Davy Jones' Locker, Books, Awards, Carrier Gull, Pollyglot, Dragnet, Ship's Ledger. Icons sit one to a grid cell (`shell/desktop.ts`): a dragged one follows the pointer as a faded copy and snaps to the nearest free cell when let go. A box dragged over empty space, on the desktop, in a folder or in Explorer, selects what it touches (`ui/Band.tsx`), and dragging one selected desktop icon moves them all. Right click has Arrange Icons (by Name, by Type, Auto Arrange) and Line up Icons. Double click or Enter opens. A selected name is dithered blue with a dotted edge.
- **Taskbar:** Start, one button per window, a tray with the clock and a floppy disk that marks the save state and opens Network. Right-click: Cascade, Tile Horizontally (one above the other), Tile Vertically (side by side), Minimize All Windows. Tiling leaves property sheets and minimized windows alone.
- **Start menu:** a grey side banner reading "Desktop 95"; Programs, Documents, Settings, Find, Help, Run, Shut Down. Documents lists the last 12 books opened or saved on this device.
- **Keys:** F3 opens Find and Ctrl+Esc the Start menu (Windows itself keeps Ctrl+Esc). In an open menu an underlined letter chooses its line, Left and Right go along a menu bar, and Alt with a letter opens that menu of the active window. Only F3 is taken while typing in a field.
- **Run:** Start, Run. A program or folder by its name, or a book by its title: one match opens in The Chart Room, several open Find.
- **Help:** F1, Start, Help, or a Help menu. Modelled on the 1995 Help Topics window: Contents (books that open to topics) and Find (the topics holding the words typed), then a topic window with Help Topics and Back. The text is in `core/help.ts`: keep it true to what the programs do. About in a folder's Help menu is a small box.
- **Welcome:** modelled on the 1995 Welcome window: a Did you know tip, one further each visit, Connect to GitHub, Add a Book, Help, and a box to stop showing it. It opens by itself only on a device with no books (`greets` in `core/help.ts`), never over an arriving Carrier Gull page. Start, Programs opens it again.
- **Find:** Start, Find, or Tools in Explorer. Find Now lists books by any title or author, ships' included, without accents. Double click opens one in The Chart Room.

## Windows

- **Folder window:** File, Edit, View, Help; files as large icons; status bar. A folder inside opens its own window. The toolbar is off until chosen from View.
- **Explorer:** Start, Programs, Explorer. Folder tree, toolbar, details view; folders open in place.
- **Files:** Ctrl or Cmd click adds to the selection, Shift click or Shift with arrows takes a run, Ctrl+A takes all. Right-click a .tre file: Open, Open Ship Link, Add Intel, Delete, Properties. Delete and Alt+Enter work from the keyboard. Add Intel puts one entry on every selected book that lacks it.
- **Properties:** a sheet for one book with General, Ships, Intel and Captain's Log. It only reads; the Chart Room edits.
- **Award properties:** a `.bty` file opens a sheet with General and Books, which lists the books with Intel from that award. Double click or Enter opens one in The Chart Room. It only reads.
- **Book columns:** Details view of Books also shows Author, Treasure and Work Left.
- **Views:** Large Icons, Small Icons, List, Details. Arrange Icons by name, type, size or date. Size and date come from the record.
- Move by the title bar, resize from any side, double click the title bar to maximize. With the title bar focused, arrows move and Shift with arrows resizes. A window saved on a larger screen is drawn inside this one, with its title bar in reach, and takes its old place when the screen grows again.
- **Control Panel:** Start, Settings, or inside My Computer. Network (repository, token, Sync Now) and Backup, each a property sheet with OK, Cancel and Apply: a window that moves and leaves the desktop usable, not a modal box. Removing the token asks first. Backup saves the catalog to one file; Restore adds from it the books and awards missing here, never changing one, after saying how many. Those deleted earlier come back. Display, also under Properties in the desktop's right-click menu, picks the colour scheme for this device: Standard, Midnight Sea, Parchment or Lagoon (`core/scheme.ts`, values in `win95.css`), tried on a small desktop first.
- **Carrier Gull:** desktop or Start, Programs. A three step setup wizard on the first run; afterwards a program window with its sources and bookmark. Each website it reads is one entry in `SOURCES` (`src/desktop95/core/courier.ts`) with its own bookmark. A page that arrives becomes a crate in The Chart Room, and a Receiving Crate box shows the gull flying it there for a little over a second (not when motion is reduced). Its pictures are drawn in `ui/gull.ts`: sea scenes for the setup wizard and for waiting, flying and a page that cannot be read. Carrier Gull makes no files.
- **Davy Jones' Locker:** a closed chest when empty, open when it holds something. Its window lies under water, with "Nothing lies below." when empty; Details stays plain. The delete box shows the chest, and a Deleting box shows the file sinking for a second (not when motion is reduced). Its pictures are drawn in `ui/locker.ts`.
- **The Chart Room:** where .tre files are charted, opened maximized by a double click behind a short splash of a treasure map. Its pictures are drawn in `ui/voyage.ts`. A worksheet in the order Intel, Book, Ships, Captain's Log; the book on deck planks; a list of work left, with a ship sailing to a treasure chest as it shrinks, where clicking an item goes to its part of the worksheet; a tab for each open book. Home, Deck and Crates are tabs under the toolbar, which holds only actions; the menus list everything the toolbar does. Nothing changes until Save.
- **Dragnet:** desktop or Start, Programs. A wizard with a tree of its steps, any of which can be opened, that reads a list of books from a Wikipedia page or pasted tables: which tables, then for each one its columns, its details and the rows to check, then the award, then a summary. Each source only gives tables of text (`src/desktop95/core/clipper.ts`), so everything after that is shared. It sends one crate to The Chart Room. Its icon is a full net, and its pictures (`ui/net.ts`) show the net trailed, cast while a page is read, and hauled in at the end.
- **The deck:** up to 999 books. Tabs share the row (`core/deck.ts`) and drop ".tre"; those that do not fit are behind More..., which lists every book to go to or close. A selection dragged in or opened together gets one tab each, asked about above 10. Closing the Chart Room closes every book, asking once about unsaved ones.
- **Lists:** a Dragnet crate is unpacked all at once and saved without going by way of the deck. Books already there only get the Intel entry. Undo Unpack takes back what has not been edited since.
- **Home:** the Chart Room's first screen. A chart of every book, one segment for each item of the work list; finished means none is missing. Its Progress column draws the same voyage. Click a column heading to sort by it; under a check, what is missing comes first.
- **Home folder:** asked once on each device before the Chart Room shows anything. Only Books holds .tre files. The indexing bar is for show: nothing is indexed or stored.
- **Crates:** data about one book, waiting in the Chart Room until unpacked or discarded. Deliver to a suggested book (same Amazon product, else same title), one on deck, one found by name, or a new file. Unpacking replaces nothing: empty fields fill, different values are offered with Use and ✕, and what is new has an orange bar until saved. A draft dropped unsaved sends its crate back.
- **Drag and drop:** a .tre file from a folder or Explorer onto the Chart Room opens it; in Crates it becomes the destination. Holding it over a taskbar button raises that window.
- **Names:** one title and one author, each written in several labelled ways. The star picks the one shown; until then the original is.
- **Pollyglot:** all translation. Right-click text or a field, Pollyglot: To English, To Vietnamese, the last five translations (a click replaces a field's text with one) and Open Pollyglot. Each language but English has a parrot (`src/desktop95/ui/parrots.ts`): a pun for a name, its flag for an origin, and one 32px base bird with its own tail, crest, beak and colour spots. Nothing is an image file.
- **Squawking:** off until "Translate on hover" is checked at the foot of the Pollyglot window, and kept per device; a parrot in the tray says it is on. Resting the mouse on foreign text, or focusing it from the keyboard, puts it into English in a bubble (`apps/pollyglot/Squawk.tsx`) that floats over the window and changes nothing under it. The arrow carries an hourglass while it thinks. A saved English name is said as "From catalog", anything else as "ML", beside the parrot's head. A language not yet adopted is offered once a visit; a failure says "Couldn't translate"; a language that cannot be told says nothing. Dialog boxes, menus, passwords and the field being typed in are left alone. Escape closes the bubble only, and Tab reaches its Adopt button. Unasked, text that only quotes another script is left alone.
- **Closing while squawking:** the first time on a device, a message box says translating goes on and points to the parrot by the clock.
- **Machine-translated names:** choosing a recent translation replaces everything in the field, after a warning if it held something else. In a title or author row it also sets the language (English or Vietnamese) and marks it with the parrot's head, kept apart from the language. Re-picking the language keeps the head: there is no "checked" step, and an official name is added as its own row. Edits keep the head; undoing the paste or starting over removes it. A marked name is never "From catalog", and does not lead a record or the Latin view over another name.
- **Translating:** the parrot of the side that is not English says the result in its bubble; two languages that are neither go by way of English, with both birds.
- **The Roost:** the Flock tab. Adopting a parrot downloads its language: Boarding, then Aboard. Ships are located from the start for Japanese, Chinese (Simplified), Korean, French, German and the original languages of the books; the others show ??? until Locate Ship is pressed, which shows the parrot and is remembered on the device. The Vietnamese parrot downloads both directions.
- **Drawn controls:** drop-down lists (`ui/Select.tsx`) and tips (`data-tip`, `ui/Tooltip.tsx`) are drawn here, not left to the browser. Highlighted text is navy.
- **Failed save:** a message box with the reason and Open Network, shown once until a save succeeds.
- **Hull Inspection:** Start, Programs. Modelled on ScanDisk: choose what to check, Start, then the problems by kind and a count (`core/inspect.ts`). It only reports; opening a row opens the book in the Chart Room. It cannot tell whether a link still works.
- **Ship's Ledger:** desktop or Start, Programs. Modelled on System Monitor and the tabbed property sheets: Next Hunt lists award books without a copy, those with a ship sighted first; Totals counts by Treasure, language and award (`core/ledger.ts`).

## Data

The desktop's files live in `desktop-95/` in the data repo: `Books/<id>.bk`, `Awards/<id>.awd`, `Recycle Bin/`. The first sync copies the main app's catalog once and never writes its files. A save is one commit. A file that cannot be read stops the save, so it is never overwritten.

## Code layout

- `core/`: data, sync, the book model and other pure logic, with their tests. It imports nothing from the other three.
- `shell/`: the desktop, taskbar, window frame, window manager, the shell's menus, the program list and the crash boundary.
- `ui/`: reusable pieces (dialog, menu, select, tooltip, tabs, icons) and the drawn pictures.
- `apps/<program>/`: one folder per program.

To add a program, make `apps/<name>/` and add one entry to `shell/programs.ts`:

```ts
logbook: { title: 'Logbook', icon: 'bk', size: [420, 320], load: () => import('../apps/logbook/Logbook').then((m) => m.Logbook),
  desktop: true, start: { place: 'Programs', order: 6 } },
```

The component takes `{ win, active }` and draws a `Frame` (`shell/Frame.tsx`). A small program can leave out `load` and list itself in `apps/<name>/views.ts` instead, as `export default { views: { logbook: Logbook } } satisfies AppViews`. A `views.ts` can also give `open`, for an icon or Start line that does more than open the window. A new picture goes in `ui/icons.tsx`.

A window that throws is replaced by a message box (`shell/Crash.tsx`); the others carry on.

Colours are named by role on `:root` in `win95.css`. Use those names, not values.
