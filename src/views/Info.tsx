import type { KeyboardEvent } from 'react'
import { External, Written } from '../fields'
import {
  type Award, type AwardFilters, type Book, EBOOK_STATUS, type Filters, RESULTS, type ViewMode, availability, awardGroups, bookGroups,
  booksOf, languageName, otherNames, selectAwards, selectBooks, shownAuthor, shownTitle, textLang,
} from '../model'
import { closeWindow, currentEntry, swap } from '../nav'
import { readPref } from '../prefs'
import { useStore } from '../store'
import { Window, WindowControls } from '../window'
import { Depth, linked } from './Awards'
import { ViaLine } from './Books'

const added = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const Names = ({ names, language }: { names: string[]; language: string }) => (
  <>{names.map((name, i) => <span key={name}>{i > 0 && ' · '}<span lang={textLang(name, language)}>{name}</span></span>)}</>
)

function Heading({ record, language, mode }: { record: Book | Award; language: string; mode: ViewMode }) {
  const title = shownTitle(record, mode)
  const others = otherNames(record.title, record.altTitles, title.text)
  return (
    <>
      <h1>{title.text ? <Written shown={title} language={language} what="title" /> : 'Untitled'}</h1>
      {others.length > 0 && <p className="quiet"><Names names={others} language={language} /></p>}
    </>
  )
}

function BookInfo({ book, awards, mode }: { book: Book; awards: Award[]; mode: ViewMode }) {
  const author = shownAuthor(book, mode)
  const otherAuthors = otherNames(book.author, book.altAuthors, author.text)
  const group = bookGroups([book]).find((g) => g.key === availability(book))!
  return (
    <>
      <div className="info-head">
        <Heading record={book} language={book.language} mode={mode} />
        {(author.text || book.language) && (
          <p className="byline">
            {author.text && <Written shown={author} language={book.language} what="author" />}
            {otherAuthors.length > 0 && <> (<Names names={otherAuthors} language={book.language} />)</>}
            {author.text && book.language && ', '}
            {book.language && languageName(book.language)}
          </p>
        )}
      </div>
      <p className={`ribbon tone-${group.key}`}><strong>{group.label}</strong>: {group.meaning}</p>
      <dl className="facts">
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
                        <External href={e.link}>{e.language ? `${languageName(e.language)} ebook` : 'Ebook'}</External>
                        {own.length > 0 && <span className="quiet own"><Names names={own} language={e.language} /></span>}
                      </span>
                      <span className={`st st-${e.status}`}>{EBOOK_STATUS[e.status]}</span>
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
        <div><dt>Added</dt><dd>{added(book.createdAt)}</dd></div>
      </dl>
    </>
  )
}

function AwardInfo({ award, books, mode }: { award: Award; books: Book[]; mode: ViewMode }) {
  const rows = linked(books, award.id)
  return (
    <>
      <div className="info-head">
        <Heading record={award} language={award.language} mode={mode} />
        {(award.language || award.link) && (
          <p className="byline">{award.language && languageName(award.language)}{award.language && award.link && ', '}{award.link && <External href={award.link}>website</External>}</p>
        )}
        {award.description.trim() && <p className="prose">{award.description}</p>}
        {rows.length > 0 ? <Depth books={booksOf(books, award.id)} /> : <p className="quiet">No books logged from this award yet.</p>}
      </div>
      {rows.length > 0 && (
        <ul className="logged" aria-label="Books">
          {rows.map(({ book, via }) => {
            const group = bookGroups([book]).find((g) => g.key === availability(book))!
            return (
              <li key={via.id}>
                <strong className="year">{via.year}</strong>
                <a href={`#/books/${book.id}`}><Written shown={shownTitle(book, mode)} language={book.language} what="title" /></a>
                <span className="quiet">{[via.subPrize, via.result && RESULTS[via.result]].filter(Boolean).join(', ')}</span>
                <span className={`badge tone-${group.key}`}>{group.label}</span>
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
  const shut = readPref<string[]>(page === 'books' ? 'collapsed' : 'collapsedAwards', [])
  const order: string[] = page === 'books'
    ? bookGroups(selectBooks(books, awards, filters, mode)).filter((g) => !shut.includes(g.key)).flatMap((g) => g.books.map((b) => b.id))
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
      <Window label={`${page === 'books' ? 'Book' : 'Award'} not found`} onClose={closeWindow} top={id}>
        <div className="empty">
          <WindowControls />
          <h1>{page === 'books' ? 'Book' : 'Award'} not found</h1>
          <p>{status.state === 'saving' ? 'Still fetching from GitHub.' : 'It may have been deleted on another device.'}</p>
          <p><a href={`#/${page}`}>Back to {page}</a></p>
        </div>
      </Window>
    )
  }
  return (
    <Window label={`${shownTitle(record, mode).text || 'Untitled'}, ${one}`} onClose={closeWindow} onKeyDown={onKeyDown} top={id}>
      <div className="info">
        <div className="infobar">
          {origin && (
            <button type="button" className="button from" onClick={() => history.back()}>
              <span aria-hidden="true">‹ </span>Back to {shownTitle(origin, mode).text || 'Untitled'}
            </button>
          )}
          {paged && (
            <div className="pager">
              <button type="button" className="button" aria-disabled={at === 0} onClick={() => step(-1)}><span aria-hidden="true">‹ </span>Prev</button>
              <p role="status">{at + 1} of {order.length}</p>
              <button type="button" className="button" aria-disabled={at === order.length - 1} onClick={() => step(1)}>Next<span aria-hidden="true"> ›</span></button>
            </div>
          )}
          <div className="end">
            <a className="button primary" href={`#/${page}/${id}/edit`}>Edit<span className="sr"> {one}</span></a>
            <WindowControls />
          </div>
        </div>
        {book && <BookInfo book={book} awards={awards} mode={mode} />}
        {award && <AwardInfo award={award} books={books} mode={mode} />}
      </div>
    </Window>
  )
}
