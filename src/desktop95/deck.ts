// How many of the Deck's tabs fit its row. The rest are reached through More...
export const TAB = 110, MORE = 52

/** The tabs to show in a row this wide. The book in front is always one, taking the last place if need be. */
export function visibleTabs(ids: string[], active: string, width: number): { shown: string[]; more: boolean } {
  if (!width || ids.length <= Math.floor(width / TAB)) return { shown: ids, more: false }
  const shown = ids.slice(0, Math.max(1, Math.floor((width - MORE) / TAB)))
  if (ids.includes(active) && !shown.includes(active)) shown[shown.length - 1] = active
  return { shown, more: true }
}
