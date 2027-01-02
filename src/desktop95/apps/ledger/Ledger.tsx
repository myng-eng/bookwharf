// Ship's Ledger, after the property sheets and System Monitor of 1995: what to hunt next, and totals.
import { useState } from 'react'
import { hunt, resultLabel, statusLabel, totals } from '../../core/ledger'
import { shownName } from '../../core/names'
import { useStore } from '../../core/store'
import { Frame } from '../../shell/Frame'
import type { Win } from '../../shell/wm'
import { Group } from '../../ui/Group'
import { Icon } from '../../ui/icons'
import { rowKeys } from '../../ui/rowKeys'
import { Tabs } from '../../ui/Tabs'
import { openBindery } from '../chartroom/openBooks'

const TABS = { hunt: 'Next Hunt', totals: 'Totals' }

function Hunt() {
  const { data } = useStore()
  const [picked, setPicked] = useState('')
  const list = hunt(data)
  if (!list.length) return <p>Nothing to hunt. No book with award Intel is still missing a copy.</p>
  return (
    <>
      <p>Award books you do not have yet. Those with a ship sighted come first.</p>
      <div className="listview results" onKeyDown={rowKeys}>
        <table>
          <thead><tr><th>Title</th><th>Author</th><th>Award</th><th>Year</th><th>Result</th><th>Treasure</th></tr></thead>
          <tbody>
            {list.map(({ book, status, award, year, result }) => (
              <tr key={book.id} className={picked === book.id ? 'on' : ''} onClick={() => setPicked(book.id)} onDoubleClick={() => openBindery(book.id)}>
                <td><button type="button" onFocus={() => setPicked(book.id)} onClick={(e) => { if (e.detail === 0) openBindery(book.id) }}>
                  <Icon name="bk" size={16} />{shownName(book, 'title') || 'Untitled'}</button></td>
                <td>{shownName(book, 'author')}</td>
                <td>{award}</td>
                <td>{year}</td>
                <td>{resultLabel(result)}</td>
                <td>{statusLabel(status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="statusbar" role="status"><span>{list.length} {list.length === 1 ? 'book' : 'books'} to hunt</span></p>
    </>
  )
}

function Totals() {
  const { data } = useStore()
  const books = data.books.records.length
  if (!books) return <p>No books yet.</p>
  return (
    <div className="totals" tabIndex={0} aria-label="Totals">
      <p>Books in the catalog: {books}</p>
      {totals(data).map(({ title, rows }) => (
        <Group key={title} title={title}>
          {!rows.length && <p>No awards yet.</p>}
          {rows.map((r, i) => (
            <div key={i} className="total">
              <span>{r.name}</span>
              <span className="meter" aria-hidden="true"><i style={{ width: `${(100 * r.count) / books}%` }} /></span>
              <span>{r.count}</span>
            </div>
          ))}
        </Group>
      ))}
    </div>
  )
}

export function Ledger({ win, active }: { win: Win; active: boolean }) {
  const [tab, setTab] = useState<keyof typeof TABS>('hunt')
  return (
    <Frame win={win} active={active} title="Ship's Ledger" icon="ledger">
      <div className="ledger">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="page" role="tabpanel">{tab === 'hunt' ? <Hunt /> : <Totals />}</div>
      </div>
    </Frame>
  )
}
