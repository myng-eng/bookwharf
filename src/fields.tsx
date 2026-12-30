import { type InputHTMLAttributes, type ReactNode, useId, useState } from 'react'
import { LANGUAGES, type Shown, type Titled, nextLatinFlag, safeUrl, textLang } from './model'

export function Text({ label, value, onChange, hint, options, ...rest }: {
  label: string; value: string; onChange: (v: string) => void; hint?: string; options?: string[]
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off"
        list={options?.length ? `${id}-list` : undefined} aria-describedby={hint ? `${id}-hint` : undefined} {...rest}
      />
      {options && options.length > 0 && <datalist id={`${id}-list`}>{options.map((o) => <option key={o} value={o} />)}</datalist>}
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  )
}
export function Link({ value, onChange, label = 'Link' }: { value: string; onChange: (v: string) => void; label?: string }) {
  const bad = value !== '' && !safeUrl(value)
  return (
    <Text
      label={label} type="url" inputMode="url" placeholder="https://" value={value} onChange={onChange}
      aria-invalid={bad || undefined} hint={bad ? 'Start the link with https:// so it can be opened.' : undefined}
    />
  )
}
export function Area({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
export function Lines({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  // Raw text is kept locally so blank lines survive while typing.
  const [text, setText] = useState(value.join('\n'))
  return (
    <Area label={label} value={text} onChange={(t) => {
      setText(t)
      onChange(t.split('\n').map((l) => l.trim()).filter(Boolean))
    }} />
  )
}
export function Select({ label, value, onChange, options, empty }: {
  label: string; value: string; onChange: (v: string) => void; options: Record<string, string>; empty?: string
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {empty !== undefined && <option value="">{empty}</option>}
        {value && !(value in options) && <option value={value}>{value}</option>}
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </div>
  )
}
export const Language = (p: { value: string; onChange: (v: string) => void }) => (
  <Select label="Language" empty="Not set" options={LANGUAGES} {...p} />
)
export function Choice<T extends string>({ legend, value, onChange, options, hideLegend }: {
  legend: string; value: T; onChange: (v: T) => void; options: Record<T, string>; hideLegend?: boolean
}) {
  const name = useId()
  return (
    <fieldset className="choice">
      <legend className={hideLegend ? 'sr' : undefined}>{legend}</legend>
      <div>
        {(Object.keys(options) as T[]).map((k) => (
          <label key={k}>
            <input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} />
            <span>{options[k]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

type NameField = 'title' | 'altTitle' | 'author' | 'altAuthor'
const NAME_LABEL: Record<NameField, string> = { title: 'Title', altTitle: 'Alt title', author: 'Author', altAuthor: 'Alt author' }

/** Name fields in pairs, original beside alternative. The Latin script flags are preset from what is typed, so they stay folded away. */
export function NameFields<T extends Titled & { language: string }>({ record, fields, onChange, first }: {
  record: T; fields: NameField[]; onChange: (part: Partial<T>) => void; first?: boolean
}) {
  const r = record as unknown as Record<string, string | boolean>
  const text = (f: NameField) => r[f] as string
  const flag = (f: NameField) => r[`${f}Latin`] as boolean
  const change = (part: Record<string, string | boolean>) => onChange(part as unknown as Partial<T>)
  const filled = fields.filter(text)
  return (
    <>
      <div className="pair">
        {fields.map((f) => (
          <Text key={f} label={NAME_LABEL[f]} value={text(f)} lang={textLang(text(f), record.language)} autoFocus={first && f === 'title'}
            onChange={(v) => change({ [f]: v, [`${f}Latin`]: nextLatinFlag(text(f), flag(f), v) })} />
        ))}
      </div>
      {filled.length > 0 && (
        <details className="script">
          <summary>Script: {filled.map((f) => `${NAME_LABEL[f].toLowerCase()} ${flag(f) ? 'Latin' : 'not Latin'}`).join(', ')}</summary>
          <p className="hint">Detected as you type. Change one only if it is wrong.</p>
          <div className="checks">
            {filled.map((f) => <Check key={f} label={`${NAME_LABEL[f]} is in Latin script`} checked={flag(f)} onChange={(v) => change({ [`${f}Latin`]: v })} />)}
          </div>
        </details>
      )}
    </>
  )
}

export const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export const Written = ({ shown, language, what }: { shown: Shown; language: string; what: string }) => (
  <>
    <span lang={textLang(shown.text, language)}>{shown.text}</span>
    {shown.noLatin && <span className="nolatin"> (no Latin {what})</span>}
  </>
)
export function External({ href, children }: { href: string; children: ReactNode }) {
  const url = safeUrl(href)
  return url ? <a href={url} target="_blank" rel="noreferrer">{children}<span className="sr"> (opens in a new tab)</span></a> : <>{children}</>
}
