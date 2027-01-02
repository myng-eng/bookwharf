import { describe, expect, it } from 'vitest'
import { CONTENTS, TOPICS, searchTopics, topicOf } from './help'

describe('help', () => {
  it('lists every topic in exactly one book of Contents', () => {
    expect(CONTENTS.flatMap((b) => b.topics).sort()).toEqual(TOPICS.map((t) => t.id).sort())
    expect(topicOf('keys')?.title).toBe('Keyboard shortcuts')
  })
  it('finds topics holding every word, in any case', () => {
    expect(searchTopics('BOOKMARK amazon').map((t) => t.id)).toContain('gull')
    expect(searchTopics('bookmark zzz')).toEqual([])
  })
  it('puts a match in the title first', () => {
    expect(searchTopics('backing')[0].id).toBe('backup')
    expect(searchTopics('awards')[0].id).toBe('awards')
  })
  it('lists every topic for no words', () => {
    expect(searchTopics(' ')).toHaveLength(TOPICS.length)
  })
})
