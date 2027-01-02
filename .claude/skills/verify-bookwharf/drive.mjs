#!/usr/bin/env node
// Drives Bookwharf Desktop 95 as a user does. Usage: node drive.mjs <doctor|add-book|delete-restore|sync> [...]
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fakeGitHub } from './fake-github.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../..')
const require = createRequire(join(root, 'package.json'))
const { chromium } = require('playwright')
const { createServer } = await import(require.resolve('vite'))
const REPO = 'verify/catalog'

const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1' } })
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch()
const out = join(root, '.verify-evidence', new Date().toISOString().replace(/[:.]/g, '-'))
mkdirSync(out, { recursive: true })

const check = (ok, what) => { if (!ok) throw new Error(`FAILED: ${what}`); console.log(`ok  ${what}`) }

/** A fresh browser profile: its own storage, no way out to the network except this server and the fake. */
async function device(name, github) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 })
  await context.route((u) => !u.href.startsWith(url), (route) => route.abort())
  await github.serve(context)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  const welcome = page.getByRole('dialog', { name: 'Welcome', exact: true })
  await welcome.getByRole('button', { name: 'Close' }).first().click()
  const shot = async (step) => {
    await page.screenshot({ path: join(out, `${name}-${step}.png`) })
    writeFileSync(join(out, `${name}-${step}.aria.yml`), await page.locator('body').ariaSnapshot())
  }
  return { page, errors, shot }
}

const window_ = (page, name) => page.getByRole('dialog', { name, exact: typeof name === 'string' })
const file = (page, folder, title) => window_(page, folder).getByRole('button', { name: `${title}.tre`, exact: true })

async function openDesktopIcon(page, name) {
  // Windows cover the desktop, so clear them first through the taskbar's own menu.
  await page.getByRole('navigation', { name: 'Taskbar' }).click({ button: 'right', position: { x: 600, y: 10 } })
  const all = page.getByRole('menuitem', { name: /Minimize All Windows/ })
  if (await all.isEnabled()) await all.click()
  else await page.keyboard.press('Escape')
  await page.getByRole('button', { name, exact: true }).first().dblclick()
}

async function addBook({ page, shot }, title) {
  await openDesktopIcon(page, 'Chart Room')
  const room = window_(page, /^Chart Room/)
  await room.getByRole('button', { name: 'New', exact: true }).click()
  // Asked once per browser profile, before the first book opens.
  const home = window_(page, 'Choose Your Home Folder')
  const title1 = room.getByRole('textbox', { name: 'Title 1', exact: true })
  await home.or(title1).first().waitFor()
  if (await home.isVisible()) await home.getByRole('button', { name: 'OK', exact: true }).click()
  await title1.fill(title)
  await shot('form-filled')
  await room.getByRole('button', { name: 'Save', exact: true }).click()
  await room.getByRole('button', { name: 'Close', exact: true }).first().click()
}

async function connect({ page }) {
  await page.getByRole('button', { name: /Open Network$/ }).click()
  const net = window_(page, 'Network')
  await net.getByLabel('Data repository:').fill(REPO)
  await net.getByLabel('Access token:').fill('fake-token')
  await net.getByRole('button', { name: 'OK', exact: true }).click()
  await page.getByRole('button', { name: 'Saved to GitHub. Open Network' }).waitFor()
}

async function syncNow({ page }) {
  await page.getByRole('button', { name: /Open Network$/ }).click()
  const net = window_(page, 'Network')
  await net.getByRole('button', { name: 'Sync Now' }).click()
  await page.getByRole('button', { name: 'Saved to GitHub. Open Network' }).waitFor()
  await net.getByRole('button', { name: 'Cancel', exact: true }).click()
}

const saved = (github, where, title) =>
  Object.entries(github.files()).some(([path, text]) => path.startsWith(`desktop-95/${where}/`) && text.includes(`"title": "${title}"`))

const journeys = {
  async doctor(github) {
    const d = await device('doctor', github)
    check(await d.page.getByRole('button', { name: 'Start' }).isVisible(), `the desktop loads from ${url}`)
    await d.shot('desktop')
    return [d]
  },
  async 'add-book'(github) {
    const d = await device('add', github)
    await addBook(d, 'Treasure Island')
    await openDesktopIcon(d.page, 'Books')
    await file(d.page, 'Books', 'Treasure Island').waitFor()
    await d.page.reload()
    await openDesktopIcon(d.page, 'Books')
    await file(d.page, 'Books', 'Treasure Island').waitFor()
    await d.shot('after-reload')
    check(true, 'the book is listed in Books and survives a reload')
    return [d]
  },
  async 'delete-restore'(github) {
    const d = await device('delete', github)
    await addBook(d, 'Kidnapped')
    await connect(d)
    await openDesktopIcon(d.page, 'Books')
    await file(d.page, 'Books', 'Kidnapped').click({ button: 'right' })
    await d.page.getByRole('menuitem', { name: 'Delete' }).click()
    await window_(d.page, 'Confirm File Delete').getByRole('button', { name: 'Yes' }).click()
    await file(d.page, 'Books', 'Kidnapped').waitFor({ state: 'detached' })
    await window_(d.page, /^Deleting/).waitFor({ state: 'detached' })
    await syncNow(d)
    check(saved(github, 'Recycle Bin', 'Kidnapped') && !saved(github, 'Books', 'Kidnapped'), 'the deletion reached the repo as a Recycle Bin file')
    await openDesktopIcon(d.page, /Davy Jones' Locker/)
    await file(d.page, "Davy Jones' Locker", 'Kidnapped').click({ button: 'right' })
    await d.shot('in-locker')
    await d.page.getByRole('menuitem', { name: 'Restore' }).click()
    await syncNow(d)
    check(saved(github, 'Books', 'Kidnapped') && !saved(github, 'Recycle Bin', 'Kidnapped'), 'restoring put the book back in the repo')
    await d.shot('restored')
    return [d]
  },
  async sync(github) {
    const a = await device('a', github)
    const b = await device('b', github)
    await connect(a)
    await connect(b)
    await addBook(a, 'Moby Dick')
    await addBook(b, 'Dracula')
    await syncNow(a)
    await syncNow(b)
    await syncNow(a)
    for (const d of [a, b]) {
      await openDesktopIcon(d.page, 'Books')
      await file(d.page, 'Books', 'Moby Dick').waitFor()
      await file(d.page, 'Books', 'Dracula').waitFor()
      await d.shot('both-books')
    }
    check(saved(github, 'Books', 'Moby Dick') && saved(github, 'Books', 'Dracula'), 'both devices and the repo hold both books')
    return [a, b]
  },
}

let failed = false
try {
  const names = process.argv.slice(2)
  if (!names.length || names.some((n) => !journeys[n])) throw new Error(`Name journeys from: ${Object.keys(journeys).join(', ')}`)
  for (const name of names) {
    console.log(`# ${name}`)
    const github = fakeGitHub(REPO)
    const devices = await journeys[name](github)
    for (const d of devices) check(d.errors.length === 0, `no page errors (${d.errors.join('; ') || 'none'})`)
    writeFileSync(join(out, `${name}-repo.json`), JSON.stringify({ commits: github.log, files: github.files() }, null, 2))
  }
} catch (e) {
  failed = true
  console.error(e.message)
  for (const [i, c] of browser.contexts().entries()) await c.pages()[0]?.screenshot({ path: join(out, `failure-${i}.png`) })
} finally {
  await browser.close()
  await server.close()
  console.log(`evidence: ${out}`)
  process.exit(failed ? 1 : 0)
}
