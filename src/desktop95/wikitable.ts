// Reading tables of books out of a web page: fetched from Wikipedia, or pasted.
import type { Page, Table } from './clipper'

/** A cell's text, one line for each visual line. */
function cellText(cell: Element) {
  const c = cell.cloneNode(true) as Element
  c.querySelectorAll('style, sup.reference, .mw-editsection, .sortkey, [style*="display:none"], [style*="display: none"]').forEach((e) => e.remove())
  c.querySelectorAll('br').forEach((e) => e.replaceWith('\n'))
  c.querySelectorAll('li, p, div').forEach((e) => e.append('\n'))
  return (c.textContent ?? '')
    .replace(/[(（]\s*(ja|zh|ko|fr|de|es|it|sv|ru)\s*[)）]/g, '')
    .replace(/\[\d+\]/g, '')
    .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
}

/** Spreads cells over rows and columns, so a cell spanning several rows is repeated in each. */
function toGrid(table: HTMLTableElement) {
  const grid: { text: string; head: boolean }[][] = []
  ;[...table.rows].forEach((tr, y) => {
    grid[y] ??= []
    let x = 0
    for (const cell of tr.cells) {
      while (grid[y][x]) x++
      const value = { text: cellText(cell), head: cell.tagName === 'TH' }
      for (let i = 0; i < (cell.rowSpan || 1); i++)
        for (let j = 0; j < cell.colSpan; j++) (grid[y + i] ??= [])[x + j] = value
      x += cell.colSpan
    }
  })
  return grid.filter((r) => r.length)
}

function readTables(doc: Document): Table[] {
  let heading = '', section = ''
  const found: Table[] = []
  for (const node of doc.querySelectorAll('h2, h3, h4, table')) {
    if (node.tagName !== 'TABLE') {
      heading = (node.textContent ?? '').replace(/\[edit\]/g, '').trim()
      if (node.tagName === 'H2') section = heading
      continue
    }
    if (node.matches('.infobox, .navbox, .metadata, .sidebar') || node.closest('.navbox') || node.querySelector('table')) continue
    const grid = toGrid(node as HTMLTableElement)
    if (!grid.length) continue
    const hasHeader = grid[0].every((c) => c?.head)
    const header = grid[0].map((c) => (hasHeader ? c.text.replace(/\n/g, ' ') : ''))
    const rows = (hasHeader ? grid.slice(1) : grid).map((r) => header.map((_, i) => r[i]?.text ?? ''))
    // A heading that is only a year dates its table; the section above names the sub prize.
    const year = /^\d{4}$/.test(heading) ? heading : ''
    const subPrize = (year ? section : heading).replace(/\s*winners\b|\s*[(（]?\d{4}[–-][^)）]*[)）]?$|\s*\([^()]*\d{4}[^()]*\)$/gi, '').trim()
    found.push({
      name: heading || `Table ${found.length + 1}`,
      subPrize: /^(winners|recipients|list|awards?)?$/i.test(subPrize) ? '' : subPrize,
      year, result: /nominee|shortlist/i.test(heading) ? 'shortlisted' : 'winner', header, rows,
    })
  }
  return found
}

const guessLanguage = (text: string) =>
  /[\u3040-\u30ff]/.test(text) ? 'ja' : /\p{Script=Hangul}/u.test(text) ? 'ko' : /\p{Script=Han}/u.test(text) ? 'zh-Hans' : ''

export function readPage(html: string, name: string, link: string): Page {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const tables = readTables(doc)
  const lead = [...doc.querySelectorAll('p')].map((p) => cellText(p).replace(/\n/g, ' ')).find((t) => t.length > 40 && !/^tables?\b/i.test(t)) ?? ''
  const native = lead.match(/[(（][^()（）]*?([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー]{3,})/u)?.[1] ?? ''
  return {
    name, link, tables, native,
    description: link ? (lead.match(/^.*?[.。](?=\s|$)/)?.[0] ?? lead).slice(0, 300) : '',
    language: guessLanguage(native + tables.map((t) => t.rows.join(' ')).join(' ')),
  }
}

export async function fetchWikipedia(link: string): Promise<Page> {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    throw new Error('That is not a link.')
  }
  if (!/(^|\.)wikipedia\.org$/.test(url.hostname)) throw new Error('That is not a Wikipedia link.')
  const page = url.searchParams.get('title') ?? decodeURIComponent(url.pathname.replace(/^\/wiki\//, ''))
  const query = new URLSearchParams({ action: 'parse', page, prop: 'text', redirects: '1', format: 'json', formatversion: '2', origin: '*' })
  const response = await fetch(`https://${url.hostname.replace('.m.', '.')}/w/api.php?${query}`).catch(() => {
    throw new Error('Wikipedia could not be reached.')
  })
  if (!response.ok) throw new Error(`Wikipedia answered ${response.status}. Wait a minute, or paste the tables instead.`)
  const body = await response.json()
  if (body.error) throw new Error(body.error.info)
  return readPage(body.parse.text, body.parse.title, url.href)
}
