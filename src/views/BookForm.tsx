import { Chooser } from './Chooser'
import { Translate } from './Translate'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Area, Choice, Cover, Language, Link, NameFields, Select, Text } from '../fields'
import { FormHead, SAVE_STATE, Section } from '../layout'
import {
  AVAILABILITY, type Award, type AwardResult, type Book, EBOOK_STATUS, type Ebook, RESULTS, VIA_TYPES, type Via, availability,
  coverUrl, isShortLink, languageName, linkedCover, newAward, newEbook, newVia, sameTitle, shownAuthor, textLang,
} from '../model'
import { store, useStore } from '../store'
import { useTranslatedNames } from '../translated'

function QuickAward({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState('')
  const [language, setLanguage] = useState('')
  const add = () => {
    const award = { ...newAward(), title: title.trim(), language }
    store.put('awards', award)
    onDone(award.id)
  }
  // Enter adds the award. Left alone, it would submit the book form around it and drop the award.
  // While a Japanese or Chinese keyboard is composing, Enter only confirms the characters.
  const onEnter = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return
    e.preventDefault()
    if (title.trim()) add()
  }
  return (
    <div className="quick" onKeyDown={onEnter}>
      <div className="row">
        <Text label="New award title" value={title} onChange={setTitle} autoFocus />
        <Language value={language} onChange={setLanguage} />
      </div>
      <div className="actions">
        <button type="button" className="button" disabled={!title.trim()} onClick={add}>Add award</button>
        <button type="button" className="button" onClick={onCancel}>Cancel</button>
      </div>
      <p className="hint">Sub prizes, description and link can be filled in later under Awards.</p>
    </div>
  )
}

function ViaFields({ via, awards, onChange }: { via: Via; awards: Award[]; onChange: (v: Via) => void }) {
  const [adding, setAdding] = useState(false)
  const picker = useRef<HTMLDivElement>(null)
  if (via.type === 'social') {
    return (
      <div className="row">
        <Text label="Where" placeholder="Site, account or person" value={via.source} onChange={(source) => onChange({ ...via, source })} />
        <Link label="Post link" value={via.link} onChange={(link) => onChange({ ...via, link })} />
      </div>
    )
  }
  if (via.type === 'personal') return <Text label="Note" value={via.note} onChange={(note) => onChange({ ...via, note })} />
  const award = awards.find((a) => a.id === via.awardId)
  const names = [...awards].sort((a, b) => a.title.localeCompare(b.title))
    .map((a) => [a.id, a.title + (a.altTitles.some(Boolean) ? ` (${a.altTitles.filter(Boolean).join(', ')})` : '')])
  const close = (focus: 'select' | 'button', awardId?: string) => {
    flushSync(() => {
      setAdding(false)
      if (awardId) onChange({ ...via, awardId })
    })
    picker.current?.querySelector<HTMLElement>(focus)?.focus()
  }
  return (
    <>
      {adding
        ? <QuickAward onCancel={() => close('button')} onDone={(awardId) => close('select', awardId)} />
        : (
          <div className="with-button" ref={picker}>
            <Select label="Award name" empty="Choose an award" value={award ? via.awardId : ''} options={Object.fromEntries(names)}
              onChange={(awardId) => onChange({ ...via, awardId })} />
            <button type="button" className="button" onClick={() => setAdding(true)}>New award</button>
          </div>
        )}
      <div className="row">
        <Text label="Year" inputMode="numeric" value={via.year} onChange={(year) => onChange({ ...via, year: year.trim() })} />
        <Text label="Sub prize" options={award?.subPrizes} value={via.subPrize} onChange={(subPrize) => onChange({ ...via, subPrize })} />
        <Select label="Result" empty="Not set" value={via.result} options={RESULTS} onChange={(r) => onChange({ ...via, result: r as AwardResult })} />
      </div>
    </>
  )
}

const VIA_BUTTONS: Record<Via['type'], string> = { award: 'Award', social: 'Social', personal: 'Personal' }

/** The "Found via" entries and the buttons that add them. */
export function FoundVia({ note, vias, awards, onChange, focusFirst, create = newVia }: {
  note?: string; vias: Via[]; awards: Award[]; onChange: (vias: Via[]) => void; focusFirst?: boolean
  create?: (type: Via['type']) => Via
}) {
  // Where keyboard focus goes when the entry that held it is removed.
  const heading = useRef<HTMLHeadingElement>(null)
  return (
    <Section name="Found via" note={note} headingRef={heading}>
      {vias.map((v) => (
        <fieldset className="entry" key={v.id}>
          <legend>{VIA_TYPES[v.type]}</legend>
          <button type="button" className="plain remove" onClick={() => {
            onChange(vias.filter((x) => x.id !== v.id))
            heading.current?.focus()
          }}>
            Remove<span className="sr"> {VIA_TYPES[v.type]}</span>
          </button>
          <ViaFields via={v} awards={awards} onChange={(next) => onChange(vias.map((x) => (x.id === next.id ? next : x)))} />
        </fieldset>
      ))}
      <div className="actions">
        {(Object.keys(VIA_TYPES) as Via['type'][]).map((t) => (
          <button key={t} type="button" className="button" data-first={(focusFirst && t === Object.keys(VIA_TYPES)[0]) || undefined}
            onClick={() => onChange([...vias, create(t)])}>
            <span aria-hidden="true">+&nbsp;</span><span className="sr">Add </span>{VIA_BUTTONS[t]}
          </button>
        ))}
      </div>
    </Section>
  )
}

const TABS = { general: 'General', ebooks: 'Ebooks', via: 'Found via', notes: 'Notes' }
type Tab = keyof typeof TABS

/** The editor for one .bk file. `onDone` returns to reading it, or closes the window after a new book. */
export function BookForm({ book, isNew, onChange, onDone, onCancel, onDelete, ask }: {
  book: Book; isNew: boolean; onChange: (book: Book) => void
  onDone: () => void; onCancel: () => void; onDelete: () => void
  ask: (text: string, action: string) => Promise<boolean>
}) {
  const [tab, setTab] = useState<Tab>('general')
  const ids = useId()
  const { data, status } = useStore()
  // Where keyboard focus goes when the entry that held it is removed.
  const ebooksHeading = useRef<HTMLHeadingElement>(null)
  const ebookChoice = useRef<HTMLDivElement>(null)
  const [coverOpen, setCoverOpen] = useState(false)
  const set = (part: Partial<Book>) => onChange({ ...book, ...part })
  const { translated, translation, apply } = useTranslatedNames(book, set, false)
  const title = isNew ? 'New book' : 'Edit book'
  const setEbook = (eid: string, part: Partial<Ebook>) =>
    set({ ebooks: book.ebooks.map((x) => (x.id === eid ? { ...x, ...part } : x)) })
  const group = AVAILABILITY.find((a) => a.key === availability(book))!

  const hasEbook = book.ebooks.length > 0 ? 'yes' : book.noEbook ? 'no' : ''
  const answerEbook = async (answer: 'yes' | 'no' | '') => {
    if (answer === 'yes') {
      set({ noEbook: false, ebooks: [newEbook(book)] })
      return
    }
    // An ebook just added by "Yes" holds nothing worth asking about.
    const blank = newEbook(book)
    const filled = book.ebooks.some((e) => JSON.stringify({ ...e, id: '' }) !== JSON.stringify({ ...blank, id: '' }))
    if (filled && !(await ask('Remove the ebooks you entered for this book?', 'Remove'))) return
    set({ noEbook: answer === 'no', ebooks: [] })
  }

  const cover = coverUrl(book)
  const shortHint = (link: string) => (isShortLink(link) ? 'No cover from short links. Open it and paste the full address.' : undefined)
  const fromEbook = coverUrl({ ...book, cover: undefined })
  const coverHint = book.cover
    ? shortHint(book.cover) ?? (!linkedCover(book.cover)
      ? 'No cover in this link. Paste an image address or an Amazon product page.'
      : fromEbook && 'Used instead of the ebook link’s cover. Clear this box to go back.')
    : fromEbook && 'This cover comes from your ebook link. Paste a link here only to replace it.'
  const twins = isNew ? sameTitle(book, data.books.records) : []
  const names = ['title', 'author'] as const

  return (
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); if (book.title.trim()) onDone() }}>
        <FormHead title={title} submit={isNew ? 'Save' : 'Done'} done={!!book.title.trim()} other={isNew
          ? <button type="button" className="button" onClick={onCancel}>Cancel</button>
          : <button type="button" className="button" onClick={onDelete}>Delete book</button>}>
          {!isNew && !!book.title.trim() && SAVE_STATE[status.state]}
        </FormHead>

        <div className="proptabs" role="tablist" aria-label="Book properties" onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
          if (!step) return
          const keys = Object.keys(TABS) as Tab[]
          const next = keys[(keys.indexOf(tab) + step + keys.length) % keys.length]
          setTab(next)
          e.currentTarget.querySelector<HTMLElement>(`[id$="tab-${next}"]`)?.focus()
        }}>
          {(Object.keys(TABS) as Tab[]).map((k) => (
            <button key={k} type="button" role="tab" id={`${ids}tab-${k}`} aria-selected={tab === k} aria-controls={`${ids}panel-${k}`}
              tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)}>{TABS[k]}</button>
          ))}
        </div>

        <div role="tabpanel" id={`${ids}panel-via`} aria-labelledby={`${ids}tab-via`} hidden={tab !== 'via'}>
          <FoundVia vias={book.vias} awards={data.awards.records} onChange={(vias) => set({ vias })} />
        </div>

        <div role="tabpanel" id={`${ids}panel-general`} aria-labelledby={`${ids}tab-general`} hidden={tab !== 'general'}>
        <Section name="Book">
          <Translate language={book.language} {...translation} />
          {translated ? (['title', 'author'] as const).map((f) => (
            <Chooser key={f} label={f === 'title' ? 'Title' : 'Author'} value={translated[f]} language={book.language}
              editable={() => true} add={`Add alt ${f}`} onChange={(v) => apply({ ...translated, [f]: v })} />
          )) : (
          <NameFields record={book} fields={[...names]} onChange={set} first={isNew} titleNote={isNew && (
            <div className="twins" role="status">
              {twins.length > 0 && (
                <>
                  <p>Already in your catalog:</p>
                  <ul>
                    {twins.map((b) => {
                      const author = shownAuthor(b, 'original').text
                      return <li key={b.id}><a href={`#/books/${b.id}`}>{b.title || b.altTitles[0]}{author && `, ${author}`}</a></li>
                    })}
                  </ul>
                </>
              )}
            </div>
          )} />
          )}
          {!isNew && !book.title.trim() && <p className="problem" role="alert">This book has no title. It is listed as Untitled.</p>}
          <div className="pair"><Language value={book.language} onChange={(language) => set({ language })} /></div>
          {translated?.description.items.length ? (
            <Chooser label="Description" area value={translated.description} language={book.language}
              editable={() => true} onChange={(v) => apply({ ...translated, description: v })} />
          ) : (
            <>
              <Area label="Description" rows={4} value={book.description ?? ''} onChange={(v) => set({ description: v || undefined })} />
              {book.altDescription !== undefined && (
                <Area label="Alternative description" rows={4} value={book.altDescription} onChange={(v) => set({ altDescription: v || undefined })} />
              )}
            </>
          )}
          {coverOpen || book.cover || cover
            ? (
              <div className="cover-field">
                <Cover src={cover} />
                <Link label="Cover link" placeholder="Image or Amazon page" value={book.cover ?? ''} hint={coverHint}
                  onChange={(v) => { setCoverOpen(true); set({ cover: v || undefined }) }} />
              </div>
            )
            : (
              <button type="button" className="button" onClick={(e) => {
                const section = e.currentTarget.closest('section')!
                flushSync(() => setCoverOpen(true))
                section.querySelector<HTMLInputElement>('.cover-field input')?.focus()
              }}>
                <span aria-hidden="true">+&nbsp;</span><span className="sr">Add </span>Cover
              </button>
            )}
        </Section>

        </div>

        <div role="tabpanel" id={`${ids}panel-ebooks`} aria-labelledby={`${ids}tab-ebooks`} hidden={tab !== 'ebooks'}>
        <Section name="Ebooks" tone={group.key} headingRef={ebooksHeading}>
          {/* Sighted readers get the status from the colour of the heading. */}
          <p className="sr" role="status">Status: {group.label}</p>
          <div className="answer" ref={ebookChoice}>
            <Choice legend="Has an ebook?" value={hasEbook} options={{ yes: 'Yes', no: 'No' }} onChange={(a) => void answerEbook(a)} />
            {hasEbook && (
              <button type="button" className="plain" onClick={() => {
                ebookChoice.current?.querySelector('input')?.focus()
                void answerEbook('')
              }}>
                Clear<span className="sr"> ebook answer</span>
              </button>
            )}
          </div>
          {book.ebooks.map((e, i) => (
            <fieldset className="entry" key={e.id}>
              <legend>{e.language ? `${languageName(e.language)} ebook` : `Ebook ${i + 1}`}</legend>
              <button type="button" className="plain remove" onClick={() => {
                set({ ebooks: book.ebooks.filter((x) => x.id !== e.id) })
                ebooksHeading.current?.focus()
              }}>
                Remove<span className="sr"> ebook {i + 1}</span>
              </button>
              <Choice legend="Status" value={e.status} options={EBOOK_STATUS} onChange={(s) => setEbook(e.id, { status: s })} />
              <div className="pair">
                <Language value={e.language} onChange={(language) => setEbook(e.id, { language })} />
                <Link value={e.link} hint={cover ? undefined : shortHint(e.link)} onChange={(link) => setEbook(e.id, { link })} />
              </div>
              <details>
                <summary>Title and author of this ebook{e.title && <>: <span lang={textLang(e.title, e.language)}>{e.title}</span></>}</summary>
                <div className="inside"><NameFields record={e} fields={[...names]} onChange={(p) => setEbook(e.id, p)} /></div>
              </details>
            </fieldset>
          ))}
          {hasEbook === 'yes' && (
            <div className="actions">
              <button type="button" className="button" onClick={() => set({ ebooks: [...book.ebooks, newEbook(book)] })}>
                <span aria-hidden="true">+&nbsp;</span>Another ebook
              </button>
            </div>
          )}
        </Section>

        </div>

        <div role="tabpanel" id={`${ids}panel-notes`} aria-labelledby={`${ids}tab-notes`} hidden={tab !== 'notes'}>
          <Section name="Notes">
            <Area label="Notes about this book" value={book.notes} onChange={(notes) => set({ notes })} />
          </Section>
        </div>

      </form>
  )
}
