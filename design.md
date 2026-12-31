# Desktop '95 design

A mid-1990s desktop, reproduced at its own pixel sizes. The only trace of Bookwharf is the `.bk` and `.awd` files. What the main app has and this look leaves out is listed in [missing.md](missing.md).

**Rule:** behave as the 1995 desktop did. Where a control of the period does nothing yet, grey it out. Do not add controls the period did not have.

**Artwork:** all drawn for this app. No Microsoft icons, logos or banner.

## Look

- Tokens and bevels follow the [Retro UI kit](https://uicookies.com/retro-css/) by uiCookies, with a flat navy title bar and 16 by 14px caption buttons. Values are in `src/win95.css`.
- 11px pixel MS Sans Serif recreation from [98.css](https://github.com/jdan/98.css) (MIT).
- The whole screen is enlarged by 2 or 1.5 when pixels stay square and at least 800 by 500 remains (`scaleFor` in `src/wm.ts`).
- Icons are on a 32px grid in `src/icons.tsx`.

## Screen

- **Desktop:** teal. My Computer, Network Neighborhood, Recycle Bin, Books, Awards. Icons drag; double click or Enter opens. A selected name is dithered blue with a dotted edge.
- **Taskbar:** Start, one button per window, a tray with the clock.
- **Start menu:** a grey side banner reading "Desktop 95"; Programs, Documents, Settings, Find, Help, Run, Shut Down.

## Windows

- **Folder window:** File, Edit, View, Help; files as large icons; status bar. A folder inside opens its own window. The toolbar is off until chosen from View.
- **Explorer:** Start, Programs, Explorer. Folder tree, toolbar, details view; folders open in place.
- **Views:** Large Icons, Small Icons, List, Details. Arrange Icons by name, type, size or date. Size and date come from the record.
- Move by the title bar, resize from any side, double click the title bar to maximize. With the title bar focused, arrows move and Shift with arrows resizes.
- **Control Panel:** Start, Settings, or inside My Computer. Network (repository, token, Sync Now) and Backup, each a property sheet with OK, Cancel and Apply: a window that moves and leaves the desktop usable, not a modal box. Removing the token asks first.
- **Web Courier:** Start, Programs. A four step setup wizard on the first run; afterwards a program window with its sources, bookmark and translation state. Its settings are a property sheet (Translation, Sources). Each website it reads is one entry in `SOURCES` (`src/courier.ts`) with its own bookmark. A page that arrives opens a sheet (Book, Description, Found Via) to check and save.
- **Failed save:** a message box with the reason and Open Network, shown once until a save succeeds.
- **Open With:** shown for any `.bk` or `.awd` file until their programs are built.
