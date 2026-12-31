// List Clipper: a wizard that reads a list of books, one table at a time, and sends it to The Bindery.
import { type ClipboardEvent, type ReactNode, useId, useState } from 'react'
import { deliverShipment } from '../bench'
import {
  type AwardFacts, DETAILS, type Detail, type Entry, type Fix, type ListType, type Page, ROLES, type Role, SOURCES, type Setup, type SourceId,
  type Table, awardNamed, build, plan, readRows, setupFor, standing,
} from '../clipper'
import { Icon } from '../icons'
import { LANGUAGES, RESULTS } from '../model'
import { readPref, writePref } from '../prefs'
import { useStore } from '../store'
import { type Win, closeWindow, openWindow } from '../wm'
import { fetchWikipedia, readPage } from '../wikitable'
import { openBindery } from './Bindery'
import { Dialog } from './Dialog'
import { Frame } from './Frame'
import { Group } from './Group'
import { List, useOutside } from './Menu'
import { Counts } from './Shipment'

export const openClipper = () => openWindow('clipper')

/** The import in progress, kept in this browser so closing the window loses nothing. */
interface Job {
  at: number
  source: SourceId
  link: string
  page?: Page
  setups: Setup[]
  type: ListType
  award?: AwardFacts
}
const START: Job = { at: 0, source: 'wikipedia', link: '', setups: [], type: 'award' }

type Step =
  | { kind: 'source' | 'tables' | 'award' | 'summary' }
  | { kind: 'columns' | 'details' | 'books'; table: number; n: number }
const PARTS = { columns: 'Columns', details: 'Details', books: 'Books' }

function stepsOf({ page, setups, type }: Job): Step[] {
  if (!page) return [{ kind: 'source' }]
  const used = setups.flatMap((s, i) => (s.use ? [i] : []))
  return [
    { kind: 'source' }, { kind: 'tables' },
    ...used.flatMap((table, n) => (['columns', 'details', 'books'] as const).map((kind): Step => ({ kind, table, n }))),
    ...(type === 'award' ? [{ kind: 'award' } as const] : []),
    { kind: 'summary' },
  ]
}

const Line = ({ label, children }: { label: string; children: ReactNode }) => <label className="line"><span>{label}</span>{children}</label>

function Choices({ value, options, onChange }: { value: string; options: Record<string, string>; onChange: (v: string) => void }) {
  return <select value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(options).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
}
const languages = { '': 'Not set', ...LANGUAGES }
const results = { '': 'Not set', ...RESULTS }

function Preview({ table, rows }: { table: Table; rows: number }) {
  return (
    <div className="listview">
      <table>
        <thead><tr>{table.header.map((h, i) => <th key={i}>{h || `Column ${i + 1}`}</th>)}</tr></thead>
        <tbody>{table.rows.slice(0, rows).map((r, y) => <tr key={y}>{r.map((c, i) => <td key={i}>{c.replace(/\n/g, ' / ')}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function Columns({ table, setup, change }: { table: Table; setup: Setup; change: (s: Partial<Setup>) => void }) {
  const sample = readRows(table, setup).entries[0]
  return <>
    <Preview table={table} rows={3} />
    <Group title="Columns">
      {table.header.map((h, i) => (
        <Line key={i} label={`${h || `Column ${i + 1}`} →`}>
          {/* A role belongs to one column, so choosing it here takes it from another. */}
          <Choices value={setup.roles[i]} options={ROLES} onChange={(role) => change({ roles: setup.roles.map((r, k) => (k === i ? (role as Role) : r === role ? '' : r)) })} />
        </Line>
      ))}
    </Group>
    {sample && <Group title="The first book read this way">
      <p><b>{sample.title || 'No title'}</b>{sample.romanized && ` (${sample.romanized})`} by {sample.author || 'no one'}{sample.year && `, ${sample.year}`}</p>
    </Group>}
  </>
}

function DetailsStep({ setup, type, change }: { setup: Setup; type: ListType; change: (s: Partial<Setup>) => void }) {
  const [adding, setAdding] = useState(false)
  const ref = useOutside(adding, () => setAdding(false))
  const set = (key: Detail, value: string | undefined) => {
    const details = { ...setup.details, [key]: value }
    if (value === undefined) delete details[key]
    change({ details })
  }
  const offered = (Object.keys(DETAILS) as Detail[]).filter((k) => (type === 'award' ? k !== 'note' : k !== 'subPrize' && k !== 'result'))
  const added = offered.filter((k) => setup.details[k] !== undefined)
  const rest = offered.filter((k) => setup.details[k] === undefined)
  const read = (k: Detail) => (k === 'year' || k === 'author' ? `${DETAILS[k]} (replaces what was read)` : DETAILS[k])
  return (
    <Group title="Details for every book in this table">
      {added.map((k) => (
        <div className="pitem" key={k}>
          <span>{DETAILS[k]}:</span>
          {k === 'language' ? <Choices value={setup.details[k]!} options={languages} onChange={(v) => set(k, v)} />
            : k === 'result' ? <Choices value={setup.details[k]!} options={results} onChange={(v) => set(k, v)} />
              : <input aria-label={DETAILS[k]} value={setup.details[k]} onChange={(e) => set(k, e.target.value)} />}
          <button type="button" className="button x" aria-label={`Remove ${DETAILS[k].toLowerCase()}`} onClick={() => set(k, undefined)}>✕</button>
        </div>
      ))}
      <div className="buttons start-buttons adddetail" ref={ref}>
        <button type="button" className="button" disabled={!rest.length} aria-haspopup="menu" aria-expanded={adding} onClick={() => setAdding(!adding)}>Add Detail ▼</button>
        {adding && <List items={rest.map((k) => ({ label: read(k), run: () => set(k, '') }))} onDone={() => setAdding(false)} />}
      </div>
    </Group>
  )
}

function Books({ table, setup, change }: { table: Table; setup: Setup; change: (s: Partial<Setup>) => void }) {
  const { data } = useStore()
  const books = data.books.records
  const [show, setShow] = useState<'check' | 'all'>('check')
  const [picked, setPicked] = useState('')
  const { entries, noAward } = readRows(table, setup)
  const rows = entries.map((e) => ({ e, at: standing(e, books) }))
  const check = rows.filter((r) => r.at.kind === 'check')
  const current = rows.find((r) => r.e.key === picked) ?? check[0] ?? (show === 'all' ? rows[0] : undefined)
  // The row being worked on stays listed, so it does not vanish under the typing hand.
  const listed = show === 'all' ? rows : rows.filter((r) => r.at.kind === 'check' || r.e.key === current?.e.key)
  const count = (kind: string) => rows.filter((r) => r.at.kind === kind).length
  const fix = (part: Fix) => {
    if (!current) return
    const key = current.e.key
    setPicked(key)
    change({ fixes: { ...setup.fixes, [key]: { ...setup.fixes[key], ...part } } })
  }
  const answer = (part: Fix) => { fix(part); setPicked('') }
  const field = (label: string, key: 'title' | 'author' | 'romanized' | 'english' | 'year', e: Entry) =>
    <Line label={`${label}:`}><input value={e[key]} onChange={(event) => fix({ [key]: event.target.value })} /></Line>
  const why = (r: (typeof rows)[number]) => (r.at.kind === 'check' ? r.at.why : r.at.kind === 'yours' ? 'Yours' : r.at.kind === 'out' ? 'Left out' : 'New')
  const at = current?.at
  return <>
    <p>{count('new')} new, {count('yours')} already yours, {noAward + count('out')} left out, <b>{check.length} to check</b>.</p>
    <Line label="Show:">
      <Choices value={show} options={{ check: `To check (${check.length})`, all: `All books (${rows.length})` }} onChange={(v) => setShow(v as 'check' | 'all')} />
    </Line>
    <div className="listview tall">
      <table>
        <thead><tr><th>Title</th><th>Author</th><th>Year</th><th /></tr></thead>
        <tbody>
          {listed.map((r) => (
            <tr key={r.e.key} className={r.e.key === current?.e.key ? 'on' : ''} onClick={() => setPicked(r.e.key)}>
              <td><button type="button" aria-pressed={r.e.key === current?.e.key} onClick={() => setPicked(r.e.key)}>{r.e.title || '(no title)'}</button></td>
              <td>{r.e.author}</td><td>{r.e.year}</td><td>{why(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {!check.length && <p role="status">Nothing left to check.</p>}
    {current && <>
      <Group title="From the page"><p>{current.e.source}</p></Group>
      <Group title="This book">
        {field('Title', 'title', current.e)}
        {field('Author', 'author', current.e)}
        {field('Romanized title', 'romanized', current.e)}
        {field('English title', 'english', current.e)}
        {field('Year', 'year', current.e)}
        {at?.kind === 'check' && at.twin && <p>You have "{at.twin.title}" by {at.twin.author || 'no author'}.</p>}
        <div className="buttons start-buttons">
          {at?.kind === 'check' && at.twin && <>
            <button type="button" className="button" onClick={() => answer({ same: at.twin!.id })}>Same Book</button>
            <button type="button" className="button" onClick={() => answer({ same: 'new' })}>Different Book</button>
          </>}
          {at?.kind === 'check' && at.why === 'Split from one cell' && <button type="button" className="button" onClick={() => answer({ ok: true })}>Looks Right</button>}
          {current.e.leftOut
            ? <button type="button" className="button" onClick={() => answer({ leftOut: false })}>Put Back</button>
            : <button type="button" className="button" onClick={() => answer({ leftOut: true })}>Leave Out</button>}
        </div>
      </Group>
    </>}
  </>
}

function AwardStep({ award, subPrizes, onChange }: { award: AwardFacts; subPrizes: string[]; onChange: (a: AwardFacts) => void }) {
  const { data } = useStore()
  const radios = useId()
  const awards = [...data.awards.records].sort((a, b) => a.title.localeCompare(b.title))
  const have = awards.find((a) => a.id === award.id) ?? awardNamed(awards, award.title, award.native)
  const text = (label: string, key: 'title' | 'native' | 'link' | 'description') =>
    <Line label={`${label}:`}><input value={award[key]} onChange={(e) => onChange({ ...award, [key]: e.target.value })} /></Line>
  return <>
    <Group title="Award file">
      <label className="check"><input type="radio" name={radios} checked={!have} disabled={!!awardNamed(awards, award.title, award.native)}
        onChange={() => onChange({ ...award, id: crypto.randomUUID() })} />A new award</label>
      <label className="check"><input type="radio" name={radios} checked={!!have} disabled={!awards.length}
        onChange={() => onChange({ ...award, id: awards[0].id })} />One you already have</label>
      {have && <Line label="Award:">
        <select value={have.id} onChange={(e) => onChange({ ...award, id: e.target.value })}>{awards.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select>
      </Line>}
    </Group>
    {have ? <p>Sub prizes it lacks are added. Nothing else in it changes.</p> : (
      <Group title="New award">
        {text('Name', 'title')}
        {text('Original name', 'native')}
        <Line label="Original language:"><Choices value={award.language} options={languages} onChange={(language) => onChange({ ...award, language })} /></Line>
        {text('Link', 'link')}
        {text('Description', 'description')}
        <Line label="Sub prizes:"><input readOnly value={subPrizes.join('; ')} /></Line>
      </Group>
    )}
  </>
}

export function Clipper({ win, active }: { win: Win; active: boolean }) {
  const { data } = useStore()
  const [job, setJob] = useState<Job>(() => readPref<Job>('clipper', START))
  const [asking, setAsking] = useState<'resume' | 'cancel' | null>(() => (job.page ? 'resume' : null))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const radios = useId()
  const save = (next: Job) => {
    setJob(next)
    writePref('clipper', next)
  }
  const steps = stepsOf(job)
  const at = Math.min(job.at, steps.length - 1)
  const step = steps[at]
  const { page } = job
  const table = 'table' in step ? page!.tables[step.table] : undefined
  const setup = 'table' in step ? job.setups[step.table] : undefined
  const change = (part: Partial<Setup>) => {
    if ('table' in step) save({ ...job, setups: job.setups.map((s, i) => (i === step.table ? { ...s, ...part } : s)) })
  }

  const books = data.books.records
  const award = job.award
  const shipment = step.kind === 'summary' && page ? build(page, job.setups, job.type, award, books) : undefined
  const summary = shipment && plan(shipment, data)
  const toCheck = step.kind === 'books' ? readRows(table!, setup!).entries.filter((e) => standing(e, books).kind === 'check').length : 0
  const used = page ? job.setups.flatMap((s, i) => (s.use ? [{ setup: s, table: page.tables[i] }] : [])) : []

  const load = (read: Page) => {
    if (!read.tables.length) return setProblem('No tables were found there.')
    setProblem('')
    save({
      ...job, at: 1, page: read, setups: read.tables.map((t) => setupFor(t, read.language)),
      award: { id: crypto.randomUUID(), title: read.name, native: read.native, language: read.language, description: read.description, link: read.link },
    })
  }
  const paste = (e: ClipboardEvent) => {
    e.preventDefault()
    const html = e.clipboardData.getData('text/html')
    if (!/<table/i.test(html)) return setProblem('The clipboard has no table. Select whole rows on the page and copy again.')
    load(readPage(html, 'Pasted list', ''))
  }
  const go = (to: number) => {
    const target = steps[to]
    // A table not seen before starts with the details of the one before it, apart from what names it.
    if (target?.kind === 'details' && !job.setups[target.table].visited && target.n > 0) {
      const before = steps.find((s) => s.kind === 'details' && s.n === target.n - 1) as Extract<Step, { table: number }>
      const { subPrize: _, year: __, ...copied } = job.setups[before.table].details
      return save({ ...job, at: to, setups: job.setups.map((s, i) => (i === target.table ? { ...s, details: { ...s.details, ...copied }, visited: true } : s)) })
    }
    if (target?.kind === 'details') return save({ ...job, at: to, setups: job.setups.map((s, i) => (i === target.table ? { ...s, visited: true } : s)) })
    save({ ...job, at: to })
  }
  const send = () => {
    openBindery()
    deliverShipment(shipment!)
    writePref('clipper', null)
    closeWindow(win.key)
  }
  const next = async () => {
    if (step.kind === 'summary') return send()
    if (step.kind !== 'source') return go(at + 1)
    // The page already read is kept, with the work done on it.
    if (job.source !== 'wikipedia' || page?.link === job.link.trim()) return go(1)
    setBusy(true)
    setProblem('')
    try {
      load(await fetchWikipedia(job.link))
    } catch (e) {
      setProblem((e as Error).message)
    }
    setBusy(false)
  }
  const blocked = busy
    || (step.kind === 'source' && (job.source === 'wikipedia' ? !job.link.trim() : !page))
    || (step.kind === 'tables' && !used.length)
    || (step.kind === 'columns' && !setup!.roles.includes('title'))
    || (step.kind === 'books' && toCheck > 0)
    || (step.kind === 'summary' && !shipment?.items.length)

  const title = 'table' in step ? `${table!.name}: ${PARTS[step.kind].toLowerCase()}`
    : { source: 'Where is the list?', tables: 'Which tables hold books?', award: 'Check the award', summary: 'Summary' }[step.kind]
  const lead = 'table' in step ? `Table ${step.n + 1} of ${used.length}.` : ''
  const lastBooks = step.kind === 'books' && step.n < used.length - 1

  const nav = (label: string, key: string, on: boolean, sub = false) => <li key={key} className={sub ? 'sub' : undefined} aria-current={on ? 'step' : undefined}>{label}</li>

  return (
    <Frame win={win} title="List Clipper" icon="clipper" active={active}>
      <div className="wizard clipper">
        <div className="art steps">
          <Icon name="clipper" /><b>List<br />Clipper</b>
          <ol aria-label="Steps">
            {nav('Source', 'source', step.kind === 'source')}
            {page && nav('Tables', 'tables', step.kind === 'tables')}
            {used.flatMap((u, n) => {
              const here = 'table' in step && step.n === n
              return [nav(u.table.name, `t${n}`, here), ...(here ? (['columns', 'details', 'books'] as const).map((k) => nav(PARTS[k], `t${n}${k}`, step.kind === k, true)) : [])]
            })}
            {page && job.type === 'award' && nav('Award', 'award', step.kind === 'award')}
            {page && nav('Summary', 'summary', step.kind === 'summary')}
          </ol>
        </div>
        <div className="steppage" key={at}>
          <h2>{title}</h2>
          {lead && <p>{lead}</p>}
          {step.kind === 'source' && <>
            <Group title="Source">
              {SOURCES.map((s) => (
                <label key={s.id} className="check"><input type="radio" name={radios} checked={job.source === s.id} disabled={'later' in s}
                  onChange={() => { setProblem(''); save({ ...job, source: s.id }) }} />{s.name}</label>
              ))}
            </Group>
            {job.source === 'wikipedia' && <Line label="Page link:">
              <input data-first value={job.link} placeholder="https://en.wikipedia.org/wiki/..." onChange={(e) => save({ ...job, link: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter' && !blocked) void next() }} />
            </Line>}
            {job.source === 'paste' && <>
              <p>Select the rows on the page, copy them, then click the box and paste.</p>
              <div className="paste" tabIndex={0} role="textbox" aria-label="Paste tables here" onPaste={paste}>Paste here (Ctrl+V or ⌘V)</div>
            </>}
            {busy && <p role="status">Reading the page...</p>}
            {problem && <p role="alert">{problem}</p>}
          </>}
          {step.kind === 'tables' && page && <>
            <div className="listview">
              <table>
                <thead><tr><th>Table</th><th>Rows</th></tr></thead>
                <tbody>
                  {page.tables.map((t, i) => (
                    <tr key={i}>
                      <td><label className="check"><input type="checkbox" checked={job.setups[i].use}
                        onChange={(e) => save({ ...job, setups: job.setups.map((s, k) => (k === i ? { ...s, use: e.target.checked } : s)) })} />{t.name}</label></td>
                      <td>{t.rows.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {used[0] && <Group title={`First rows of "${used[0].table.name}"`}><Preview table={used[0].table} rows={2} /></Group>}
            <Group title="What is this list?">
              {([['award', 'An award'], ['social', 'Something I saw shared (Social media)'], ['personal', 'My own list (Personal interest)']] as const).map(([type, text]) => (
                <label key={type} className="check"><input type="radio" name={radios} checked={job.type === type} onChange={() => save({ ...job, type })} />{text}</label>
              ))}
            </Group>
          </>}
          {step.kind === 'columns' && <Columns table={table!} setup={setup!} change={change} />}
          {step.kind === 'details' && <DetailsStep setup={setup!} type={job.type} change={change} />}
          {step.kind === 'books' && <Books table={table!} setup={setup!} change={change} />}
          {step.kind === 'award' && award && <AwardStep award={award} onChange={(a) => save({ ...job, award: a })}
            subPrizes={[...new Set(used.flatMap((u) => readRows(u.table, u.setup).entries.map((e) => e.subPrize)).filter(Boolean))]} />}
          {shipment && summary && <>
            {shipment.award && <p>Award: {shipment.award.title} ({summary.award?.created ? 'new' : 'one you have'})</p>}
            <Counts names={shipment.tables.map((t) => t.name)} counts={summary.tables} />
            <p>{summary.created.length} new .bk files. {summary.changed.length} of your books added to. Nothing is saved yet.</p>
          </>}
        </div>
      </div>
      <hr />
      <div className="clipper">
        <div className="buttons foot">
          <button type="button" className="button" disabled={!at || busy} onClick={() => go(at - 1)}>&lt; Back</button>
          <button type="button" className="button default" disabled={blocked} onClick={() => void next()}>
            {step.kind === 'summary' ? 'Send to Bindery' : lastBooks ? 'Next Table >' : 'Next >'}
          </button>
          <button type="button" className="button gap" onClick={() => (page ? setAsking('cancel') : closeWindow(win.key))}>Cancel</button>
        </div>
      </div>
      {asking && (
        <Dialog title="List Clipper" onClose={() => setAsking(null)}>
          <div className="body">
            <p>{asking === 'resume' ? `Continue with ${page?.name}?` : 'Stop this import? What you have done on it is discarded.'}</p>
            <div className="buttons center">
              {asking === 'resume' ? <>
                <button type="button" className="button default" onClick={() => setAsking(null)}>Continue</button>
                <button type="button" className="button" onClick={() => { save(START); setAsking(null) }}>Start Over</button>
              </> : <>
                <button type="button" className="button" onClick={() => { writePref('clipper', null); closeWindow(win.key) }}>Stop</button>
                <button type="button" className="button default" onClick={() => setAsking(null)}>Keep Going</button>
              </>}
            </div>
          </div>
        </Dialog>
      )}
    </Frame>
  )
}
