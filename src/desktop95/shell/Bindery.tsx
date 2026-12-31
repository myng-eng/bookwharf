// The Bindery: the workbench for .bk files.
import { type DragEvent, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { type Draft, type View, activate, change, closeBook, draftOf, getBench, newOnBench, openOnBench, recordOf, revert, save, show, useBench } from '../bench'
import { BOOK_DRAG, fileName } from '../files'
import { Icon, type IconName } from '../icons'
import {
  type AwardResult, type Book, EBOOK_STATUS, type Ebook, type EbookStatus, LANGUAGES, RESULTS, type Via, availability, coverUrl,
  languageName, newEbook, newVia, safeUrl, sameTitle,
} from '../model'
import { type Field, NAME_KINDS, type Row, shownName } from '../names'
import { NOTHING, SINGLES, type Single } from '../packages'
import { usePref } from '../prefs'
import { store, useStore } from '../store'
import { type Win, closeWindow, focusWindow, openWindow } from '../wm'
import { work } from '../work'
import { Dialog } from './Dialog'
import { Frame } from './Frame'
import { type Entry, MenuBar } from './Menu'
import { Home, HomeFolder } from './Home'
import { Packages } from './Packages'
import { editEntries, textBox } from './TextMenu'

export const openBindery = (id?: string) => {
  if (id) openOnBench(id)
  else show('home')
  openWindow('bindery')
}

const STATUS = { uncharted: 'Ebook not checked', landlocked: 'No ebook', inharbor: 'Published', sailed: 'You have a copy' }
const SECTIONS = ['Found via', 'Book', 'Ebooks', 'Notes']

/** A message with its answers. The first is the default unless `cancel` is. */
function Ask({ text, choices, onCancel }: { text: string; choices: [string, () => void][]; onCancel: () => void }) {
  return (
    <Dialog title="The Bindery" onClose={onCancel}>
      <div className="body">
        <p>{text}</p>
        <div className="buttons center">
          {choices.map(([label, run], i) => <button key={label} type="button" className={i === 0 ? 'button default' : 'button'} onClick={run}>{label}</button>)}
          <button type="button" className="button" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </Dialog>
  )
}

const Line = ({ label, children }: { label: string; children: ReactNode }) => <label className="line"><span>{label}:</span>{children}</label>

function Cover({ book, title, author }: { book: Book; title: string; author: string }) {
  const url = coverUrl(book)
  const [broken, setBroken] = useState('')
  if (url && broken !== url) return <img className="cover" src={url} alt="" referrerPolicy="no-referrer" onError={() => setBroken(url)} />
  return <div className="cover"><b>{title || 'Untitled'}</b><span>{author}</span></div>
}

function Names({ field, rows, language, fresh, onChange }: { field: Field; rows: Row[]; language: string; fresh: string[]; onChange: (rows: Row[]) => void }) {
  const label = field === 'title' ? 'Title' : 'Author'
  const patch = (i: number, part: Partial<Row>) => onChange(rows.map((r, n) => (n === i ? { ...r, ...part }
    // There is one original, so choosing it here takes it from the other row.
    : part.kind === 'original' && r.kind === 'original' ? { ...r, kind: '' } : r)))
  return (
    <div className="names" role="group" aria-label={label}>
      <p className="nhead"><span>Show</span>{label}</p>
      {rows.map((r, i) => (
        <div className={fresh.includes(r.text) ? 'nrow isnew' : 'nrow'} key={i}>
          <button type="button" className="star" aria-pressed={r.shown} aria-label={`Show ${label.toLowerCase()} ${i + 1}`} title="Show this one"
            onClick={() => onChange(rows.map((o, n) => ({ ...o, shown: n === i })))}>{r.shown ? '★' : '☆'}</button>
          <select aria-label={`${label} ${i + 1} is`} value={r.kind} onChange={(e) => patch(i, { kind: e.target.value as Row['kind'] })}>
            {Object.entries(NAME_KINDS).map(([k, text]) => <option key={k} value={k}>{text}</option>)}
          </select>
          <input aria-label={`${label} ${i + 1}`} value={r.text} lang={r.kind === 'original' ? language || undefined : undefined}
            data-first={(field === 'title' && i === 0) || undefined} onChange={(e) => patch(i, { text: e.target.value })} />
          <button type="button" className="button x" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} disabled={rows.length === 1}
            onClick={() => { const left = rows.filter((_, n) => n !== i); onChange(r.shown ? left.map((o, n) => ({ ...o, shown: n === 0 })) : left) }}>✕</button>
        </div>
      ))}
      <div className="nadd"><button type="button" className="button" onClick={() => onChange([...rows, { text: '', kind: '', shown: false }])}>+ Name</button></div>
    </div>
  )
}

function ViaSlip({ via, onChange, onRemove }: { via: Via; onChange: (v: Via) => void; onRemove: () => void }) {
  const { data } = useStore()
  const text = (label: string, value: string, set: (v: string) => void) => <Line label={label}><input value={value} onChange={(e) => set(e.target.value)} /></Line>
  return (
    <div className="slip">
      <p><b>{via.type === 'award' ? 'Award' : via.type === 'social' ? 'Social' : 'Personal'}</b>
        <button type="button" className="button" onClick={onRemove}>Remove</button></p>
      {via.type === 'personal' && text('Note', via.note, (note) => onChange({ ...via, note }))}
      {via.type === 'social' && <>
        {text('Where', via.source, (source) => onChange({ ...via, source }))}
        {text('Post link', via.link, (link) => onChange({ ...via, link }))}
      </>}
      {via.type === 'award' && <>
        <Line label="Award">
          <select value={via.awardId} onChange={(e) => onChange({ ...via, awardId: e.target.value })}>
            <option value="">{data.awards.records.length ? 'Choose an award' : 'No award files yet'}</option>
            {[...data.awards.records].sort((a, b) => a.title.localeCompare(b.title)).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
          </select>
        </Line>
        {text('Year', via.year, (year) => onChange({ ...via, year }))}
        {text('Sub prize', via.subPrize, (subPrize) => onChange({ ...via, subPrize }))}
        <Line label="Result">
          <select value={via.result} onChange={(e) => onChange({ ...via, result: e.target.value as AwardResult })}>
            <option value="">Not set</option>
            {Object.entries(RESULTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </Line>
      </>}
    </div>
  )
}

function EbookSlip({ ebook, fresh, onChange, onRemove }: { ebook: Ebook; fresh: boolean; onChange: (e: Ebook) => void; onRemove: () => void }) {
  const link = safeUrl(ebook.link)
  return (
    <div className={fresh ? 'slip isnew' : 'slip'}>
      <p><b>Ebook</b><button type="button" className="button" onClick={onRemove}>Remove</button></p>
      <Line label="Title"><input value={ebook.title} onChange={(e) => onChange({ ...ebook, title: e.target.value })} /></Line>
      <Line label="Language">
        <select value={ebook.language} onChange={(e) => onChange({ ...ebook, language: e.target.value })}>
          <option value="">Not set</option>
          {Object.entries(LANGUAGES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
      </Line>
      <Line label="Status">
        <select value={ebook.status} onChange={(e) => onChange({ ...ebook, status: e.target.value as EbookStatus })}>
          {Object.entries(EBOOK_STATUS).map(([k, t]) => <option key={k} value={k}>{k === 'sailed' ? 'You have a copy' : t}</option>)}
        </select>
      </Line>
      <Line label="Link"><input value={ebook.link} onChange={(e) => onChange({ ...ebook, link: e.target.value })} /></Line>
      {link && <p><a href={link} target="_blank" rel="noreferrer">Open link</a></p>}
    </div>
  )
}

function Worksheet({ draft, onChange }: { draft: Draft; onChange: (d: Draft) => void }) {
  const { book } = draft
  const radios = useId()
  const set = (part: Partial<Book>) => onChange({ ...draft, book: { ...book, ...part } })
  const hasEbook = book.ebooks.length > 0 ? 'yes' : book.noEbook ? 'no' : 'unchecked'
  const [asking, setAsking] = useState<'no' | 'unchecked' | null>(null)
  const answer = (to: 'no' | 'unchecked') => (book.ebooks.length ? setAsking(to) : set({ noEbook: to === 'no' }))
  const head = (n: number) => <h2 className="shead"><b>{n}</b> {SECTIONS[n - 1]}</h2>
  const preview = recordOf(draft)
  const fresh = draft.fresh ?? NOTHING
  const dropOffer = (key: Single) => {
    const offers = { ...draft.offers }
    delete offers[key]
    return offers
  }
  /** A field a package filled gets the orange bar and a ✕ beside it. */
  const arriving = (key: Single, field: ReactNode) => {
    const isNew = fresh.fields.includes(key)
    return (
      <div className={isNew ? 'arriving isnew' : 'arriving'}>
        {field}
        {isNew && <button type="button" className="button x" aria-label={`Leave out the new ${SINGLES[key].toLowerCase()}`}
          onClick={() => onChange({ ...draft, book: { ...book, [key]: '' }, fresh: { ...fresh, fields: fresh.fields.filter((k) => k !== key) } })}>✕</button>}
      </div>
    )
  }
  /** Under a field: a value that differs from the book's own, to take or leave. */
  const fromPackage = (key: Single) => {
    const offer = draft.offers?.[key]
    return !!offer && (
      <div className="offer isnew">
        <span>Package: {key === 'language' ? languageName(offer) : offer}</span>
        <button type="button" className="button" onClick={() => onChange({ ...draft, book: { ...book, [key]: offer }, offers: dropOffer(key), fresh: { ...fresh, fields: [...fresh.fields, key] } })}>Use</button>
        <button type="button" className="button x" aria-label={`Leave out the package's ${SINGLES[key].toLowerCase()}`} onClick={() => onChange({ ...draft, offers: dropOffer(key) })}>✕</button>
      </div>
    )
  }
  return (
    <>
      <section className="sec" data-section="0">
        {head(1)}
        {book.vias.map((v) => (
          <ViaSlip key={v.id} via={v} onChange={(next) => set({ vias: book.vias.map((o) => (o.id === next.id ? next : o)) })}
            onRemove={() => set({ vias: book.vias.filter((o) => o.id !== v.id) })} />
        ))}
        <div className="buttons start-buttons">
          {(['award', 'social', 'personal'] as const).map((t) => (
            <button key={t} type="button" className="button" onClick={() => set({ vias: [...book.vias, newVia(t)] })}>+ {t[0].toUpperCase() + t.slice(1)}</button>
          ))}
        </div>
      </section>
      <section className="sec" data-section="1">
        {head(2)}
        <div className="headline"><h1>{shownName(preview, 'title') || 'Untitled'}</h1><p>{shownName(preview, 'author')}</p></div>
        <Names field="title" rows={draft.titles} language={book.language} fresh={fresh.title} onChange={(titles) => onChange({ ...draft, titles })} />
        <Names field="author" rows={draft.authors} language={book.language} fresh={fresh.author} onChange={(authors) => onChange({ ...draft, authors })} />
        {arriving('language', <Line label="Original language">
          <select value={book.language} onChange={(e) => set({ language: e.target.value })}>
            <option value="">Not set</option>
            {Object.entries(LANGUAGES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </Line>)}
        {fromPackage('language')}
        {arriving('cover', <Line label="Cover link"><input value={book.cover ?? ''} placeholder="Empty: the ebook link gives the cover" onChange={(e) => set({ cover: e.target.value })} /></Line>)}
        {fromPackage('cover')}
        {arriving('description', <label className="area"><span>Description:</span>
          <textarea lang={book.language || undefined} value={book.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
        </label>)}
        {fromPackage('description')}
        <label className="area"><span>English description:</span>
          <textarea value={book.altDescription ?? ''} onChange={(e) => set({ altDescription: e.target.value })} />
        </label>
      </section>
      <section className="sec" data-section="2">
        {head(3)}
        <div className="radios" role="radiogroup" aria-label="Is there an ebook?">
          <b>Is there an ebook?</b>
          <label className="check"><input type="radio" name={radios} checked={hasEbook === 'yes'} onChange={() => set({ noEbook: false, ebooks: [newEbook(preview)] })} />Yes</label>
          <label className="check"><input type="radio" name={radios} checked={hasEbook === 'no'} onChange={() => answer('no')} />No</label>
          <label className="check"><input type="radio" name={radios} checked={hasEbook === 'unchecked'} onChange={() => answer('unchecked')} />Not checked</label>
        </div>
        {book.ebooks.map((e) => (
          <EbookSlip key={e.id} ebook={e} fresh={fresh.ebooks.includes(e.id)} onChange={(next) => set({ ebooks: book.ebooks.map((o) => (o.id === next.id ? next : o)) })}
            onRemove={() => set({ ebooks: book.ebooks.filter((o) => o.id !== e.id) })} />
        ))}
        {book.ebooks.length > 0 && <div className="buttons start-buttons"><button type="button" className="button" onClick={() => set({ ebooks: [...book.ebooks, newEbook(preview)] })}>+ Ebook</button></div>}
        {asking && <Ask text="Remove the ebooks entered for this book?" onCancel={() => setAsking(null)}
          choices={[['Remove', () => { set({ noEbook: asking === 'no', ebooks: [] }); setAsking(null) }]]} />}
      </section>
      <section className="sec" data-section="3">
        {head(4)}
        <label className="area"><span className="sr">Notes</span><textarea value={book.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
      </section>
    </>
  )
}

type Asking = { kind: 'close'; id: string } | { kind: 'window' } | { kind: 'delete' | 'stale' | 'twins' | 'title' | 'about' } | null
/** Actions only, `null` draws a divider. The places to go are the tabs below. */
const TOOLBAR: ([string, IconName] | null)[] = [['New', 'bk'], ['Open', 'folder'], ['Save', 'documents'], null, ['Twins', 'find'], ['Explorer', 'explorer']]
const PLACES: [View, string, IconName][] = [['home', 'Home', 'home'], ['bench', 'Bench', 'bk'], ['packages', 'Packages', 'package']]
let splashed = false

export function Bindery({ win, active }: { win: Win; active: boolean }) {
  const bench = useBench()
  const { data } = useStore()
  const [asking, setAsking] = useState<Asking>(null)
  const [splash, setSplash] = useState(!splashed)
  const sheet = useRef<HTMLDivElement>(null)
  const [home, setHome] = usePref('home', '')
  const [note, setNote] = useState('')
  const [tools, setTools] = usePref('bindery-toolbar', true)
  const [status, setStatus] = usePref('bindery-statusbar', true)
  const [workPane, setWorkPane] = usePref('bindery-work', true)
  // The Edit menu takes the focus, so remember which field had it.
  const [field, setField] = useState<ReturnType<typeof textBox>>(null)
  const view = bench.view
  const atBench = view === 'bench'
  useEffect(() => {
    if (!splash) return
    splashed = true
    const t = setTimeout(() => setSplash(false), 900)
    return () => clearTimeout(t)
  }, [splash])

  const stored = (id: string) => data.books.records.find((b) => b.id === id)
  const recordFor = (id: string) => (bench.drafts[id] ? recordOf(bench.drafts[id]) : stored(id))
  // A book deleted elsewhere leaves the bench, unless it has edits waiting.
  const open = bench.open.filter((id) => stored(id) || bench.drafts[id])
  const id = open.includes(bench.active) ? bench.active : (open[0] ?? '')
  const record = id ? recordFor(id) : undefined
  const draft = id ? (bench.drafts[id] ?? (stored(id) && draftOf(stored(id)!))) : undefined
  /** Changed and not yet saved. */
  const dirty = (key: string) => {
    const d = bench.drafts[key], s = stored(key)
    return !!d && (!s || JSON.stringify(recordOf(d)) !== JSON.stringify(recordOf(draftOf(s))))
  }
  const fileOf = (b: Book | undefined) => fileName((b && shownName(b, 'title')) || '', 'bk')

  const commit = (key: string, anyway = false) => {
    const d = getBench().drafts[key]
    if (!d) return true
    const s = stored(key)
    if (!anyway && s && d.base && s.updatedAt !== d.base) return setAsking({ kind: 'stale' }), false
    if (!save(key)) return setAsking({ kind: 'title' }), false
    return true
  }
  const close = (key: string) => (dirty(key) ? (activate(key), setAsking({ kind: 'close', id: key })) : closeBook(key))
  const exit = () => (open.some(dirty) ? setAsking({ kind: 'window' }) : closeWindow(win.key))
  const jump = (n: number) => sheet.current?.querySelector(`[data-section="${n}"]`)?.scrollIntoView({ block: 'start' })

  const actions: Record<string, (() => void) | undefined> = {
    Home: () => show('home'),
    Save: atBench && id && dirty(id) ? () => void commit(id) : undefined,
    Open: () => openWindow('folder', 'books'),
    New: newOnBench,
    Packages: () => show('packages'),
    Twins: atBench && record ? () => setAsking({ kind: 'twins' }) : undefined,
    Explorer: () => openWindow('explorer', 'books'),
  }
  const count: Partial<Record<View, number>> = { bench: open.length, packages: bench.packages.length + bench.shipments.length }
  const named = (label: string, n = 0) => (n > 0 ? `${label} (${n})` : label)
  const toggle = (label: string, on: boolean, set: (v: boolean) => void): Entry => ({ label, checked: on, run: () => set(!on) })
  const menus = [
    { label: 'File', items: [
      { label: 'New Book File', run: newOnBench }, { label: 'Open...', run: actions.Open }, null,
      { label: 'Save', run: actions.Save }, { label: 'Revert', run: id && dirty(id) && stored(id) ? () => revert(id) : undefined },
      { label: 'Delete...', run: stored(id) ? () => setAsking({ kind: 'delete' }) : undefined }, null,
      { label: 'Close Book', run: id ? () => close(id) : undefined }, { label: 'Exit', key: 1, run: exit },
    ] },
    { label: 'Edit', items: editEntries(field?.isConnected ? field : null) },
    { label: 'View', items: [
      ...PLACES.map(([to, label]): Entry => ({ label: named(label, to === 'packages' ? count.packages : 0), dot: view === to, run: () => show(to) })),
      null, toggle('Toolbar', tools, setTools), toggle('Status Bar', status, setStatus), toggle('Work Left', workPane, setWorkPane),
      null, { label: 'Show in Explorer', key: 8, run: actions.Explorer },
    ] },
    { label: 'Book', items: SECTIONS.map((s, n) => ({ label: s, run: atBench && record ? () => jump(n) : undefined })) },
    { label: 'Window', items: open.length ? open.map((k) => ({ label: fileOf(recordFor(k)), dot: k === id, run: () => activate(k) })) : [{ label: '(Empty)' }] },
    { label: 'Help', items: [{ label: 'About The Bindery', run: () => setAsking({ kind: 'about' }) }] },
  ]
  const onKeys = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault()
      if (atBench && id) commit(id)
    }
  }
  // A book dragged in opens. In Packages it becomes the destination instead, which that view handles.
  const carriesBook = (e: DragEvent) => e.dataTransfer.types.includes(BOOK_DRAG)
  const over = (e: DragEvent) => { if (carriesBook(e)) e.preventDefault() }
  const drop = (e: DragEvent) => {
    if (!carriesBook(e)) return
    e.preventDefault()
    if (view === 'packages' && bench.packages.length + bench.shipments.length) return
    const book = stored(e.dataTransfer.getData(BOOK_DRAG))
    if (!book) return
    openOnBench(book.id)
    focusWindow(win.key)
  }
  const todo = record ? work(record) : []
  const next = todo.find((t) => !t.done)
  const twins = record ? sameTitle(record, data.books.records) : []
  const shut = () => setAsking(null)
  const matches: Record<string, number> = { Twins: atBench ? twins.length : 0 }

  return (
    <>
      <Frame win={win} title={view === 'home' ? 'The Bindery - Home' : view === 'packages' ? 'The Bindery - Packages' : record ? `The Bindery - ${fileOf(record)}` : 'The Bindery'} icon="bindery" active={active} onClose={exit}>
        <div className="bindery" onKeyDown={onKeys} onDragOver={over} onDrop={drop}
          onFocus={(e) => { const box = textBox(e.target); if (box) setField(box) }}>
          {splash && <div className="splash" role="status"><Icon name="bindery" /><div><h1>The Bindery</h1><p>A workbench for .bk files</p></div></div>}
          <MenuBar menus={menus} />
          {tools && (
            <div className="tools">
              {TOOLBAR.map((tool, i) => {
                if (!tool) return <i key={i} className="sep" aria-hidden="true" />
                const [label, icon] = tool
                return (
                  <button key={label} type="button" className="button" title={label === 'Explorer' ? 'Show in Explorer' : undefined} disabled={!actions[label]} onClick={actions[label]}>
                    <Icon name={icon} size={16} />{named(label, matches[label])}
                  </button>
                )
              })}
            </div>
          )}
          <nav className="places" aria-label="Places">
            {PLACES.map(([to, label, icon]) => (
              <button key={to} type="button" aria-current={view === to ? 'page' : undefined} onClick={() => show(to)}>
                <Icon name={icon} size={16} />{named(label, count[to])}
              </button>
            ))}
          </nav>
          {!home ? <div className="floor empty" /> : view === 'home' ? <Home /> : view === 'packages' ? <Packages onNothing={() => setNote('Nothing new in that package')} /> : draft && record ? (
            <div className="floor">
              <div className="specimen">
                <p className="label">On the bench</p>
                <div className="mat"><Cover book={record} title={shownName(record, 'title')} author={shownName(record, 'author')} /></div>
                <p className="fname">{fileOf(record)}</p>
                <p className="stampbox">{STATUS[availability(record)]}</p>
              </div>
              <div className="worksheet" ref={sheet} key={id}>
                <Worksheet draft={draft} onChange={change} />
              </div>
              {workPane && <div className="todo-pane">
                <p className="label">Work left</p>
                <p>Click an item to go there.</p>
                {todo.map((t) => (
                  <button key={t.label} type="button" className={t.done ? 'button todo done' : 'button todo'} onClick={() => jump(t.section)}>
                    <span className="mark" aria-hidden="true">{t.done ? '✓' : '!'}</span><span className="what">{t.label}</span>
                    <span aria-hidden="true">▶</span><span className="sr">{t.done ? ', done' : ', missing'}</span>
                  </button>
                ))}
                <div className="meter" aria-hidden="true"><i style={{ width: `${(todo.filter((t) => t.done).length / todo.length) * 100}%` }} /></div>
                <p>{todo.filter((t) => t.done).length} of {todo.length} done</p>
                {next && <><p className="label">Next</p><p>{next.next}</p></>}
              </div>}
            </div>
          ) : (
            <div className="floor empty"><p>The bench is empty. Drag a book here, or choose one from Home.</p></div>
          )}
          <div className="booktabs" role="tablist" aria-label="Books on the bench">
            {open.map((k) => (
              <span key={k} className={k === id ? 'on' : ''}>
                <button type="button" role="tab" aria-selected={k === id} onClick={() => activate(k)}>{fileOf(recordFor(k))}{dirty(k) && ' ●'}</button>
                <button type="button" className="shut" aria-label={`Close ${fileOf(recordFor(k))}`} onClick={() => close(k)}>✕</button>
              </span>
            ))}
          </div>
          {status && <p className="statusbar">
            <span>{!atBench ? '' : id && dirty(id) ? (bench.drafts[id]?.packages ? 'Orange bar: new. Save keeps it, ✕ or Remove leaves it out.' : 'Changed, not saved') : note || (id ? 'Saved' : '')}</span>
            <span>{open.length} {open.length === 1 ? 'book' : 'books'} on the bench</span>
          </p>}
        </div>
      </Frame>
      {!home && !splash && <HomeFolder file={record && atBench ? fileOf(record) : ''} onCancel={() => closeWindow(win.key)} onDone={() => setHome('books')} />}
      {asking?.kind === 'close' && <Ask text={`Save changes to ${fileOf(recordFor(asking.id))}?`} onCancel={shut} choices={[
        ['Yes', () => { shut(); if (commit(asking.id)) closeBook(asking.id) }], ['No', () => { shut(); closeBook(asking.id) }]]} />}
      {asking?.kind === 'window' && <Ask text="Save the changed books?" onCancel={shut} choices={[
        ['Yes', () => { shut(); if (open.filter(dirty).every((k) => commit(k))) closeWindow(win.key) }],
        ['No', () => { open.filter(dirty).forEach((k) => (stored(k) ? revert(k) : closeBook(k))); shut(); closeWindow(win.key) }]]} />}
      {asking?.kind === 'delete' && <Ask text={`Move ${fileOf(record)} to the Recycle Bin?`} onCancel={shut}
        choices={[['Delete', () => { store.remove('books', id); closeBook(id); shut() }]]} />}
      {asking?.kind === 'stale' && <Ask text="This book was changed elsewhere since you started editing it." onCancel={shut}
        choices={[['Save Anyway', () => { shut(); commit(id, true) }], ['Use Theirs', () => { revert(id); shut() }]]} />}
      {(asking?.kind === 'title' || asking?.kind === 'twins' || asking?.kind === 'about') && (
        <Dialog title="The Bindery" onClose={shut}>
          <div className="body">
            {asking.kind === 'title' && <p>This book needs a title before it can be saved.</p>}
            {asking.kind === 'about' && <p>The Bindery, a workbench for .bk files.</p>}
            {asking.kind === 'twins' && (twins.length === 0 ? <p>No other book has this title.</p> : <>
              <p>Books with the same title:</p>
              {twins.map((t) => <button key={t.id} type="button" className="button" onClick={() => { openOnBench(t.id); shut() }}>
                {fileOf(t)}{t.language && ` (${languageName(t.language)})`}</button>)}
            </>)}
            <div className="buttons center"><button type="button" className="button default" onClick={shut}>OK</button></div>
          </div>
        </Dialog>
      )}
    </>
  )
}
