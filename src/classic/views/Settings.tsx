import { useRef, useState } from 'react'
import { bookmarklet } from '../amazon'
import { serialize } from '../data'
import { Choice, Text, counted } from '../fields'
import { Section, useConfirm } from '../layout'
import type { Theme } from '../prefs'
import { store, useSetting, useStore } from '../store'
import { SyncNote, TranslationSettings } from './TranslationSettings'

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

function AmazonSetup() {
  const [copied, setCopied] = useState(false)
  const code = bookmarklet(location.origin + location.pathname)
  return (
    <Section name="Add from Amazon" note="Set up once per browser.">
      <p>Drag this button to your bookmarks bar. Then open a book page on Amazon and click the bookmark.</p>
      {/* React refuses a javascript: href, so it is set on the element. */}
      <a className="button" ref={(a) => a?.setAttribute('href', code)} onClick={(e) => e.preventDefault()}>Add to Bookwharf</a>
      <button type="button" className="plain" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))}>
        {copied ? 'Copied. Paste it as the address of a new bookmark.' : 'Copy the code instead'}
      </button>
    </Section>
  )
}

const TABS = { general: 'General', import: 'Import', data: 'Data' }

export function Settings({ tab: asked = '' }: { tab?: string }) {
  const tab = asked in TABS ? asked as keyof typeof TABS : 'general'
  const { connection, status, data } = useStore()
  const [repo, setRepo] = useState(connection?.repo ?? 'myng-eng/bookwharf-data')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [replacing, setReplacing] = useState(false)
  // Keyboard focus returns here when the control that held it goes away.
  const heading = useRef<HTMLHeadingElement>(null)
  const [theme, setTheme] = useSetting<Theme>('theme', 'system')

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
      <h1 className="sr">Settings</h1>
      <nav className="tabs" aria-label="Settings">
        {Object.entries(TABS).map(([key, label]) => (
          <a key={key} href={`#/settings/${key}`} aria-current={tab === key ? 'page' : undefined}>{label}</a>
        ))}
      </nav>
      {tab === 'general' && (
        <Section name="Appearance">
          <Choice legend="Theme" value={theme} options={{ system: 'Match device', light: 'Light', dark: 'Dark' }} onChange={setTheme} />
          <SyncNote />
        </Section>
      )}
      {tab === 'import' && (
        <>
          <AmazonSetup />
          <TranslationSettings />
        </>
      )}
      {tab === 'data' && (
        <>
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
          <Section name="Backup" note="A copy you keep yourself.">
            <p>{counted(data.books.records.length, 'book')} and {counted(data.awards.records.length, 'award')} on this device.</p>
            <button type="button" className="button" onClick={download}>Download JSON backup</button>
          </Section>
        </>
      )}
      {dialog}
    </div>
  )
}
