// A book that has just arrived: check it, say where it was found, save it.
import { useEffect, useId, useRef, useState } from 'react'
import { type Draft, type Found, NOWHERE, SOURCES, finished, shortLinkNote, translatable, withEnglish } from '../courier'
import { fileName } from '../files'
import { type AwardResult, type Book, LANGUAGES, RESULTS, type Via, languageName, sameTitle } from '../model'
import { readPref, writePref } from '../prefs'
import { store, useSetting, useStore } from '../store'
import { type Model, modelFor, toEnglish } from '../translate'
import { type Win, closeWindow, openWindow } from '../wm'
import { Tabs } from './Courier'
import { Dialog } from './Dialog'
import { Frame } from './Frame'
import { Group } from './Group'

interface Kept extends Draft { found: Found }
const PREF = 'incoming'
/** Kept until saved or discarded, so a reload does not lose it. */
export const receive = (draft: Draft) => writePref(PREF, { ...draft, found: NOWHERE })
export const waiting = () => readPref<Kept | null>(PREF, null)

export function Incoming({ win, active }: { win: Win; active: boolean }) {
  const kept = waiting()
  useEffect(() => { if (!kept) closeWindow(win.key) }, [kept, win.key])
  // A second arrival is a new form.
  return kept ? <Form key={kept.book.id} win={win} active={active} kept={kept} /> : null
}

function Ask({ text, yes, onYes, onNo }: { text: string; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <Dialog title="Web Courier" onClose={onNo}>
      <div className="body">
        <p>{text}</p>
        <div className="buttons center">
          <button type="button" className="button" onClick={onYes}>{yes}</button>
          <button type="button" className="button default" onClick={onNo}>Cancel</button>
        </div>
      </div>
    </Dialog>
  )
}

function Field({ label, value, onChange, lang, first }: { label: string; value: string; onChange: (v: string) => void; lang?: string; first?: boolean }) {
  return (
    <label className="line"><span>{label}:</span>
      <input value={value} lang={lang} data-first={first || undefined} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="line"><span>{label}:</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, text]) => <option key={k} value={k}>{text}</option>)}
      </select>
    </label>
  )
}

const KINDS: Record<Via['type'], string> = { personal: 'Personal note', social: 'Social', award: 'Award' }

function Form({ win, active, kept }: { win: Win; active: boolean; kept: Kept }) {
  const [{ book, found }, setState] = useState({ book: kept.book, found: kept.found })
  const [tab, setTab] = useState<'book' | 'description' | 'found'>('book')
  const [ask, setAsk] = useState<'discard' | 'twin' | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [model, setModel] = useState<Model | null>(null)
  const [auto] = useSetting('autoTranslate', false)
  const { data } = useStore()
  const radios = useId()
  const set = (part: Partial<Book>) => setState((s) => ({ ...s, book: { ...s.book, ...part } }))
  const where = (part: Partial<Found>) => setState((s) => ({ ...s, found: { ...s.found, ...part } }))
  useEffect(() => { if (waiting()?.book.id === book.id) writePref(PREF, { source: kept.source, book, found }) }, [book, found, kept.source])

  const offered = translatable(book)
  const latest = useRef(book)
  latest.current = book
  const translate = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const { language, title, author, description } = latest.current
      const english = await toEnglish(language, [title, author, description ?? ''])
      setState((s) => ({ ...s, book: withEnglish(s.book, english) }))
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }
  // Once, on arrival, and only when the language is already downloaded.
  const tried = useRef(!!kept.book.altTitles.length || !!kept.book.altDescription)
  useEffect(() => {
    setModel(null)
    if (!offered) return
    let current = true
    void modelFor(book.language).then((is) => {
      if (!current) return
      setModel(is)
      if (auto && is === 'available' && !tried.current) {
        tried.current = true
        void translate()
      }
    })
    return () => { current = false }
  }, [offered, book.language, auto])

  const done = () => {
    if (waiting()?.book.id === book.id) writePref(PREF, null)
    closeWindow(win.key)
  }
  const twins = () => sameTitle(finished(book, found), data.books.records)
  const save = (anyway = false) => {
    if (!anyway && twins().length) return setAsk('twin')
    store.put('books', finished(book, found))
    done()
    openWindow('folder', 'books')
  }
  const english = offered || !!book.altTitles.length || !!book.altDescription
  const source = SOURCES.find((s) => s.id === kept.source)!.name
  const awards: [string, string][] = [['', 'Choose an award'], ...[...data.awards.records].sort((a, b) => a.title.localeCompare(b.title)).map((a): [string, string] => [a.id, a.title])]
  return (
    <>
      <Frame win={win} title={`New from ${source} - Web Courier`} icon="courier" active={active} onClose={() => setAsk('discard')}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); if (book.title.trim() && !busy) save() }}>
          <Tabs tabs={{ book: 'Book', description: 'Description', found: 'Found Via' }} value={tab} onChange={setTab} />
          <div className="page" role="tabpanel">
            {tab === 'book' && <>
              <p>Check the details, then save it as a book.</p>
              <Group title="Book">
                <Field label="Title" first lang={book.language || undefined} value={book.title} onChange={(title) => set({ title })} />
                {english && <Field label="English title" value={book.altTitles[0] ?? ''} onChange={(v) => set({ altTitles: [v, ...book.altTitles.slice(1)] })} />}
                <Field label="Author" lang={book.language || undefined} value={book.author} onChange={(author) => set({ author })} />
                {english && <Field label="English author" value={book.altAuthors[0] ?? ''} onChange={(v) => set({ altAuthors: [v, ...book.altAuthors.slice(1)] })} />}
                <Choice label="Language" value={book.language} onChange={(language) => set({ language })} options={[['', 'Not set'], ...Object.entries(LANGUAGES)]} />
                <p>{book.ebooks.length ? `Kindle edition, link kept. ${shortLinkNote(book)}` : 'Not a Kindle page, so no ebook is added.'}</p>
              </Group>
              {offered && (
                <div className="buttons start-buttons">
                  <button type="button" className="button" disabled={busy || model === 'unavailable'} onClick={() => void translate()}>
                    {busy ? 'Translating...' : 'Translate to English'}
                  </button>
                  <span role="status">
                    {failed ? 'Translation failed. Try again.'
                      : model === 'unavailable' ? `${languageName(book.language)} is not supported.`
                        : model === 'downloadable' ? `The first time downloads ${languageName(book.language)}.` : ''}
                  </span>
                </div>
              )}
            </>}
            {tab === 'description' && <>
              <label className="area"><span>Description:</span>
                <textarea lang={book.language || undefined} value={book.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
              </label>
              {english && (
                <label className="area"><span>English description:</span>
                  <textarea value={book.altDescription ?? ''} onChange={(e) => set({ altDescription: e.target.value })} />
                </label>
              )}
            </>}
            {tab === 'found' && (
              <Group title="Where did you find it?">
                <div className="radios">
                  {(Object.keys(KINDS) as Via['type'][]).map((k) => (
                    <label key={k} className="check"><input type="radio" name={radios} checked={found.kind === k} onChange={() => where({ kind: k })} />{KINDS[k]}</label>
                  ))}
                </div>
                {found.kind === 'personal' && <Field label="Note" value={found.note} onChange={(note) => where({ note })} />}
                {found.kind === 'social' && <>
                  <Field label="Where" value={found.source} onChange={(v) => where({ source: v })} />
                  <Field label="Post link" value={found.link} onChange={(link) => where({ link })} />
                </>}
                {found.kind === 'award' && (awards.length === 1 ? <p>There are no award files yet.</p> : <>
                  <Choice label="Award" value={found.awardId} options={awards} onChange={(awardId) => where({ awardId })} />
                  <Field label="Year" value={found.year} onChange={(year) => where({ year })} />
                  <Field label="Sub prize" value={found.subPrize} onChange={(subPrize) => where({ subPrize })} />
                  <Choice label="Result" value={found.result} options={[['', 'Not set'], ...Object.entries(RESULTS)]} onChange={(r) => where({ result: r as AwardResult })} />
                </>)}
              </Group>
            )}
          </div>
          <div className="buttons">
            <button type="submit" className="button default" disabled={!book.title.trim() || busy}>Save</button>
            <button type="button" className="button" onClick={() => setAsk('discard')}>Cancel</button>
          </div>
        </form>
      </Frame>
      {ask === 'discard' && <Ask text="Discard this book without saving it?" yes="Discard" onYes={done} onNo={() => setAsk(null)} />}
      {ask === 'twin' && (
        <Ask text={`A book with this title is already in your files: ${fileName(twins()[0]?.title ?? book.title, 'bk')}`} yes="Save Anyway"
          onYes={() => { setAsk(null); save(true) }} onNo={() => setAsk(null)} />
      )}
    </>
  )
}
