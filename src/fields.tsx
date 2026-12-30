import { useRef, type InputHTMLAttributes, type ReactNode, useId, useState } from 'react'
import { type Availability, type EbookStatus, LANGUAGES, type Shown, type Titled, isLatin, languageFlag, languageName, safeUrl, textLang } from './model'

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
export function Link({ value, onChange, label = 'Link', hint, placeholder = 'https://' }: {
  value: string; onChange: (v: string) => void; label?: string; hint?: string; placeholder?: string
}) {
  const bad = value !== '' && !safeUrl(value)
  return (
    <Text
      label={label} type="url" inputMode="url" placeholder={placeholder} value={value} onChange={onChange}
      aria-invalid={bad || undefined} hint={bad ? 'Start the link with https:// so it can be opened.' : hint}
    />
  )
}
/** A cover image with `children` laid over it, or `fallback` when there is no image to show. */
export function Cover({ src, children, fallback = null }: { src: string | undefined; children?: ReactNode; fallback?: ReactNode }) {
  const [missing, setMissing] = useState('')
  if (!src || missing === src) return fallback
  return (
    <span className="cover">
      {/* Amazon answers an unknown product with a 1px image, not an error. */}
      <img key={src} src={src} alt="" onError={() => setMissing(src)}
        onLoad={(e) => { if (e.currentTarget.naturalWidth < 2) setMissing(src) }} />
      {children}
    </span>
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
  legend: string; value: T | ''; onChange: (v: T) => void; options: Record<T, string>; hideLegend?: boolean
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

type NameField = 'title' | 'author'
const NAMES = {
  title: { label: 'Title', alt: 'Alt title', list: 'altTitles' },
  author: { label: 'Author', alt: 'Alt author', list: 'altAuthors' },
} as const

/** Each name with its alternatives (translations, romanizations) underneath. */
export function NameFields<T extends Titled & { language: string }>({ record, fields, onChange, first, titleNote }: {
  titleNote?: ReactNode; record: T; fields: NameField[]; onChange: (part: Partial<T>) => void; first?: boolean
}) {
  const r = record as unknown as Record<string, string | string[]>
  const change = (part: Record<string, string | string[]>) => onChange(part as unknown as Partial<T>)
  // The list whose newest entry takes focus, so only a row added by hand grabs it.
  const [added, setAdded] = useState('')
  const lang = (v: string) => textLang(v, record.language)
  return (
    <div className="pair">
      {fields.map((f) => {
        const { label, alt, list } = NAMES[f]
        const main = r[f] as string
        const others = r[list] as string[]
        // The Latin view shows the first Latin alternative, so picking one moves it to the top.
        const latin = others.flatMap((o, i) => (o.trim() && isLatin(o) ? [i] : []))
        const picking = !!main.trim() && !isLatin(main) && latin.length > 1
        return (
          <div className="names-of" key={f}>
            <Text label={label} value={main} lang={lang(main)} data-first={(first && f === 'title') || undefined} onChange={(v) => change({ [f]: v })} />
            {f === 'title' && titleNote}
            {others.map((value, i) => {
              const name = others.length > 1 ? `${alt} ${i + 1}` : alt
              return (
                <div className={picking ? 'with-button picking' : 'with-button'} key={i}>
                  {picking && (latin.includes(i) ? (
                    <button type="button" className="latin-pick" aria-pressed={i === latin[0]} aria-label={`Show ${name.toLowerCase()} in Latin view`}
                      onClick={(e) => {
                        const box = e.currentTarget.closest('.names-of')
                        setAdded('')
                        change({ [list]: [value, ...others.filter((_, j) => j !== i)] })
                        box?.querySelector<HTMLElement>('.latin-pick')?.focus()
                      }} />
                  ) : <span />)}
                  <Text label={name} value={value} lang={lang(value)} autoFocus={added === list && i === others.length - 1}
                    onChange={(v) => change({ [list]: others.map((o, j) => (j === i ? v : o)) })} />
                  <button type="button" className="plain" onClick={(e) => {
                    const add = e.currentTarget.closest('.names-of')?.querySelector<HTMLElement>('.add-alt')
                    setAdded('')
                    change({ [list]: others.filter((_, j) => j !== i) })
                    add?.focus()
                  }}>
                    Remove<span className="sr"> {name.toLowerCase()}</span>
                  </button>
                  {picking && i === latin[0] && <p className="latin-note">Shown in Latin view</p>}
                </div>
              )
            })}
            <button type="button" className="plain add-alt" onClick={() => { setAdded(list); change({ [list]: [...others, ''] }) }}>
              Add {alt.toLowerCase()}
            </button>
          </div>
        )
      })}
    </div>
  )
}

export const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export const Written = ({ shown, language }: { shown: Shown; language: string }) => (
  <span lang={textLang(shown.text, language)}>{shown.text}</span>
)

/** In the Latin view, marks a record that has no Latin name. A click says what is missing. */
export function NoLatin({ title, author, edit }: { title: Shown; author?: Shown; edit: string }) {
  const id = useId()
  const note = useRef<HTMLDivElement>(null)
  const missing = [title.noLatin && 'title', author?.noLatin && 'author'].filter(Boolean)
  if (missing.length === 0) return null
  const label = `No Latin ${missing.join(' or ')} yet.`
  /* The note sits in the top layer, so it is placed under its button by hand, and closes if the page moves. */
  const open = (button: HTMLElement) => {
    const el = note.current
    if (!el || el.matches(':popover-open')) return
    const at = button.getBoundingClientRect()
    el.style.top = `${at.bottom + 6}px`
    el.style.right = `${Math.max(8, document.documentElement.clientWidth - at.right)}px`
    addEventListener('scroll', () => el.isConnected && el.hidePopover(), { capture: true, once: true })
  }
  return (
    <>
      <button type="button" className="gap" popoverTarget={id} aria-label={label} onClick={(e) => open(e.currentTarget)}>!</button>
      <div ref={note} id={id} popover="auto" className="gap-note">
        <p>{label}</p>
        <a href={edit} onClick={() => note.current?.hidePopover()}>Add {missing.length > 1 ? 'them' : 'it'}</a>
      </div>
    </>
  )
}

// Images, because Windows draws flag emoji as two letters. The list matches the countries in model.ts.
const FLAGS = import.meta.glob<string>(
  '../node_modules/flag-icons/flags/4x3/{gb,vn,jp,cn,tw,kr,sa,bd,cz,dk,nl,fi,fr,de,gr,il,in,hu,is,id,it,no,ir,pl,pt,ro,ru,es,se,th,tr,ua,pk}.svg',
  { eager: true, query: '?url', import: 'default' },
)

/** The flag stands in for the name, which stays as its label and tooltip. A language without a flag shows as text. */
/** Decorative when the language is also written beside it, so it is not read out twice. */
export function Flag({ code, decorative }: { code: string; decorative?: boolean }) {
  const flag = languageFlag(code)
  const name = languageName(code)
  return flag ? <img className="flag" src={FLAGS[`../node_modules/flag-icons/flags/4x3/${flag}.svg`]} alt={decorative ? '' : name} title={name} /> : decorative ? null : <>{name}</>
}

export function External({ href, children }: { href: string; children: ReactNode }) {
  const url = safeUrl(href)
  return url ? <a href={url} target="_blank" rel="noreferrer">{children}<span className="sr"> (opens in a new tab)</span></a> : <>{children}</>
}

/** The colour each ebook status takes, matching the Books page. */
export const EBOOK_TONE: Record<EbookStatus, Availability> = { sailed: 'sailed', published: 'inharbor', unavailable: 'landlocked' }

/** A status in a tinted box. Every such box in the app is this one. */
export const StatusTag = ({ tone, as: Tag = 'span', children }: { tone: Availability; as?: 'span' | 'li'; children: ReactNode }) => (
  <Tag className={`badge tone-${tone}`}>{children}</Tag>
)
