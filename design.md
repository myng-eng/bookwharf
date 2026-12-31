# Bookwharf 95 design

A mid-1990s desktop program, built from the [Retro UI kit](https://uicookies.com/retro-css/) by uiCookies: grey bevelled windows, navy title bars, sunken white fields on a dithered teal desktop. **Where this file is silent, do what the kit does.**

The values live in `src/retro-kit.css` (the kit's tokens and components) and `src/win95.css` (layout). `src/styles.css` is the older base they sit on; new work does not take its look from it.

## Scope

- One desktop layout, 1024px wide or more. Narrower windows scroll sideways. No phone or tablet layout.
- Light only. No dark theme and no theme setting.
- The kit's synthwave theme is not used.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--retro-desk` | `#006e6e` | Desktop, dithered |
| `--retro-face` | `#c0c0c0` | Windows, buttons, bars |
| `--retro-hilite` / `light` | `#ffffff` / `#dfdfdf` | Lit edges of a bevel |
| `--retro-shadow` / `dark` | `#808080` / `#0a0a0a` | Shaded edges of a bevel |
| `--retro-text` / `muted` | `#000000` / `#3d3d3d` | Text |
| `--retro-field` | `#ffffff` | Inputs, lists, documents |
| `--retro-title` to `title-2` | `#000080` to `#1060b0` | Title bar gradient, white text |
| `--retro-select` | `#000080` | Selected row, hovered menu item |
| `--retro-link` | `#0000cc` | Links |
| `--retro-tip` | `#ffffe1` | Tooltips and the warning bar |

Colour comes from these tokens. The one addition is availability: Uncharted `#a5b8c0`, Landlocked `#e6915d`, In harbor `#c0d4a7`, Sailed `#8c9ae0`. A tint means only that, carries black text, and always has its name beside it or in its tooltip.

## Bevels

Every edge is four 1px inset shadows, never a CSS border, radius or soft shadow.

| Recipe | For |
| --- | --- |
| `--retro-out` | Buttons, column headers |
| `--retro-in` | A button being pressed or latched |
| `--retro-out-default` | The one default button of a window |
| `--retro-sunken` | Fields, lists, panes |
| `--retro-window` | Windows, menus, message boxes |
| `--retro-thin-in` | Status bar cells, the taskbar tray |

Menus and message boxes also cast a hard 2px offset shadow.

## Type

Tahoma, then `MS Sans Serif`, Verdana and the CJK fallbacks, for everything. 14px for text, 13px for secondary text. Bold marks titles, the default button and the current choice. No capitals for effect, no web fonts.

## Controls

- **Push button:** at least 32px high. Latched toggles sit in over a checkerboard.
- **Field:** sunken white well. A drop-down has a raised button with a pixel arrow.
- **Checkbox and radio:** sunken well with a pixel tick or dot.
- **Focus:** a 2px dotted rectangle, inside the edge on buttons.
- **Title bar controls:** 24 by 22px raised squares with pixel glyphs, each with an accessible name.
- **Icons:** the kit's pixel icons for objects (computer, folder, document, floppy). Toolbar symbols are plain line icons.

Flags and award medals on covers are circles; so are radio buttons. Everything else is square.

## Layout

- **Desktop:** the teal wallpaper, one application window, and a taskbar.
- **Application window:** title bar (Minimize, Maximize), menu bar (File, View, Go), then three panes: folder tree (216px, can be hidden), content, and on Books a preview pane (272px).
- **Toolbar:** one line: Add, search ("/" jumps to it), group, sort, direction, Filters, Original or Latin, view.
- **Status bar:** object count, books in harbor, save state.
- **Taskbar:** Start menu with its side banner, the window's button, Awards, and a clock in a sunken tray.

## Components

- **Folder tree:** Books by availability, Awards, Languages. The current row is filled with the select colour.
- **Details view:** a table with raised column headers, folding group rows in the group's tint, and a document icon and flag on each row. A click selects; a double click or Enter opens.
- **Icons view:** covers or a tinted blank, flag and medal pins, the title underneath. Icon size is in the Display menu.
- **Record window:** a kit window over the list, with full screen and close. Escape, a click outside and Back close it.
- **Book properties:** property-sheet tabs: General, Ebooks, Found via, Notes. Arrow keys move between them.
- **Settings:** the same tabs: Import and Data.
- **Message box:** a small window with the question and its buttons; Cancel has focus.

## Words

Short and plain. State is written in words, not shown by colour or shape alone.

## Source

The kit is free to use in a project but its files may not be redistributed, so only the rules and icons the app uses are in this repo, with credit.
