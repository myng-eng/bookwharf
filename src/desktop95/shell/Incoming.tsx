// A book that has just arrived: check it, say where it was found, save it.
import { useEffect, useId, useState } from 'react'
import { type Draft, type Found, NOWHERE, SOURCES, finished, shortLinkNote } from '../courier'
import { fileName } from '../files'
import { type AwardResult, type Book, LANGUAGES, RESULTS, type Via, sameTitle } from '../model'
import { readPref, writePref } from '../prefs'
import { store, useStore } from '../store'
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
  const { data } = useStore()
  const radios = useId()
  const set = (part: Partial<Book>) => setState((s) => ({ ...s, book: { ...s.book, ...part } }))
  const where = (part: Partial<Found>) => setState((s) => ({ ...s, found: { ...s.found, ...part } }))
  useEffect(() => { if (waiting()?.book.id === book.id) writePref(PREF, { source: kept.source, book, found }) }, [book, found, kept.source])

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
  const source = SOURCES.find((s) => s.id === kept.source)!.name
  const awards: [string, string][] = [['', 'Choose an award'], ...[...data.awards.records].sort((a, b) => a.title.localeCompare(b.title)).map((a): [string, string] => [a.id, a.title])]
  return (
    <>
      <Frame win={win} title={`New from ${source} - Web Courier`} icon="courier" active={active} onClose={() => setAsk('discard')}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); if (book.title.trim()) save() }}>
          <Tabs tabs={{ book: 'Book', description: 'Description', found: 'Found Via' }} value={tab} onChange={setTab} />
          <div className="page" role="tabpanel">
            {tab === 'book' && <>
              <p>Check the details, then save it as a book. Add other names later in The Bindery.</p>
              <Group title="Book">
                <Field label="Title" first lang={book.language || undefined} value={book.title} onChange={(title) => set({ title })} />
                <Field label="Author" lang={book.language || undefined} value={book.author} onChange={(author) => set({ author })} />
                <Choice label="Language" value={book.language} onChange={(language) => set({ language })} options={[['', 'Not set'], ...Object.entries(LANGUAGES)]} />
                <p>{book.ebooks.length ? `Kindle edition, link kept. ${shortLinkNote(book)}` : 'Not a Kindle page, so no ebook is added.'}</p>
              </Group>
            </>}
            {tab === 'description' && <>
              <label className="area"><span>Description:</span>
                <textarea lang={book.language || undefined} value={book.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
              </label>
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
            <button type="submit" className="button default" disabled={!book.title.trim()}>Save</button>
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
