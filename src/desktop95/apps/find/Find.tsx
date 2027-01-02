// Start, Find: every book with these words in a title or author.
import { useEffect, useState } from 'react'
import { BOOK_DRAG, type Item, fileName } from '../../core/files'
import { Icon } from '../../ui/icons'
import { AVAILABILITY, availability } from '../../core/model'
import { shownName } from '../../core/names'
import { findBooks } from '../../core/search'
import { useStore } from '../../core/store'
import { type Win, setArg } from '../../shell/wm'
import { openBindery } from '../chartroom/openBooks'
import { useFileMenu } from '../../shell/FileMenu'
import { Frame } from '../../shell/Frame'

export function Find({ win, active }: { win: Win; active: boolean }) {
  const { data } = useStore()
  const [query, setQuery] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const [picked, setPicked] = useState('')
  // Run hands over what was typed there, once.
  useEffect(() => {
    if (!win.arg) return
    setQuery(win.arg)
    setAsked(win.arg)
    setArg(win.key, '')
  }, [win.arg])
  const file = useFileMenu((item) => openBindery(item.id))
  const found = asked === null ? [] : findBooks(data.books.records, asked)
    .map((b) => ({ book: b, name: fileName(shownName(b, 'title'), 'bk') }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const asFile = (id: string, name: string): Item => ({ id, name, icon: 'bk', type: 'TRE File' })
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
      <p className="statusbar" role="status"><span>{asked !== null && `${found.length} file(s) found`}</span></p>
    </Frame>
    {file.element}
    </>
  )
}
