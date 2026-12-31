export class GitHubError extends Error {
  constructor(message: string, readonly kind: 'offline' | 'conflict' | 'access' | 'other' = 'other') {
    super(message)
  }
}
export interface Remote {
  /** File name to blob sha. Empty for a repo with no commits. */
  list(): Promise<Record<string, string>>
  read(sha: string): Promise<string>
  /** Without a sha, creates the file. Throws a "conflict" when the file has moved on. */
  write(path: string, text: string, sha: string | undefined, message: string): Promise<string>
  isPrivate(): Promise<boolean>
}

export function toBase64(text: string): string {
  let bin = ''
  for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte)
  return btoa(bin)
}
export function fromBase64(b64: string): string {
  const bytes = Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export function github(repo: string, token: string): Remote {
  async function call(path: string, init: RequestInit = {}, allow: number[] = []): Promise<Response> {
    let res: Response
    try {
      res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
        ...init,
        cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
      })
    } catch {
      throw new GitHubError('Cannot reach GitHub.', 'offline')
    }
    if (res.ok || allow.includes(res.status)) return res
    const detail = await res.json().then((b) => String(b.message ?? ''), () => '')
    if (res.status === 401) throw new GitHubError('GitHub rejected the token. It may have expired. Paste a new one in Control Panel, Network.', 'access')
    if (res.status === 409 || (res.status === 422 && /sha/i.test(detail))) throw new GitHubError('The file changed on GitHub.', 'conflict')
    if (res.status === 404) throw new GitHubError(`Cannot open ${repo}. Check the name, and that the token covers this repo.`, 'access')
    if (res.status === 403) {
      if (/rate limit/i.test(detail)) throw new GitHubError('GitHub is limiting requests. Saving will resume later.')
      throw new GitHubError(`The token cannot write to ${repo}. It needs Contents set to Read and write.`, 'access')
    }
    throw new GitHubError(`GitHub returned an error (${res.status}). ${detail}`.trim())
  }

  return {
    async list() {
      const res = await call('/contents/', {}, [404])
      if (res.status === 404) {
        await call('') // Throws if the repo itself is out of reach; otherwise it is just empty.
        return {}
      }
      const entries = (await res.json()) as { name: string; sha: string; type: string }[]
      return Object.fromEntries(entries.filter((e) => e.type === 'file').map((e) => [e.name, e.sha]))
    },
    async read(sha) {
      const blob = (await (await call(`/git/blobs/${sha}`)).json()) as { content: string }
      return fromBase64(blob.content)
    },
    async write(path, text, sha, message) {
      const res = await call(`/contents/${path}`, {
        method: 'PUT',
        body: JSON.stringify({ message, content: toBase64(text), sha }),
      })
      return ((await res.json()) as { content: { sha: string } }).content.sha
    },
    async isPrivate() {
      return ((await (await call('')).json()) as { private: boolean }).private
    },
  }
}
