# Sync between devices

Books added on one device appear on another through the data repo.

## Sub-features

- `sync.connect`: Control Panel, Network takes a repo and token.
- `sync.merge`: each device ends with both devices' books.

## How to get to it (user POV)

The disk icon in the tray opens Network. Sync Now pulls and saves. The app also saves 5 s after a change.

## Driving it with drive.mjs

Preconditions: the map's.

- `node .claude/skills/verify-bookwharf/drive.mjs sync`: two profiles connect, each adds a book, and they sync in turn.

## Gotchas

- This is one order of events. For every order of edits and requests, run the `verify-sync` skill.
- Any non-empty token passes the fake.
