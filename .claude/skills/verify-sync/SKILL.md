---
name: verify-sync
description: Exhaustively check that syncing two devices never loses a change, revives a deletion or overwrites a newer save. Use after changing src/desktop95/core/sync.ts, data.ts, library.ts or github.ts.
---

# Verify Desktop 95 sync

## What it promises

- Every change a user makes shows at once, and after both devices sync it is on both devices and in the repo.
  Between two changes to one book, the later timestamp wins. Harm if broken: a book or an edit silently disappears.
- A deleted book does not come back. Harm if broken: the catalog refills with removed books.
- No commit takes a book in the repo back in time or drops it. Harm if broken: one device destroys the other's save
  before anyone else has read it.

## Run it

```bash
npx vitest run --config .claude/skills/verify-sync/vitest.config.ts
```

About 15 seconds after `npm ci`. `npm test` does not run it.

## How it works, and why this tool

`sync.check.ts` runs the real `Store`, two of them, against an in-memory repo. Every request is held until the search
releases it, and the search tries every order of user actions, sync starts and request answers. It prunes a state it
has seen: each store's whole input history plus the repo. There is no separate model to drift from the code, and it
needs nothing beyond the repo's own dev dependencies.

## Bounds and assumptions

- Two devices, one or two books, at most three actions, one sync started per device (plus the store's own retries
  and follow-ups), then catch-up syncs. The scenarios are in `scenarios`.
- One GitHub request is one step. A commit is atomic and refused unless it is on the latest commit. A separate test
  checks that `github()` asks for that (`force: false`, parent is `head`).
- Clocks advance in order. One scenario puts a device an hour ahead.

Not covered: awards (same `merge`), two tabs sharing one browser store, reloads mid-sync, the 5 s save timer,
network or auth failures, an empty repo (`commit` with no head writes file by file, which is not atomic), the
one-time copy of the classic catalog, three or more devices, and `src/classic`.

## What it covers

| Files | Parts |
| --- | --- |
| `src/desktop95/core/sync.ts` | `Store`: `put`, `remove`, `restore`, `link`, `sync`, `run`, `exchange` |
| `src/desktop95/core/data.ts` | `merge`, `parse`, `serialize` |
| `src/desktop95/core/library.ts` | `toDisk`, `fromDisk`, `blobSha` |
| `src/desktop95/core/github.ts` | `github().commit` on a repo with commits |

Sync commit (the verification was last confirmed to describe the code here): `ee30c86`

```bash
git diff ee30c86 -- src/desktop95/core/{sync,data,library,github}.ts
```

If that shows changes, reread them against this file and `sync.check.ts`. Move the sync commit forward only after
confirming the check still describes the code.

## Reading a failure

It prints the steps in order and what went wrong. Replay them against the code:

- The code lets a user's change be lost, revived or overwritten: a real bug. Report it. Do not weaken the property.
- The fake does something GitHub would not, or a scenario expects what the app never promised: a check error. Fix
  the check.
- `a sync neither finished nor asked for anything`: the store now waits on something the search does not control,
  such as a new timer. Update `device` and `settle`.

## Proof that it can fail

At the sync commit, each of these broken variants failed the check: deletion marks ignored in `merge`; older change
wins; remote files not merged; commit on a freshly read head; `force: true`. Reading the stored data before the
requests did not fail it, because `persist` merges with the stored copy anyway.
After changing the check, break the code the same ways again, then restore it.
