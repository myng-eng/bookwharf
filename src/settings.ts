/** The choices that follow you across devices, kept in settings.json in the data repo. */
export const SETTINGS_FILE = 'settings.json'
const CHECKS = {
  theme: (v: unknown) => v === 'system' || v === 'light' || v === 'dark',
  autoTranslate: (v: unknown) => typeof v === 'boolean',
}
export type SettingKey = keyof typeof CHECKS
/** Each choice with when it was made. Keys a newer app added are carried along untouched. */
export type Settings = Record<string, { value: unknown; at: string }>

const PREF = 'bookwharf95:pref:'
const CHANGED = `${PREF}changed`
type Store = Pick<Storage, 'getItem' | 'setItem'>
const json = (text: string | null): unknown => {
  try {
    return JSON.parse(text ?? '')
  } catch {
    return undefined
  }
}

/** This browser's choices. One made before syncing existed has no time, so any dated one beats it. */
export function readSettings(storage: Store): Settings {
  const times = (json(storage.getItem(CHANGED)) ?? {}) as Record<string, string>
  return Object.fromEntries(Object.keys(CHECKS).flatMap((key) => {
    const value = json(storage.getItem(PREF + key))
    return value === undefined ? [] : [[key, { value, at: times[key] ?? '' }]]
  }))
}
export function writeSettings(storage: Store, settings: Settings) {
  const times: Record<string, string> = {}
  for (const [key, { value, at }] of Object.entries(settings)) {
    if (!(key in CHECKS)) continue
    storage.setItem(PREF + key, JSON.stringify(value))
    times[key] = at
  }
  storage.setItem(CHANGED, JSON.stringify(times))
}

/** Null when the file cannot be understood. It is then left alone. */
export function parseSettings(text: string): Settings | null {
  const root = json(text) as { version?: unknown; settings?: unknown } | undefined
  if (root?.version !== 1 || typeof root.settings !== 'object' || !root.settings) return null
  for (const [key, entry] of Object.entries(root.settings as Settings)) {
    if (typeof entry?.at !== 'string') return null
    if (key in CHECKS && !CHECKS[key as SettingKey](entry.value)) return null
  }
  return root.settings as Settings
}
/** The latest choice wins, one setting at a time. On a tie the repo's wins. */
export function mergeSettings(local: Settings, remote: Settings): Settings {
  const out = { ...local }
  for (const [key, entry] of Object.entries(remote)) if (!out[key] || entry.at >= out[key].at) out[key] = entry
  return out
}
export const serializeSettings = (s: Settings) =>
  JSON.stringify({ version: 1, settings: Object.fromEntries(Object.entries(s).sort(([a], [b]) => a.localeCompare(b))) }, null, 2) + '\n'
