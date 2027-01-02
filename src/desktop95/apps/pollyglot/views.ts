import { Phrasebook, openPhrasebook } from './Phrasebook'
import type { AppViews } from '../../shell/views'

export default { views: { phrasebook: Phrasebook }, open: { phrasebook: () => openPhrasebook() } } satisfies AppViews
