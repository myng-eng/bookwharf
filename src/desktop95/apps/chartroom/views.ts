import { openBindery } from './openBooks'
import { Bindery } from './Bindery'
import type { AppViews } from '../../shell/views'

export default { views: { bindery: Bindery }, open: { bindery: () => openBindery() } } satisfies AppViews
