import { HelpTopics } from './HelpTopics'
import { HelpTopic } from './Topic'
import type { AppViews } from '../../shell/views'

export default { views: { help: HelpTopics, topic: HelpTopic } } satisfies AppViews
