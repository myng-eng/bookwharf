// The underlined letter of a menu line.
export const letterOf = (label: string, at = 0) => label.charAt(at).toLowerCase()

/**
 * The row a typed letter goes to, looking on from the focused one. With only one row of that letter it is
 * chosen at once; several take turns, as menus did in 1995.
 */
export function pick(letters: string[], focused: number, typed: string): { at: number; choose: boolean } | null {
  const hits = letters.flatMap((l, i) => (l === typed.toLowerCase() ? [i] : []))
  if (!hits.length) return null
  return { at: hits.find((i) => i > focused) ?? hits[0], choose: hits.length === 1 }
}
