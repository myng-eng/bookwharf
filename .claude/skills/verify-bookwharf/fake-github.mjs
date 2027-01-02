// An in-memory stand-in for the parts of the GitHub API that Bookwharf calls (src/desktop95/core/github.ts).
import { createHash } from 'node:crypto'

const sha = (text) => createHash('sha1').update(text).digest('hex')
const blobSha = (text) => sha(`blob ${Buffer.byteLength(text)}\0${text}`)

export function fakeGitHub(repo) {
  const blobs = new Map(), trees = new Map(), commits = new Map(), log = []
  let head = null
  const tree = (files) => {
    const id = sha(JSON.stringify(Object.entries(files).sort()))
    trees.set(id, files)
    return id
  }
  const blob = (text) => { const id = blobSha(text); blobs.set(id, text); return id }
  const commit = (treeSha, parent, message) => {
    const id = sha(`${treeSha} ${parent} ${message} ${commits.size}`)
    commits.set(id, { tree: treeSha, parent, message })
    return id
  }
  head = commit(tree({ 'README.md': blob('fake catalog\n') }), null, 'init')

  function answer(method, path, body) {
    const p = path.slice(`/repos/${repo}`.length)
    if (method === 'GET' && p === '') return [200, { private: true, default_branch: 'main' }]
    if (method === 'GET' && p === '/git/ref/heads/main') return [200, { object: { sha: head } }]
    let m
    if (method === 'GET' && (m = p.match(/^\/git\/commits\/(\w+)$/))) return [200, { tree: { sha: commits.get(m[1]).tree } }]
    if (method === 'GET' && (m = p.match(/^\/git\/trees\/(\w+)$/))) {
      return [200, { truncated: false, tree: Object.entries(trees.get(m[1])).map(([path, sha]) => ({ path, sha, type: 'blob' })) }]
    }
    if (method === 'GET' && (m = p.match(/^\/git\/blobs\/(\w+)$/))) return [200, { content: Buffer.from(blobs.get(m[1])).toString('base64') }]
    if (method === 'POST' && p === '/git/trees') {
      const files = { ...trees.get(body.base_tree) }
      for (const e of body.tree) {
        if (e.sha === null) delete files[e.path]
        else files[e.path] = blob(e.content)
      }
      return [201, { sha: tree(files) }]
    }
    if (method === 'POST' && p === '/git/commits') return [201, { sha: commit(body.tree, body.parents[0], body.message) }]
    if (method === 'PATCH' && p === '/git/refs/heads/main') {
      if (!body.force && commits.get(body.sha).parent !== head) return [422, { message: 'Update is not a fast forward' }]
      head = body.sha
      log.push(commits.get(head).message)
      return [200, { object: { sha: head } }]
    }
    return [404, { message: `fake GitHub has no ${method} ${p}` }]
  }

  return {
    log,
    files: () => Object.fromEntries(Object.entries(trees.get(commits.get(head).tree)).map(([path, id]) => [path, blobs.get(id)])),
    /** Answers this browser context's calls to api.github.com. */
    async serve(context) {
      await context.route('https://api.github.com/**', async (route) => {
        const req = route.request()
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
        const [status, json] = answer(req.method(), new URL(req.url()).pathname, req.postDataJSON())
        await route.fulfill({ status, headers: cors, json })
      })
    },
  }
}
