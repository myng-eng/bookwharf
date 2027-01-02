// Selecting several files: a click, Ctrl or Cmd to add, Shift for a run.
export interface Selection { ids: string[]; anchor: string }
export const NONE: Selection = { ids: [], anchor: '' }

/** The selection while a box is dragged over `hits`. With Ctrl it flips them and keeps the rest of `was`. */
export const banded = (was: string[], hits: string[]): string[] =>
  [...was.filter((k) => !hits.includes(k)), ...hits.filter((k) => !was.includes(k))]

/** The selection after `id` is chosen from the files in `order`. */
export function choose(was: Selection, order: string[], id: string, keys: { toggle?: boolean; range?: boolean } = {}): Selection {
  if (keys.range && order.includes(was.anchor)) {
    const [from, to] = [order.indexOf(was.anchor), order.indexOf(id)].sort((a, b) => a - b)
    const run = order.slice(from, to + 1)
    // The end a Shift click starts from stays put.
    return { ids: keys.toggle ? [...new Set([...was.ids, ...run])] : run, anchor: was.anchor }
  }
  if (keys.toggle) return { ids: was.ids.includes(id) ? was.ids.filter((k) => k !== id) : [...was.ids, id], anchor: id }
  return { ids: [id], anchor: id }
}
