// The right-click menu on text, anywhere on the desktop.
import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { keepText, offerRecent, pasteRecent, recentTranslations, useReplacing } from '../parrotry'
import { type Target, hasTranslator } from '../translate'
import { scale } from '../wm'
import { Dialog } from './Dialog'
import { type Entry, List, useOutside } from './Menu'
import { openPhrasebook } from './Phrasebook'

type Box = HTMLInputElement | HTMLTextAreaElement
interface At { x: number; y: number; box: Box | null; start: number; end: number; picked: string }

export const textBox = (el: Element): Box | null =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ['text', 'password', 'search', 'url', ''].includes(el.getAttribute('type') ?? '')) ? el : null

/** Undo to Select All for a text field, or for highlighted page text, which can only be copied. */
export function editEntries(box: Box | null, picked = '', selected = true): Entry[] {
  const writable = !!box && !box.readOnly
  const secret = box?.type === 'password'
  const marked = () => (box ? box.value.slice(box.selectionStart ?? 0, box.selectionEnd ?? 0) : picked)
  const copy = () => void navigator.clipboard.writeText(marked())
  // execCommand is the way to edit a field so that the form and Undo both see it.
  const edit = (command: string, value?: string) => { box?.focus(); document.execCommand(command, false, value) }
  // Nothing highlighted in a field means all of it.
  const words = () => (secret ? '' : (box ? marked() || box.value : picked).trim())
  const translatable = hasTranslator() && !!words()
  const to = (target: Target) => (translatable ? () => openPhrasebook(words(), target) : undefined)
  const recent = writable && !secret ? recentTranslations() : []
  const parrot: Entry[] = [
    { label: 'To English', run: to('en') },
    { label: 'To Vietnamese', run: to('vi') },
    null,
    ...(recent.length ? [{ label: 'Recent translations', plain: true }, ...recent.map((r): Entry => ({ label: r.text, plain: true, run: () => offerRecent(box!, r) })), null] : []),
    { label: 'Open Parrot...', run: () => openPhrasebook(words()) },
  ]
  return [
    { label: 'Undo', run: writable ? () => edit('undo') : undefined },
    null,
    { label: 'Cut', key: 2, run: writable && selected && !secret ? () => { if (marked()) { box.focus(); copy(); edit('delete') } } : undefined },
    { label: 'Copy', run: (box || picked) && selected && !secret ? () => { box?.focus(); if (marked()) copy() } : undefined },
    { label: 'Paste', run: writable ? () => void navigator.clipboard.readText().then((v) => edit('insertText', v), () => {}) : undefined },
    null,
    { label: 'Select All', key: 7, run: box ? () => { box.focus(); box.select() } : undefined },
    null,
    { label: 'Parrot', icon: 'phrasebook', items: parrot },
  ]
}

/** The warning before a recent translation writes over what a field holds. */
function Replace() {
  const asking = useReplacing()
  if (!asking) return null
  const { box, line } = asking
  const replace = () => {
    // The box has to be gone before the field can take the keyboard.
    flushSync(keepText)
    pasteRecent(box, line)
  }
  return (
    <Dialog title="Parrot" onClose={keepText}>
      <div className="body">
        <p>Replace what is in this field?</p>
        <p className="cut">Now: {box.value}</p>
        <p className="cut">New: {line.text}</p>
        <div className="buttons center">
          <button type="button" className="button" onClick={replace}>Replace</button>
          <button type="button" className="button default" onClick={keepText}>Cancel</button>
        </div>
      </div>
    </Dialog>
  )
}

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
      const bounds = target.getBoundingClientRect()
      // The keyboard's menu key gives no position.
      const x = e.clientX || bounds.left, y = e.clientY || bounds.bottom
      setAt({ x: Math.min(x / scale, innerWidth / scale - 150), y: Math.min(y / scale, innerHeight / scale - 190), box, start, end, picked })
    }
    document.addEventListener('contextmenu', onMenu)
    return () => document.removeEventListener('contextmenu', onMenu)
  }, [])
  if (!at) return <Replace />
  const { box, start, end, picked } = at
  const items = editEntries(box, picked, !!(box ? box.value.slice(start, end) : picked))
  return (<>
    <div className="textmenu" ref={ref} style={{ left: at.x, top: at.y }} onContextMenu={(e) => e.preventDefault()}>
      <List items={items} onDone={() => setAt(null)} />
    </div>
    <Replace />
  </>)
}
