import { useId } from 'react'
import { type Choosing, type Item, addBlank, edit, moveFirst, setMain, toggleAlt, valueOf } from '../choosing'
import { isLatin, textLang } from '../model'

/** One box per value, each with Main and Alt. */
export function Chooser({ label, value, onChange, language, editable, area, add }: {
  label: string; value: Choosing; onChange: (v: Choosing) => void; language: string
  /** Which boxes take typing. */
  editable: (item: Item) => boolean
  /** Long text: one alternative only. */
  area?: boolean
  /** Label of the button that adds another box. */
  add?: string
}) {
  const name = useId()
  const latin = value.alts.filter((id) => valueOf(value, id).trim() && isLatin(valueOf(value, id)))
  const main = valueOf(value, value.main)
  const picking = !area && !!main.trim() && !isLatin(main) && latin.length > 1
  return (
    <fieldset className="compare chooser">
      <legend>{label}</legend>
      <div>
        {[0, 1].map((column) => (
          <div className="column" key={column}>
            {value.items.filter((i) => i.column === column).map((item) => {
              const isMain = item.id === value.main
              const isAlt = value.alts.includes(item.id)
              const what = `${label}, ${item.label}`
              const lang = textLang(item.value, language)
              return (
                <div className={isMain ? 'box main' : isAlt ? 'box alt' : 'box'} key={item.id}>
                  <div className="value">
                    <small>{item.label}</small>
                    {!editable(item) ? <span className={area ? 'clamp' : undefined} lang={lang}>{item.value}</span>
                      : area ? <textarea aria-label={what} rows={4} lang={lang} value={item.value} onChange={(e) => onChange(edit(value, item.id, e.target.value))} />
                        : <input aria-label={what} autoComplete="off" lang={lang} value={item.value} onChange={(e) => onChange(edit(value, item.id, e.target.value))} />}
                  </div>
                  <div className="roles">
                    <label>
                      <input type="radio" name={name} aria-label={`Main: ${what}`} checked={isMain} onChange={() => onChange(setMain(value, item.id, area))} />
                      Main
                    </label>
                    <label>
                      <input type="checkbox" aria-label={`Alt: ${what}`} checked={isAlt} disabled={isMain} onChange={() => onChange(toggleAlt(value, item.id, area))} />
                      Alt
                    </label>
                  </div>
                </div>
              )
            })}
          </div>
        ))}
        {picking && (
          <fieldset className="latin-choice">
            <legend>Shown in Latin view</legend>
            {latin.map((id) => (
              <label key={id}>
                <input type="radio" name={`${name}-latin`} checked={id === latin[0]} onChange={() => onChange(moveFirst(value, id))} />
                {valueOf(value, id)}
              </label>
            ))}
          </fieldset>
        )}
        {add && <button type="button" className="plain whole" onClick={() => onChange(addBlank(value))}>{add}</button>}
      </div>
    </fieldset>
  )
}
