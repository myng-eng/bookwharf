// The Chart Room: the workbench for .bk files.
import { type DragEvent, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { type Draft, type View, activate, change, closeBook, closeBooks, draftOf, getBench, newOnBench, openOnBench, recordOf, revert, save, show, useBench } from '../../core/bench'
import { BOOKS_DRAG, BOOK_DRAG, fileName } from '../../core/files'
import { ToTheLocker, sendDown } from '../locker/Locker'
import { Icon, type IconName } from '../../ui/icons'
import { galleon } from '../../ui/ship'
import { CHART, course, mark } from '../../ui/voyage'
import { Pixels, type Layer } from '../../ui/Pixels'
import {
  AVAILABILITY, type AwardResult, type Book, EBOOK_STATUS, type Ebook, type EbookStatus, LANGUAGES, RESULTS, type Via, VIA_TYPES, availability, coverUrl,
  languageName, newEbook, newVia, safeUrl, sameTitle,
} from '../../core/model'
import { type Field, NAME_KINDS, type Row, retype, shownName } from '../../core/names'
import { NOTHING, SINGLES, type Single } from '../../core/packages'
import { usePref } from '../../core/prefs'
import { store, useStore } from '../../core/store'
import { type Win, closeWindow, focusWindow, openWindow } from '../../shell/wm'
import { work } from '../../core/work'
import { Art } from '../../ui/Art'
import { Dialog } from '../../ui/Dialog'
import { Flag } from '../../ui/Flag'
import { Frame } from '../../shell/Frame'
import { type Entry, MenuBar } from '../../ui/Menu'
import { Home, HomeFolder } from './Home'
import { Packages } from './Packages'
import { pasted } from '../../core/parrotry'
import { PARROTS } from '../../ui/parrots'
import { Parrot } from '../../ui/Parrot'
import { Select } from '../../ui/Select'
import { editEntries, textBox } from '../../shell/TextMenu'
import { DeckList, DeckTabs } from './DeckTabs'
import { openBindery, openBooks } from './openBooks'

export { openBindery }

const SECTIONS = ['Intel', 'Book', 'Ships', "Captain's Log"]
const SPLASH: Layer[] = [{
  art: CHART, view: [0, 0, 180, 100], sprites: [{ sprite: galleon(62), x: 48, y: 182 }],
  text: [{ words: 'Chart Room', x: 180, y: 48, size: 33, bold: true }, { words: 'Where books are charted', x: 180, y: 184, size: 11 }],
}]
const SMALL_SHIP = galleon(34)
/** The work list's picture: the ship closes on the chest as checks are done. */
const Course = ({ done, total }: { done: number; total: number }) => (
  <Pixels width={132} height={32} layers={[{ art: course(done, total), view: [0, 0, 124, 30], sprites: [{ sprite: SMALL_SHIP, x: ((2 + (done / total) * 72 + 14) * 132) / 124, y: 31 }] }]} />
)

/** A message with its answers. The first is the default unless `cancel` is. */
function Ask({ text, names, choices, onCancel, toLocker, cancelDefault }: { text: string; names?: string[]; choices: [string, () => void][]; onCancel: () => void; toLocker?: boolean; cancelDefault?: boolean }) {
  return (
    <Dialog title="Chart Room" onClose={onCancel}>
      <div className="body">
        {toLocker ? <ToTheLocker><p>{text}</p></ToTheLocker> : <p>{text}</p>}
        {names && <p>{names.slice(0, 5).map((n, i) => <span key={i}>{n}<br /></span>)}{names.length > 5 && `and ${names.length - 5} more`}</p>}
        <div className="buttons center">
          {choices.map(([label, run], i) => <button key={label} type="button" className={i === 0 && !cancelDefault ? 'button default' : 'button'} onClick={run}>{label}</button>)}
          <button type="button" className={cancelDefault ? 'button default' : 'button'} onClick={onCancel}>Cancel</button>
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
          <button type="button" className="star" aria-pressed={r.shown} aria-label={`Show ${label.toLowerCase()} ${i + 1}`} data-tip="Show this one"
            onClick={() => onChange(rows.map((o, n) => ({ ...o, shown: n === i })))}>{r.shown ? '★' : '☆'}</button>
          <Select label={`${label} ${i + 1} is${r.machine ? ', machine translated' : ''}`} value={r.kind} options={Object.entries(NAME_KINDS)} icons={r.machine ? { [r.kind]: <Parrot code={language in PARROTS ? language : 'pt'} size={14} head /> } : undefined} onChange={(v) => patch(i, { kind: v as Row['kind'] })} />
          <input aria-label={`${label} ${i + 1}`} value={r.text} lang={r.kind === 'original' ? language || undefined : undefined}
            data-first={(field === 'title' && i === 0) || undefined} onChange={(e) => {
              const undone = (e.nativeEvent as InputEvent).inputType?.startsWith('history')
              patch(i, retype(r, e.target.value, undone ? 'history' : pasted()))
            }} />
          <button type="button" className="button x" aria-label={`Remove ${label.toLowerCase()} ${i + 1}`} disabled={rows.length === 1}
            onClick={() => { const left = rows.filter((_, n) => n !== i); onChange(r.shown ? left.map((o, n) => ({ ...o, shown: n === 0 })) : left) }}>✕</button>
        </div>
      ))}
      <div className="nadd"><button type="button" className="button" onClick={() => onChange([...rows, { text: '', kind: '', shown: false }])}>+ Name</button></div>
    </div>
  )
}

export function ViaSlip({ via, onChange, onRemove }: { via: Via; onChange: (v: Via) => void; onRemove?: () => void }) {
  const { data } = useStore()
  const text = (label: string, value: string, set: (v: string) => void) => <Line label={label}><input value={value} onChange={(e) => set(e.target.value)} /></Line>
  return (
    <div className="slip">
      <p><b>{VIA_TYPES[via.type]}</b>
        {onRemove && <button type="button" className="button" onClick={onRemove}>Remove</button>}</p>
      {via.type === 'personal' && text('Note', via.note, (note) => onChange({ ...via, note }))}
      {via.type === 'social' && <>
        {text('Where', via.source, (source) => onChange({ ...via, source }))}
        {text('Post link', via.link, (link) => onChange({ ...via, link }))}
      </>}
      {via.type === 'award' && <>
        <Line label="Award">
          <Select value={via.awardId} onChange={(awardId) => onChange({ ...via, awardId })}
            options={[['', data.awards.records.length ? 'Choose an award' : 'No awards yet'], ...[...data.awards.records].sort((a, b) => a.title.localeCompare(b.title)).map((a) => [a.id, a.title] as const)]} />
        </Line>
        {text('Year', via.year, (year) => onChange({ ...via, year }))}
        {text('Sub prize', via.subPrize, (subPrize) => onChange({ ...via, subPrize }))}
        <Line label="Result">
          <Select value={via.result} onChange={(v) => onChange({ ...via, result: v as AwardResult })} options={[['', 'Not set'], ...Object.entries(RESULTS)]} />
        </Line>
      </>}
    </div>
  )
}

function EbookSlip({ ebook, fresh, onChange, onRemove }: { ebook: Ebook; fresh: boolean; onChange: (e: Ebook) => void; onRemove: () => void }) {
  const link = safeUrl(ebook.link)
  return (
    <div className={fresh ? 'slip isnew' : 'slip'}>
      <p><b className="ship"><Icon name="ship" size={16} /><Flag language={ebook.language} />{ebook.language && ebook.language !== 'other' ? `${languageName(ebook.language)} ship` : 'Ship'}</b><button type="button" className="button" onClick={onRemove}>Remove</button></p>
      <Line label="Title"><input value={ebook.title} onChange={(e) => onChange({ ...ebook, title: e.target.value })} /></Line>
      <Line label="Language">
        <Select value={ebook.language} onChange={(language) => onChange({ ...ebook, language })} options={[['', 'Not set'], ...Object.entries(LANGUAGES)]} />
      </Line>
      <Line label="Status">
        <Select value={ebook.status} onChange={(v) => onChange({ ...ebook, status: v as EbookStatus })}
          options={Object.entries(EBOOK_STATUS)} />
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
        <span>Crate: {key === 'language' ? languageName(offer) : offer}</span>
        <button type="button" className="button" onClick={() => onChange({ ...draft, book: { ...book, [key]: offer }, offers: dropOffer(key), fresh: { ...fresh, fields: [...fresh.fields, key] } })}>Use</button>
        <button type="button" className="button x" aria-label={`Leave out the crate's ${SINGLES[key].toLowerCase()}`} onClick={() => onChange({ ...draft, offers: dropOffer(key) })}>✕</button>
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
            <button key={t} type="button" className="button" onClick={() => set({ vias: [...book.vias, newVia(t)] })}>+ {VIA_TYPES[t]}</button>
          ))}
        </div>
      </section>
      <section className="sec" data-section="1">
        {head(2)}
        <div className="headline"><h1>{shownName(preview, 'title') || 'Untitled'}</h1><p>{shownName(preview, 'author')}</p></div>
        <Names field="title" rows={draft.titles} language={book.language} fresh={fresh.title} onChange={(titles) => onChange({ ...draft, titles })} />
        <Names field="author" rows={draft.authors} language={book.language} fresh={fresh.author} onChange={(authors) => onChange({ ...draft, authors })} />
        {arriving('language', <Line label="Original language">
          <Select value={book.language} onChange={(language) => set({ language })} options={[['', 'Not set'], ...Object.entries(LANGUAGES)]} />
        </Line>)}
        {fromPackage('language')}
        {arriving('cover', <Line label="Cover link"><input value={book.cover ?? ''} placeholder="Empty: the ship link gives the cover" onChange={(e) => set({ cover: e.target.value })} /></Line>)}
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
        <div className="radios" role="radiogroup" aria-label="Is there a ship?">
          <b>Is there a ship?</b>
          <label className="check"><input type="radio" name={radios} checked={hasEbook === 'yes'} onChange={() => set({ noEbook: false, ebooks: [newEbook(preview)] })} />Yes</label>
          <label className="check"><input type="radio" name={radios} checked={hasEbook === 'no'} onChange={() => answer('no')} />No</label>
          <label className="check"><input type="radio" name={radios} checked={hasEbook === 'unchecked'} onChange={() => answer('unchecked')} />Not checked</label>
        </div>
        {book.ebooks.map((e) => (
          <EbookSlip key={e.id} ebook={e} fresh={fresh.ebooks.includes(e.id)} onChange={(next) => set({ ebooks: book.ebooks.map((o) => (o.id === next.id ? next : o)) })}
            onRemove={() => set({ ebooks: book.ebooks.filter((o) => o.id !== e.id) })} />
        ))}
        {book.ebooks.length > 0 && <div className="buttons start-buttons"><button type="button" className="button" onClick={() => set({ ebooks: [...book.ebooks, newEbook(preview)] })}>+ Ship</button></div>}
        {asking && <Ask cancelDefault text="Remove the ships entered for this book?" onCancel={() => setAsking(null)}
          choices={[['Remove', () => { set({ noEbook: asking === 'no', ebooks: [] }); setAsking(null) }]]} />}
      </section>
      <section className="sec" data-section="3">
        {head(4)}
        <label className="area"><span className="sr">Captain's Log</span><textarea value={book.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
      </section>
    </>
  )
}

type Asking = { kind: 'close'; id: string } | { kind: 'closing'; ids: string[]; unsaved: string[]; window: boolean } | { kind: 'list' | 'delete' | 'stale' | 'twins' | 'title' | 'about' } | null
/** Actions only, `null` draws a divider. The places to go are the tabs below. */
const TOOLBAR: ([string, IconName] | null)[] = [['New', 'bk'], ['Open', 'folder'], ['Save', 'documents'], null, ['Twins', 'find'], ['Explorer', 'explorer']]
const PLACES: [View, string, IconName][] = [['home', 'Home', 'home'], ['bench', 'Deck', 'bk'], ['packages', 'Crates', 'package']]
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

  const byId = new Map(data.books.records.map((b) => [b.id, b]))
  const stored = (id: string) => byId.get(id)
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
    // The question that follows is about the book in front, so bring this one there.
    if (!anyway && s && d.base && s.updatedAt !== d.base) return activate(key), setAsking({ kind: 'stale' }), false
    if (!save(key)) return activate(key), setAsking({ kind: 'title' }), false
    return true
  }
  const close = (key: string) => (dirty(key) ? (activate(key), setAsking({ kind: 'close', id: key })) : closeBook(key))
  const finish = (ids: string[], window: boolean) => {
    closeBooks(ids)
    setAsking(null)
    if (window) closeWindow(win.key)
  }
  /** Closes several books, and the Chart Room with them if `window`, asking once about unsaved ones. */
  const closeMany = (ids: string[], window: boolean) => {
    const unsaved = ids.filter(dirty)
    if (unsaved.length) setAsking({ kind: 'closing', ids, unsaved, window })
    else finish(ids, window)
  }
  const exit = () => closeMany(getBench().open, true)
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
      { label: 'New Book', run: newOnBench }, { label: 'Open...', run: actions.Open }, null,
      { label: 'Save', run: actions.Save }, { label: 'Revert', run: id && dirty(id) && stored(id) ? () => revert(id) : undefined },
      { label: 'Delete...', run: stored(id) ? () => setAsking({ kind: 'delete' }) : undefined }, null,
      { label: 'Close Book', run: id ? () => close(id) : undefined },
      { label: 'Close Books...', key: 6, run: open.length ? () => setAsking({ kind: 'list' }) : undefined }, { label: 'Exit', key: 1, run: exit },
    ] },
    { label: 'Edit', items: editEntries(field?.isConnected ? field : null) },
    { label: 'View', items: [
      ...PLACES.map(([to, label]): Entry => ({ label: named(label, to === 'packages' ? count.packages : 0), dot: view === to, run: () => show(to) })),
      null, toggle('Toolbar', tools, setTools), toggle('Status Bar', status, setStatus), toggle('Work Left', workPane, setWorkPane),
      null, { label: 'Show in Explorer', key: 8, run: actions.Explorer },
    ] },
    { label: 'Book', items: SECTIONS.map((s, n) => ({ label: s, run: atBench && record ? () => jump(n) : undefined })) },
    { label: 'Window', items: open.length ? [
      ...open.slice(0, 9).map((k): Entry => ({ label: fileOf(recordFor(k)), dot: k === id, run: () => activate(k) })),
      ...(open.length > 9 ? [null, { label: 'More Books...', run: () => setAsking({ kind: 'list' }) }] : []),
    ] : [{ label: '(Empty)' }] },
    { label: 'Help', items: [{ label: 'About the Chart Room', run: () => setAsking({ kind: 'about' }) }] },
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
    const held = e.dataTransfer.getData(BOOK_DRAG)
    const ids = (e.dataTransfer.getData(BOOKS_DRAG) || held).split('\n').filter(stored)
    if (!ids.length) return
    openBooks(ids, stored(held) ? held : undefined)
    focusWindow(win.key)
  }
  const todo = record ? work(record) : []
  const next = todo.find((t) => !t.done)
  const twins = record ? sameTitle(record, data.books.records) : []
  const shut = () => setAsking(null)
  const matches: Record<string, number> = { Twins: atBench ? twins.length : 0 }

  return (
    <>
      <Frame win={win} title={view === 'home' ? 'Chart Room - Home' : view === 'packages' ? 'Chart Room - Crates' : record ? `Chart Room - ${fileOf(record)}` : 'Chart Room'} icon="bindery" active={active} onClose={exit}>
        <div className="bindery" onKeyDown={onKeys} onDragOver={over} onDrop={drop}
          onFocus={(e) => { const box = textBox(e.target); if (box) setField(box) }}>
          {splash && <div className="splash" role="status"><span className="sr">Chart Room. Where books are charted</span><div className="chartart"><Pixels width={360} height={200} layers={SPLASH} /></div></div>}
          <MenuBar menus={menus} />
          {tools && (
            <div className="tools">
              {TOOLBAR.map((tool, i) => {
                if (!tool) return <i key={i} className="sep" aria-hidden="true" />
                const [label, icon] = tool
                return (
                  <button key={label} type="button" className="button" data-tip={label === 'Explorer' ? 'Show in Explorer' : undefined} disabled={!actions[label]} onClick={actions[label]}>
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
          {!home ? <div className="floor empty" /> : view === 'home' ? <Home /> : view === 'packages' ? <Packages onNothing={() => setNote('Nothing new in that crate')} /> : draft && record ? (
            <div className="floor">
              <div className="specimen">
                <p className="label">On deck</p>
                <div className="mat"><Cover book={record} title={shownName(record, 'title')} author={shownName(record, 'author')} /></div>
                <p className="fname">{fileOf(record)}</p>
                <p className="stampbox">{AVAILABILITY.find((a) => a.key === availability(record))!.label}</p>
              </div>
              <div className="worksheet" ref={sheet} key={id}>
                <Worksheet draft={draft} onChange={change} />
              </div>
              {workPane && <div className="todo-pane">
                <p className="label">Work left</p>
                <p>Click an item to go there.</p>
                {todo.map((t) => (
                  <button key={t.label} type="button" className={t.done ? 'button todo done' : 'button todo'} onClick={() => jump(t.section)}>
                    <span className="mark"><Art art={mark(t.done)} grid={[16, 16]} width={16} height={16} /></span><span className="what">{t.label}</span>
                    <span aria-hidden="true">▶</span><span className="sr">{t.done ? ', done' : ', missing'}</span>
                  </button>
                ))}
                <div className="course"><Course done={todo.filter((t) => t.done).length} total={todo.length} /></div>
                <p>{todo.filter((t) => t.done).length} of {todo.length} done</p>
                {next && <><p className="label">Next</p><p>{next.next}</p></>}
              </div>}
            </div>
          ) : (
            <div className="floor empty"><p>The deck is empty. Drag a book here, or choose one from Home.</p></div>
          )}
          <DeckTabs ids={open} active={id} name={(k) => fileOf(recordFor(k))} unsaved={dirty} onPick={activate} onClose={close} onMore={() => setAsking({ kind: 'list' })} />
          {status && <p className="statusbar">
            <span>{!atBench ? '' : id && dirty(id) ? (bench.drafts[id]?.packages ? 'Orange bar: new. Save keeps it, ✕ or Remove leaves it out.' : 'Changed, not saved') : note || (id ? 'Saved' : '')}</span>
            <span>{open.length} {open.length === 1 ? 'book' : 'books'} on deck</span>
          </p>}
        </div>
      </Frame>
      {!home && !splash && <HomeFolder file={record && atBench ? fileOf(record) : ''} onCancel={() => closeWindow(win.key)} onDone={() => setHome('books')} />}
      {asking?.kind === 'close' && <Ask text={`Save changes to ${fileOf(recordFor(asking.id))}?`} onCancel={shut} choices={[
        ['Yes', () => { shut(); if (commit(asking.id)) closeBook(asking.id) }], ['No', () => { shut(); closeBook(asking.id) }]]} />}
      {asking?.kind === 'list' && <DeckList ids={open} active={id} name={(k) => fileOf(recordFor(k))} unsaved={dirty} onCancel={shut}
        onGo={(k) => { activate(k); shut() }} onClose={(ids) => closeMany(ids, false)} />}
      {asking?.kind === 'closing' && <Ask onCancel={shut}
        text={asking.unsaved.length === 1 ? `Save changes to ${fileOf(recordFor(asking.unsaved[0]!))}?` : `Save changes to ${asking.unsaved.length} books?`}
        names={asking.unsaved.length > 1 ? asking.unsaved.map((k) => fileOf(recordFor(k))) : undefined} choices={[
          ['Yes', () => { shut(); if (asking.unsaved.every((k) => commit(k))) finish(asking.ids, asking.window) }],
          ['No', () => finish(asking.ids, asking.window)]]} />}
      {asking?.kind === 'delete' && <Ask text={`Send ${fileOf(record)} to Davy Jones' Locker?`} onCancel={shut} toLocker
        choices={[['Yes', () => { const name = fileOf(record); store.remove('books', id); closeBook(id); shut(); sendDown(name) }]]} />}
      {asking?.kind === 'stale' && <Ask cancelDefault text="This book was changed elsewhere since you started editing it." onCancel={shut}
        choices={[['Save Anyway', () => { shut(); commit(id, true) }], ['Use Theirs', () => { revert(id); shut() }]]} />}
      {(asking?.kind === 'title' || asking?.kind === 'twins' || asking?.kind === 'about') && (
        <Dialog title="Chart Room" onClose={shut}>
          <div className="body">
            {asking.kind === 'title' && <p>This book needs a title before it can be saved.</p>}
            {asking.kind === 'about' && <p>The Chart Room, where books are charted.</p>}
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
