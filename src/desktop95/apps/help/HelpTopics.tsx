// Help Topics, as in 1995: Contents is books that open to topics, Find lists the topics holding some words.
import { type KeyboardEvent, useState } from 'react'
import { CONTENTS, searchTopics, topicOf } from '../../core/help'
import { usePref } from '../../core/prefs'
import { Frame } from '../../shell/Frame'
import { type Win, closeWindow, openWindow } from '../../shell/wm'
import { Icon } from '../../ui/icons'
import { Tabs } from '../../ui/Tabs'

const TABS = { contents: 'Contents', find: 'Find' }

export function HelpTopics({ win, active }: { win: Win; active: boolean }) {
  const [tab, setTab] = usePref<keyof typeof TABS>('helptab', 'contents')
  const [open, setOpen] = useState<string[]>([CONTENTS[0].id])
  const [picked, setPicked] = useState(CONTENTS[0].id)
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState('')
  const onClose = () => closeWindow(win.key)
  const display = (id: string) => {
    onClose()
    openWindow('topic', id)
  }
  const book = CONTENTS.find((b) => b.id === picked)
  const toggle = (id: string) => setOpen(open.includes(id) ? open.filter((k) => k !== id) : [...open, id])
  const found = searchTopics(query)
  const topic = found.find((t) => t.id === chosen) ?? found[0]

  const run = () => {
    if (tab === 'find') { if (topic) display(topic.id) }
    else if (book) toggle(book.id)
    else display(picked)
  }
  const label = tab === 'find' || !book ? 'Display' : open.includes(book.id) ? 'Close' : 'Open'

  const rows = CONTENTS.flatMap((b) => [{ id: b.id, title: b.title, in: '' },
    ...(open.includes(b.id) ? b.topics.map((id) => ({ id, title: topicOf(id)!.title, in: b.id })) : [])])
  // Arrows move; Right opens a book, Left closes it or goes up to it.
  const onTree = (e: KeyboardEvent) => {
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button')]
    const at = rows.findIndex((r) => r.id === picked)
    const row = rows[at]
    if (!row) return
    let to = at
    if (e.key === 'ArrowDown') to = at + 1
    else if (e.key === 'ArrowUp') to = at - 1
    else if (e.key === 'ArrowRight' && !row.in && !open.includes(row.id)) toggle(row.id)
    else if (e.key === 'ArrowLeft' && row.in) to = rows.findIndex((r) => r.id === row.in)
    else if (e.key === 'ArrowLeft' && open.includes(row.id)) toggle(row.id)
    else return
    e.preventDefault()
    if (!rows[to] || to === at) return
    setPicked(rows[to].id)
    all[to].focus()
  }

  return (
    <Frame win={win} title="Help Topics" icon="help" active={active}>
      <form onSubmit={(e) => { e.preventDefault(); run() }}>
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="page helppage" role="tabpanel">
          {tab === 'contents' ? <>
            <p>Click a book, then click Open. Or click a topic, then click Display.</p>
            <ul className="helplist" onKeyDown={onTree}>
              {rows.map((r) => (
                <li key={r.id} className={r.in ? 'inside' : ''}>
                  <button type="button" aria-expanded={r.in ? undefined : open.includes(r.id)} aria-current={picked === r.id || undefined}
                    tabIndex={picked === r.id ? 0 : -1} onClick={(e) => {
                      setPicked(r.id)
                      // Enter arrives as a click with no count.
                      if (e.detail === 0) { if (r.in) display(r.id); else toggle(r.id) }
                    }} onDoubleClick={() => (r.in ? display(r.id) : toggle(r.id))}>
                    <Icon name={r.in ? 'topic' : open.includes(r.id) ? 'helpopen' : 'helpbook'} size={16} /><span>{r.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </> : <>
            <label className="area"><span>Type the words you want to find:</span>
              <input value={query} onChange={(e) => { setQuery(e.target.value); setChosen('') }} />
            </label>
            <p role="status">{found.length ? `${found.length} topic(s). Click one, then click Display.` : 'No topic has all of those words.'}</p>
            <ul className="helplist">
              {found.map((t) => (
                <li key={t.id}>
                  <button type="button" aria-current={topic?.id === t.id || undefined} onClick={(e) => { setChosen(t.id); if (e.detail === 0) display(t.id) }}
                    onDoubleClick={() => display(t.id)}>
                    <Icon name="topic" size={16} /><span>{t.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>}
        </div>
        <div className="buttons">
          <button type="submit" className="button default" data-first disabled={tab === 'find' && !topic}>{label}</button>
          <button type="button" className="button" disabled>Print...</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Frame>
  )
}
