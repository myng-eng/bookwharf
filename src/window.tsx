import { type KeyboardEvent, type ReactNode, createContext, useContext, useLayoutEffect, useRef, useState } from 'react'

const Controls = createContext<ReactNode>(null)
/** The full screen and close icons of the window around the caller. */
export const WindowControls = () => <>{useContext(Controls)}</>

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 12 12" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true"><path d={d} /></svg>
)
const MAXIMIZE = 'M1.5 1.5h9v9h-9z'
const RESTORE = 'M1.5 3.5h7v7h-7zM3.5 3.5v-2h7v7h-2'
const CLOSE = 'M1.5 1.5l9 9M10.5 1.5l-9 9'

// Full screen carries over between the screens of one visit to the window.
let keptFull = false
export const forgetFullScreen = () => { keptFull = false }

/** A record in a window over its list. Escape, the close icon and a click outside all call onClose. */
export function Window({ label, onClose, onKeyDown, top, children }: {
  label: string; onClose: () => void; onKeyDown?: (e: KeyboardEvent) => void
  /** Changes when another record takes over the window, which then starts at its top. */
  top?: string; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)
  const [full, setFull] = useState(keptFull)
  useLayoutEffect(() => {
    const dialog = ref.current!
    // The page stops scrolling under the window. Keep its scrollbar's width, so nothing behind shifts sideways.
    const page = document.documentElement
    page.style.paddingRight = `${innerWidth - page.clientWidth}px`
    dialog.showModal()
    const first = dialog.querySelector<HTMLElement>('[data-first]')
    ;(first ?? dialog).focus({ preventScroll: true })
    // Closing before removal hands focus back to whatever opened the window.
    return () => { dialog.close(); page.style.paddingRight = '' }
  }, [])
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.scrollTop = 0
    // A followed link takes the focused element with it, and keys must still reach the window.
    if (!dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true })
  }, [top])
  const size = full ? 'Exit full screen' : 'Full screen'
  return (
    <dialog
      ref={ref} className={full ? 'window full' : 'window'} aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}
      // The confirm box inside has its own cancel and close, which must not close the window.
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose() } }}
      onClose={(e) => { if (e.target === e.currentTarget && !e.currentTarget.open) onClose() }}
      onPointerDown={(e) => { pressedOutside.current = e.target === e.currentTarget }}
      onClick={(e) => { if (pressedOutside.current && e.target === e.currentTarget) onClose() }}
    >
      <Controls.Provider value={
        <div className="controls">
          <button type="button" className="icon maximize" aria-label={size} title={size} onClick={() => { keptFull = !full; setFull(!full) }}>
            <Icon d={full ? RESTORE : MAXIMIZE} />
          </button>
          <button type="button" className="icon" aria-label="Close" title="Close" onClick={onClose}><Icon d={CLOSE} /></button>
        </div>
      }>
        {children}
      </Controls.Provider>
    </dialog>
  )
}
