// The Control Panel windows: the GitHub connection, and a backup to keep.
import { useRef, useState } from 'react'
import { type Backup as Records, backupText, planRestore, readBackup, restore } from '../../core/restore'
import { store, useStore } from '../../core/store'
import { Icon } from '../../ui/icons'
import { type Win, closeWindow } from '../../shell/wm'
import { Dialog } from '../../ui/Dialog'
import { Frame } from '../../shell/Frame'
import { Group } from '../../ui/Group'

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
            <div className="intro"><Icon name="network" /><p>Your catalog is kept in the desktop-95 folder.</p></div>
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
  const url = URL.createObjectURL(new Blob([backupText(data)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `bookwharf-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const tally = (books: number, awards: number) => `${counted(books, 'book')} and ${counted(awards, 'award')}`

/** Reads GitHub first when connected: a record not pulled yet would else look missing, and be written over. */
async function pulled() {
  if (!store.getSnapshot().connection) return
  do await store.sync()
  while (store.getSnapshot().status.state === 'saving')
  const { status } = store.getSnapshot()
  if (status.state === 'offline' || status.state === 'error') {
    throw new Error(`Your catalog on GitHub could not be read, so nothing was restored. ${status.message}`)
  }
}

function Restore() {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<{ backup: Records; text: string } | null>(null)
  const [note, setNote] = useState('')

  const pick = async (file: File) => {
    setBusy(true)
    try {
      let backup: Records
      try {
        backup = readBackup(await file.text())
      } catch (e) {
        return setNote(`${file.name} is not a backup this can read. Nothing was changed. (${(e as Error).message})`)
      }
      await pulled()
      const { books, awards, here, deleted } = planRestore(store.getSnapshot().data, backup)
      const stay = `${tally(here.books, here.awards)} in the file are already here and stay as they are.`
      if (!books.length && !awards.length) return setNote(`There is nothing to add. ${stay}`)
      const back = deleted ? ` Of those to be added, ${deleted} ${deleted === 1 ? 'was' : 'were'} deleted earlier and will come back.` : ''
      setAsking({ backup, text: `This will add ${tally(books.length, awards.length)}. ${stay}${back}` })
    } catch (e) {
      setNote((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="button" disabled={busy} onClick={() => input.current!.click()}>Restore...</button>
      <input ref={input} type="file" accept=".json,application/json" hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Cleared, so the same file can be chosen again.
          e.target.value = ''
          if (file) void pick(file)
        }} />
      {asking && (
        <Ask title="Restore" action="Restore" text={asking.text} onNo={() => setAsking(null)}
          onYes={() => {
            const { books, awards } = restore(store, asking.backup)
            setAsking(null)
            setNote(`Added ${tally(books.length, awards.length)}.`)
          }} />
      )}
      {note && (
        <Dialog title="Restore" onClose={() => setNote('')}>
          <div className="body">
            <p>{note}</p>
            <div className="buttons center"><button type="button" className="button default" onClick={() => setNote('')}>OK</button></div>
          </div>
        </Dialog>
      )}
    </>
  )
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
            <p>Saves one file with all of them. Restore adds back from such a file what is missing here.</p>
            <div className="buttons"><button type="button" className="button" onClick={download}>Save Backup...</button><Restore /></div>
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
