import { Backup, Network } from './Settings'
import type { AppViews } from '../../shell/views'

export default { views: { network: Network, backup: Backup } } satisfies AppViews
