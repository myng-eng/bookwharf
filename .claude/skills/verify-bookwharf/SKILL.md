---
name: verify-bookwharf
description: Drive the Bookwharf Desktop 95 web app in a real browser, as a user does, to prove a change works. Use after changing anything under src/desktop95, or when asked to verify, reproduce or screenshot behavior of the app.
---

# Verify Bookwharf (Desktop 95)

Covers `src/desktop95` only, which `src/version.ts` publishes. `src/classic` is not covered.

`drive.mjs` starts its own Vite server on a free port, opens a fresh browser profile for each device, and answers
`api.github.com` from an in-memory fake (`fake-github.mjs`). All other outside requests are aborted. It never needs
a token and cannot reach the real data repo. Never point a verification run at the real one.

## Launch

Once per checkout, from the repo root:

```bash
npm ci
```

It also needs Playwright with Chromium. It is not a project dependency. If `require('playwright')` fails:

```bash
npm i --no-save playwright && npx playwright install chromium
```

There is nothing to start or leave running. Each run of the driver launches and tears down its own server and browser.

## Doctor

```bash
node .claude/skills/verify-bookwharf/drive.mjs doctor
```

Passes when the desktop loads from this checkout with no page errors. Run it first when anything looks off.

## Drive

```bash
node .claude/skills/verify-bookwharf/drive.mjs add-book delete-restore sync
```

Name one or more journeys. Exit code 0 means all checks passed. The journeys are described in [features](features/README.md).
To prove a new behavior, add a journey to `journeys` in `drive.mjs`, reusing `device`, `addBook`, `connect` and `syncNow`.

Drive by role and accessible name, not CSS or coordinates. Each window is a `dialog` named by its title.

## Evidence

Each run writes `.verify-evidence/<time>/` (git-ignored): screenshots and ARIA snapshots per device, `<journey>-repo.json`
with the fake repo's commits and files, and `failure-<n>.png` when a run fails. Report the command, its output and
that folder. Check the repo file as well as the screen: a book can show and still not be saved.

The fake is not GitHub. A change to `core/github.ts` is proven only as far as the fake matches GitHub's API.

## Cleanup

The driver closes what it started, on success and on failure. Keep `.verify-evidence/`.
