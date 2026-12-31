import type { Award, Book, Ebook, Named, Stamped, Titled, Via } from './model'

/** One JSON file: its records, plus the ids that were deleted and when. */
export interface Collection<T extends Stamped> {
  records: T[]
  deleted: Record<string, string>
}
export interface Data {
  books: Collection<Book>
  awards: Collection<Award>
}
export type Kind = keyof Data

/** Books are spread over several files, so a save uploads only the ones that changed. */
const SHARDS = 16
export const bookFile = (id: string) => {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0
  return `books-${(hash % SHARDS).toString(16)}.json`
}
/** Every file read from the repo. */
export const FILES: { name: string; kind: Kind }[] = [
  { name: 'awards.json', kind: 'awards' },
  // The single file used before the split. Read, never written, so older copies of the app lose nothing.
  { name: 'books.json', kind: 'books' },
  ...Array.from({ length: SHARDS }, (_, i) => ({ name: `books-${i.toString(16)}.json`, kind: 'books' as const })),
]
export const emptyData = (): Data => ({
  books: { records: [], deleted: {} },
  awards: { records: [], deleted: {} },
})

const VERSION = 1

type Raw = Record<string, unknown>
const obj = (v: unknown, where: string): Raw => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`${where} is not an object`)
  return v as Raw
}
const list = (v: unknown, where: string): unknown[] => {
  if (v === undefined) return []
  if (!Array.isArray(v)) throw new Error(`${where} is not a list`)
  return v
}
const str = (r: Raw, key: string): string => {
  const v = r[key]
  if (v === undefined || v === null) return ''
  if (typeof v !== 'string') throw new Error(`"${key}" is not text`)
  return v
}
const need = (r: Raw, key: string): string => {
  const v = str(r, key)
  if (!v) throw new Error(`"${key}" is missing`)
  return v
}
const date = (r: Raw, key: string): string => {
  const v = need(r, key)
  if (Number.isNaN(Date.parse(v))) throw new Error(`"${key}" is not a date`)
  return new Date(v).toISOString()
}
const flag = (r: Raw, key: string): boolean => {
  const v = r[key]
  if (typeof v !== 'boolean') throw new Error(`"${key}" is not true or false`)
  return v
}
/** A list of alternative names. Files written before there could be several hold one text under `old`. */
const alts = (r: Raw, key: string, old: string): string[] => {
  if (r[key] === undefined) return [str(r, old)].filter(Boolean)
  return list(r[key], `"${key}"`).map((v) => {
    if (typeof v !== 'string') throw new Error(`"${key}" holds something that is not text`)
    return v
  })
}
const oneOf = <T extends string>(r: Raw, key: string, allowed: readonly T[]): T => {
  const v = str(r, key) as T
  if (!allowed.includes(v)) throw new Error(`"${key}" has the unknown value "${v}"`)
  return v
}

const titled = (r: Raw): Titled => ({
  title: str(r, 'title'), altTitles: alts(r, 'altTitles', 'altTitle'),
})
const named = (r: Raw): Named => ({
  ...titled(r),
  author: str(r, 'author'), altAuthors: alts(r, 'altAuthors', 'altAuthor'),
  language: str(r, 'language'),
})
const stamps = (r: Raw) => ({ createdAt: date(r, 'createdAt'), updatedAt: date(r, 'updatedAt') })

function via(v: unknown): Via {
  const r = obj(v, 'via')
  const id = need(r, 'id')
  const type = oneOf(r, 'type', ['award', 'social', 'personal'])
  if (type === 'award') {
    return {
      id, type, awardId: str(r, 'awardId'), year: str(r, 'year'), subPrize: str(r, 'subPrize'),
      result: oneOf(r, 'result', ['', 'winner', 'shortlisted', 'longlisted']),
    }
  }
  if (type === 'social') return { id, type, source: str(r, 'source'), link: str(r, 'link') }
  return { id, type, note: str(r, 'note') }
}
function ebook(v: unknown): Ebook {
  const r = obj(v, 'ebook')
  return {
    id: need(r, 'id'), ...named(r),
    status: oneOf(r, 'status', ['unavailable', 'published', 'sailed']), link: str(r, 'link'),
  }
}
const parsers: { [K in Kind]: (r: Raw) => Data[K]['records'][number] } = {
  books: (r) => ({
    id: need(r, 'id'), ...named(r), noEbook: flag(r, 'noEbook'),
    vias: list(r.vias, 'vias').map(via), ebooks: list(r.ebooks, 'ebooks').map(ebook),
    notes: str(r, 'notes'), ...(str(r, 'cover') && { cover: str(r, 'cover') }),
    ...(str(r, 'description') && { description: str(r, 'description') }),
    ...(str(r, 'altDescription') && { altDescription: str(r, 'altDescription') }), ...stamps(r),
  }),
  awards: (r) => ({
    id: need(r, 'id'), ...titled(r), language: str(r, 'language'),
    subPrizes: list(r.subPrizes, 'subPrizes').map(String),
    description: str(r, 'description'), link: str(r, 'link'), ...stamps(r),
  }),
}

/** Throws on anything unexpected. The caller must then leave the file alone. */
export function parse<K extends Kind>(kind: K, text: string, name = `${kind}.json`): Data[K] {
  let root: Raw
  try {
    root = obj(JSON.parse(text), 'file')
  } catch (e) {
    throw new Error(`${name} is not valid JSON (${(e as Error).message})`)
  }
  if (root.version !== VERSION) throw new Error(`${name} has an unsupported version`)
  if (!Array.isArray(root[kind])) throw new Error(`${name} has no "${kind}" list`)
  const records = (root[kind] as unknown[]).map((v, i) => {
    try {
      return parsers[kind](obj(v, 'record'))
    } catch (e) {
      throw new Error(`${name}, record ${i + 1}: ${(e as Error).message}`)
    }
  })
  const rawDeleted = root.deleted === undefined ? {} : obj(root.deleted, 'deleted')
  const deleted = Object.fromEntries(Object.keys(rawDeleted).map((id) => [id, date(rawDeleted, id)]))
  return { records, deleted } as unknown as Data[K]
}

/** A draft kept in the browser, brought up to the current shape. Null if there is none or it cannot be read. */
export function parseDraft<K extends Kind>(kind: K, value: unknown): Data[K]['records'][number] | null {
  try {
    return parsers[kind](obj(value, 'draft')) as Data[K]['records'][number]
  } catch {
    return null
  }
}

/** Stable order and layout, so equal data always gives equal text and small git diffs. */
export function serialize<K extends Kind>(kind: K, c: Data[K]): string {
  const records = [...(c.records as Stamped[])]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .map((r) => parsers[kind](r as unknown as Raw))
  const deleted = Object.fromEntries(Object.entries(c.deleted).sort(([a], [b]) => a.localeCompare(b)))
  return JSON.stringify({ version: VERSION, [kind]: records, deleted }, null, 2) + '\n'
}

/** The text of each file the data belongs in, and whether that file has anything to hold. */
export function toFiles(data: Data): { name: string; kind: Kind; text: string; empty: boolean }[] {
  return FILES.filter((f) => f.name !== 'books.json').map(({ name, kind }) => {
    if (kind === 'awards') return { name, kind, text: serialize('awards', data.awards), empty: false }
    const records = data.books.records.filter((r) => bookFile(r.id) === name)
    const deleted = Object.fromEntries(Object.entries(data.books.deleted).filter(([id]) => bookFile(id) === name))
    const empty = !records.length && !Object.keys(deleted).length
    return { name, kind, text: serialize('books', { records, deleted }), empty }
  })
}

/** Newest change to each record wins. The result does not depend on argument order. */
export function merge<T extends Stamped>(a: Collection<T>, b: Collection<T>): Collection<T> {
  const deleted = { ...a.deleted }
  for (const [id, at] of Object.entries(b.deleted)) if (!deleted[id] || at > deleted[id]) deleted[id] = at
  const byId = new Map<string, T>()
  for (const r of [...a.records, ...b.records]) {
    const seen = byId.get(r.id)
    const newer = !seen || r.updatedAt > seen.updatedAt ||
      (r.updatedAt === seen.updatedAt && JSON.stringify(r) > JSON.stringify(seen))
    if (newer) byId.set(r.id, r)
  }
  const records = [...byId.values()].filter((r) => !deleted[r.id] || r.updatedAt > deleted[r.id])
  return { records, deleted }
}
export const mergeData = (a: Data, b: Data): Data => ({
  books: merge(a.books, b.books),
  awards: merge(a.awards, b.awards),
})
