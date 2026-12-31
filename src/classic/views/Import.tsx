import { useEffect, useRef } from 'react'
import { readFound, toBook } from '../amazon'
import { markTab } from '../closetab'
import { parseDraft } from '../data'
import { useConfirm } from '../layout'
import { newBook } from '../model'
import { go } from '../nav'
import { readPref, writePref } from '../prefs'

const openList = () => {
  history.replaceState({ depth: 0, win: 0, list: 'books' }, '', '#/books')
  dispatchEvent(new HashChangeEvent('hashchange'))
}
const blank = (b: object) => JSON.stringify({ ...b, id: '', createdAt: '', updatedAt: '' })

/** Where the bookmarklet lands: turns what it read into the new book's draft and opens the form. */
export function Import({ data }: { data: string }) {
  const [ask, dialog] = useConfirm()
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    void (async () => {
      const found = readFound(data)
      if (!found) return
      const draft = parseDraft('books', readPref('draft', null))
      // An unfinished book is kept unless you say otherwise.
      const keep = draft && blank(draft) !== blank(newBook())
        && !(await ask(`Replace the unfinished book "${draft.title || 'Untitled'}" with "${found.title}"?`, 'Replace'))
      if (!keep) {
        const book = toBook(found)
        writePref('draft', book)
        writePref('filled', { id: book.id, format: found.format })
      }
      markTab()
      openList()
      go('books/new')
    })()
  }, [])
  return (
    <>
      {!readFound(data) && (
        <div className="empty">
          <h1>Nothing to add</h1>
          <p>Open a book page on Amazon and click the bookmark there. <a href="#/settings/import">Set it up in Settings</a></p>
        </div>
      )}
      {dialog}
    </>
  )
}
