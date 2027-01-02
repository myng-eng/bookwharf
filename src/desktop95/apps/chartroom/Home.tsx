// The Chart Room's first screen: how finished each book is. And the question it asks before that.
import { useEffect, useState } from 'react'
import { openBindery } from './openBooks'
import { type ChartOrder, type Column, chartSorted } from '../../core/chart'
import { FOLDERS, childFolders, fileName } from '../../core/files'
import { Icon, SortMark } from '../../ui/icons'
import { type Book, newBook } from '../../core/model'
import { shownName } from '../../core/names'
import { usePref } from '../../core/prefs'
import { useStore } from '../../core/store'
import { sloop } from '../../ui/ship'
import { voyage } from '../../ui/voyage'
import { Pixels } from '../../ui/Pixels'
import { work } from '../../core/work'
import { Dialog } from '../../ui/Dialog'

const PARTS = work(newBook()).map((w) => w.short)
const SLOOP = sloop()
/** The ship on its way to the X, or the treasure once it is there. */
const Voyage = ({ done }: { done: number }) => (
  <Pixels width={80} height={18} layers={[{
    art: voyage(done, PARTS.length), view: [0, 0, 100, 18],
    sprites: done === PARTS.length ? [] : [{ sprite: SLOOP, x: ((done / PARTS.length) * 66 + 8.7) * 0.8, y: 17 }],
  }]} />
)

export function Home() {
  const { data } = useStore()
  const [picked, setPicked] = useState('')
  const [order, setOrder] = usePref<ChartOrder>('chart-order', { by: 'progress', reverse: false })
  const rows = chartSorted(data.books.records.map((b: Book) => {
    const checks = work(b)
    return { id: b.id, name: fileName(shownName(b, 'title'), 'bk'), author: shownName(b, 'author'), checks, done: checks.filter((c) => c.done).length }
  }), order)
  const head = (by: Column, label: string, className?: string) => (
    <th key={label} className={className} aria-sort={order.by === by ? (order.reverse ? 'descending' : 'ascending') : undefined}>
      <button type="button" onClick={() => setOrder({ by, reverse: order.by === by && !order.reverse })}>
        <span>{label}</span>{order.by === by && <SortMark reverse={order.reverse} />}
      </button>
    </th>
  )
  return (
    <div className="floor">
      <div className="chart">
        <table>
          <thead><tr>{head('name', 'Book', 'who')}{head('author', 'Author', 'who')}{PARTS.map((p, n) => head(n, p))}{head('progress', 'Progress', 'sum')}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={picked === r.id ? 'on' : ''} tabIndex={0} onClick={() => setPicked(r.id)} onDoubleClick={() => openBindery(r.id)}
                onKeyDown={(e) => { if (e.key === 'Enter') openBindery(r.id) }}>
                <td>{r.name}</td>
                <td>{r.author}</td>
                {r.checks.map((c) => <td key={c.label}><i className={c.done ? 'y' : ''} data-tip={`${c.label}: ${c.done ? 'done' : 'missing'}`} /><span className="sr">{c.done ? 'done' : 'missing'}</span></td>)}
                <td className="voyage"><Voyage done={r.done} />{r.done === PARTS.length ? 'Finished' : `${r.done} of ${PARTS.length}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p>There are no books yet. Choose New, or send one from Carrier Gull.</p>}
      </div>
    </div>
  )
}

/**
 * Asked once on each device. The index is for show: every book is already in memory,
 * so nothing is built or stored beyond the choice of folder.
 */
export function HomeFolder({ file, onDone, onCancel }: { file: string; onDone: () => void; onCancel: () => void }) {
  const { data } = useStore()
  const [picked, setPicked] = useState('books')
  const [step, setStep] = useState(0)
  const books = data.books.records
  useEffect(() => {
    if (!step) return
    const t = setTimeout(() => (step >= 10 ? onDone() : setStep(step + 1)), 140)
    return () => clearTimeout(t)
  }, [step, onDone])
  if (step) {
    const at = books[Math.floor(((step - 1) / 10) * books.length)]
    return (
      <Dialog title="Chart Room" onClose={onCancel}>
        <div className="body">
          <p role="status">Indexing C:\Books...</p>
          <div className="meter" aria-hidden="true"><i style={{ width: `${step * 10}%` }} /></div>
          <p>{at ? fileName(shownName(at, 'title'), 'bk') : '\u00a0'}</p>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog title="Choose Your Home Folder" onClose={onCancel}>
      <div className="body">
        <p>{file ? <>Before opening <b>{file}</b>, the Chart Room needs to know where your books are kept.</> : 'Where are your books kept?'}</p>
        <div className="folderpick" role="listbox" aria-label="Folders in (C:)">
          {childFolders('c').map((f) => (
            <button key={f} type="button" role="option" aria-selected={picked === f} onClick={() => setPicked(f)}><Icon name="folder" size={16} />{FOLDERS[f].name}</button>
          ))}
        </div>
        <p>{picked === 'books' ? 'Your books are kept here.' : 'No books can be kept there.'}</p>
        <div className="buttons center">
          <button type="button" className="button default" disabled={picked !== 'books'} onClick={() => setStep(1)}>OK</button>
          <button type="button" className="button" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </Dialog>
  )
}
