import { describe, expect, it } from 'vitest'
import { emptyData } from './data'
import { contents, fileName, kilobytes, sorted } from './files'
import { newAward, newBook } from './model'

describe('files', () => {
  it('lists the catalog as .treasure and .bty files', () => {
    const data = emptyData()
    data.books.records = [{ ...newBook(), title: 'A/B: "C"' }]
    data.awards.records = [{ ...newAward(), title: '' }]
    expect(contents('books', data).map((i) => i.name)).toEqual(['A B C.treasure'])
    expect(contents('awards', data).map((i) => i.name)).toEqual(['Untitled.bty'])
    expect(contents('c', data).map((i) => i.name)).toEqual(['Awards', 'Books', 'Program Files', 'Windows'])
  })
  it('holds the settings in Control Panel, under My Computer', () => {
    expect(contents('cpanel', emptyData()).map((i) => i.applet)).toEqual(['network', 'backup'])
    expect(contents('computer', emptyData()).map((i) => i.name)).toContain('Control Panel')
  })
  it('keeps folders first in either direction', () => {
    const items = [
      { id: '1', name: 'b.bk', icon: 'bk', type: 'BK File' },
      { id: '2', name: 'z', icon: 'folder', type: 'File Folder', folder: 'books' },
      { id: '3', name: 'a.bk', icon: 'bk', type: 'BK File' },
    ] as const
    expect(sorted([...items], 'name').map((i) => i.id)).toEqual(['2', '3', '1'])
    expect(sorted([...items], 'name', true).map((i) => i.id)).toEqual(['2', '1', '3'])
  })
  it('rounds sizes up to whole kilobytes', () => {
    expect([kilobytes(1), kilobytes(1025), fileName('  ', 'bk')]).toEqual(['1KB', '2KB', 'Untitled.treasure'])
  })
})
