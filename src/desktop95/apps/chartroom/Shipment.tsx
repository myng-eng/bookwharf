// A list from Dragnet, waiting in the Chart Room: what unpacking it would do, and taking the last one back.
import { useState } from 'react'
import { discardShipment, undoUnpack, unpackShipment, useBench } from '../../core/bench'
import { type Count, type Shipment, plan } from '../../core/clipper'
import { useStore } from '../../core/store'
import { Dialog } from '../../ui/Dialog'

export const many = (n: number, one: string, several = `${one}s`) => `${n} ${n === 1 ? one : several}`

export function Counts({ names, counts }: { names: string[]; counts: Count[] }) {
  const total = counts.reduce((a, c) => ({ listed: a.listed + c.listed, fresh: a.fresh + c.fresh, yours: a.yours + c.yours, out: a.out + c.out }), { listed: 0, fresh: 0, yours: 0, out: 0 })
  const cells = (c: Count) => [c.listed, c.fresh, c.yours, c.out].map((n, i) => <td key={i}>{n}</td>)
  return (
    <div className="listview counts">
      <table>
        <thead><tr><th>Table</th><th>Total</th><th>New</th><th>In Library</th><th>Skipped</th></tr></thead>
        <tbody>
          {counts.map((c, i) => <tr key={i}><td>{names[i]}</td>{cells(c)}</tr>)}
          <tr><td><b>Total</b></td>{cells(total)}</tr>
        </tbody>
      </table>
    </div>
  )
}

export function LastUnpacked() {
  const { unpacked } = useBench()
  const [asking, setAsking] = useState(false)
  if (!unpacked) return null
  return (
    <section className="sec">
      <h2 className="shead">Last unpacked</h2>
      <p className="tally"><span>{unpacked.name}</span><span>New: {unpacked.created.length}</span><span>Updated: {unpacked.changed.length}</span></p>
      <div className="buttons start-buttons"><button type="button" className="button" onClick={() => setAsking(true)}>Undo Unpack...</button></div>
      {asking && (
        <Dialog title="Undo Unpack" onClose={() => setAsking(false)}>
          <div className="body">
            <p>Undo unpacking "{unpacked.name}"? Edited books are kept.</p>
            <div className="buttons center">
              <button type="button" className="button" onClick={() => { setAsking(false); undoUnpack() }}>Yes</button>
              <button type="button" className="button default" onClick={() => setAsking(false)}>No</button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  )
}

export function ShipmentSheet({ shipment }: { shipment: Shipment }) {
  const { data } = useStore()
  const [asking, setAsking] = useState<'unpack' | 'discard' | null>(null)
  const { created, changed, award, tables } = plan(shipment, data)
  const shut = () => setAsking(null)
  return (
    <div className="worksheet">
      <section className="sec">
        <h2 className="shead">Contents</h2>
        <p><b>{shipment.name}</b></p>
        {shipment.award && <p>Award: {award?.created ? 'New' : 'Existing'}</p>}
        <Counts names={shipment.tables.map((t) => t.name)} counts={tables} />
      </section>
      <div className="buttons">
        <button type="button" className="button default" disabled={!created.length && !changed.length && !award} onClick={() => setAsking('unpack')}>Unpack All...</button>
        <button type="button" className="button" onClick={() => setAsking('discard')}>Discard Crate</button>
      </div>
      {asking === 'unpack' && (
        <Dialog title="Unpack All" onClose={shut}>
          <div className="body">
            <p>Unpack and save {many(created.length, 'new book')} and update {changed.length}?</p>
            <div className="buttons center">
              <button type="button" className="button default" onClick={() => { shut(); unpackShipment(shipment.id) }}>Unpack</button>
              <button type="button" className="button" onClick={shut}>Cancel</button>
            </div>
          </div>
        </Dialog>
      )}
      {asking === 'discard' && (
        <Dialog title="Chart Room" onClose={shut}>
          <div className="body">
            <p>Discard the crate "{shipment.name}"?</p>
            <div className="buttons center">
              <button type="button" className="button" onClick={() => { shut(); discardShipment(shipment.id) }}>Yes</button>
              <button type="button" className="button default" onClick={shut}>No</button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
