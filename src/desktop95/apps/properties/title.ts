import { fileName } from '../../core/files'
import type { Book } from '../../core/model'
import { shownName } from '../../core/names'

export const propertiesTitle = (book: Book | undefined) => `${book ? fileName(shownName(book, 'title'), 'bk') : 'File'} Properties`
