// One Help topic, with the way back to the last one and to the list.
import { useState } from 'react'
import { topicOf } from '../../core/help'
import { Frame } from '../../shell/Frame'
import { type Win, openWindow, setArg } from '../../shell/wm'

export function HelpTopic({ win, active }: { win: Win; active: boolean }) {
  const [trail, setTrail] = useState([win.arg])
  if (trail[trail.length - 1] !== win.arg) setTrail([...trail, win.arg])
  const topic = topicOf(win.arg)
  const back = () => {
    setTrail(trail.slice(0, -1))
    setArg(win.key, trail[trail.length - 2])
  }
  return (
    <Frame win={win} title="Bookwharf Help" icon="help" active={active}>
      <div className="helpbar">
        <button type="button" className="button" data-first onClick={() => openWindow('help')}>Help Topics</button>
        <button type="button" className="button" disabled={trail.length < 2} onClick={back}>Back</button>
      </div>
      <div className="helptext" tabIndex={0} key={win.arg}>
        {topic ? <><h2>{topic.title}</h2>{topic.text.map((t) => <p key={t}>{t}</p>)}</> : <p>Topic not found.</p>}
      </div>
    </Frame>
  )
}
