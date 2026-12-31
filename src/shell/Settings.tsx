// The Control Panel windows: the GitHub connection, and a backup to keep.
import { type ReactNode, useId, useState } from 'react'
import { serialize } from '../data'
import { store, useStore } from '../store'
import { Icon } from '../icons'
import { type Win, closeWindow } from '../wm'
import { Dialog } from './Dialog'
import { Frame } from './Frame'

/** A titled box. Drawn here because browsers disagree on where a fieldset puts its legend. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="group" role="group" aria-labelledby={id}>
      <span className="caption" id={id}>{title}</span>
      {children}
    </div>
  )
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

function Ask({ title, text, action, onYes, onNo }: { title: string; text: string; action: string; onYes: () => void; onNo: () => void }) {
  return (
    <Dialog title={title} onClose={onNo}>
      <div className="body">
        <p>{text}</p>
        <div className="buttons center">
          <button type="button" className="button" onClick={onYes}>{action}</button>
          <button type="button" className="button default" autoFocus onClick={onNo}>Cancel</button>
        </div>
      </div>
    </Dialog>
  )
}

export function Network({ win, active }: { win: Win; active: boolean }) {
  const onClose = () => closeWindow(win.key)
  const { connection, status } = useStore()
  const [repo, setRepo] = useState(connection?.repo ?? 'myng-eng/bookwharf-data')
  const [token, setToken] = useState('')
  const [replacing, setReplacing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const editing = !connection || replacing || !!status.refused
  const changed = editing && !!token.trim()

  const connect = async () => {
    setError('')
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.trim())) return setError('Write the repository as owner/name.'), false
    setBusy(true)
    try {
      await store.link({ repo: repo.trim(), token: token.trim() })
      setToken('')
      setReplacing(false)
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  const message = busy ? 'Connecting...' : {
    local: 'Not connected. Records are kept in this browser only.',
    pending: 'Changes are waiting to be saved to GitHub.',
    saving: 'Talking to GitHub.',
    saved: 'Everything is saved to GitHub.',
    offline: 'Offline. Changes are kept in this browser and saved when you reconnect.',
    error: status.message,
  }[status.state]

  return (
    <>
      <Frame win={win} title="Network" icon="network" active={active}>
        <form onSubmit={async (e) => {
          e.preventDefault()
          // OK and Apply both connect what was typed; only OK then closes.
          const apply = (e.nativeEvent as SubmitEvent).submitter?.dataset.apply
          if (changed && !(await connect())) return
          if (!apply) onClose()
        }}>
          <div className="tabs" aria-hidden="true"><span>GitHub</span></div>
          <div className="page">
            <div className="intro"><Icon name="network" /><p>Where your catalog is saved.</p></div>
            <Group title="Connection">
              <label className="line"><span>Data repository:</span>
                <input value={repo} readOnly={!editing} onChange={(e) => setRepo(e.target.value)} autoCapitalize="none" spellCheck={false} />
              </label>
              <label className="line"><span>Access token:</span>
                <input type="password" value={editing ? token : '••••••••••••••••••••'} readOnly={!editing} onChange={(e) => setToken(e.target.value)} autoComplete="off" />
              </label>
              {editing
                ? <p>Use a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">fine-grained token</a> limited to the data repository, with Contents set to Read and write. It stays in this browser.</p>
                : null}
              {error && <p className="problem" role="alert">{error}</p>}
              {connection && (
                <div className="buttons">
                  <button type="button" className="button" aria-pressed={replacing} disabled={!!status.refused} onClick={() => { setReplacing(!replacing); setToken('') }}>Replace...</button>
                  <button type="button" className="button" onClick={() => setRemoving(true)}>Remove</button>
                </div>
              )}
            </Group>
            <Group title="Status">
              <p role="status">{message}</p>
              <div className="buttons">
                <button type="button" className="button" disabled={!connection || status.state === 'saving'} onClick={() => void store.sync()}>Sync Now</button>
              </div>
            </Group>
          </div>
          <div className="buttons">
            <button type="submit" className="button default" data-first disabled={busy}>OK</button>
            <button type="button" className="button" onClick={onClose}>Cancel</button>
            <button type="submit" className="button" data-apply="yes" disabled={busy || !changed}>Apply</button>
          </div>
        </form>
      </Frame>
      {removing && (
        <Ask title="Network" action="Remove" text="Remove the token from this device? Your books stay in this browser and on GitHub."
          onNo={() => setRemoving(false)} onYes={() => { store.unlink(); setRemoving(false); setReplacing(false); setToken('') }} />
      )}
    </>
  )
}

function download() {
  const { data } = store.getSnapshot()
  const backup = { books: JSON.parse(serialize('books', data.books)), awards: JSON.parse(serialize('awards', data.awards)) }
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `bookwharf-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Backup({ win, active }: { win: Win; active: boolean }) {
  const onClose = () => closeWindow(win.key)
  const { data } = useStore()
  return (
    <Frame win={win} title="Backup" icon="backup" active={active}>
      <form onSubmit={(e) => { e.preventDefault(); onClose() }}>
        <div className="tabs" aria-hidden="true"><span>Backup</span></div>
        <div className="page">
          <div className="intro"><Icon name="backup" /><p>A copy you keep yourself.</p></div>
          <Group title="This computer">
            <p>{counted(data.books.records.length, 'book')} and {counted(data.awards.records.length, 'award')}.</p>
            <p>Saves one file with all of them.</p>
            <div className="buttons"><button type="button" className="button" onClick={download}>Save Backup...</button></div>
          </Group>
        </div>
        <div className="buttons">
          <button type="submit" className="button default" data-first>OK</button>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button" disabled>Apply</button>
        </div>
      </form>
    </Frame>
  )
}

/** Saving is silent while it works. A failure gets a box, once until it clears. */
export function SaveFailed({ onNetwork }: { onNetwork: () => void }) {
  const { status } = useStore()
  const [seen, setSeen] = useState('')
  const failed = status.state === 'error' ? status.message : ''
  // A retry passes through "saving", so only a success forgets what was dismissed.
  if (status.state === 'saved' && seen) setSeen('')
  if (!failed || failed === seen) return null
  return (
    <Dialog title="Network" onClose={() => setSeen(failed)}>
      <div className="body">
        <p>{failed}</p>
        <div className="buttons center">
          <button type="button" className="button default" autoFocus onClick={() => setSeen(failed)}>OK</button>
          <button type="button" className="button" onClick={() => { setSeen(failed); onNetwork() }}>Open Network</button>
        </div>
      </div>
    </Dialog>
  )
}
