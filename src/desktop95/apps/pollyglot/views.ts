import type { AppViews } from '../../shell/views'
import { openPhrasebook } from './open'

// The window is loaded when first opened: see its entry in shell/programs.ts.
export default { open: { phrasebook: () => openPhrasebook() } } satisfies AppViews
