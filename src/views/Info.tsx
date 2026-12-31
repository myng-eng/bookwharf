import { useEffect, useRef, useState } from 'react'
import { Cover, External, Flag, NoLatin, Written, EBOOK_TONE, StatusTag } from '../fields'
import {
  AVAILABILITY, type Award, type Book, EBOOK_STATUS, type Ebook, RESULTS, VIA_TYPES, type Via, type ViewMode, availability,
  booksOf, coverUrl, isLatin, languageFlag, languageName, otherNames, shownAuthor, shownTitle, textLang,
} from '../model'
import { Statuses, linked } from './Awards'

function ViaLine({ via, awards, mode }: { via: Via; awards: Award[]; mode: ViewMode }) {
  if (via.type === 'award') {
    const award = awards.find((a) => a.id === via.awardId)
    return (
      <>
        {via.result && <span className="result">{RESULTS[via.result]}: </span>}
        {award ? <Written shown={shownTitle(award, mode)} language={award.language} /> : 'Award not chosen'}
        {via.year && `\u00a0${via.year}`}{/* Never a year alone on a line. */}
        {via.subPrize && `, ${via.subPrize}`}
      </>
    )
  }
  if (via.type === 'social') return <External href={via.link}>{via.source || VIA_TYPES.social}</External>
  return <>{via.note || VIA_TYPES.personal}</>
}

/** An ebook's link, naming its language; the flag beside the words is only decoration. */
const EbookLink = ({ ebook }: { ebook: Ebook }) => (
  <External href={ebook.link}>
    {/* One element, so flag and words stay together when there is no link around them. */}
    <span className="edition">
      {ebook.language && <Flag code={ebook.language} decorative />}
      {ebook.language && ebook.language !== 'other' ? `${languageName(ebook.language)} ebook` : 'Ebook'}
    </span>
  </External>
)

const groupOf = (book: Book) => AVAILABILITY.find((a) => a.key === availability(book))!
const added = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const Names = ({ names, language }: { names: string[]; language: string }) => (
  <>{names.map((name, i) => <span key={name}>{i > 0 && ', '}<span lang={textLang(name, language)}>{name}</span></span>)}</>
)

function Heading({ record, language, mode }: { record: Book | Award; language: string; mode: ViewMode }) {
  const title = shownTitle(record, mode)
  const others = otherNames(record.title, record.altTitles, title.text)
  return (
    <>
      <h1>{title.text ? <Written shown={title} language={language} /> : 'Untitled'}</h1>
      {others.length > 0 && <p className="also"><span className="label">Also titled</span> <Names names={others} language={language} /></p>}
    </>
  )
}

/** The Latin view shows whichever version is in Latin script, and the other is a click away. */
function Descriptions({ book, mode }: { book: Book; mode: ViewMode }) {
  const [swapped, setSwapped] = useState(false)
  const main = book.description ?? '', alt = book.altDescription ?? ''
  const latinAlt = mode === 'latin' && !!alt && !isLatin(main) && isLatin(alt)
  const first = !main || latinAlt ? alt : main
  const second = first === alt ? main : alt
  const shown = swapped && second ? second : first
  const other = shown === first ? second : first
  return (
    <>
      <Description key={shown === main ? 'main' : 'alt'} text={shown} language={book.language} />
      {other && (
        <button type="button" className="plain" onClick={() => setSwapped(!swapped)}>
          {isLatin(other) ? 'Show English' : 'Show original'}
        </button>
      )}
    </>
  )
}

/** The first four lines, and the rest on request. */
function Description({ text, language }: { text: string; language: string }) {
  const [open, setOpen] = useState(false)
  const [cut, setCut] = useState(false)
  const body = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const el = body.current!
    const measure = () => { if (el.classList.contains('clamp')) setCut(el.scrollHeight > el.clientHeight + 1) }
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <>
      <p ref={body} className={open ? 'prose' : 'prose clamp'} lang={textLang(text, language)}>{text}</p>
      {cut && <button type="button" className="plain" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Less' : 'More'}</button>}
    </>
  )
}

export function BookInfo({ book, awards, mode }: { book: Book; awards: Award[]; mode: ViewMode }) {
  const author = shownAuthor(book, mode)
  const otherAuthors = otherNames(book.author, book.altAuthors, author.text)
  const group = groupOf(book)
  const flagged = Boolean(languageFlag(book.language))
  return (
    <>
      <div className={`info-head tinted tone-${group.key}`}>
        <NoLatin title={shownTitle(book, mode)} author={author} edit={`#/books/${book.id}/edit`} />
        <Cover src={coverUrl(book)} fallback={flagged && <Flag code={book.language} />}>
          {flagged && <Flag code={book.language} />}
        </Cover>
        <div>
          {/* Sighted readers get the status from the colour of this block. */}
          <p className="sr">Status: {group.label}</p>
          <Heading record={book} language={book.language} mode={mode} />
          {(author.text || (book.language && !flagged)) && (
            <p className="byline">
              {author.text && <Written shown={author} language={book.language} />}
              {otherAuthors.length > 0 && <>{author.text && ', '}<Names names={otherAuthors} language={book.language} /></>}
              {/* A language with no flag is named in words, after the author. */}
              {book.language && !flagged && <> <Flag code={book.language} /></>}
            </p>
          )}
        </div>
      </div>
      <dl className="facts">
        {(book.description || book.altDescription) && (
          <div>
            <dt>Description</dt>
            <dd><Descriptions key={book.id} book={book} mode={mode} /></dd>
          </div>
        )}
        {book.ebooks.length > 0 && (
          <div>
            <dt>Ebooks</dt>
            <dd>
              <ul className="editions">
                {book.ebooks.map((e) => {
                  const own = [e.title !== book.title && e.title, e.author !== book.author && e.author].filter(Boolean) as string[]
                  return (
                    <li key={e.id}>
                      <span>
                        <EbookLink ebook={e} />
                        {own.length > 0 && <span className="quiet own"><Names names={own} language={e.language} /></span>}
                      </span>
                      <StatusTag tone={EBOOK_TONE[e.status]}>{EBOOK_STATUS[e.status]}</StatusTag>
                    </li>
                  )
                })}
              </ul>
            </dd>
          </div>
        )}
        {book.vias.length > 0 && (
          <div>
            <dt>Found via</dt>
            <dd>
              <ul>
                {book.vias.map((v) => (
                  <li key={v.id}>
                    {v.type === 'award' && awards.some((a) => a.id === v.awardId)
                      ? <a href={`#/awards/${v.awardId}`}><ViaLine via={v} awards={awards} mode={mode} /></a>
                      : <ViaLine via={v} awards={awards} mode={mode} />}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
        {book.notes.trim() && <div><dt>Notes</dt><dd className="prose">{book.notes}</dd></div>}
      </dl>
      <p className="added quiet">Added {added(book.createdAt)}</p>
    </>
  )
}

export function AwardInfo({ award, books, mode }: { award: Award; books: Book[]; mode: ViewMode }) {
  const rows = linked(books, award.id)
  const logged = booksOf(books, award.id)
  const flagged = Boolean(languageFlag(award.language))
  return (
    <>
      <div className="info-head">
        <NoLatin title={shownTitle(award, mode)} edit={`#/awards/${award.id}/edit`} />
        {flagged && <Flag code={award.language} />}
        <div>
          <Heading record={award} language={award.language} mode={mode} />
          {award.language && !flagged && <p><Flag code={award.language} /></p>}
          {award.link && <p><External href={award.link}>website</External></p>}
          {award.description.trim() && <p className="prose">{award.description}</p>}
        </div>
        <p className="total">{logged.length}<span className="sr"> {logged.length === 1 ? 'book' : 'books'}</span></p>
      </div>
      {logged.length > 0 ? <Statuses books={logged} /> : <p className="statuses quiet">No books logged from this award yet.</p>}
      {rows.length > 0 && (
        <ul className="logged" aria-label="Books">
          {rows.map(({ book, via }) => {
            const group = groupOf(book)
            return (
              <li key={via.id}>
                <strong className="year">{via.year}</strong>
                <a href={`#/books/${book.id}`}><Written shown={shownTitle(book, mode)} language={book.language} /></a>
                <span className="quiet">{[via.subPrize, via.result && RESULTS[via.result]].filter(Boolean).join(', ')}</span>
                <StatusTag tone={group.key}>{group.label}</StatusTag>
              </li>
            )
          })}
        </ul>
      )}
      {award.subPrizes.length > 0 && (
        <dl className="facts"><div><dt>Sub prizes</dt><dd>{award.subPrizes.join(', ')}</dd></div></dl>
      )}
    </>
  )
}
