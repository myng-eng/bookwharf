import { fileName } from '../../core/files'
import type { Award, Book } from '../../core/model'
import { shownName } from '../../core/names'

export const propertiesTitle = (book: Book | undefined) => `${book ? fileName(shownName(book, 'title'), 'bk') : 'File'} Properties`
export const awardName = (award: Award) => award.title || award.altTitles[0] || ''
export const awardSheetTitle = (award: Award | undefined) => `${award ? fileName(awardName(award), 'awd') : 'File'} Properties`
