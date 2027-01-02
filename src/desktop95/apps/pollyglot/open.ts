import type { Target } from '../../core/translate'
import { openWindow } from '../../shell/wm'

export const openPhrasebook = (text = '', to: Target = 'en') => openWindow('phrasebook', JSON.stringify({ text, to, n: Date.now() }))
