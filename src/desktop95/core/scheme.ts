// The colours of the desktop, chosen in Display Properties and kept on this device. Their values are in win95.css.
import { readPref, writePref } from './prefs'

export const SCHEMES = [
  ['standard', 'Standard'], ['midnight', 'Midnight Sea'], ['parchment', 'Parchment'], ['lagoon', 'Lagoon'],
] as const
export type Scheme = (typeof SCHEMES)[number][0]

/** What was kept, or the standard one when that is missing or no longer exists. */
export const schemeOf = (kept: unknown): Scheme => SCHEMES.find(([id]) => id === kept)?.[0] ?? 'standard'
export const currentScheme = () => schemeOf(readPref<unknown>('scheme', null))

export const paintScheme = () => { document.documentElement.dataset.scheme = currentScheme() }
export function setScheme(scheme: Scheme) {
  writePref('scheme', scheme)
  document.documentElement.dataset.scheme = scheme
}
