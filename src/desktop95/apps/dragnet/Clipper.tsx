// Dragnet: a wizard that reads a list of books, one table at a time, and sends it to the Chart Room.
import { type ClipboardEvent, type ReactNode, useId, useState } from 'react'
import { deliverShipment } from '../../core/bench'
import {
  type AwardFacts, DETAILS, type Detail, type Entry, type Fix, type ListType, type Page, ROLES, type Role, SOURCES, type Setup, type SourceId,
  type Table, awardNamed, build, plan, readRows, setupFor, standing,
} from '../../core/clipper'
import { CASTING, HAULED, SUNK_NET, TRAWLING } from '../../ui/net'
import { galleon } from '../../ui/ship'
import { Pixels, type Layer } from '../../ui/Pixels'
import { LANGUAGES, RESULTS } from '../../core/model'
import { readPref, writePref } from '../../core/prefs'
import { useStore } from '../../core/store'
import { type Win, closeWindow, openWindow } from '../../shell/wm'
import { fetchWikipedia, readPage } from '../../core/wikitable'
import { openBindery } from '../chartroom/Bindery'
import { Dialog } from '../../ui/Dialog'
import { Frame } from '../../shell/Frame'
import { Group } from '../../ui/Group'
import { List, useOutside } from '../../ui/Menu'
import { Select } from '../../ui/Select'
import { Counts } from '../chartroom/Shipment'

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
  /** The steps that have been opened. */
  seen?: string[]
}
const START: Job = { at: 0, source: 'wikipedia', link: '', setups: [], type: 'award' }

type Step =
  | { kind: 'source' | 'tables' | 'award' | 'summary' }
  | { kind: 'columns' | 'details' | 'books'; table: number; n: number }
const idOf = (s: Step) => ('table' in s ? `${s.table}:${s.kind}` : s.kind)
const PARTS = { columns: 'Columns', details: 'Details', books: 'Books' }
const KINDS = ['columns', 'details', 'books'] as const

function stepsOf({ page, setups, type }: Job): Step[] {
  if (!page) return [{ kind: 'source' }]
  const used = setups.flatMap((s, i) => (s.use ? [i] : []))
  return [
    { kind: 'source' }, { kind: 'tables' },
    ...used.flatMap((table, n) => KINDS.map((kind): Step => ({ kind, table, n }))),
    ...(type === 'award' ? [{ kind: 'award' } as const] : []),
    { kind: 'summary' },
  ]
}

const Line = ({ label, children }: { label: string; children: ReactNode }) => <label className="line"><span>{label}</span>{children}</label>

function Choices({ value, options, onChange }: { value: string; options: Record<string, string>; onChange: (v: string) => void }) {
  return <Select value={value} options={Object.entries(options)} onChange={onChange} />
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

/** A wide picture of how the haul is going. */
const SHIP = galleon(62)
const HAULS = {
  trawling: { art: TRAWLING, ship: { x: 64, y: 70 } },
  casting: { art: CASTING, ship: { x: 52, y: 57 } },
  hauled: { art: HAULED, ship: { x: 262, y: 94 } },
}
const Haul = ({ scene }: { scene: keyof typeof HAULS }) => {
  const { art, ship } = HAULS[scene]
  const view: Layer['view'] = [0, 0, 300, 90]
  const layers: Layer[] = [{ art, view }, { sprites: [{ sprite: SHIP, ...ship }] }]
  if (scene === 'casting') layers.push({ art: SUNK_NET, view, className: 'casting' })
  return <div className="scene"><Pixels width={380} height={114} layers={layers} /></div>
}

function Columns({ table, setup, change }: { table: Table; setup: Setup; change: (s: Partial<Setup>) => void }) {
  const sample = readRows(table, setup).entries[0]
  return <>
    <Preview table={table} rows={3} />
    <Group title="Column Contents">
      {table.header.map((h, i) => (
        <Line key={i} label={`${h || `Column ${i + 1}`} →`}>
          {/* A role belongs to one column, so choosing it here takes it from another. */}
          <Choices value={setup.roles[i]} options={ROLES} onChange={(role) => change({ roles: setup.roles.map((r, k) => (k === i ? (role as Role) : r === role ? '' : r)) })} />
        </Line>
      ))}
    </Group>
    {sample && <Group title="Sample">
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
    <Group title="Apply to All Books">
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
        <button type="button" className="button" disabled={!rest.length} aria-haspopup="menu" aria-expanded={adding} onClick={() => setAdding(!adding)}>Add...</button>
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
  const why = (r: (typeof rows)[number]) => (r.at.kind === 'check' ? r.at.why : r.at.kind === 'yours' ? 'In library' : r.at.kind === 'out' ? 'Skipped' : 'New')
  const at = current?.at
  return <>
    <p className="tally"><span>New: {count('new')}</span><span>In library: {count('yours')}</span><span>Skipped: {noAward + count('out')}</span><b>To check: {check.length}</b></p>
    <Line label="Show:">
      <Choices value={show} options={{ check: `To Check (${check.length})`, all: `All (${rows.length})` }} onChange={(v) => setShow(v as 'check' | 'all')} />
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
    {!check.length && <p role="status">No items to check.</p>}
    {current && <>
      <Group title="Page Text"><p>{current.e.source}</p></Group>
      <Group title="Book">
        {field('Title', 'title', current.e)}
        {field('Author', 'author', current.e)}
        {field('Romanized Title', 'romanized', current.e)}
        {field('English Title', 'english', current.e)}
        {field('Year', 'year', current.e)}
        {at?.kind === 'check' && at.twin && <p>In library: {at.twin.title} ({at.twin.author || 'no author'})</p>}
        <div className="buttons start-buttons">
          {at?.kind === 'check' && at.twin && <>
            <button type="button" className="button" onClick={() => answer({ same: at.twin!.id })}>Same Book</button>
            <button type="button" className="button" onClick={() => answer({ same: 'new' })}>Different Book</button>
          </>}
          {at?.kind === 'check' && at.why === 'Split entry' && <button type="button" className="button" onClick={() => answer({ ok: true })}>Accept</button>}
          {current.e.leftOut
            ? <button type="button" className="button" onClick={() => answer({ leftOut: false })}>Include</button>
            : <button type="button" className="button" onClick={() => answer({ leftOut: true })}>Skip</button>}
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
    <Group title="Award Properties">
      <label className="check"><input type="radio" name={radios} checked={!have} disabled={!!awardNamed(awards, award.title, award.native)}
        onChange={() => onChange({ ...award, id: crypto.randomUUID() })} />New award</label>
      <label className="check"><input type="radio" name={radios} checked={!!have} disabled={!awards.length}
        onChange={() => onChange({ ...award, id: awards[0].id })} />Existing award</label>
      {have && <Line label="Award:">
        <Select value={have.id} onChange={(id) => onChange({ ...award, id })} options={awards.map((a) => [a.id, a.title] as const)} />
      </Line>}
    </Group>
    {!have && (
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
  const [open, setOpen] = useState<Record<number, boolean>>({})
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
  const toCheck = (i: number) => readRows(page!.tables[i], job.setups[i]).entries.filter((e) => standing(e, books).kind === 'check').length
  const unchecked = page ? job.setups.reduce((n, s, i) => (s.use ? n + toCheck(i) : n), 0) : 0
  const used = page ? job.setups.flatMap((s, i) => (s.use ? [{ setup: s, table: page.tables[i] }] : [])) : []

  const load = (read: Page) => {
    if (!read.tables.length) return setProblem('No tables found.')
    setProblem('')
    save({
      ...job, at: 1, page: read, setups: read.tables.map((t) => setupFor(t, read.language)),
      award: { id: crypto.randomUUID(), title: read.name, native: read.native, language: read.language, description: read.description, link: read.link },
    })
  }
  const paste = (e: ClipboardEvent) => {
    e.preventDefault()
    const html = e.clipboardData.getData('text/html')
    if (!/<table/i.test(html)) return setProblem('The Clipboard does not contain a table.')
    load(readPage(html, 'Clipboard', ''))
  }
  const go = (to: number) => {
    const target = steps[to]
    const seen = [...new Set([...(job.seen ?? []), idOf(step), idOf(target)])]
    if (target.kind !== 'details') return save({ ...job, at: to, seen })
    // A table not seen before starts with the details of the one before it, apart from what names it.
    const before = steps.find((s) => s.kind === 'details' && s.n === target.n - 1) as Extract<Step, { table: number }> | undefined
    let copied: Setup['details'] = {}
    if (before && !job.setups[target.table].visited && job.setups[before.table].visited) {
      const { subPrize: _, year: __, result, ...rest } = job.setups[before.table].details
      // A table headed as a shortlist keeps its own result.
      copied = { ...rest, ...(result !== undefined && page!.tables[target.table].result === 'winner' && { result }) }
    }
    save({ ...job, at: to, seen, setups: job.setups.map((s, i) => (i === target.table ? { ...s, details: { ...s.details, ...copied }, visited: true } : s)) })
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
    || (step.kind === 'summary' && (unchecked > 0 || !shipment?.items.length))

  const title = 'table' in step ? `${table!.name} - ${PARTS[step.kind]}`
    : { source: 'Select a Source', tables: 'Select Tables', award: 'Award Properties', summary: 'Finish' }[step.kind]
  const lastBooks = step.kind === 'books' && step.n < used.length - 1

  const seen = (id: string) => job.seen?.includes(id)
  const jump = (id: string) => go(steps.findIndex((s) => idOf(s) === id))
  /** One line of the tree: rows still to check in red, or a tick once it is done. */
  const node = (label: string, id: string, check: number, done: unknown, run = () => jump(id), on = idOf(step) === id) => (
    <button type="button" className="node" aria-current={on ? 'step' : undefined} disabled={busy} onClick={run}>
      <span className="name">{label}</span>
      {check > 0 ? <b className="due">{check}<span className="sr"> to check</span></b> : done ? <span className="done">✓<span className="sr"> done</span></span> : null}
    </button>
  )

  return (
    <Frame win={win} title="Dragnet" icon="clipper" active={active}>
      <div className="wizard clipper">
        <nav className="steptree" aria-label="Steps">
          <ul>
            <li>{node('Source', 'source', 0, page)}</li>
            {page && <li>{node('Tables', 'tables', 0, seen('tables'))}</li>}
            {job.setups.flatMap((s, i) => (s.use ? [i] : [])).map((i) => {
              const here = 'table' in step && step.table === i
              const expanded = open[i] ?? here
              const due = toCheck(i)
              return (
                <li key={i}>
                  <button type="button" className="expand" aria-expanded={expanded} aria-label={`${expanded ? 'Collapse' : 'Expand'} ${page!.tables[i].name}`}
                    onClick={() => setOpen({ ...open, [i]: !expanded })}>{expanded ? '−' : '+'}</button>
                  {node(page!.tables[i].name, `${i}:columns`, due, seen(`${i}:books`), () => { setOpen({ ...open, [i]: true }); jump(`${i}:columns`) }, here && !expanded)}
                  {expanded && <ul>{KINDS.map((k) => (
                    <li key={k}>{node(PARTS[k], `${i}:${k}`, k === 'books' ? due : 0, seen(`${i}:${k}`))}</li>
                  ))}</ul>}
                </li>
              )
            })}
            {page && job.type === 'award' && <li>{node('Award', 'award', 0, seen('award'))}</li>}
            {page && <li>{node('Finish', 'summary', 0, false)}</li>}
          </ul>
        </nav>
        <div className="steppage" key={at}>
          <h2>{title}</h2>
          {step.kind === 'source' && busy && <>
            <Haul scene="casting" />
            <p role="status"><b>Casting the net...</b></p>
            <div className="meter casting-meter" aria-hidden="true"><i /></div>
          </>}
          {step.kind === 'source' && !busy && <>
            <Haul scene="trawling" />
            <Group title="Source">
              {SOURCES.map((s) => (
                <label key={s.id} className="check"><input type="radio" name={radios} checked={job.source === s.id} disabled={'later' in s}
                  onChange={() => { setProblem(''); save({ ...job, source: s.id }) }} />{s.name}</label>
              ))}
            </Group>
            {job.source === 'wikipedia' && <Line label="Address:">
              <input data-first value={job.link} placeholder="https://en.wikipedia.org/wiki/..." onChange={(e) => save({ ...job, link: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter' && !blocked) void next() }} />
            </Line>}
            {job.source === 'paste' && <>
              <p>Copy the table, then press Ctrl+V.</p>
              <div className="paste" tabIndex={0} role="textbox" aria-label="Paste tables here" onPaste={paste} />
            </>}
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
            {used[0] && <Group title="Preview"><Preview table={used[0].table} rows={2} /></Group>}
            <Group title="List Type">
              {([['award', 'Bounty List'], ['social', 'Tavern Rumour'], ['personal', "Captain's Hunch"]] as const).map(([type, text]) => (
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
            <Haul scene="hauled" />
            <p><b>Haul: {summary.created.length + summary.changed.length} books</b> from {shipment.tables.length === 1 ? '1 table' : `${shipment.tables.length} tables`}.</p>
            {shipment.award && <p>Award: {shipment.award.title} ({summary.award?.created ? 'new' : 'existing'})</p>}
            <Counts names={shipment.tables.map((t) => t.name)} counts={summary.tables} />
            <p role="status">{unchecked > 0 ? `To check: ${unchecked}` : `Click Finish to send ${summary.created.length + summary.changed.length} books to the Chart Room.`}</p>
          </>}
        </div>
      </div>
      <hr />
      <div className="clipper">
        <div className="buttons foot">
          <button type="button" className="button" disabled={!at || busy} onClick={() => go(at - 1)}>&lt; Back</button>
          <button type="button" className="button default" disabled={blocked} onClick={() => void next()}>
            {step.kind === 'summary' ? 'Finish' : lastBooks ? 'Next Table >' : 'Next >'}
          </button>
          <button type="button" className="button gap" onClick={() => (page ? setAsking('cancel') : closeWindow(win.key))}>Cancel</button>
        </div>
      </div>
      {asking && (
        <Dialog title="Dragnet" onClose={() => setAsking(null)}>
          <div className="body">
            <p>{asking === 'resume' ? `Resume the haul from ${page?.name}?` : 'Cancel this haul?'}</p>
            <div className="buttons center">
              {asking === 'resume' ? <>
                <button type="button" className="button default" onClick={() => setAsking(null)}>Resume</button>
                <button type="button" className="button" onClick={() => { save(START); setAsking(null) }}>New</button>
              </> : <>
                <button type="button" className="button" onClick={() => { writePref('clipper', null); closeWindow(win.key) }}>Yes</button>
                <button type="button" className="button default" onClick={() => setAsking(null)}>No</button>
              </>}
            </div>
          </div>
        </Dialog>
      )}
    </Frame>
  )
}
