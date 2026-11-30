// Reads a company's public homepage so qualification and outreach have real context.
// Only public http(s) sites; private and local addresses are refused.
import { lookup } from 'node:dns/promises'
import net from 'node:net'

const MAX_BYTES = 1_500_000
const privateV4 = (ip) => {
  const [a, b] = ip.split('.').map(Number)
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
}
const privateIp = (ip) => (net.isIPv4(ip) ? privateV4(ip) : /^(::1?$|f[cd]|fe[89ab]|::ffff:)/i.test(ip) ? (ip.toLowerCase().startsWith('::ffff:') ? privateV4(ip.slice(7)) : true) : false)

export function normaliseDomain(v) {
  if (!v) return null
  let s = String(v).trim().toLowerCase()
  if (!s) return null
  s = s.replace(/^https?:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0]
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) ? s : null
}

async function assertPublic(url) {
  const u = new URL(url)
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http and https sites can be read')
  if (u.port && !['80', '443'].includes(u.port)) throw new Error('Only standard web ports are allowed')
  const addrs = await lookup(u.hostname, { all: true }).catch(() => { throw new Error(`Couldn’t find ${u.hostname}`) })
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error('That address isn’t a public website')
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))

export function extract(html) {
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim()).slice(0, 200)
  const meta = decode(html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)?.[1] || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i)?.[1] || '').trim()
  const body = decode(html
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|section|article|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()
  const text = [meta, body].filter(Boolean).join('\n').slice(0, 6000)
  return { title, text }
}

export async function readSite(domain) {
  let url = `https://${domain}/`
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url)
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10_000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LeadsiftResearch/1.0)', Accept: 'text/html' } })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { url = new URL(res.headers.get('location'), url).toString(); continue }
    if (!res.ok) throw new Error(`The site answered ${res.status}`)
    if (!(res.headers.get('content-type') || '').includes('html')) throw new Error('The homepage isn’t an HTML page')
    const reader = res.body.getReader()
    const chunks = []; let size = 0
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; chunks.push(value); if (size > MAX_BYTES) { reader.cancel(); break } }
    const out = extract(Buffer.concat(chunks).toString('utf8'))
    if (!out.text) throw new Error('The homepage had no readable text')
    return { ...out, url }
  }
  throw new Error('Too many redirects')
}
