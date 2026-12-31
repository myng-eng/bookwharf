// Start, Find: every book with these words in a title or author.
import { useState } from 'react'
import { BOOK_DRAG, type Item, fileName } from '../files'
import { Icon } from '../icons'
import { AVAILABILITY, availability } from '../model'
import { shownName } from '../names'
import { findBooks } from '../search'
import { useStore } from '../store'
import type { Win } from '../wm'
import { openBindery } from './Bindery'
import { useFileMenu } from './FileMenu'
import { Frame } from './Frame'

export function Find({ win, active }: { win: Win; active: boolean }) {
  const { data } = useStore()
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const [picked, setPicked] = useState('')
  const file = useFileMenu((item) => openBindery(item.id))
  const found = asked === null ? [] : findBooks(data.books.records, asked)
    .map((b) => ({ book: b, name: fileName(shownName(b, 'title'), 'bk') }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const asFile = (id: string, name: string): Item => ({ id, name, icon: 'bk', type: 'BK File' })
  return (
    <>
    <Frame win={win} active={active} title="Find: All Files" icon="find">
      <form className="find" onSubmit={(e) => { e.preventDefault(); setAsked(query) }}>
        <label className="line"><span>Named:</span><input data-first value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <button type="submit" className="button default">Find Now</button>
        <button type="button" className="button" onClick={() => { setQuery(''); setAsked(null); setPicked('') }}>New Search</button>
      </form>
      <div className="listview results">
        <table>
          <thead><tr><th>Name</th><th>Author</th><th>Treasure</th></tr></thead>
          <tbody>
            {found.map(({ book, name }) => (
              <tr key={book.id} className={picked === book.id ? 'on' : ''} draggable
                onDragStart={(e) => { e.dataTransfer.setData(BOOK_DRAG, book.id); e.dataTransfer.effectAllowed = 'copy' }}
                onClick={() => setPicked(book.id)} onDoubleClick={() => openBindery(book.id)}
                onContextMenu={(e) => { setPicked(book.id); file.show(e, [asFile(book.id, name)]) }}>
                <td><button type="button" onFocus={() => setPicked(book.id)} onClick={(e) => { if (e.detail === 0) openBindery(book.id) }}>
                  <Icon name="bk" size={16} />{name}</button></td>
                <td>{shownName(book, 'author')}</td>
                <td>{AVAILABILITY.find((a) => a.key === availability(book))!.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="statusbar" role="status"><span>{asked === null ? 'Type a title or author, then Find Now.' : `${found.length} file(s) found`}</span></p>
    </Frame>
    {file.element}
    </>
  )
}
