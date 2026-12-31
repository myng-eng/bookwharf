// Import from Amazon, one page at a time: what was read, how you found it, whether you have it already.
import { useEffect, useRef, useState } from 'react'
import { bookmarklet, readFound, toBook } from '../amazon'
import { markTab, offerClose } from '../closetab'
import { parseDraft } from '../data'
import { Area, Cover, Language, NameFields } from '../fields'
import { useConfirm } from '../layout'
import { type Book, coverUrl, languageName, sameTitle, tidyNames } from '../model'
import { readPref, writePref } from '../prefs'
import { Frame } from '../shell/Frame'
import { store, useStore } from '../store'
import { useTranslatedNames } from '../translated'
import { type Win, closeWindow, openPath, setArg } from '../wm'
import { FoundVia } from './BookForm'
import { Chooser } from './Chooser'
import { Pix } from './Pixel'
import { Review } from './Review'
import { Translate } from './Translate'

interface Job { book: Book; format: string; step: number; target: string }
const readJob = (): Job | null => {
  const saved = readPref<Partial<Job> | null>('wizard', null)
  const book = parseDraft('books', saved?.book)
  return book && saved ? { book, format: String(saved.format ?? ''), step: Number(saved.step) || 1, target: String(saved.target ?? '') } : null
}

export function Wizard({ win, active }: { win: Win; active: boolean }) {
  const [job, setJob] = useState<Job | null>(readJob)
  const [ask, dialog] = useConfirm()
  const save = (next: Job | null) => {
    setJob(next)
    writePref('wizard', next)
  }
  // What the bookmarklet read arrives as the window's argument, once.
  const taken = useRef('')
  useEffect(() => {
    if (!win.arg || taken.current === win.arg) return
    taken.current = win.arg
    const found = readFound(win.arg)
    setArg(win.key, '')
    if (!found) return
    void (async () => {
      const old = readJob()
      // An unfinished import is kept unless you say otherwise.
      if (old && old.book.title !== found.title && !(await ask(`Replace the unfinished import of "${old.book.title}" with "${found.title}"?`, 'Replace'))) return
      markTab()
      save({ book: toBook(found), format: found.format ?? '', step: 1, target: '' })
    })()
  }, [win.arg])

  const quit = () => {
    save(null)
    closeWindow(win.key)
    offerClose()
  }
  const cancel = async () => {
    if (!job || (await ask('Cancel this import? Nothing will be added to your catalog.', 'Cancel import'))) quit()
  }
  return (
    <Frame win={win} active={active} icon="ri-wizard" title="Amazon Import Wizard" onClose={() => void cancel()}>
      {job ? <Pages key={job.book.id} job={job} save={save} cancel={() => void cancel()} close={() => closeWindow(win.key)} /> : <Setup close={() => closeWindow(win.key)} />}
      {dialog}
    </Frame>
  )
}

const Art = () => <div className="wizard-art" aria-hidden="true"><Pix name="ri-wizard" size={96} /></div>

function Setup({ close }: { close: () => void }) {
  const [copied, setCopied] = useState(false)
  const code = bookmarklet(location.origin + location.pathname)
  return (
    <>
      <div className="wizard">
        <Art />
        <div className="page">
          <h2>Welcome to the Amazon Import Wizard</h2>
          <p>Set this up once in each browser.</p>
          <ol>
            <li>Drag the button below to your bookmarks bar.</li>
            <li>Open a book page on Amazon.</li>
            <li>Click the bookmark. This wizard opens with the book filled in.</li>
          </ol>
          {/* React refuses a javascript: href, so it is set on the element. */}
          <a className="button" ref={(a) => a?.setAttribute('href', code)} onClick={(e) => e.preventDefault()}>Add to Bookwharf</a>
          <button type="button" className="plain" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))}>
            {copied ? 'Copied. Paste it as the address of a new bookmark.' : 'Copy the code instead'}
          </button>
        </div>
      </div>
      <div className="wizard-buttons"><button type="button" className="button primary" onClick={close}>Close</button></div>
    </>
  )
}

function Pages({ job, save, cancel, close }: { job: Job; save: (job: Job | null) => void; cancel: () => void; close: () => void }) {
  const { data } = useStore()
  const { book } = job
  const set = (part: Partial<Book>) => save({ ...job, book: { ...job.book, ...part } })
  const { translated, translation, apply } = useTranslatedNames(book, set, job.step === 1)
  const twins = sameTitle(book, data.books.records)
  const target = data.books.records.find((b) => b.id === job.target)
  const go = (step: number) => save({ ...job, step })
  // The page about books you already have only shows when there is one.
  const pages = twins.length ? [1, 2, 3, 4] : [1, 2, 4]
  const at = Math.max(0, pages.indexOf(job.step))
  const step = pages[at]
  const cover = coverUrl(book)

  const finish = (saved: Book, merged: boolean) => {
    store.put('books', saved)
    save(null)
    close()
    if (merged) openPath(`#/books/${saved.id}`)
    offerClose(saved.title || saved.altTitles[0])
  }

  if (step === 4 && target) {
    return <div className="doc"><Review target={target} from={tidyNames(book)} onBack={() => go(3)} onConfirm={(merged) => finish(merged, true)} /></div>
  }
  return (
    <>
      <div className="wizard">
        <Art />
        <div className="page form">
          <p className="quiet">Step {at + 1} of {pages.length}</p>
          {step === 1 && (
            <>
              <h2>Check the details{job.format && ` (${job.format})`}</h2>
              <div className="found">
                <Cover src={cover} />
                <p>Read from Amazon. Correct anything that came through wrong.</p>
              </div>
              <Translate language={book.language} {...translation} />
              {translated ? (['title', 'author'] as const).map((f) => (
                <Chooser key={f} label={f === 'title' ? 'Title' : 'Author'} value={translated[f]} language={book.language}
                  editable={() => true} add={`Add alt ${f}`} onChange={(v) => apply({ ...translated, [f]: v })} />
              )) : <NameFields record={book} fields={['title', 'author']} onChange={set} />}
              <Language value={book.language} onChange={(language) => set({ language })} />
              {translated?.description.items.length
                ? <Chooser label="Description" area value={translated.description} language={book.language}
                  editable={() => true} onChange={(v) => apply({ ...translated, description: v })} />
                : <Area label="Description" rows={4} value={book.description ?? ''} onChange={(v) => set({ description: v || undefined })} />}
            </>
          )}
          {step === 2 && (
            <>
              <h2>Where did you find it?</h2>
              <FoundVia vias={book.vias} awards={data.awards.records} onChange={(vias) => set({ vias })} />
            </>
          )}
          {step === 3 && (
            <fieldset className="choices">
              <legend>You may have this book already</legend>
              <label className="keep"><input type="radio" name="target" checked={!target} onChange={() => save({ ...job, target: '' })} /><span>Add it as a new book</span></label>
              {twins.map((b) => (
                <label key={b.id} className="keep">
                  <input type="radio" name="target" checked={job.target === b.id} onChange={() => save({ ...job, target: b.id })} />
                  <span>Add these details to “{b.title || b.altTitles[0]}”{b.author && `, ${b.author}`}</span>
                </label>
              ))}
            </fieldset>
          )}
          {step === 4 && (
            <>
              <h2>Ready to add</h2>
              <dl className="summary">
                <dt>Title</dt><dd>{book.title}</dd>
                {book.author && <><dt>Author</dt><dd>{book.author}</dd></>}
                {book.language && <><dt>Language</dt><dd>{languageName(book.language)}</dd></>}
                <dt>Ebooks</dt><dd>{book.ebooks.length || 'None'}</dd>
                <dt>Found via</dt><dd>{book.vias.length || 'Not set'}</dd>
              </dl>
              <p>Press Finish to save it to your Books folder.</p>
            </>
          )}
        </div>
      </div>
      <div className="wizard-buttons">
        <button type="button" className="button" disabled={at === 0} onClick={() => go(pages[at - 1])}>&lt; Back</button>
        {step === 4
          ? <button type="button" className="button primary" disabled={!book.title.trim()} onClick={() => finish(tidyNames(book), false)}>Finish</button>
          : <button type="button" className="button primary" disabled={!book.title.trim()} onClick={() => go(pages[at + 1])}>Next &gt;</button>}
        <button type="button" className="button gapped" onClick={cancel}>Cancel</button>
      </div>
    </>
  )
}
