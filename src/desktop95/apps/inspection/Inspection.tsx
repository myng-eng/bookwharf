// Hull Inspection, after ScanDisk: choose what to check, Start, and read what was found. It changes nothing.
import { Fragment, useState } from 'react'
import { CHECKS, type Check, inspect } from '../../core/inspect'
import { useStore } from '../../core/store'
import { Frame } from '../../shell/Frame'
import { type Win, closeWindow } from '../../shell/wm'
import { Group } from '../../ui/Group'
import { Icon } from '../../ui/icons'
import { rowKeys } from '../../ui/rowKeys'
import { openBindery } from '../chartroom/openBooks'

const ALL = Object.keys(CHECKS) as Check[]

export function Inspection({ win, active }: { win: Win; active: boolean }) {
  const { data } = useStore()
  const [chosen, setChosen] = useState<ReadonlySet<Check>>(new Set(ALL))
  const [asked, setAsked] = useState<ReadonlySet<Check> | null>(null)
  const [picked, setPicked] = useState('')
  const found = asked ? inspect(data, asked) : []
  const total = found.reduce((n, f) => n + f.problems.length, 0)
  const books = data.books.records.length
  const toggle = (c: Check) => setChosen((now) => new Set(ALL.filter((o) => (o === c) !== now.has(o))))
  return (
    <Frame win={win} active={active} title="Hull Inspection" icon="inspection">
      <form className="inspect" onSubmit={(e) => { e.preventDefault(); setAsked(chosen); setPicked('') }}>
        <Group title="What to check">
          {ALL.map((c, i) => (
            <label key={c} className="check">
              <input type="checkbox" data-first={i === 0 || undefined} checked={chosen.has(c)} onChange={() => toggle(c)} />{CHECKS[c]}
            </label>
          ))}
        </Group>
        <p>This only reports, and changes nothing. It cannot tell whether a link still works.</p>
        <div className="buttons">
          <button type="submit" className="button default" disabled={!chosen.size}>Start</button>
          <button type="button" className="button" onClick={() => closeWindow(win.key)}>Close</button>
        </div>
      </form>
      <div className="listview results" onKeyDown={rowKeys}>
        <table>
          <thead><tr><th>Book or award</th><th>Problem</th></tr></thead>
          <tbody>
            {found.map((f) => (
              <Fragment key={f.title}>
                <tr><th scope="colgroup" colSpan={2} className="kind">{f.title} ({f.problems.length})</th></tr>
                {f.problems.map((p, i) => {
                  const id = `${f.title}:${i}`
                  const open = () => { if (p.bookId) openBindery(p.bookId) }
                  return (
                    <tr key={id} className={picked === id ? 'on' : ''} onClick={() => setPicked(id)} onDoubleClick={open}>
                      <td><button type="button" onFocus={() => setPicked(id)} onClick={(e) => { if (e.detail === 0) open() }}>
                        <Icon name={p.bookId ? 'bk' : 'awd'} size={16} />{p.text}</button></td>
                      <td>{p.note}</td>
                    </tr>
                  )
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="statusbar" role="status">
        <span>{asked && (total ? `${total} ${total === 1 ? 'problem' : 'problems'} found` : 'No problems found')}</span>
        <span>{asked && `${books} ${books === 1 ? 'book' : 'books'} in the catalog`}</span>
      </p>
    </Frame>
  )
}
