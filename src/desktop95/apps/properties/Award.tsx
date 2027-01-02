// An award's property sheet: what it is, and the books with Intel from it.
import { type KeyboardEvent, useState } from 'react'
import { AVAILABILITY, RESULTS, availability, booksOf, languageName } from '../../core/model'
import { shownName } from '../../core/names'
import { useStore } from '../../core/store'
import { Frame } from '../../shell/Frame'
import { type Win, closeWindow } from '../../shell/wm'
import { Icon } from '../../ui/icons'
import { Tabs } from '../../ui/Tabs'
import { fileName } from '../../core/files'
import { openBindery } from '../chartroom/openBooks'
import { Fact, Link } from './Properties'
import { awardName, awardSheetTitle } from './title'

const TABS = { general: 'General', books: 'Books' }

export function AwardProperties({ win, active }: { win: Win; active: boolean }) {
  const { data } = useStore()
  const [tab, setTab] = useState<keyof typeof TABS>('general')
  const [picked, setPicked] = useState(0)
  const award = data.awards.records.find((a) => a.id === win.arg)
  const onClose = () => closeWindow(win.key)
  // One line for each time a book was named, newest year first.
  const rows = !award ? [] : booksOf(data.books.records, award.id)
    .flatMap((book) => book.vias.flatMap((v) => (v.type === 'award' && v.awardId === award.id ? [{ book, via: v, title: shownName(book, 'title') }] : [])))
    .sort((a, b) => b.via.year.localeCompare(a.via.year) || a.title.localeCompare(b.title))
  // One Tab stop for the list; arrows move between rows.
  const on = Math.min(picked, rows.length - 1)
  const onKeys = (e: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1, Home: -rows.length, End: rows.length }[e.key]
    if (!step) return
    e.preventDefault()
    const to = Math.max(0, Math.min(rows.length - 1, on + step))
    setPicked(to)
    e.currentTarget.querySelectorAll<HTMLElement>('tbody button')[to]?.focus()
  }
  const general = () => {
    if (!award) return null
    return <>
      <div className="intro"><Icon name="awd" /><p>{fileName(awardName(award), 'awd')}</p></div>
      <Fact label="Name" value={award.title} />
      <Fact label="Also called" value={award.altTitles.filter(Boolean).join(' / ')} />
      <Fact label="Language" value={award.language && languageName(award.language)} />
      <Fact label="Sub prizes" value={award.subPrizes.join(', ')} />
      <Fact label="Description" value={award.description} />
      <Link url={award.link} />
    </>
  }
  const books = () => (
    <>
      <div className="listview awardbooks" onKeyDown={onKeys}>
        <table>
          <thead><tr><th>Title</th><th>Year</th><th>Sub prize</th><th>Result</th><th>Treasure</th></tr></thead>
          <tbody>
            {rows.map(({ book, via, title }, i) => (
              <tr key={via.id} className={i === on ? 'on' : ''} onClick={() => setPicked(i)} onDoubleClick={() => openBindery(book.id)}>
                <td><button type="button" data-tip={title} tabIndex={i === on ? 0 : -1} onFocus={() => setPicked(i)}
                  onClick={(e) => { if (e.detail === 0) openBindery(book.id) }}>{title || '(no title)'}</button></td>
                <td>{via.year}</td>
                <td>{via.subPrize}</td>
                <td>{via.result && RESULTS[via.result]}</td>
                <td>{AVAILABILITY.find((a) => a.key === availability(book))!.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{rows.length ? 'Double-click a book to open it in the Chart Room.' : 'No book has Intel from this award.'}</p>
    </>
  )
  return (
    <Frame win={win} active={active} title={awardSheetTitle(award)} icon="awd">
      <form onSubmit={(e) => { e.preventDefault(); onClose() }}>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="page props" role="tabpanel">{!award ? <p>File not found.</p> : tab === 'general' ? general() : books()}</div>
        <div className="buttons">
          <button type="submit" className="button default" data-first>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button" disabled>Apply</button>
        </div>
      </form>
    </Frame>
  )
}
