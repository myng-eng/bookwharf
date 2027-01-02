import { type AwardResult, RESULTS, type Via, VIA_TYPES } from '../../core/model'
import { useStore } from '../../core/store'
import { Select } from '../../ui/Select'
import { Line } from './Line'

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
