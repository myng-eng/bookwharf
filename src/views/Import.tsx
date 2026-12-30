import { useState } from 'react'
import { bookmarklet, readFound } from '../amazon'
import { Cover } from '../fields'
import { LANGUAGES, coverUrl, newBook, newEbook } from '../model'
import { go } from '../nav'
import { writePref } from '../prefs'

const LANGUAGE_BY_STORE: Record<string, string> = { jp: 'ja', com: 'en', uk: 'en', de: 'de', fr: 'fr', es: 'es', it: 'it' }

function toBook(found: NonNullable<ReturnType<typeof readFound>>) {
  const book = {
    ...newBook(),
    // Japanese titles often end with the imprint in brackets, such as (角川文庫).
    title: (found.title ?? '').replace(/\s*[（(][^（()）]*[)）]\s*$/, ''),
    author: (found.authors ?? []).join(', '),
    // The page names the language in English or in that language; the store is the fallback.
    language: Object.keys(LANGUAGES).find((code) => code !== 'other'
      && [LANGUAGES[code], new Intl.DisplayNames(code, { type: 'language' }).of(code)].includes(found.language))
      ?? LANGUAGE_BY_STORE[(found.store ?? '').split('.').pop() ?? ''] ?? '',
    notes: found.description ?? '',
  }
  // Only a Kindle page is an ebook. A print page still gives the cover.
  if (found.format === 'Kindle') book.ebooks = [{ ...newEbook(book), link: found.url ?? '' }]
  else book.cover = found.url
  return book
}

/** Test screen: install the bookmarklet, and check what it read before it goes into a book. */
export function Import({ data }: { data: string }) {
  const [copied, setCopied] = useState(false)
  const code = bookmarklet(location.origin + location.pathname)
  const found = data ? readFound(data) : null
  const book = found && toBook(found)
  const add = () => {
    writePref('draft', book)
    history.replaceState({ depth: 0, win: 0, list: 'books' }, '', '#/books')
    dispatchEvent(new HashChangeEvent('hashchange'))
    go('books/new')
  }
  return (
    <div className="import">
      <h1>Read from Amazon (test)</h1>
      {data && !found && <p className="problem">Could not read what the bookmarklet sent.</p>}
      {found && book && (
        <>
          <div className="import-found">
            <Cover src={coverUrl(book)} />
            <dl>
              {Object.entries({
                Title: found.title, Authors: found.authors?.join(', '), Format: found.format, Language: found.language, ISBN: found.isbn, Code: found.code,
                Store: found.store, Description: found.description,
              }).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value || <em>Nothing read</em>}</dd></div>)}
            </dl>
          </div>
          <button type="button" className="button primary" onClick={add}>Open in Add book</button>
        </>
      )}
      <h2>Set up once</h2>
      <ol>
        <li>Drag this to your bookmarks bar: <a className="button" ref={(a) => a?.setAttribute('href', code)} onClick={(e) => e.preventDefault()}>Add to Bookwharf</a></li>
        <li>
          Or make a bookmark by hand and paste this as its address:
          <textarea readOnly rows={4} value={code} onFocus={(e) => e.target.select()} aria-label="Bookmarklet code" />
          <button type="button" className="button" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))}>
            {copied ? 'Copied' : 'Copy code'}
          </button>
        </li>
        <li>Open a book page on Amazon and click the bookmark.</li>
      </ol>
    </div>
  )
}
