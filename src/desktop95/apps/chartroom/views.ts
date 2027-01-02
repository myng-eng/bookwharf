import type { AppViews } from '../../shell/views'
import { openBindery } from './openBooks'

// The window itself is loaded when first opened: see its entry in shell/programs.ts.
export default { open: { bindery: () => openBindery() } } satisfies AppViews
