# Add a book

A user writes a new book in the Chart Room and finds it as a file in the Books folder.

## Sub-features

- `add.save`: Save keeps the book.
- `add.home`: the first book on a device asks for the home folder.
- `add.persist`: the book survives a reload.

## How to get to it (user POV)

Desktop icon Chart Room, then New. Also Start, Programs, Chart Room, or Welcome, Add a Book (neither is driven yet).

## Driving it with drive.mjs

Preconditions: the map's.

- `node .claude/skills/verify-bookwharf/drive.mjs add-book`: fills `Title 1`, presses `Save`, and finds
  `Treasure Island.tre` in Books before and after a reload.

## Gotchas

- "Choose Your Home Folder" appears once per profile, then indexes for about 1.5 s.
- Files show as `.tre` and are saved as `.bk`.
