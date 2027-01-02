/** Picking one main value, and which others to keep as alternatives. */
export interface Item {
  id: number
  label: string
  value: string
  /** 0 is the left column, 1 the right. */
  column: 0 | 1
}
export interface Choosing {
  items: Item[]
  main: number
  /** Kept alternatives, in the order they are saved. */
  alts: number[]
}
export interface Offer {
  label: string
  value: string | undefined
  column: 0 | 1
  role: 'main' | 'alt' | ''
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Matching values share one box. Alternatives are saved in the order offered. */
export function choosing(offers: Offer[]): Choosing {
  const items: Item[] = []
  let main = -1
  const alts: number[] = []
  for (const { label, value, column, role } of offers) {
    if (!value?.trim()) continue
    let item = items.find((i) => same(i.value, value))
    if (!item) items.push(item = { id: items.length, label, value, column })
    else if (label === 'Amazon' && item.label === 'Yours') item.label = 'Yours and Amazon'
    if (role === 'main') main = item.id
    if (role === 'alt' && !alts.includes(item.id)) alts.push(item.id)
  }
  return { items, main, alts: alts.filter((id) => id !== main) }
}

/** The old main stays as an alternative, so nothing is lost by changing your mind. */
export function setMain(c: Choosing, id: number, single = false): Choosing {
  if (id === c.main) return c
  const rest = c.alts.filter((a) => a !== id)
  const old = c.items.some((i) => i.id === c.main) ? [c.main] : []
  return { ...c, main: id, alts: single ? old : [...rest, ...old] }
}
/** With `single`, only one alternative can be kept. */
export function toggleAlt(c: Choosing, id: number, single = false): Choosing {
  if (c.alts.includes(id)) return { ...c, alts: c.alts.filter((a) => a !== id) }
  return { ...c, alts: single ? [id] : [...c.alts, id] }
}
export const moveFirst = (c: Choosing, id: number): Choosing => ({ ...c, alts: [id, ...c.alts.filter((a) => a !== id)] })
export const edit = (c: Choosing, id: number, value: string): Choosing =>
  ({ ...c, items: c.items.map((i) => (i.id === id ? { ...i, value } : i)) })
export function addBlank(c: Choosing): Choosing {
  const id = c.items.length
  return { ...c, items: [...c.items, { id, label: 'Added', value: '', column: 0 }], alts: [...c.alts, id] }
}

export const valueOf = (c: Choosing, id: number) => c.items.find((i) => i.id === id)?.value ?? ''
export const chosen = (c: Choosing) => ({ main: valueOf(c, c.main), alts: c.alts.map((id) => valueOf(c, id)) })
