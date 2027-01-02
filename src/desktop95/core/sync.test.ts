import { describe, expect, it } from 'vitest'
import { type Collection, emptyData, merge, parse, parseDraft, serialize } from './data'
import { GitHubError, type Remote, fromBase64, toBase64 } from './github'
import { blobSha } from './library'
import { backupText, readBackup, restore } from './restore'
import { type Book, newBook, newEbook, newVia } from './model'
import { Store } from './sync'

/** In-memory repo that names files and refuses stale commits the way GitHub does. */
class FakeRepo implements Remote {
  files: Record<string, string> = {}
  blobs: Record<string, string> = {}
  head = 0
  commits: string[][] = []
  offline = false
  beforeWrite?: () => void | Promise<void>
  async seed(path: string, text: string) {
    const sha = await blobSha(text)
    this.blobs[sha] = text
    this.files[path] = sha
    this.head++
  }
  text = (path: string) => this.blobs[this.files[path]]
  async snapshot() {
    if (this.offline) throw new GitHubError('Cannot reach GitHub.', 'offline')
    return { head: String(this.head), files: { ...this.files } }
  }
  read = async (sha: string) => this.blobs[sha]
  async commit(head: string | null, changes: Record<string, string | null>) {
    const hook = this.beforeWrite
    this.beforeWrite = undefined
    await hook?.()
    if (head !== String(this.head)) throw new GitHubError('moved', 'conflict')
    for (const [path, text] of Object.entries(changes)) {
      if (text === null) delete this.files[path]
      else await this.seed(path, text)
    }
    this.head++
    this.commits.push(Object.keys(changes).sort())
  }
  isPrivate = async () => true
}
const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const device = async (repo: FakeRepo, storage = memory()) => {
  const s = new Store(storage, () => repo, 1e6, 0)
  await s.link({ repo: 'a/b', token: 't' })
  return s
}
const titles = (s: Store) => s.getSnapshot().data.books.records.map((b) => b.title).sort()
const book = (title: string): Book => ({ ...newBook(), title })
const bookTexts = (repo: FakeRepo) => Object.keys(repo.files).filter((f) => f.startsWith('desktop-95/Books/')).map(repo.text).join('')
const file = (id: string) => `desktop-95/Books/${id}.bk`
const binned = (id: string) => `desktop-95/Recycle Bin/${id}.bk`

it('round-trips text through base64', () => {
  const text = 'Nỗi buồn 雪国 채식 🚢'
  expect(fromBase64(toBase64(text))).toBe(text)
})

it('round-trips a full book', () => {
  const b = book('三体')
  b.ebooks = [newEbook(b)]
  b.vias = [newVia('award'), newVia('social'), newVia('personal')]
  const c = { records: [b], deleted: { x: '2025-01-01T00:00:00.000Z' } }
  expect(parse('books', serialize('books', c))).toEqual(c)
})

it('reads the single alt names of older files and drafts', () => {
  const { altTitles: _t, altAuthors: _a, ...b } = book('雪国')
  const old = { ...b, titleLatin: false, altTitle: 'Snow Country', altTitleLatin: true, altAuthor: '' }
  const want = { altTitles: ['Snow Country'], altAuthors: [] }
  const [read] = parse('books', JSON.stringify({ version: 1, books: [old] })).records
  expect(read).toMatchObject(want)
  expect(read).not.toHaveProperty('titleLatin')
  expect(parseDraft('books', old)).toMatchObject(want)
  expect(parseDraft('books', null)).toBeNull()
})

describe('merge', () => {
  const at = (n: number) => new Date(n).toISOString()
  const rec = (title: string, n: number) => ({ ...book(title), id: 'x', updatedAt: at(n) })
  const col = (records: Book[], deleted = {}): Collection<Book> => ({ records, deleted })
  it('keeps the newest version, whatever the order', () => {
    const a = col([rec('old', 1)]), b = col([rec('new', 2)])
    expect(merge(a, b).records[0].title).toBe('new')
    expect(merge(b, a).records[0].title).toBe('new')
  })
  it('honours a deletion unless the record was edited later', () => {
    const gone = col([], { x: at(5) })
    expect(merge(col([rec('t', 4)]), gone).records).toEqual([])
    expect(merge(col([rec('t', 6)]), gone).records).toHaveLength(1)
  })
})

describe('Store', () => {
  it('keeps one file per book, and commits only what changed', async () => {
    const repo = new FakeRepo()
    const s = await device(repo)
    expect(Object.keys(repo.files).sort()).toEqual(['desktop-95/About.txt', 'desktop-95/PickedUp.txt'])
    const a = { ...book('A'), id: 'a' }, b = { ...book('B'), id: 'b' }
    s.putAll('books', [a, b])
    expect(s.getSnapshot().status.state).toBe('pending')
    await s.sync()
    expect(repo.commits.at(-1)).toEqual([file('a'), file('b')])
    expect(s.getSnapshot().status.state).toBe('saved')
    s.put('books', { ...a, title: 'A2' })
    await s.sync()
    expect(repo.commits.at(-1)).toEqual([file('a')])
    const n = repo.commits.length
    await s.sync()
    await device(repo)
    expect(repo.commits).toHaveLength(n)
  })

  it("copies the main app's catalog once and never writes its files", async () => {
    const repo = new FakeRepo()
    const old = { ...book('old'), id: 'old' }
    const legacy = serialize('books', { records: [old], deleted: {} })
    await repo.seed('books.json', legacy)
    const s = await device(repo)
    expect(titles(s)).toEqual(['old'])
    expect(repo.text(file('old'))).toContain('old')
    await repo.seed('books.json', serialize('books', { records: [old, book('late')], deleted: {} }))
    await s.sync()
    expect(titles(s)).toEqual(['old'])
    s.remove('books', 'old')
    await s.sync()
    expect(titles(await device(repo))).toEqual([])
    expect(repo.commits.flat().every((path) => path.startsWith('desktop-95/'))).toBe(true)
  })

  it('picks up once what the old app added since the copy, and nothing else', async () => {
    const repo = new FakeRepo()
    const kept = { ...book('kept'), id: 'kept' }, gone = { ...book('gone'), id: 'gone' }
    await repo.seed('books.json', serialize('books', { records: [kept, gone], deleted: {} }))
    const s = await device(repo)
    s.remove('books', 'gone')
    s.put('books', { ...kept, title: 'edited here' })
    await s.sync()
    // As a catalog copied before there was a pick up.
    delete repo.files['desktop-95/PickedUp.txt']
    const later = { ...book('later'), id: 'later' }
    const newer = { ...kept, title: 'edited there', updatedAt: new Date(Date.now() + 1e6).toISOString() }
    await repo.seed('books.json', serialize('books', { records: [newer, gone, later], deleted: {} }))
    await s.sync()
    expect(titles(s)).toEqual(['edited here', 'later'])
    expect(repo.text(file('later'))).toContain('later')
    await repo.seed('books.json', serialize('books', { records: [{ ...book('too late'), id: 'z' }], deleted: {} }))
    await s.sync()
    expect(titles(s)).toEqual(['edited here', 'later'])
    expect(repo.commits.flat().every((path) => path.startsWith('desktop-95/'))).toBe(true)
  })

  it('merges when another device saves first', async () => {
    const repo = new FakeRepo()
    const a = await device(repo), b = await device(repo)
    a.put('books', { ...book('A'), id: 'a' })
    b.put('books', { ...book('B'), id: 'b' })
    repo.beforeWrite = () => a.sync()
    await b.sync()
    await a.sync()
    expect(titles(a)).toEqual(['A', 'B'])
    expect(titles(b)).toEqual(['A', 'B'])
  })

  it('moves a deleted book to the Recycle Bin on every device, and puts it back', async () => {
    const repo = new FakeRepo()
    const a = await device(repo)
    a.put('books', { ...book('X'), id: 'x' })
    await a.sync()
    const b = await device(repo)
    a.remove('books', 'x')
    await a.sync()
    expect(repo.files[file('x')]).toBeUndefined()
    expect(repo.text(binned('x'))).toContain('X')
    await b.sync()
    expect(titles(b)).toEqual([])
    b.restore('books', 'x')
    await b.sync()
    expect(repo.files[binned('x')]).toBeUndefined()
    await a.sync()
    expect(titles(a)).toEqual(['X'])
  })

  it('keeps an edit made while a save is in flight', async () => {
    const repo = new FakeRepo()
    const s = await device(repo)
    s.put('books', book('first'))
    repo.beforeWrite = () => s.put('books', book('second'))
    await s.sync()
    expect(titles(s)).toEqual(['first', 'second'])
    await s.sync()
    expect(bookTexts(repo)).toContain('second')
  })

  it.each([file('x'), binned('x'), 'books.json'])('writes nothing when a file cannot be read: %s', async (path) => {
    const repo = new FakeRepo()
    await repo.seed(path, '{ broken')
    const s = await device(repo)
    s.put('books', book('A'))
    await s.sync()
    expect(s.getSnapshot().status.state).toBe('error')
    expect(repo.text(path)).toBe('{ broken')
    expect(repo.commits).toEqual([])
    expect(titles(s)).toEqual(['A'])
  })

  it('leaves files it does not manage alone', async () => {
    const repo = new FakeRepo()
    await repo.seed('desktop-95/notes.txt', 'mine')
    await repo.seed('settings.json', 'theirs')
    const s = await device(repo)
    s.put('books', book('A'))
    await s.sync()
    expect([repo.text('desktop-95/notes.txt'), repo.text('settings.json')]).toEqual(['mine', 'theirs'])
  })

  it('keeps edits offline and across a reload', async () => {
    const repo = new FakeRepo(), storage = memory()
    const s = await device(repo, storage)
    repo.offline = true
    s.put('books', book('A'))
    await s.sync()
    expect(s.getSnapshot().status.state).toBe('offline')
    const reopened = new Store(storage, () => repo, 1e6, 0)
    expect(titles(reopened)).toEqual(['A'])
    repo.offline = false
    await reopened.sync()
    expect(bookTexts(repo)).toContain('"A"')
  })

  it('does not let two tabs overwrite each other', () => {
    const storage = memory()
    const a = new Store(storage), b = new Store(storage)
    a.put('books', book('A'))
    b.put('books', book('B'))
    a.adoptStored()
    expect(titles(a)).toEqual(['A', 'B'])
  })

  it('refuses a public repo and keeps no token', async () => {
    const repo = new FakeRepo(), storage = memory()
    repo.isPrivate = async () => false
    await expect(device(repo, storage)).rejects.toThrow('public')
    expect(new Store(storage).getSnapshot().connection).toBeNull()
  })
  it('marks a refused token until a new one is linked', async () => {
    const repo = new FakeRepo(), storage = memory()
    const s = await device(repo, storage)
    const snapshot = repo.snapshot
    repo.snapshot = async () => { throw new GitHubError('no', 'access') }
    await s.sync()
    expect(s.getSnapshot().status).toMatchObject({ state: 'error', refused: true })
    repo.snapshot = snapshot
    await s.link({ repo: 'a/b', token: 'new' })
    expect(s.getSnapshot().status).toEqual({ state: 'saved', message: '', pulled: true })
  })
  it('starts empty', () => expect(new Store(memory()).getSnapshot().data).toEqual(emptyData()))
})

it('keeps a book restored from a backup through the next sync, on every device', async () => {
  const repo = new FakeRepo()
  const one = await device(repo)
  const sunk = book('Sunk')
  one.put('books', sunk)
  await one.sync()
  const backup = readBackup(backupText(one.getSnapshot().data))
  const two = await device(repo)
  one.remove('books', sunk.id)
  await one.sync()
  await two.sync()
  expect(titles(two)).toEqual([])
  expect(repo.files[binned(sunk.id)]).toBeDefined()

  restore(one, backup)
  await one.sync()
  await two.sync()
  await one.sync()
  expect([titles(one), titles(two)]).toEqual([['Sunk'], ['Sunk']])
  expect(repo.files[file(sunk.id)]).toBeDefined()
  expect(repo.files[binned(sunk.id)]).toBeUndefined()
})
