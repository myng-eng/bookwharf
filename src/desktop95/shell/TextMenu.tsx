// The right-click menu on text, anywhere on the desktop.
import { useEffect, useState } from 'react'
import { type Target, hasTranslator } from '../translate'
import { scale } from '../wm'
import { type Entry, List, useOutside } from './Menu'
import { openPhrasebook } from './Phrasebook'

type Box = HTMLInputElement | HTMLTextAreaElement
interface At { x: number; y: number; box: Box | null; start: number; end: number; text: string }

const textBox = (el: Element): Box | null =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ['text', 'password', 'search', 'url', ''].includes(el.getAttribute('type') ?? '')) ? el : null

export function TextMenu() {
  const [at, setAt] = useState<At | null>(null)
  const ref = useOutside(!!at, () => setAt(null))
  useEffect(() => {
    const onMenu = (e: MouseEvent) => {
      const target = e.target as Element
      // A message box sits above everything, so it keeps the browser's own menu.
      if (target.closest('dialog')) return
      const box = textBox(target)
      const selection = getSelection()
      const picked = !box && selection && !selection.isCollapsed && selection.containsNode(target, true) ? selection.toString() : ''
      if (!box && !picked) return
      e.preventDefault()
      const start = box?.selectionStart ?? 0, end = box?.selectionEnd ?? 0
      // Nothing highlighted in a field means all of it.
      const text = box ? (box.type === 'password' ? '' : box.value.slice(start, end) || box.value) : picked
      const bounds = target.getBoundingClientRect()
      // The keyboard's menu key gives no position.
      const x = e.clientX || bounds.left, y = e.clientY || bounds.bottom
      setAt({ x: Math.min(x / scale, innerWidth / scale - 290), y: Math.min(y / scale, innerHeight / scale - 190), box, start, end, text })
    }
    document.addEventListener('contextmenu', onMenu)
    return () => document.removeEventListener('contextmenu', onMenu)
  }, [])
  if (!at) return null
  const { box, start, end, text } = at
  const back = () => {
    box?.focus()
    box?.setSelectionRange(start, end)
  }
  const writable = !!box && !box.readOnly
  const marked = box ? box.value.slice(start, end) : text
  const copy = () => void navigator.clipboard.writeText(marked)
  // execCommand is the way to edit a field so that the form and Undo both see it.
  const edit = (command: string, value?: string) => { back(); document.execCommand(command, false, value) }
  const to = (target: Target) => () => openPhrasebook(text.trim(), target)
  const items: Entry[] = [
    { label: 'Undo', run: writable ? () => edit('undo') : undefined },
    null,
    { label: 'Cut', key: 2, run: writable && marked && box.type !== 'password' ? () => { copy(); edit('delete') } : undefined },
    { label: 'Copy', run: marked && box?.type !== 'password' ? () => { back(); copy() } : undefined },
    { label: 'Paste', run: writable ? () => void navigator.clipboard.readText().then((v) => edit('insertText', v), () => {}) : undefined },
    null,
    { label: 'Select All', key: 7, run: box ? () => { box.focus(); box.select() } : undefined },
    null,
    { label: 'Translate', items: hasTranslator() && text.trim() ? [{ label: 'To English', run: to('en') }, { label: 'To Vietnamese', run: to('vi') }] : undefined },
  ]
  return (
    <div className="textmenu" ref={ref} style={{ left: at.x, top: at.y }} onContextMenu={(e) => e.preventDefault()}>
      <List items={items} onDone={() => setAt(null)} />
    </div>
  )
}
