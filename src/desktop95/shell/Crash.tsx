// What is shown when a program throws while drawing: its window alone, or failing that the whole desktop.
import { Component, type ReactNode } from 'react'
import type { IconName } from '../ui/icons'
import { type Win, closeWindow } from './wm'
import { Frame } from './Frame'

/** A program's code that could not be fetched, most often because the site was published again. */
const unfetched = (error: Error) => /dynamically imported module|importing a module script failed|error loading dynamically|preload CSS/i.test(error.message)

const Details = ({ error }: { error: Error }) => (
  <details className="crashed"><summary>Details</summary><pre>{error.message || String(error)}</pre></details>
)

class Boundary extends Component<{ fallback: (error: Error) => ReactNode; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }
  render() {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children
  }
}

/** Keeps a failure inside one window, which is replaced by a message box that can still be closed. */
export function WindowGuard({ win, active, title, icon, children }: { win: Win; active: boolean; title: string; icon: IconName; children: ReactNode }) {
  return (
    <Boundary fallback={(error) => (
      <Frame win={{ ...win, max: false }} title={title} icon={icon} active={active} box={340}>
        <div className="crash">
          {unfetched(error)
            ? <p>This program could not be loaded. Bookwharf may have been updated since the page was opened. Reload the page and try again.</p>
            : <p>This program has performed an illegal operation and will be shut down.</p>}
          <Details error={error} />
          <div className="buttons center">
            {unfetched(error) && <button type="button" className="button" onClick={() => location.reload()}>Reload</button>}
            <button type="button" className="button default" data-first onClick={() => closeWindow(win.key)}>Close</button>
          </div>
        </div>
      </Frame>
    )}>
      {children}
    </Boundary>
  )
}

/** The last net. The list of open windows is forgotten on the way out, so a reload cannot land here again because of one. */
export function AppGuard({ children }: { children: ReactNode }) {
  const reload = () => {
    localStorage.removeItem('bookwharf95:pref:windows')
    location.reload()
  }
  return (
    <Boundary fallback={(error) => (
      <div className="screen">
        <section className="frame active crashed-all" role="alertdialog" aria-label="Bookwharf">
          <div className="titlebar"><p>Bookwharf</p></div>
          <div className="crash">
            <p>Bookwharf has performed an illegal operation. Reload to start again. Your books are not affected.</p>
            <Details error={error} />
            <div className="buttons center"><button type="button" className="button default" autoFocus onClick={reload}>Reload</button></div>
          </div>
        </section>
      </div>
    )}>
      {children}
    </Boundary>
  )
}
