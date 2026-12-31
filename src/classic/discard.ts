// Leaving an Add screen is the same as Cancel, also by Back.
import { useEffect } from 'react'
import { type Kind, parseDraft } from './data'
import { newAward, newBook } from './model'
import { currentEntry } from './nav'
import { readPref, writePref } from './prefs'

const DRAFTS = { books: { key: 'draft', blank: newBook }, awards: { key: 'awardDraft', blank: newAward } }
const content = (record: object) => JSON.stringify({ ...record, id: '', createdAt: '', updatedAt: '' })

/** Nothing has been entered, so discarding needs no question. */
export const untouched = (kind: Kind, record: object) => content(record) === content(DRAFTS[kind].blank())

// The browser cannot be stopped from going Back, so a filled form is returned to and then asked about.
// Listening from here, not from the form, which may be gone by the time its own listener would run.
let open: { kind: Kind; depth: number } | null = null
let askOnReturn = false
addEventListener('hashchange', () => {
  // Deeper is a link followed from the form, which keeps the entry for the way back.
  if (!open || currentEntry().depth >= open.depth) return
  const { key } = DRAFTS[open.kind]
  const draft = parseDraft(open.kind, readPref(key, null))
  if (!draft) return
  if (untouched(open.kind, draft)) writePref(key, null)
  else {
    askOnReturn = true
    history.go(open.depth - currentEntry().depth)
  }
})

/** Called by a form. While it adds a new record, Back runs `cancel` too. */
export function useBackAsCancel(kind: Kind, isNew: boolean, cancel: () => void) {
  useEffect(() => {
    if (!isNew) return
    open = { kind, depth: currentEntry().depth }
    if (askOnReturn) {
      askOnReturn = false
      cancel()
    }
    return () => { open = null }
  }, [])
}
