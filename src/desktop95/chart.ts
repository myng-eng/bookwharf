// The order of the rows on the Chart Room's Home chart.
export interface ChartRow {
  name: string
  author: string
  checks: { done: boolean }[]
}
/** A column: the name, the author, one of the checks by position, or how much is done. */
export type Column = 'name' | 'author' | 'progress' | number
export interface ChartOrder { by: Column; reverse: boolean }

const done = (r: ChartRow) => r.checks.filter((c) => c.done).length
const byName = (a: ChartRow, b: ChartRow) => a.name.localeCompare(b.name, undefined, { numeric: true })

/** A check column puts what is missing first, and progress puts the most finished first. Ties go by name. */
export function chartSorted<T extends ChartRow>(rows: T[], { by, reverse }: ChartOrder): T[] {
  const compare = (a: T, b: T) =>
    by === 'name' ? byName(a, b)
      : by === 'author' ? a.author.localeCompare(b.author)
        : by === 'progress' ? done(b) - done(a)
          : Number(a.checks[by].done) - Number(b.checks[by].done)
  return [...rows].sort((a, b) => (reverse ? -1 : 1) * compare(a, b) || byName(a, b))
}
