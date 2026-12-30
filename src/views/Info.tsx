import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { Cover, External, Flag, NoLatin, Written, EBOOK_TONE, StatusTag } from '../fields'
import { isLatin,
  AVAILABILITY, type Award, type AwardFilters, type Book, EBOOK_STATUS, type Filters, RESULTS, type ViewMode, availability, awardGroups, type GroupBy, groupBooks,
  booksOf, coverUrl, languageFlag, otherNames, selectAwards, selectBooks, shownAuthor, shownTitle, textLang,
} from '../model'
import { closeWindow, currentEntry, swap } from '../nav'
import { readPref } from '../prefs'
import { useStore } from '../store'
import { Window } from '../window'
import { Statuses, linked } from './Awards'
import { EbookLink, ViaLine } from './Books'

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

function BookInfo({ book, awards, mode }: { book: Book; awards: Award[]; mode: ViewMode }) {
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

function AwardInfo({ award, books, mode }: { award: Award; books: Book[]; mode: ViewMode }) {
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

/** A book or an award to read, over its list. Editing is one step further. */
export function Info({ page, id, mode, filters, awardFilters }: {
  page: 'books' | 'awards'; id: string; mode: ViewMode; filters: Filters; awardFilters: AwardFilters
}) {
  const { data, status } = useStore()
  const books = data.books.records
  const awards = data.awards.records
  const one = page === 'books' ? 'book' : 'award'
  const book = page === 'books' ? books.find((b) => b.id === id) : undefined
  const award = page === 'awards' ? awards.find((a) => a.id === id) : undefined
  const record = book ?? award
  const { from } = currentEntry()

  // Prev and Next walk the list behind the window as it is shown: filtered, sorted, open sections only.
  const shut = readPref<string[]>(page === 'books' ? 'collapsedBooks' : 'collapsedAwards', [])
  // Previous and next follow the order on the shelf, passing over folded sections.
  const onShelf = () => {
    const found = selectBooks(books, awards, filters, mode)
    const by = readPref<GroupBy>('group', 'status')
    return by === 'none' ? found : groupBooks(found, by, mode).filter((g) => !shut.includes(g.key)).flatMap((g) => g.books)
  }
  const order: string[] = page === 'books'
    ? onShelf().map((b) => b.id)
    : awardGroups(selectAwards(awards, books, awardFilters, mode), books).filter((g) => !shut.includes(g.key)).flatMap((g) => g.awards.map((a) => a.id))
  const at = order.indexOf(id)
  const paged = !from && at >= 0 && order.length > 1
  const step = (by: number) => {
    const next = order[at + by]
    if (paged && next) swap(`${page}/${next}`)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    step(e.key === 'ArrowLeft' ? -1 : 1)
  }

  const [fromPage, fromId] = from?.split('/') ?? []
  const origin = fromPage === 'books' ? books.find((b) => b.id === fromId) : awards.find((a) => a.id === fromId)

  if (!record) {
    return (
      <Window kind={page === 'books' ? 'Book' : 'Award'} label={`${page === 'books' ? 'Book' : 'Award'} not found`} onClose={closeWindow} top={id}>
        <div className="empty">
          <h1>{page === 'books' ? 'Book' : 'Award'} not found</h1>
          <p>{status.state === 'saving' ? 'Still fetching from GitHub.' : 'It may have been deleted on another device.'}</p>
          <p><a href={`#/${page}`}>Back to {page}</a></p>
        </div>
      </Window>
    )
  }
  return (
    <Window kind={book ? 'Book' : 'Award'} label={`${shownTitle(record, mode).text || 'Untitled'}, ${one}`} onClose={closeWindow} onKeyDown={onKeyDown} top={id}>
      <div className="info">
        <div className="infobar">
          {from === 'books/new' && (
            <button type="button" className="button from" onClick={() => history.back()}>
              <span aria-hidden="true">‹ </span>Back to new book
            </button>
          )}
          {origin && (
            <button type="button" className="button from" onClick={() => history.back()}>
              <span aria-hidden="true">‹ </span>Back to {shownTitle(origin, mode).text || 'Untitled'}
            </button>
          )}
          {paged && (
            <div className="pager">
              <button type="button" className="button" aria-disabled={at === 0} onClick={() => step(-1)}><span aria-hidden="true">‹</span><span className="sr">Previous</span></button>
              <p role="status">{at + 1} of {order.length}</p>
              <button type="button" className="button" aria-disabled={at === order.length - 1} onClick={() => step(1)}><span aria-hidden="true">›</span><span className="sr">Next</span></button>
            </div>
          )}
          <div className="end">
            <a className="button primary" href={`#/${page}/${id}/edit`}>Edit<span className="sr"> {one}</span></a>
          </div>
        </div>
        {book && <BookInfo book={book} awards={awards} mode={mode} />}
        {award && <AwardInfo award={award} books={books} mode={mode} />}
      </div>
    </Window>
  )
}
