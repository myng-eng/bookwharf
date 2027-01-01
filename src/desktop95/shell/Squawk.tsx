// Parrot's bubble: rest the mouse on foreign text, or focus it from the keyboard, and it says it in English.
// It floats over the window and changes nothing under it.
import { useEffect, useRef, useState } from 'react'
import { languageName } from '../model'
import { catalogEnglish, catalogLanguage } from '../names'
import { PARROTS } from '../parrots'
import { isSquawking, remember, useSquawking } from '../parrotry'
import { store } from '../store'
import { detect, downloadModel, hasTranslator, isForeign, readiness, translate } from '../translate'
import { scale } from '../wm'
import { Parrot } from './Parrot'
import { textBox } from './TextMenu'

/** Rest this long and the hourglass shows; this long and the bubble does. */
const WAIT = 200, SHOW = 500
const GIVE_UP = 8000
/** Kept open this long, a translation counts as read and joins the recent list. */
const READ = 1000
const LONGEST = 600

interface Bubble {
  code: string
  x: number
  y: number
  text: string
  /** Where the text came from, or what is being asked. */
  state: 'ml' | 'catalog' | 'failed' | 'adopt' | 'boarding'
}

/** The text an element shows as its own, leaving out what is being typed in and what is private. */
function textOf(el: Element, focused: boolean): string {
  if (el.closest('dialog, .menu, .droplist, .squawk, [data-tip]')) return ''
  const box = textBox(el)
  if (box) return box.type === 'password' || (!focused && box === document.activeElement) ? '' : box.value.trim()
  const own = focused || [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
  return own ? (el.textContent ?? '').trim().replace(/\.(bk|awd|tre|bty)$/i, '') : ''
}

/** The language marked on the text, else the catalog's, else the one told from it. Empty when unsure. */
async function languageOf(el: Element, text: string) {
  const marked = el.closest('[lang]')
  return marked && marked !== document.documentElement ? marked.getAttribute('lang')! : (catalogLanguage(store.getSnapshot().data.books.records, text) ?? detect(text))
}

const within = <T,>(ms: number, work: Promise<T>) => Promise.race([work, new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), ms))])

export function Squawk() {
  const on = useSquawking()
  const [bubble, setBubble] = useState<Bubble | null>(null)
  const api = useRef<{ adopt: () => void; hold: () => void; leave: () => void } | null>(null)

  useEffect(() => {
    if (!on) return
    let turn = 0, over: Element | null = null, waiting = 0, reading = 0, closing = 0, open: Bubble | null = null
    /** Languages already offered for adoption on this visit. */
    const offered = new Set<string>()
    const hourglass = (show: boolean) => document.body.classList.toggle('squawk-wait', show)
    const put = (next: Bubble | null) => {
      clearTimeout(reading)
      open = next
      setBubble(next)
      if (next?.state === 'ml' || next?.state === 'catalog') reading = window.setTimeout(() => remember(next.text, next.state === 'ml'), READ)
    }
    const hide = () => {
      turn++
      clearTimeout(waiting)
      clearTimeout(closing)
      hourglass(false)
      put(null)
    }

    const say = async (el: Element, text: string, x: number, y: number, mine: number) => {
      const since = Date.now()
      const saved = catalogEnglish(store.getSnapshot().data.books.records, text)
      const code = await languageOf(el, text)
      if (mine !== turn || !isForeign(code) || !(code in PARROTS)) return
      const at = { code, x, y }
      let next: Bubble
      if (saved) next = { ...at, text: saved, state: 'catalog' }
      else if (!hasTranslator()) return
      else {
        const model = await readiness(code)
        if (mine !== turn) return
        if (model === 'unavailable') return
        if (model !== 'available') {
          if (offered.has(code)) return
          offered.add(code)
          return put({ ...at, text: `Adopt ${PARROTS[code].name} to read ${languageName(code)}`, state: 'adopt' })
        }
        hourglass(true)
        try {
          const out = await within(GIVE_UP, translate(code, 'en', text))
          next = out && out !== text ? { ...at, text: out, state: 'ml' } : { ...at, text: "Couldn't translate", state: 'failed' }
        } catch {
          next = { ...at, text: "Couldn't translate", state: 'failed' }
        }
      }
      if (mine !== turn) return
      hourglass(true)
      waiting = window.setTimeout(() => { hourglass(false); put(next) }, Math.max(0, SHOW - WAIT - (Date.now() - since)))
    }

    const rest = (el: Element, focused: boolean, x: number, y: number) => {
      const text = textOf(el, focused)
      if (!text || text.length > LONGEST || !/\p{L}/u.test(text)) return
      const mine = turn
      waiting = window.setTimeout(() => void say(el, text, x, y, mine), WAIT)
    }
    /** The offer to adopt has a button, so it waits a moment for the mouse to reach it. */
    const leave = () => {
      clearTimeout(closing)
      if (open?.state === 'adopt') closing = window.setTimeout(hide, 600)
      else if (open?.state !== 'boarding') hide()
    }
    const hold = () => clearTimeout(closing)
    const adopt = () => {
      if (!open) return
      const at = open, mine = turn
      hold()
      put({ ...at, text: 'Boarding...', state: 'boarding' })
      downloadModel(at.code, (share) => { if (mine === turn) put({ ...at, text: `Boarding ${Math.round(share * 100)}%`, state: 'boarding' }) })
        .then(() => { if (mine === turn) put({ ...at, text: `${PARROTS[at.code].name} is aboard.`, state: 'boarding' }) },
          () => { if (mine === turn) put({ ...at, text: 'Flew off. Try the Roost.', state: 'failed' }) })
    }
    api.current = { adopt, hold, leave }

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !(e.target instanceof Element) || e.target.closest('.squawk') || e.target === over) return
      over = e.target
      // On the way to the Adopt button the mouse crosses other things.
      if (open?.state === 'adopt' || open?.state === 'boarding') return leave()
      hide()
      rest(over, false, e.clientX / scale, e.clientY / scale)
    }
    const focus = (e: FocusEvent) => {
      const el = e.target
      if (!(el instanceof Element) || textBox(el) || !el.matches(':focus-visible')) return
      const box = el.getBoundingClientRect()
      hide()
      rest(el, true, box.left / scale, box.bottom / scale)
    }
    const press = (e: Event) => { if (!(e.target instanceof Element && e.target.closest('.squawk'))) hide() }
    const key = (e: KeyboardEvent) => { if (!(e.target instanceof Element && e.target.closest('.squawk'))) hide() }
    document.addEventListener('pointermove', move)
    document.addEventListener('focusin', focus)
    document.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('scroll', hide, true)
    return () => {
      hide()
      api.current = null
      document.removeEventListener('pointermove', move)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('scroll', hide, true)
    }
  }, [on])

  if (!bubble || !isSquawking()) return null
  const { code, x, y, text, state } = bubble
  // Kept on screen, as a tip is.
  const left = x > innerWidth / scale / 2, up = y > innerHeight / scale - 130
  const source = state === 'ml' ? 'ML' : state === 'catalog' ? 'From your catalog' : ''
  return (
    <div className={state === 'adopt' ? 'squawk asks' : 'squawk'} role="status"
      onPointerEnter={() => api.current?.hold()} onPointerLeave={() => api.current?.leave()}
      style={{ ...(left ? { right: innerWidth / scale - x } : { left: x }), ...(up ? { bottom: innerHeight / scale - y + 6 } : { top: y + 20 }) }}>
      <div>
        <p className="said"><Parrot code={code} size={16} head />{text}</p>
        {state === 'adopt' && <button type="button" className="button" onClick={() => api.current?.adopt()}>Adopt</button>}
        {source && <p className="source">{source} · {languageName(code)}</p>}
      </div>
    </div>
  )
}
