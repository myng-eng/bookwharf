import { type Data, FILES, type Kind, emptyData, merge, mergeData, parse, serialize, toFiles } from './data'
import { GitHubError, type Remote, github } from './github'
import type { Award, Book } from './model'
import {
  SETTINGS_FILE, type SettingKey, type Settings, mergeSettings, parseSettings, readSettings, serializeSettings, writeSettings,
} from './settings'

export interface Connection {
  repo: string
  token: string
}
export interface Status {
  state: 'local' | 'pending' | 'saving' | 'saved' | 'offline' | 'error'
  message: string
  /** False until this device has read the repo once since the page opened. */
  pulled: boolean
  /** Set when GitHub refuses the token, until a sync succeeds or a new token is linked. */
  refused?: boolean
}
export interface Snapshot {
  data: Data
  status: Status
  connection: Connection | null
}
export type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

export const DATA_KEY = 'bookwharf95:data'
const CONNECTION_KEY = 'bookwharf95:connection'
const SAVE_DELAY = 5000
const MAX_TRIES = 5

const pack = (d: Data) => JSON.stringify({ books: serialize('books', d.books), awards: serialize('awards', d.awards) })
const unpack = (text: string): Data => {
  const raw = JSON.parse(text)
  return { books: parse('books', raw.books), awards: parse('awards', raw.awards) }
}

export class Store {
  private snap: Snapshot
  private listeners = new Set<() => void>()
  private timer: ReturnType<typeof setTimeout> | undefined
  private running: Promise<void> | null = null
  private again = false
  /** Last known remote content per file, keyed by file name and sha, to skip needless downloads. */
  private seen: Record<string, { sha: string; text: string }> = {}

  constructor(
    private storage: Storage,
    private connect: (repo: string, token: string) => Remote = github,
    private delay = SAVE_DELAY,
    private retryWait = 600,
  ) {
    let data = emptyData()
    let status: Status = { state: 'local', message: '', pulled: false }
    const saved = storage.getItem(DATA_KEY)
    if (saved) {
      try {
        data = unpack(saved)
      } catch {
        // Keep the unreadable copy aside instead of losing it at the next write.
        storage.setItem(`${DATA_KEY}:unreadable`, saved)
        status = { state: 'error', message: 'The copy in this browser could not be read. It was set aside.', pulled: false }
      }
    }
    const conn = storage.getItem(CONNECTION_KEY)
    this.snap = { data, status, connection: conn ? (JSON.parse(conn) as Connection) : null }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }
  getSnapshot = () => this.snap

  private set(part: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...part }
    this.listeners.forEach((fn) => fn())
  }
  private setStatus(state: Status['state'], message = '') {
    this.set({ status: { ...this.snap.status, state, message } })
  }

  /** Merges with what another tab may have stored, so tabs never overwrite each other. */
  private persist(data: Data) {
    const stored = this.storage.getItem(DATA_KEY)
    if (stored) {
      try {
        data = mergeData(data, unpack(stored))
      } catch {
        // Unreadable copies were already set aside at start-up.
      }
    }
    this.set({ data })
    try {
      this.storage.setItem(DATA_KEY, pack(data))
      return true
    } catch {
      this.setStatus('error', 'This browser is out of storage. Keep the page open until your changes reach GitHub.')
      return false
    }
  }

  /** Called when another tab has written to storage. */
  adoptStored() {
    this.persist(this.snap.data)
  }

  private change(data: Data) {
    this.schedule(this.persist(data))
  }

  private schedule(stored: boolean) {
    if (!this.snap.connection) return
    if (stored) this.setStatus('pending')
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.sync(), this.delay)
  }

  /** A choice that follows you across devices. */
  setSetting(key: SettingKey, value: unknown) {
    const settings = readSettings(this.storage)
    let stored = true
    try {
      writeSettings(this.storage, { ...settings, [key]: { value, at: this.stamp(settings[key]?.at || undefined) } })
    } catch {
      stored = false // A full browser store only costs the preference, not data.
    }
    this.set({})
    if (stored) this.schedule(true)
  }

  private stamp(before?: string) {
    // Always later than the previous edit, even if another device's clock runs ahead.
    return new Date(Math.max(Date.now(), before ? Date.parse(before) + 1 : 0)).toISOString()
  }
  put<K extends Kind>(kind: K, record: K extends 'books' ? Book : Award) {
    this.putAll(kind, [record])
  }
  /** Several records in one change, so the browser copy is written once. */
  putAll<K extends Kind>(kind: K, added: (K extends 'books' ? Book : Award)[]) {
    const { data } = this.snap
    const current = data[kind].records as (Book | Award)[]
    const before = new Map(current.map((r) => [r.id, r.updatedAt]))
    const next = added.map((r) => ({ ...r, updatedAt: this.stamp(before.get(r.id)) }))
    const ids = new Set(next.map((r) => r.id))
    const records = [...current.filter((r) => !ids.has(r.id)), ...next]
    this.change({ ...data, [kind]: { ...data[kind], records } })
  }
  remove(kind: Kind, id: string) {
    const { data } = this.snap
    const old = (data[kind].records as (Book | Award)[]).find((r) => r.id === id)
    this.change({
      ...data,
      [kind]: {
        records: (data[kind].records as (Book | Award)[]).filter((r) => r.id !== id),
        deleted: { ...data[kind].deleted, [id]: this.stamp(old?.updatedAt) },
      },
    })
  }

  /** Checks access before keeping the token. Throws with a readable reason. */
  async link(connection: Connection) {
    const remote = this.connect(connection.repo, connection.token)
    if (!(await remote.isPrivate())) {
      throw new GitHubError(`${connection.repo} is public, so anyone could read your catalog. Make it private first.`)
    }
    await this.running
    this.seen = {}
    this.storage.setItem(CONNECTION_KEY, JSON.stringify(connection))
    this.set({ connection, status: { state: 'saving', message: '', pulled: false } })
    await this.sync()
  }
  unlink() {
    clearTimeout(this.timer)
    this.storage.removeItem(CONNECTION_KEY)
    this.seen = {}
    this.set({ connection: null, status: { state: 'local', message: '', pulled: false } })
  }

  sync(): Promise<void> {
    if (this.running) {
      this.again = true
      return this.running
    }
    clearTimeout(this.timer)
    this.running = this.run().finally(() => {
      this.running = null
      if (this.again) {
        this.again = false
        void this.sync()
      }
    })
    return this.running
  }

  private async run() {
    const { connection } = this.snap
    if (!connection) return
    const current = () => this.snap.connection === connection
    this.setStatus('saving')
    const remote = this.connect(connection.repo, connection.token)
    try {
      for (let attempt = 1; ; attempt++) {
        try {
          await this.exchange(remote, current)
          break
        } catch (e) {
          if (!(e instanceof GitHubError && e.kind === 'conflict') || attempt === MAX_TRIES) throw e
          await new Promise((r) => setTimeout(r, this.retryWait * attempt))
        }
      }
      if (!current()) return
      const clean = this.changed().length === 0 && !this.settingsChanged()
      this.set({ status: { state: clean ? 'saved' : 'pending', message: '', pulled: true } })
      if (!clean) this.again = true
    } catch (e) {
      if (!current()) return
      const kind = e instanceof GitHubError ? e.kind : 'other'
      if (kind === 'access') this.set({ status: { ...this.snap.status, refused: true } })
      this.setStatus(kind === 'offline' ? 'offline' : 'error', (e as Error).message)
    }
  }

  /** Files whose content differs from what the repo was last seen to hold. */
  private changed() {
    return toFiles(this.snap.data).filter(({ name, text, empty }) =>
      this.seen[name] ? this.seen[name].text !== text : !empty)
  }

  private async exchange(remote: Remote, current: () => boolean) {
    const shas = await remote.list()
    // Read and check every file before writing any, so a broken file stops the whole save.
    for (const { name, kind } of FILES) {
      const sha = shas[name]
      if (!sha) {
        delete this.seen[name]
        continue
      }
      const text = this.seen[name]?.sha === sha ? this.seen[name].text : await remote.read(sha)
      const incoming = parse(kind, text, name)
      if (!current()) return
      this.seen[name] = { sha, text }
      const { data } = this.snap
      this.persist({ ...data, [kind]: merge<Book | Award>(data[kind], incoming) })
    }
    for (const { name, kind, text } of this.changed()) {
      if (!current()) return
      const sha = await remote.write(name, text, this.seen[name]?.sha, `Update ${kind}`)
      if (!current()) return
      this.seen[name] = { sha, text }
    }
    await this.exchangeSettings(remote, shas[SETTINGS_FILE], current)
  }

  private settingsChanged() {
    const seen = this.seen[SETTINGS_FILE]
    const local = readSettings(this.storage)
    if (!seen) return Object.keys(local).length > 0
    const remote = parseSettings(seen.text)
    return !!remote && serializeSettings(mergeSettings(remote, local)) !== seen.text
  }

  private async exchangeSettings(remote: Remote, sha: string | undefined, current: () => boolean) {
    if (!sha) delete this.seen[SETTINGS_FILE]
    else {
      const text = this.seen[SETTINGS_FILE]?.sha === sha ? this.seen[SETTINGS_FILE].text : await remote.read(sha)
      if (!current()) return
      this.seen[SETTINGS_FILE] = { sha, text }
    }
    const seen = this.seen[SETTINGS_FILE]
    const theirs: Settings | null = seen ? parseSettings(seen.text) : {}
    // A file that cannot be read is left alone, and does not stop the books from saving.
    if (!theirs) return
    const merged = mergeSettings(readSettings(this.storage), theirs)
    if (!Object.keys(merged).length) return
    writeSettings(this.storage, merged)
    this.set({})
    const text = serializeSettings(merged)
    if (seen?.text === text) return
    const next = await remote.write(SETTINGS_FILE, text, seen?.sha, 'Update settings')
    if (current()) this.seen[SETTINGS_FILE] = { sha: next, text }
  }
}
