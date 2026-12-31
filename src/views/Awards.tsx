import { useState } from 'react'
import { Area, Language, Lines, Link, NameFields, StatusTag } from '../fields'
import { FormHead, SAVE_STATE, Section } from '../layout'
import { AVAILABILITY, type Award, type Book, availability } from '../model'
import { useStore } from '../store'

export const linked = (books: Book[], id: string) =>
  books.flatMap((book) => book.vias.flatMap((via) => (via.type === 'award' && via.awardId === id ? [{ book, via }] : [])))
    .sort((a, b) => b.via.year.localeCompare(a.via.year))

const byAvailability = (books: Book[]) =>
  AVAILABILITY.map((a) => ({ ...a, n: books.filter((b) => availability(b) === a.key).length })).filter((a) => a.n)

/** How far the books of one award have got, in the same colours and order as the Books page. */
export const Statuses = ({ books }: { books: Book[] }) => (
  <ul className="statuses" aria-label="Books by status">
    {byAvailability(books).map((p) => <StatusTag key={p.key} as="li" tone={p.key}>{p.n} {p.label.toLowerCase()}</StatusTag>)}
  </ul>
)

/** The editor for one .awd file. */
export function AwardForm({ award, isNew, onChange, onDone, onCancel, onDelete }: {
  award: Award; isNew: boolean; onChange: (award: Award) => void; onDone: () => void; onCancel: () => void; onDelete: () => void
}) {
  const { status } = useStore()
  // Fixed at first render, so typing does not move the focus.
  const [blank] = useState(!award.title)
  const set = (part: Partial<Award>) => onChange({ ...award, ...part })
  return (
    <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); if (award.title.trim()) onDone() }}>
      <FormHead title={isNew ? 'New award' : 'Edit award'} submit={isNew ? 'Save' : 'Done'} done={!!award.title.trim()} other={isNew
        ? <button type="button" className="button" onClick={onCancel}>Cancel</button>
        : <button type="button" className="button" onClick={onDelete}>Delete award</button>}>
        {!isNew && !!award.title.trim() && SAVE_STATE[status.state]}
      </FormHead>
      <Section name="Award" note="Add alt titles for translations or romanizations. The Latin view shows the first Latin one.">
        <NameFields record={award} fields={['title']} onChange={set} first={isNew && blank} />
        <div className="pair">
          <Language value={award.language} onChange={(language) => set({ language })} />
          <Link label="Website" value={award.link} onChange={(link) => set({ link })} />
        </div>
        <Area label="Short description" rows={2} value={award.description} onChange={(description) => set({ description })} />
      </Section>
      <Section name="Sub prizes" note="Offered as choices when you log a book.">
        <Lines label="One per line" value={award.subPrizes} onChange={(subPrizes) => set({ subPrizes })} />
      </Section>
    </form>
  )
}
