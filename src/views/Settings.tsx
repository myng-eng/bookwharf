import { useState } from 'react'
import { fileName, serialize } from '../data'
import { Choice, Text } from '../fields'
import { type Theme, applyTheme, usePref } from '../prefs'
import { store, useStore } from '../store'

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

export function Settings() {
  const { connection, status, data } = useStore()
  const [repo, setRepo] = useState(connection?.repo ?? 'myng-eng/bookwharf-data')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [theme, setTheme] = usePref<Theme>('theme', 'system')

  const connect = async () => {
    setError('')
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.trim())) return setError('Write the repo as owner/name.')
    setBusy(true)
    try {
      await store.link({ repo: repo.trim(), token: token.trim() })
      setToken('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const message = {
    local: 'Not connected. Records are kept in this browser only.',
    pending: 'Changes are waiting to be saved to GitHub.',
    saving: 'Talking to GitHub.',
    saved: 'Everything is saved to GitHub.',
    offline: 'Offline. Changes are kept in this browser and saved when you reconnect.',
    error: status.message,
  }[status.state]

  return (
    <div className="page">
      <h1>Settings</h1>
      <section className="part">
        <h2>GitHub</h2>
        <p role="status">{message}</p>
        {connection ? (
          <>
            <p>Saving to <strong>{connection.repo}</strong>, {fileName('books')} and {fileName('awards')}.</p>
            <div className="actions">
              <button type="button" className="button" disabled={status.state === 'saving'} onClick={() => void store.sync()}>Sync now</button>
              <button type="button" className="button" onClick={() => {
                if (confirm('Remove the token from this device? Your books stay in this browser and on GitHub.')) store.unlink()
              }}>Remove token</button>
            </div>
            <p className="hint">If the token has expired, remove it and paste a new one.</p>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void connect() }}>
            <Text label="Private data repo" value={repo} onChange={setRepo} autoCapitalize="none" spellCheck={false} />
            <Text label="Fine-grained token" type="password" value={token} onChange={setToken}
              hint="Stored in this browser only. Limit it to the data repo, with Contents set to Read and write." />
            {error && <p className="problem" role="alert">{error}</p>}
            <div className="actions">
              <button type="submit" className="button primary" disabled={busy || !token.trim()}>{busy ? 'Connecting' : 'Connect GitHub'}</button>
              <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
                Create a token on GitHub<span className="sr"> (opens in a new tab)</span>
              </a>
            </div>
          </form>
        )}
      </section>
      <section className="part">
        <h2>Appearance</h2>
        <Choice legend="Theme" value={theme} options={{ system: 'Match device', light: 'Light', dark: 'Dark' }}
          onChange={(t) => { setTheme(t); applyTheme() }} />
      </section>
      <section className="part">
        <h2>Backup</h2>
        <p>{data.books.records.length} books and {data.awards.records.length} awards on this device.</p>
        <button type="button" className="button" onClick={download}>Download JSON backup</button>
      </section>
    </div>
  )
}
