import { type ReactNode, useEffect, useRef, useState } from 'react'
import { PICKED, type Picks, type Side, defaultPicks, fieldOf, merge, newEbooks } from '../amazon'
import { Choice, Cover } from '../fields'
import { type Book, EBOOK_STATUS, coverUrl, languageName, safeUrl, textLang } from '../model'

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
  const all = (side: Side) => set({ title: side, author: side, language: side, cover: side, description: side })
  // Only what Amazon has something for, and says differently, needs a choice.
  const offered = PICKED.filter((f) => fieldOf(from, f))
  const differing = offered.filter((f) => fieldOf(from, f) !== fieldOf(target, f))
  const same = offered.filter((f) => !differing.includes(f))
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
        {differing.length > 0 && (
          <>
            <p>Pick what to keep. Empty fields take Amazon’s by default.</p>
            <div className="actions">
              <button type="button" className="plain" onClick={() => all('mine')}>Keep all mine</button>
              <button type="button" className="plain" onClick={() => all('theirs')}>Use all from Amazon</button>
            </div>
          </>
        )}
      </div>
      <div className="review-body">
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
        <button type="button" className="button primary" onClick={() => onConfirm(merge(target, from, picks))}>Confirm</button>
      </div>
    </div>
  )
}
