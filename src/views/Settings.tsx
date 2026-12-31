import { useRef, useState } from 'react'
import { serialize } from '../data'
import { Text, counted } from '../fields'
import { Section, useConfirm } from '../layout'
import { store, useStore } from '../store'
import { TranslationSettings } from './TranslationSettings'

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

const TABS = { data: 'GitHub', backup: 'Backup', translation: 'Translation' }

export function Settings({ tab: asked, onTab }: { tab: string; onTab: (tab: string) => void }) {
  const tab = asked in TABS ? asked as keyof typeof TABS : 'data'
  const { connection, status, data } = useStore()
  const [repo, setRepo] = useState(connection?.repo ?? 'myng-eng/bookwharf-data')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [replacing, setReplacing] = useState(false)
  // Keyboard focus returns here when the control that held it goes away.
  const heading = useRef<HTMLHeadingElement>(null)
  const [ask, dialog] = useConfirm()

  const connect = async () => {
    setError('')
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo.trim())) return setError('Write the repo as owner/name.')
    setBusy(true)
    try {
      await store.link({ repo: repo.trim(), token: token.trim() })
      setToken('')
      setReplacing(false)
      heading.current?.focus()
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
    // The bar at the top of the page already gives the reason.
    error: status.refused ? 'Paste a new token below to start saving again.' : 'The last sync failed. Your changes are kept in this browser.',
  }[status.state]

  return (
    <div className="form">
      <div className="proptabs" role="tablist" aria-label="Settings">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => onTab(key)}>{label}</button>
        ))}
      </div>
      {tab === 'translation' && <TranslationSettings />}
      {tab === 'data' && (
          <Section name="GitHub" note="Where your catalog is saved." headingRef={heading}>
            <p role="status">{message}</p>
            {connection && (
              <>
                <p>Saving to <strong>{connection.repo}</strong>, books-*.json and awards.json.</p>
                <div className="actions">
                  <button type="button" className="button" disabled={status.state === 'saving'} onClick={() => void store.sync()}>Sync now</button>
                  {!status.refused && (
                    <button type="button" className="button" aria-expanded={replacing} onClick={() => setReplacing(!replacing)}>Replace token</button>
                  )}
                  <button type="button" className="button" onClick={async () => {
                    if (!(await ask('Remove the token from this device? Your books stay in this browser and on GitHub.', 'Remove token'))) return
                    store.unlink()
                    heading.current?.focus()
                  }}>Remove token</button>
                </div>
              </>
            )}
            {(!connection || replacing || status.refused) && (
              <form onSubmit={(e) => { e.preventDefault(); void connect() }}>
                <Text label="Private data repo" value={repo} onChange={setRepo} autoCapitalize="none" spellCheck={false} />
                <Text label={connection ? 'New fine-grained token' : 'Fine-grained token'} type="password" value={token} onChange={setToken}
                  hint="Stored in this browser only. Limit it to the data repo, with Contents set to Read and write." />
                {error && <p className="problem" role="alert">{error}</p>}
                <div className="actions">
                  <button type="submit" className="button primary" disabled={busy || !token.trim()}>{busy ? 'Connecting' : connection ? 'Use this token' : 'Connect GitHub'}</button>
                  <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
                    Create a token on GitHub<span className="sr"> (opens in a new tab)</span>
                  </a>
                </div>
              </form>
            )}
          </Section>
      )}
      {tab === 'backup' && (
          <Section name="Backup" note="A copy you keep yourself.">
            <p>{counted(data.books.records.length, 'book')} and {counted(data.awards.records.length, 'award')} on this device.</p>
            <button type="button" className="button" onClick={download}>Download JSON backup</button>
          </Section>
      )}
      {dialog}
    </div>
  )
}
