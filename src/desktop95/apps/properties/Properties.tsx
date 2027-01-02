// A book's property sheet: read it without opening it for editing.
import { useState } from 'react'
import { fileName, kilobytes, stamp } from '../../core/files'
import { Icon } from '../../ui/icons'
import { AVAILABILITY, type Book, EBOOK_STATUS, RESULTS, VIA_TYPES, type Via, availability, languageName, safeUrl } from '../../core/model'
import { shownName } from '../../core/names'
import { useStore } from '../../core/store'
import { type Win, closeWindow } from '../../shell/wm'
import { work } from '../../core/work'
import { Frame } from '../../shell/Frame'
import { Group } from '../../ui/Group'

const TABS = ['General', 'Ships', 'Intel', "Captain's Log"] as const
export const propertiesTitle = (book: Book | undefined) => `${book ? fileName(shownName(book, 'title'), 'bk') : 'File'} Properties`

const Fact = ({ label, value }: { label: string; value: string }) => (value ? <p className="fact"><span>{label}:</span><span>{value}</span></p> : null)
const Link = ({ url }: { url: string }) => {
  const safe = safeUrl(url)
  return safe ? <p><a href={safe} target="_blank" rel="noreferrer">Open link</a></p> : null
}

export function Properties({ win, active }: { win: Win; active: boolean }) {
  const { data } = useStore()
  const [tab, setTab] = useState<(typeof TABS)[number]>('General')
  const book = data.books.records.find((b) => b.id === win.arg)
  const onClose = () => closeWindow(win.key)
  const via = (v: Via) => {
    if (v.type === 'personal') return <Fact label="Note" value={v.note} />
    if (v.type === 'social') return <><Fact label="Where" value={v.source} /><Link url={v.link} /></>
    return <>
      <Fact label="Award" value={data.awards.records.find((a) => a.id === v.awardId)?.title ?? ''} />
      <Fact label="Year" value={v.year} />
      <Fact label="Sub prize" value={v.subPrize} />
      <Fact label="Result" value={v.result && RESULTS[v.result]} />
    </>
  }
  const page = () => {
    if (!book) return <p>File not found.</p>
    if (tab === 'Ships') {
      if (!book.ebooks.length) return <p>{book.noEbook ? 'No ship.' : 'Not checked.'}</p>
      return book.ebooks.map((e) => (
        <Group key={e.id} title={e.language && e.language !== 'other' ? `${languageName(e.language)} ship` : 'Ship'}>
          <Fact label="Title" value={e.title} />
          <Fact label="Status" value={EBOOK_STATUS[e.status]} />
          <Link url={e.link} />
        </Group>
      ))
    }
    if (tab === 'Intel') {
      return book.vias.length ? book.vias.map((v) => <Group key={v.id} title={VIA_TYPES[v.type]}>{via(v)}</Group>) : <p>No Intel.</p>
    }
    if (tab === "Captain's Log") return <p className="log">{book.notes || '(Empty)'}</p>
    const missing = work(book).filter((w) => !w.done).map((w) => w.short)
    return <>
      <div className="intro"><Icon name="bk" /><p>{fileName(shownName(book, 'title'), 'bk')}</p></div>
      <Fact label="Title" value={[book.title, ...book.altTitles].filter(Boolean).join(' / ')} />
      <Fact label="Author" value={[book.author, ...book.altAuthors].filter(Boolean).join(' / ')} />
      <Fact label="Language" value={book.language && languageName(book.language)} />
      <Fact label="Treasure" value={AVAILABILITY.find((a) => a.key === availability(book))!.label} />
      <Fact label="Work left" value={missing.join(', ') || 'Finished'} />
      <Fact label="Size" value={kilobytes(new TextEncoder().encode(JSON.stringify(book)).length)} />
      <Fact label="Modified" value={stamp(book.updatedAt)} />
      <Fact label="Description" value={book.description || book.altDescription || ''} />
    </>
  }
  return (
    <Frame win={win} active={active} title={propertiesTitle(book)} icon="bk">
      <form onSubmit={(e) => { e.preventDefault(); onClose() }}>
        <div className="tabs" role="tablist">
          {TABS.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        <div className="page props" role="tabpanel">{page()}</div>
        <div className="buttons">
          <button type="submit" className="button default" data-first>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button" disabled>Apply</button>
        </div>
      </form>
    </Frame>
  )
}
