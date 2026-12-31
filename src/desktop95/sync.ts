import { type Data, FILES, type Kind, emptyData, merge, mergeData, parse, serialize } from './data'
import { GitHubError, type Remote, github } from './github'
import { ABOUT, MARK, PICKED, PICKED_NOTE, ROOT, blobSha, fromDisk, managed, toDisk } from './library'
import type { Award, Book } from './model'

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

const binText = <K extends Kind>(kind: K, c: Data[K]) => serialize(kind, { records: Object.values(c.bin ?? {}), deleted: {} } as never)
const pack = (d: Data) => JSON.stringify({
  books: serialize('books', d.books), awards: serialize('awards', d.awards),
  bin: { books: binText('books', d.books), awards: binText('awards', d.awards) },
})
const unpack = (text: string): Data => {
  const raw = JSON.parse(text)
  const load = <K extends Kind>(kind: K): Data[K] => {
    const c = parse(kind, raw[kind])
    const bin = raw.bin ? parse(kind, raw.bin[kind]).records : []
    return { ...c, bin: Object.fromEntries(bin.map((r) => [r.id, r])) }
  }
  return { books: load('books'), awards: load('awards') }
}

export class Store {
  private snap: Snapshot
  private listeners = new Set<() => void>()
  private timer: ReturnType<typeof setTimeout> | undefined
  private running: Promise<void> | null = null
  private again = false
  /** What each of the desktop's files held when the repo was last read or written. */
  private seen: Record<string, string> = {}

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
    // A record put back from the Recycle Bin must be newer than its deletion.
    const next = added.map((r) => ({ ...r, updatedAt: this.stamp(before.get(r.id) ?? data[kind].deleted[r.id]) }))
    const ids = new Set(next.map((r) => r.id))
    const records = [...current.filter((r) => !ids.has(r.id)), ...next]
    const bin = Object.fromEntries(Object.entries(data[kind].bin ?? {}).filter(([id]) => !ids.has(id)))
    this.change({ ...data, [kind]: { ...data[kind], records, bin } })
  }
  /** Moves a record to the Recycle Bin. */
  remove(kind: Kind, id: string) {
    const { data } = this.snap
    const old = (data[kind].records as (Book | Award)[]).find((r) => r.id === id)
    this.change({
      ...data,
      [kind]: {
        records: (data[kind].records as (Book | Award)[]).filter((r) => r.id !== id),
        deleted: { ...data[kind].deleted, [id]: this.stamp(old?.updatedAt) },
        bin: { ...data[kind].bin, ...(old && { [id]: old }) },
      },
    })
  }
  /** Several to the Recycle Bin in one change. */
  removeAll(kind: Kind, ids: string[]) {
    const { data } = this.snap
    const records = data[kind].records as (Book | Award)[]
    const gone = new Set(ids)
    const old = records.filter((r) => gone.has(r.id))
    if (!old.length) return
    this.change({
      ...data,
      [kind]: {
        records: records.filter((r) => !gone.has(r.id)),
        deleted: { ...data[kind].deleted, ...Object.fromEntries(old.map((r) => [r.id, this.stamp(r.updatedAt)])) },
        bin: { ...data[kind].bin, ...Object.fromEntries(old.map((r) => [r.id, r])) },
      },
    })
  }
  restore(kind: Kind, id: string) {
    const record = this.snap.data[kind].bin?.[id]
    if (record) this.put(kind, record as Book)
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
      const clean = Object.entries(toDisk(this.snap.data)).every(([path, text]) => this.seen[path] === text)
      this.set({ status: { state: clean ? 'saved' : 'pending', message: '', pulled: true } })
      if (!clean) this.again = true
    } catch (e) {
      if (!current()) return
      const kind = e instanceof GitHubError ? e.kind : 'other'
      if (kind === 'access') this.set({ status: { ...this.snap.status, refused: true } })
      this.setStatus(kind === 'offline' ? 'offline' : 'error', (e as Error).message)
    }
  }

  /** The old app's files, merged as it would merge them, so what it deleted stays out. */
  private async oldCatalog(remote: Remote, files: Record<string, string>) {
    let data = emptyData()
    for (const { name, kind } of FILES) {
      if (!files[name]) continue
      const incoming = parse(kind, await remote.read(files[name]), name)
      data = { ...data, [kind]: merge<Book | Award>(data[kind], incoming) }
    }
    return data
  }

  private async exchange(remote: Remote, current: () => boolean) {
    const { head, files } = await remote.snapshot()
    const take = <K extends Kind>(kind: K, incoming: Data[K]) => {
      const { data } = this.snap
      this.persist({ ...data, [kind]: merge<Book | Award>(data[kind], incoming) })
    }
    // The first time only, the old app's catalog is copied. Its files are never written.
    const fresh = !files[MARK]
    if (fresh) {
      const old = await this.oldCatalog(remote, files)
      if (!current()) return
      take('books', old.books)
      take('awards', old.awards)
    }
    // Read and check every file that differs before writing any, so a broken file stops the whole save.
    const mine = toDisk(this.snap.data)
    const theirs: Record<string, string> = {}
    for (const [path, sha] of Object.entries(files)) {
      if (!managed(path)) continue
      if (mine[path] !== undefined && (await blobSha(mine[path])) === sha) {
        theirs[path] = mine[path]
        continue
      }
      theirs[path] = await remote.read(sha)
      const { kind, data } = fromDisk(path, theirs[path])
      if (!current()) return
      take(kind, data[kind])
    }
    // Once more when this version takes over: what the old app added since. Only new records, so
    // nothing edited or deleted here is undone. It waits until this disk has been read, to know what is new.
    const pickUp = !files[PICKED]
    if (pickUp && !fresh) {
      const old = await this.oldCatalog(remote, files)
      if (!current()) return
      const added = <K extends Kind>(kind: K) => {
        const { records, deleted } = this.snap.data[kind]
        const have = new Set([...records.map((r) => r.id), ...Object.keys(deleted)])
        return { records: (old[kind].records as (Book | Award)[]).filter((r) => !have.has(r.id)), deleted: {} } as unknown as Data[K]
      }
      take('books', added('books'))
      take('awards', added('awards'))
    }
    const wanted = toDisk(this.snap.data)
    const changes: Record<string, string | null> = { ...(fresh && { [MARK]: ABOUT }), ...(pickUp && { [PICKED]: PICKED_NOTE }) }
    for (const [path, text] of Object.entries(wanted)) if (theirs[path] !== text) changes[path] = text
    for (const path of Object.keys(theirs)) if (!(path in wanted)) changes[path] = null
    if (!current()) return
    if (Object.keys(changes).length) {
      if (Object.keys(changes).some((path) => !path.startsWith(`${ROOT}/`))) throw new Error('Refused to write outside the desktop folder.')
      await remote.commit(head, changes, fresh ? 'Start the desktop-95 files' : 'Update desktop-95 files')
    }
    if (current()) this.seen = wanted
  }
}
