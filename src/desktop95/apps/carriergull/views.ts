import type { AppViews } from '../../shell/views'
import { openCourier } from './open'

// The windows are loaded when first opened: see their entries in shell/programs.ts.
export default { open: { courier: openCourier } } satisfies AppViews
