// What shows a file going to Davy Jones' Locker.
import { useEffect } from 'react'
import { Icon } from '../../ui/icons'
import { SINKER, SINKING } from '../../ui/locker'
import { Pixels } from '../../ui/Pixels'
import { type Win, closeWindow, openWindow } from '../../shell/wm'
import { Frame } from '../../shell/Frame'

/** How long a file takes to sink. It is already deleted, so this is only for show. */
const SINK_MS = 1000

/** Shows the file, or how many, going down. Nothing shows when motion is reduced. */
export function sendDown(what: string) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  closeWindow('sink')
  openWindow('sink', what)
}

export function Sink({ win, active }: { win: Win; active: boolean }) {
  useEffect(() => {
    const done = setTimeout(() => closeWindow(win.key), SINK_MS)
    return () => clearTimeout(done)
  }, [win.key, win.arg])
  return (
    <Frame win={win} title="Deleting..." icon="bin" active={active}>
      <div className="receiving">
        <div className="scene"><Pixels width={320} height={90} layers={[{ art: SINKING }, { art: SINKER, className: 'sinking' }]} /></div>
        <p role="status">Sending <b>{win.arg}</b> to Davy Jones' Locker...</p>
      </div>
    </Frame>
  )
}

/** A question about sending something down, with the open chest beside it. */
export const ToTheLocker = ({ children }: { children: React.ReactNode }) => (
  <div className="to-locker"><Icon name="chest" /><div>{children}</div></div>
)
