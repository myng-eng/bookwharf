// A list from List Clipper, waiting in The Bindery: what unpacking it would do, and taking the last one back.
import { useState } from 'react'
import { discardShipment, undoUnpack, unpackShipment, useBench } from '../bench'
import { type Count, type Shipment, plan } from '../clipper'
import { useStore } from '../store'
import { Dialog } from './Dialog'

const many = (n: number, one: string, several = `${one}s`) => `${n} ${n === 1 ? one : several}`

export function Counts({ names, counts }: { names: string[]; counts: Count[] }) {
  const total = counts.reduce((a, c) => ({ listed: a.listed + c.listed, fresh: a.fresh + c.fresh, yours: a.yours + c.yours, out: a.out + c.out }), { listed: 0, fresh: 0, yours: 0, out: 0 })
  const cells = (c: Count) => [c.listed, c.fresh, c.yours, c.out].map((n, i) => <td key={i}>{n}</td>)
  return (
    <div className="listview counts">
      <table>
        <thead><tr><th>Table</th><th>Listed</th><th>New</th><th>Yours</th><th>Left out</th></tr></thead>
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
      <p>{unpacked.name}: {many(unpacked.created.length, 'new book')}, {many(unpacked.changed.length, 'book')} of yours added to.</p>
      <div className="buttons start-buttons"><button type="button" className="button" onClick={() => setAsking(true)}>Undo Unpack...</button></div>
      {asking && (
        <Dialog title="Undo Unpack" onClose={() => setAsking(false)}>
          <div className="body">
            <p>Take back {unpacked.name}? The new files go to the Recycle Bin and what was added is removed. Anything edited since stays.</p>
            <div className="buttons center">
              <button type="button" className="button" onClick={() => { setAsking(false); undoUnpack() }}>Undo Unpack</button>
              <button type="button" className="button default" onClick={() => setAsking(false)}>Cancel</button>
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
        {shipment.award && <p>Award: {award?.created ? 'a new award file' : 'one you have'}</p>}
        <Counts names={shipment.tables.map((t) => t.name)} counts={tables} />
        <p>Unpacking saves at once. Books you have only get the Found via entry added.</p>
      </section>
      <div className="buttons">
        <button type="button" className="button default" disabled={!created.length && !changed.length && !award} onClick={() => setAsking('unpack')}>Unpack All...</button>
        <button type="button" className="button" onClick={() => setAsking('discard')}>Discard Package</button>
      </div>
      {asking === 'unpack' && (
        <Dialog title="Unpack All" onClose={shut}>
          <div className="body">
            <p>Save this list now?</p>
            <p>
              {many(created.length, 'new .bk file')}<br />
              {many(changed.length, 'book')} of yours added to
              {award && <><br />{award.created ? '1 new award file' : `${many(award.subPrizes.length, 'sub prize')} added to the award`}</>}
            </p>
            <div className="buttons center">
              <button type="button" className="button default" onClick={() => { shut(); unpackShipment(shipment.id) }}>Unpack</button>
              <button type="button" className="button" onClick={shut}>Cancel</button>
            </div>
          </div>
        </Dialog>
      )}
      {asking === 'discard' && (
        <Dialog title="The Bindery" onClose={shut}>
          <div className="body">
            <p>Discard the package for {shipment.name}?</p>
            <div className="buttons center">
              <button type="button" className="button" onClick={() => { shut(); discardShipment(shipment.id) }}>Discard</button>
              <button type="button" className="button default" onClick={shut}>Cancel</button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
