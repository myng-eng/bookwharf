import { describe, expect, it } from 'vitest'
import { type Collection, bookFile, emptyData, merge, parse, parseDraft, serialize } from './data'
import { GitHubError, type Remote, fromBase64, toBase64 } from './github'
import { type Book, newBook, newEbook, newVia } from './model'
import { Store } from './sync'

/** In-memory repo that enforces shas the way GitHub does. */
class FakeRepo implements Remote {
  files: Record<string, string> = {}
  blobs: Record<string, string> = {}
  writes = 0
  offline = false
  beforeWrite?: () => void | Promise<void>
  seed(path: string, text: string) {
    const sha = `s${Object.keys(this.blobs).length}`
    this.blobs[sha] = text
    this.files[path] = sha
    return sha
  }
  text = (path: string) => this.blobs[this.files[path]]
  async list() {
    if (this.offline) throw new GitHubError('Cannot reach GitHub.', 'offline')
    return { ...this.files }
  }
  read = async (sha: string) => this.blobs[sha]
  async write(path: string, text: string, sha: string | undefined) {
    const hook = this.beforeWrite
    this.beforeWrite = undefined
    await hook?.()
    if (this.files[path] !== sha) throw new GitHubError('moved', 'conflict')
    this.writes++
    return this.seed(path, text)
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
const bookTexts = (repo: FakeRepo) => Object.keys(repo.files).filter((f) => f.startsWith('books-')).map(repo.text).join('')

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
  it('seeds an empty repo and commits a new book once', async () => {
    const repo = new FakeRepo()
    const s = await device(repo)
    expect(Object.keys(repo.files).sort()).toEqual(['awards.json'])
    s.put('books', book('雪国'))
    expect(s.getSnapshot().status.state).toBe('pending')
    await s.sync()
    expect(bookTexts(repo)).toContain('雪国')
    expect(s.getSnapshot().status.state).toBe('saved')
    const n = repo.writes
    await s.sync()
    expect(repo.writes).toBe(n)
  })

  it('uploads only the file of the book that changed', async () => {
    const repo = new FakeRepo()
    const s = await device(repo)
    const a = { ...book('A'), id: 'a' }, b = { ...book('B'), id: 'b' }
    s.putAll('books', [a, b])
    await s.sync()
    const before = { ...repo.files }, n = repo.writes
    s.put('books', { ...a, title: 'A2' })
    await s.sync()
    expect(repo.writes).toBe(n + 1)
    expect(repo.files[bookFile('b')]).toBe(before[bookFile('b')])
    expect(repo.text(bookFile('a'))).toContain('A2')
  })

  it('moves a single books.json into the split files, and keeps reading it', async () => {
    const repo = new FakeRepo()
    const old = book('old')
    const legacy = serialize('books', { records: [old], deleted: {} })
    repo.seed('books.json', legacy)
    const s = await device(repo)
    expect(repo.text(bookFile(old.id))).toContain('old')
    expect(repo.text('books.json')).toBe(legacy)
    const late = book('late')
    repo.seed('books.json', serialize('books', { records: [old, late], deleted: {} }))
    await s.sync()
    expect(repo.text(bookFile(late.id))).toContain('late')
    s.remove('books', old.id)
    await s.sync()
    expect(titles(await device(repo))).toEqual(['late'])
  })

  // Ids "a" and "q" share a book file; "a" and "b" do not.
  it.each(['q', 'b'])('merges when another device saves first (second id "%s")', async (id) => {
    const repo = new FakeRepo()
    const a = await device(repo), b = await device(repo)
    a.put('books', { ...book('A'), id: 'a' })
    b.put('books', { ...book('B'), id })
    repo.beforeWrite = () => a.sync()
    await b.sync()
    await a.sync()
    await b.sync()
    expect(titles(a)).toEqual(['A', 'B'])
    expect(titles(b)).toEqual(['A', 'B'])
  })

  it('carries deletions to the other device', async () => {
    const repo = new FakeRepo()
    const a = await device(repo)
    const x = book('X')
    a.put('books', x)
    await a.sync()
    const b = await device(repo)
    expect(titles(b)).toEqual(['X'])
    a.remove('books', x.id)
    await a.sync()
    await b.sync()
    expect(titles(b)).toEqual([])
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

  it.each(['{ broken', '{"version":1}', '{"version":2,"books":[]}', '{"version":1,"books":[{"id":"x"}]}'])(
    'never overwrites a malformed file: %s',
    async (bad) => {
      const repo = new FakeRepo()
      repo.seed('books.json', bad)
      const s = await device(repo)
      s.put('books', book('A'))
      await s.sync()
      expect(s.getSnapshot().status.state).toBe('error')
      expect(repo.text('books.json')).toBe(bad)
      expect(repo.writes).toBe(0)
      expect(titles(s)).toEqual(['A'])
    },
  )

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
    const list = repo.list
    repo.list = async () => { throw new GitHubError('no', 'access') }
    await s.sync()
    expect(s.getSnapshot().status).toMatchObject({ state: 'error', refused: true })
    repo.list = list
    await s.link({ repo: 'a/b', token: 'new' })
    expect(s.getSnapshot().status).toEqual({ state: 'saved', message: '', pulled: true })
  })
  it('starts empty',() => expect(new Store(memory()).getSnapshot().data).toEqual(emptyData()))
})

describe('synced settings', () => {
  const pref = (storage: ReturnType<typeof memory>, key: string) => JSON.parse(storage.getItem(`bookwharf95:pref:${key}`) ?? 'null')

  it('uploads this device\'s choices to a repo that has none, then carries them to another', async () => {
    const repo = new FakeRepo(), first = memory(), second = memory()
    first.setItem('bookwharf95:pref:theme', '"dark"')
    await device(repo, first)
    expect(repo.text('settings.json')).toContain('dark')
    second.setItem('bookwharf95:pref:theme', '"light"')
    await device(repo, second)
    expect(pref(second, 'theme')).toBe('dark')
  })

  it('lets the latest change win, one setting at a time', async () => {
    const repo = new FakeRepo(), first = memory(), second = memory()
    const a = await device(repo, first), b = await device(repo, second)
    a.setSetting('theme', 'dark')
    b.setSetting('autoTranslate', true)
    await a.sync()
    await b.sync()
    await a.sync()
    for (const s of [first, second]) expect([pref(s, 'theme'), pref(s, 'autoTranslate')]).toEqual(['dark', true])
    b.setSetting('theme', 'light')
    await b.sync()
    await a.sync()
    expect(pref(first, 'theme')).toBe('light')
    const n = repo.writes
    await a.sync()
    expect(repo.writes).toBe(n)
  })

  it('leaves an unreadable file alone and still saves books', async () => {
    const repo = new FakeRepo()
    repo.seed('settings.json', '{ broken')
    const s = await device(repo)
    s.setSetting('theme', 'dark')
    s.put('books', { ...book('A'), id: 'a' })
    await s.sync()
    expect(repo.text('settings.json')).toBe('{ broken')
    expect(repo.text(bookFile('a'))).toContain('A')
    expect(s.getSnapshot().status.state).toBe('saved')
  })
})
