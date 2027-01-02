// Bounded exhaustive check of the real Store (src/desktop95/core/sync.ts): two devices, one repo, every order
// of their edits, sync starts and GitHub requests. Stateless search: each schedule is replayed from the start.
import { afterAll, describe, expect, test, vi } from 'vitest'
import { fromDisk, managed } from '../../../src/desktop95/core/library'
import { mergeData, emptyData } from '../../../src/desktop95/core/data'
import { GitHubError, type Remote, github } from '../../../src/desktop95/core/github'
import { blobSha } from '../../../src/desktop95/core/library'
import { type Book, newBook } from '../../../src/desktop95/core/model'
import { type Storage, Store } from '../../../src/desktop95/core/sync'

let clock = Date.parse('2027-01-01T00:00:00Z')
let skew = 0
vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1000) + skew)
afterAll(() => vi.restoreAllMocks())

class Repo {
  head = 0
  files: Record<string, string> = {}
  blobs = new Map<string, string>()
  /** Commits that took a book back in time, or dropped it: a save overwritten. */
  overwritten: string[] = []
  /** The time of the latest change the repo holds for each book. */
  stamps() {
    const { records, deleted } = this.data().books
    return new Map([...Object.entries(deleted), ...records.map((r) => [r.id, r.updatedAt] as const)])
  }
  async apply(changes: Record<string, string | null>) {
    const before = this.stamps()
    const next = { ...this.files }
    for (const [path, text] of Object.entries(changes)) {
      if (text === null) delete next[path]
      else next[path] = text
    }
    for (const text of Object.values(next)) this.blobs.set(await blobSha(text), text)
    this.files = next
    this.head++
    const after = this.stamps()
    for (const [id, at] of before) if (!(after.get(id)! >= at)) this.overwritten.push(`commit ${this.head} overwrote a newer save of ${id}`)
  }
  async listing() {
    return Object.fromEntries(await Promise.all(Object.entries(this.files).map(async ([p, t]) => [p, await blobSha(t)] as const)))
  }
  /** What a device with nothing of its own would end up holding. */
  data() {
    return Object.entries(this.files).filter(([p]) => managed(p)).reduce((d, [p, t]) => mergeData(d, fromDisk(p, t).data), emptyData())
  }
}

const memory = (): Storage => {
  const m = new Map<string, string>()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

/** `heard` is every input the store has had, in order. It decides everything the store will do next. */
interface Device { store: Store; waiting: (() => Promise<void>)[]; gated: boolean; heard: string[] }

/** Each request holds until the search releases it. The request itself then happens in one step, as on GitHub. */
function device(repo: Repo): Device {
  const d = { waiting: [], gated: false, heard: [] } as unknown as Device
  const gate = <T>(act: () => Promise<T>) => !d.gated ? act() : new Promise<T>((ok, fail) => {
    d.waiting.push(() => act().then(
      (value) => { d.heard.push(JSON.stringify(value) ?? 'done'); ok(value) },
      (e) => { d.heard.push(String(e)); fail(e) },
    ))
  })
  const remote: Remote = {
    isPrivate: async () => true,
    snapshot: () => gate(async () => ({ head: String(repo.head), files: await repo.listing() })),
    read: (sha) => gate(async () => repo.blobs.get(sha)!),
    commit: (head, changes) => gate(async () => {
      if (head !== String(repo.head)) throw new GitHubError('The file changed on GitHub.', 'conflict')
      await repo.apply(changes)
    }),
  }
  d.store = new Store(memory(), () => remote, 1e9, 0)
  return d
}

const running = (d: Device) => (d.store as unknown as { running: Promise<void> | null }).running
/** Waits until every device is either idle or holding a request. */
async function settle(devices: Device[]) {
  for (let i = 0; devices.some((d) => running(d) && !d.waiting.length); i++) {
    if (i > 2000) throw new Error('a sync neither finished nor asked for anything')
    await new Promise((r) => setTimeout(r))
  }
}

type Op = { on: 0 | 1; do: 'edit' | 'delete' | 'restore' | 'add'; id: string }
interface Scenario { name: string; seed: string[]; ops: Op[]; syncs: [number, number]; skew?: number }

const book = (id: string, notes: string): Book => ({ ...newBook(), id, title: id, notes, createdAt: '2026-01-01T00:00:00.000Z' })

/** The newest thing a user asked for, per book. It is what every copy must end up with. It is taken from the
 * action, not from what the store did with it: only the time comes from the store. */
type Latest = Map<string, { at: string; gone: boolean; notes: string }>

/** Returns what is wrong if the device does not show the action straight away. */
function apply(op: Op, d: Device, latest: Latest, n: number): string | null {
  const had = () => d.store.getSnapshot().data.books
  const find = () => had().records.find((b) => b.id === op.id)
  const binned = had().bin?.[op.id]
  // Nothing to restore once the other device's newer edit has arrived.
  if (op.do === 'restore' && !binned) return null
  const notes = op.do === 'restore' ? binned!.notes : `${op.do} ${n} by device ${op.on}`
  if (op.do === 'delete') d.store.remove('books', op.id)
  else if (op.do === 'restore') d.store.restore('books', op.id)
  else d.store.put('books', { ...(find() ?? book(op.id, '')), notes })
  const record = find()
  d.heard.push(JSON.stringify([op, record, had().deleted[op.id]]))
  const gone = op.do === 'delete'
  if (gone ? record : record?.notes !== notes) return `device ${op.on}: ${op.do} of ${op.id} did not take effect`
  const at = gone ? had().deleted[op.id] : record!.updatedAt
  const was = latest.get(op.id)
  if (!was || at > was.at) latest.set(op.id, { at, gone, notes: gone ? '' : notes })
  return null
}

/** Runs one schedule. `choices` picks a step at each point; past its end the first step is taken.
 * It stops early, as `repeat`, on reaching a state that `visited` already holds. */
async function run(s: Scenario, choices: number[], visited: Set<string>) {
  clock = Date.parse('2027-01-01T00:00:00Z')
  skew = 0
  const repo = new Repo()
  await repo.apply({ 'desktop-95/About.txt': 'about\n', 'desktop-95/PickedUp.txt': 'picked\n' })
  const devices = [device(repo), device(repo)]
  const latest: Latest = new Map()
  for (const d of devices) await d.store.link({ repo: 'o/r', token: 't' })
  for (const id of s.seed) {
    devices[0].store.put('books', book(id, 'seed'))
    latest.set(id, { at: devices[0].store.getSnapshot().data.books.records.find((b) => b.id === id)!.updatedAt, gone: false, notes: 'seed' })
  }
  for (const d of [...devices, devices[0]]) await d.store.sync()
  devices.forEach((d) => (d.gated = true))

  const left: Op[][] = [s.ops.filter((o) => o.on === 0), s.ops.filter((o) => o.on === 1)]
  const syncs = [...s.syncs]
  const trace: string[] = []
  const widths: number[] = []
  let n = 0
  const problems: string[] = []
  for (;;) {
    const steps: [string, () => Promise<void> | void][] = []
    devices.forEach((d, i) => {
      if (left[i].length) steps.push([`device ${i}: ${left[i][0].do} ${left[i][0].id}`, () => {
        skew = i === 1 ? (s.skew ?? 0) : 0
        const wrong = apply(left[i].shift()!, d, latest, ++n)
        if (wrong) problems.push(wrong)
        skew = 0
      }])
      if (syncs[i] && !running(d)) steps.push([`device ${i}: start sync`, () => { syncs[i]--; d.heard.push('sync'); void d.store.sync() }])
      if (d.waiting.length) steps.push([`device ${i}: GitHub answers`, () => d.waiting.shift()!()])
    })
    if (!steps.length) break
    // Everything that decides the future. A state seen before has had all its next steps searched already.
    if (widths.length >= choices.length) {
      const key = JSON.stringify([devices.map((d) => d.heard), repo.files, repo.head, [...latest], left, syncs])
      if (visited.has(key)) {
        devices.forEach((d) => d.store.unlink())
        return { widths, trace, problems: [], repeat: true }
      }
      visited.add(key)
    }
    const pick = choices[widths.length] ?? 0
    widths.push(steps.length)
    trace.push(steps[pick][0])
    await steps[pick][1]()
    await settle(devices)
  }

  // Both come back online later and sync until nothing moves.
  devices.forEach((d) => (d.gated = false))
  for (const d of [...devices, devices[0], devices[1]]) await d.store.sync()

  const views = [...devices.map((d, i) => [`device ${i}`, d.store.getSnapshot().data] as const), ['the repo', repo.data()] as const]
  for (const [who, data] of views) {
    for (const [id, want] of latest) {
      const got = data.books.records.find((b) => b.id === id)
      if (want.gone && got) problems.push(`${who}: ${id} was deleted but is back`)
      if (!want.gone && !got) problems.push(`${who}: ${id} is lost`)
      if (!want.gone && got && got.notes !== want.notes) problems.push(`${who}: ${id} holds "${got.notes}", not "${want.notes}"`)
    }
  }
  problems.push(...repo.overwritten)
  devices.forEach((d) => d.store.unlink())
  return { widths, trace, problems, repeat: false }
}

async function explore(s: Scenario) {
  let choices: number[] = []
  const visited = new Set<string>()
  let complete = 0
  for (;;) {
    const { widths, trace, problems, repeat } = await run(s, choices, visited)
    if (problems.length) return { complete, states: visited.size, failure: { steps: trace, problems } }
    if (!repeat) complete++
    const taken = widths.map((_, i) => choices[i] ?? 0)
    let i = widths.length - 1
    while (i >= 0 && taken[i] === widths[i] - 1) i--
    if (i < 0) return { complete, states: visited.size, failure: null }
    choices = [...taken.slice(0, i), taken[i] + 1]
  }
}

const scenarios: Scenario[] = [
  { name: 'both edit one book', seed: ['a'], ops: [{ on: 0, do: 'edit', id: 'a' }, { on: 1, do: 'edit', id: 'a' }], syncs: [1, 1] },
  { name: 'delete against edit', seed: ['a'], ops: [{ on: 0, do: 'delete', id: 'a' }, { on: 1, do: 'edit', id: 'a' }], syncs: [1, 1] },
  { name: 'delete against a stale device', seed: ['a', 'b'], ops: [{ on: 0, do: 'delete', id: 'a' }, { on: 1, do: 'edit', id: 'b' }], syncs: [1, 1] },
  { name: 'both add a book', seed: [], ops: [{ on: 0, do: 'add', id: 'a' }, { on: 1, do: 'add', id: 'b' }], syncs: [1, 1] },
  { name: 'delete then restore against edit', seed: ['a'], ops: [{ on: 0, do: 'delete', id: 'a' }, { on: 0, do: 'restore', id: 'a' }, { on: 1, do: 'edit', id: 'a' }], syncs: [1, 1] },
  { name: 'delete against edit, second clock an hour ahead', seed: ['a'], ops: [{ on: 1, do: 'edit', id: 'a' }, { on: 0, do: 'delete', id: 'a' }], syncs: [1, 1], skew: 3_600_000 },
]

describe('no change is lost and no deletion comes back', () => {
  test.each(scenarios)('$name', async (s) => {
    const { complete, states, failure } = await explore(s)
    process.stdout.write(`${s.name}: ${states} states, ${complete} full schedules\n`)
    expect(failure).toBeNull()
  })
})

// The search above stands in its own repo for GitHub, so the one thing it assumes of the real client is checked here.
test('a save is refused by GitHub unless it follows the latest commit', async () => {
  const sent: { url: string; method?: string; body?: string }[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    sent.push({ url, method: init.method, body: init.body as string })
    return new Response(JSON.stringify({ sha: 'new', tree: { sha: 't' }, default_branch: 'main' }))
  })
  await github('o/r', 't').commit('old', { 'desktop-95/x': 'y' }, 'm')
  vi.unstubAllGlobals()
  expect(JSON.parse(sent.find((r) => r.url.endsWith('/git/commits') && r.method === 'POST')!.body!).parents).toEqual(['old'])
  expect(JSON.parse(sent.find((r) => r.method === 'PATCH')!.body!)).toEqual({ sha: 'new', force: false })
})
