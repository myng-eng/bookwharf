import { AwardProperties } from './Award'
import { Properties } from './Properties'
import type { AppViews } from '../../shell/views'

export default { views: { properties: Properties, award: AwardProperties } } satisfies AppViews
