import { type ReactNode, useEffect, useRef, useState } from 'react'
import { PICKED, type Picks, type Side, defaultPicks, fieldOf, merge, newEbooks } from '../amazon'
import { type Choosing, type Offer, choosing, chosen, setMain } from '../choosing'
import { Choice, Cover } from '../fields'
import { type Book, EBOOK_STATUS, coverUrl, languageName, safeUrl, textLang, tidyNames } from '../model'
import { TRANSLATE_FAILED, canTranslate, toEnglish } from '../translate'
import { Chooser } from './Chooser'

const LABELS = { title: 'Title', author: 'Author', language: 'Language', cover: 'Cover', description: 'Description' }

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset className="compare">
    <legend>{label}</legend>
    <div>{children}</div>
  </fieldset>
)

/** Shows what would change on a catalog book, field by field, before anything is saved. */
export function Review({ target, from, onBack, onConfirm }: {
  target: Book; from: Book; onBack: () => void; onConfirm: (book: Book) => void
}) {
  const [picks, setPicks] = useState<Picks>(() => defaultPicks(target, from))
  const set = (part: Partial<Picks>) => setPicks((p) => ({ ...p, ...part }))
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const [translated, setTranslated] = useState<Record<'title' | 'author' | 'description', Choosing> | null>(null)
  const [translating, setTranslating] = useState<'' | 'busy' | 'failed'>('')
  const translate = async () => {
    setTranslating('busy')
    try {
      // What is already in another language is not translated again.
      const [title, author, description] = await toEnglish(from.language, [
        from.title, from.author, target.altDescription ? '' : from.description ?? '',
      ])
      setTranslated({
        title: names('title', 'altTitles', title),
        author: names('author', 'altAuthors', author),
        description: descriptions(description),
      })
      setTranslating('')
    } catch {
      setTranslating('failed')
    }
  }
  const names = (field: 'title' | 'author', list: 'altTitles' | 'altAuthors', english: string) => {
    const theirs = picks[field] === 'theirs' || !target[field]
    const keep = field === 'title' ? picks.altTitle : picks.altAuthor
    return choosing([
      { label: 'Yours', value: target[field], column: 0, role: theirs ? 'alt' : 'main' },
      ...target[list].map((value): Offer => ({ label: 'Yours (alt)', value, column: 0, role: 'alt' })),
      { label: 'Amazon', value: from[field], column: 1, role: theirs ? 'main' : keep ? 'alt' : '' },
      ...from[list].map((value): Offer => ({ label: 'Amazon', value, column: 1, role: 'alt' })),
      { label: 'Amazon · English', value: english, column: 1, role: 'alt' },
    ])
  }
  // Only one alternative is kept, so the first in line gets it: yours before a new translation.
  const descriptions = (english: string) => {
    const theirs = picks.description === 'theirs' || !target.description
    const offers: Offer[] = [
      { label: 'Yours', value: target.description, column: 0, role: theirs ? '' : 'main' },
      { label: 'Yours · English', value: target.altDescription, column: 0, role: '' },
      { label: 'Amazon', value: from.description, column: 1, role: theirs ? 'main' : '' },
      { label: 'Amazon · English', value: english || from.altDescription, column: 1, role: '' },
    ]
    const found = choosing(offers)
    const next = [target.altDescription, theirs ? target.description : undefined, english || from.altDescription]
    const alt = next.map((v) => found.items.find((i) => i.value === v && i.id !== found.main)).find(Boolean)
    return { ...found, alts: alt ? [alt.id] : [] }
  }
  const all = (side: Side) => {
    set({ title: side, author: side, language: side, cover: side, description: side })
    if (!translated) return
    const book = side === 'mine' ? target : from
    const main = (c: Choosing, value: string | undefined, single?: boolean) => {
      const item = c.items.find((i) => i.value.trim().toLowerCase() === value?.trim().toLowerCase())
      return item ? setMain(c, item.id, single) : c
    }
    setTranslated({
      title: main(translated.title, book.title),
      author: main(translated.author, book.author),
      description: main(translated.description, book.description, true),
    })
  }
  const confirm = () => {
    const merged = merge(target, from, picks)
    if (!translated) return onConfirm(merged)
    const title = chosen(translated.title), author = chosen(translated.author), description = chosen(translated.description)
    onConfirm(tidyNames({
      ...merged, title: title.main, altTitles: title.alts, author: author.main, altAuthors: author.alts,
      description: description.main || undefined, altDescription: description.alts[0] || undefined,
    }))
  }
  // Only what Amazon has something for, and says differently, needs a choice.
  const offered = PICKED.filter((f) => fieldOf(from, f))
  // Once translated, names and descriptions are chosen in their own boxes.
  const boxed = (f: (typeof PICKED)[number]) => !!translated && (f === 'title' || f === 'author' || f === 'description')
  const differing = offered.filter((f) => !boxed(f) && fieldOf(from, f) !== fieldOf(target, f))
  const same = offered.filter((f) => !boxed(f) && fieldOf(from, f) === fieldOf(target, f))
  const added = newEbooks(target, from)

  const show = (book: Book, field: (typeof PICKED)[number]) => {
    const value = fieldOf(book, field)
    if (!value) return <em>{field === 'cover' ? 'None' : 'Empty'}</em>
    if (field === 'cover') return <Cover src={value} fallback={<em>No image</em>} />
    if (field === 'language') return languageName(value)
    return <span className={field === 'description' ? 'clamp' : undefined} lang={textLang(value, book.language)}>{value}</span>
  }
  const option = (field: (typeof PICKED)[number], side: Side) => {
    // An added ebook brings its cover, so a book with none cannot stay that way.
    const forced = field === 'cover' && !coverUrl(target) && picks.ebook && added.length > 0
    const off = forced && side === 'mine'
    return (
      <label className="pick">
        <input type="radio" name={field} disabled={off} checked={forced ? side === 'theirs' : picks[field] === side}
          onChange={() => set({ [field]: side })} />
        <span>
          <small>{side === 'mine' ? 'Yours' : 'Amazon'}</small>
          {off ? <em>None. The ebook brings its cover.</em> : show(side === 'mine' ? target : from, field)}
        </span>
      </label>
    )
  }
  const keepAlt = (field: 'title' | 'author') => {
    const other = picks[field] === 'theirs' ? target[field] : from[field]
    if (!target[field] || !from[field] || target[field] === from[field]) return null
    const [key, noun] = field === 'title' ? ['altTitle', 'title'] as const : ['altAuthor', 'author'] as const
    return (
      <label className="keep">
        <input type="checkbox" checked={picks[key]} onChange={(e) => set({ [key]: e.target.checked })} />
        <span>Also keep “{other}” as an alt {noun}</span>
      </label>
    )
  }
  return (
    <div className="review">
      <div className="review-head">
        <h1 ref={heading} tabIndex={-1}>Add to {target.title || target.altTitles[0]}</h1>
        {translated && <p>Pick one Main for each. Tick Alt to keep others too.</p>}
        {canTranslate(from.language) && !translated && (
          <button type="button" className="button" disabled={translating === 'busy'} onClick={() => void translate()}>
            {translating === 'busy' ? 'Translating…' : 'Translate to English'}
          </button>
        )}
        {translating === 'failed' && <p className="problem" role="alert">{TRANSLATE_FAILED}</p>}
        {(differing.length > 0 || translated) && (
          <>
            {!translated && <p>Pick what to keep. Empty fields take Amazon’s by default.</p>}
            <div className="actions">
              <button type="button" className="plain" onClick={() => all('mine')}>Keep all mine</button>
              <button type="button" className="plain" onClick={() => all('theirs')}>Use all from Amazon</button>
            </div>
          </>
        )}
      </div>
      <div className="review-body">
        {translated && (['title', 'author', 'description'] as const).map((f) => translated[f].items.length > 0 && (
          <Chooser key={f} label={LABELS[f]} area={f === 'description'} value={translated[f]} language={from.language}
            editable={(i) => i.label === 'Amazon · English'} onChange={(v) => setTranslated({ ...translated, [f]: v })} />
        ))}
        {differing.map((field) => (
          <Row key={field} label={LABELS[field]}>
            {option(field, 'mine')}
            {option(field, 'theirs')}
            {(field === 'title' || field === 'author') && keepAlt(field)}
          </Row>
        ))}
        {from.ebooks.length > 0 && (
          <Row label="Ebook">
            {added.length === 0 && <p className="whole">This ebook is already on the book.</p>}
            {added.map((e) => (
              <div className="whole new-ebook" key={e.id}>
                <label className="keep">
                  <input type="checkbox" checked={picks.ebook} onChange={(x) => set({ ebook: x.target.checked })} />
                  <strong>Add this {e.language && `${languageName(e.language)} `}Kindle ebook</strong>
                </label>
                <dl>
                  <dt>Title</dt><dd lang={textLang(e.title, e.language)}>{e.title}</dd>
                  {e.author && <><dt>Author</dt><dd lang={textLang(e.author, e.language)}>{e.author}</dd></>}
                  {e.language && <><dt>Language</dt><dd>{languageName(e.language)}</dd></>}
                  {safeUrl(e.link) && <><dt>Link</dt><dd><a href={safeUrl(e.link)} target="_blank" rel="noreferrer">{e.link.replace(/^https?:\/\/(www\.)?/, '')}</a></dd></>}
                </dl>
                {picks.ebook && <Choice legend="Status" value={picks.status} options={EBOOK_STATUS} onChange={(status) => status && set({ status })} />}
              </div>
            ))}
            {target.ebooks.length > 0 && (
              <p className="whole quiet">
                Already on this book: {target.ebooks.map((e) => `${e.language ? `${languageName(e.language)} ` : ''}ebook (${EBOOK_STATUS[e.status]})`).join(', ')}. Nothing there changes.
              </p>
            )}
          </Row>
        )}
        {same.length > 0 && <p className="quiet">Same on both: {same.map((f) => LABELS[f]).join(', ')}</p>}
        {from.vias.length > 0 && <p className="quiet">The “Found via” you entered is added too.</p>}
      </div>
      <div className="review-actions">
        <button type="button" className="button" onClick={onBack}>Back</button>
        <button type="button" className="button primary" onClick={confirm}>Confirm</button>
      </div>
    </div>
  )
}
