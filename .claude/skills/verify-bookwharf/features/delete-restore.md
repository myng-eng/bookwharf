# Delete and restore

A user sends a book to Davy Jones' Locker and can bring it back.

## Sub-features

- `del.confirm`: Delete asks first.
- `del.saved`: the repo holds the file under `desktop-95/Recycle Bin`, not `Books`.
- `del.restore`: Restore puts it back.

## How to get to it (user POV)

Right-click a book file, Delete. Also the Delete key, the File menu and the Explorer toolbar (not driven yet).
Restore by right-click or double-click in the Locker.

## Driving it with drive.mjs

Preconditions: the map's. The journey connects to the fake repo.

- `node .claude/skills/verify-bookwharf/drive.mjs delete-restore`: deletes `Kidnapped`, syncs, checks the repo,
  restores it from the Locker, syncs and checks again.

## Gotchas

- A "Deleting..." window shows after Yes. Wait for it to go.
- Restoring happens on the right-click menu here. Double-click asks in a dialog instead.
