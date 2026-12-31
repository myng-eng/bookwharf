export class GitHubError extends Error {
  constructor(message: string, readonly kind: 'offline' | 'conflict' | 'access' | 'other' = 'other') {
    super(message)
  }
}
export interface Remote {
  /** The latest commit, and every file in it by path with its blob sha. A null head is a repo with no commits. */
  snapshot(): Promise<{ head: string | null; files: Record<string, string> }>
  read(sha: string): Promise<string>
  /** One commit on top of `head`; null removes a file. Throws a "conflict" when the repo has moved on. */
  commit(head: string | null, changes: Record<string, string | null>, message: string): Promise<void>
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
    if (res.status === 409 || (res.status === 422 && /sha|fast.forward/i.test(detail))) throw new GitHubError('The file changed on GitHub.', 'conflict')
    if (res.status === 404) throw new GitHubError(`Cannot open ${repo}. Check the name, and that the token covers this repo.`, 'access')
    if (res.status === 403) {
      if (/rate limit/i.test(detail)) throw new GitHubError('GitHub is limiting requests. Saving will resume later.')
      throw new GitHubError(`The token cannot write to ${repo}. It needs Contents set to Read and write.`, 'access')
    }
    throw new GitHubError(`GitHub returned an error (${res.status}). ${detail}`.trim())
  }

  const json = async <T>(path: string, init?: RequestInit) => (await (await call(path, init)).json()) as T
  const post = <T>(path: string, body: unknown, method = 'POST') => json<T>(path, { method, body: JSON.stringify(body) })
  const info = () => json<{ private: boolean; default_branch: string }>('')
  let branch = ''
  const branchName = async () => (branch ||= (await info()).default_branch)
  const treeOf = async (commit: string) => (await json<{ tree: { sha: string } }>(`/git/commits/${commit}`)).tree.sha

  return {
    async snapshot() {
      const res = await call(`/git/ref/heads/${await branchName()}`, {}, [404, 409])
      if (!res.ok) return { head: null, files: {} }
      const head = ((await res.json()) as { object: { sha: string } }).object.sha
      const tree = await json<{ truncated: boolean; tree: { path: string; sha: string; type: string }[] }>(`/git/trees/${await treeOf(head)}?recursive=1`)
      // Half a listing would look like deleted files.
      if (tree.truncated) throw new GitHubError(`${repo} has too many files to list.`)
      return { head, files: Object.fromEntries(tree.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha])) }
    },
    async read(sha) {
      const blob = await json<{ content: string }>(`/git/blobs/${sha}`)
      return fromBase64(blob.content)
    },
    async commit(head, changes, message) {
      if (head === null) {
        // An empty repo takes no commits this way, so the first files are created one at a time.
        for (const [path, content] of Object.entries(changes)) {
          if (content !== null) await post(`/contents/${path.split('/').map(encodeURIComponent).join('/')}`, { message, content: toBase64(content) }, 'PUT')
        }
        return
      }
      const entries = Object.entries(changes).map(([path, content]) =>
        ({ path, mode: '100644', type: 'blob', ...(content === null ? { sha: null } : { content }) }))
      const tree = await post<{ sha: string }>('/git/trees', { base_tree: await treeOf(head), tree: entries })
      const commit = await post<{ sha: string }>('/git/commits', { message, tree: tree.sha, parents: [head] })
      // Refused unless it follows the latest commit, so no save is ever overwritten.
      await post(`/git/refs/heads/${await branchName()}`, { sha: commit.sha, force: false }, 'PATCH')
    },
    async isPrivate() {
      return (await info()).private
    },
  }
}
