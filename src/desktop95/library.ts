// The desktop's own disk in the data repo: one real file for each book and award.
import { type Data, type Kind, emptyData, parse, serialize } from './data'
import type { Award, Book } from './model'

export const ROOT = 'desktop-95'
/** Its presence says the main app's catalog has been copied, which happens once. */
export const MARK = `${ROOT}/About.txt`
/** Its presence says books added to the old app after that copy have been picked up, which also happens once. */
export const PICKED = `${ROOT}/PickedUp.txt`
export const PICKED_NOTE = 'Books and awards added to the old app after the first copy were added here once.\n'
export const ABOUT = 'Files of the Desktop 95 version. Its catalog was copied once from the main app and is separate from it.\n'

const EXT: Record<Kind, string> = { books: 'bk', awards: 'awd' }
const FOLDER: Record<Kind, string> = { books: 'Books', awards: 'Awards' }
const KINDS: Kind[] = ['books', 'awards']
const name = (kind: Kind, id: string) => `${encodeURIComponent(id)}.${EXT[kind]}`
const PATH = new RegExp(`^${ROOT}/(?:(Books)/[^/]+\\.bk|(Awards)/[^/]+\\.awd|(Recycle Bin)/[^/]+\\.(?:bk|awd))$`)
/** A file the desktop writes. Anything else in the repo is left alone. */
export const managed = (path: string) => PATH.test(path)

/** The record as a file holds it: the same fields in the same order every time. */
const canonical = (kind: Kind, record: Book | Award) =>
  (JSON.parse(serialize(kind, { records: [record], deleted: {} } as Data[typeof kind])) as Record<string, unknown[]>)[kind][0]
const text = (value: unknown) => JSON.stringify(value, null, 2) + '\n'

/** Every file the data should be, by path. */
export function toDisk(data: Data): Record<string, string> {
  const out: Record<string, string> = {}
  for (const kind of KINDS) {
    const { records, deleted, bin = {} } = data[kind]
    const alive = new Set(records.map((r) => r.id))
    for (const r of records) out[`${ROOT}/${FOLDER[kind]}/${name(kind, r.id)}`] = text({ version: 1, record: canonical(kind, r) })
    for (const [id, r] of Object.entries(bin)) {
      if (!alive.has(id) && deleted[id]) out[`${ROOT}/Recycle Bin/${name(kind, id)}`] = text({ version: 1, deletedAt: deleted[id], record: canonical(kind, r) })
    }
  }
  return out
}

/** What one file holds, as data to merge. Throws on anything unexpected, and the caller then writes nothing. */
export function fromDisk(path: string, content: string): { kind: Kind; data: Data } {
  const kind: Kind = path.endsWith('.bk') ? 'books' : 'awards'
  let file: { version?: unknown; record?: unknown; deletedAt?: unknown }
  try {
    file = JSON.parse(content)
  } catch {
    throw new Error(`${path} is not valid JSON`)
  }
  if (file?.version !== 1) throw new Error(`${path} has an unsupported version`)
  const [record] = parse(kind, JSON.stringify({ version: 1, [kind]: [file.record], deleted: {} }), path).records
  const data = emptyData()
  if (!path.startsWith(`${ROOT}/Recycle Bin/`)) data[kind].records = [record] as never
  else {
    const at = typeof file.deletedAt === 'string' ? Date.parse(file.deletedAt) : NaN
    if (Number.isNaN(at)) throw new Error(`${path} does not say when it was deleted`)
    data[kind].deleted = { [record.id]: new Date(at).toISOString() }
    data[kind].bin = { [record.id]: record } as never
  }
  return { kind, data }
}

/** The name git gives a file's content, to tell what differs without downloading it. */
export async function blobSha(content: string) {
  const body = new TextEncoder().encode(content)
  const head = new TextEncoder().encode(`blob ${body.length}\0`)
  const all = new Uint8Array(head.length + body.length)
  all.set(head)
  all.set(body, head.length)
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map((b) => b.toString(16).padStart(2, '0')).join('')
}
