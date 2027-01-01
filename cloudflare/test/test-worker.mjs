// Tests locaux du Worker (KV + API WhatsApp mockés). Usage: node test/test-worker.mjs
import { createHmac } from 'node:crypto'
import worker from '../worker.mjs'

const sent = []
globalThis.fetch = async (url, opts) => { sent.push({ url, body: JSON.parse(opts.body) }); return { ok: true, status: 200 } }

const kvData = new Map()
const BOT_KV = {
  async get(k, type) { const v = kvData.get(k); return v ? JSON.parse(v) : null },
  async put(k, v) { kvData.set(k, v) },
  async list({ prefix }) { return { keys: [...kvData.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true } }
}
const env = {
  GRAPH_VERSION: 'v21.0', PHONE_NUMBER_ID: '123456', ACCESS_TOKEN: 'test-token',
  APP_SECRET: 'test-secret', VERIFY_TOKEN: 'verify-123', DASHBOARD_KEY: 'dashkey',
  PUBLIC_BASE_URL: 'https://universal-hub-bot.example.workers.dev', BOT_KV,
  ASSETS: { fetch: async (req) => new Response('ASSET:' + new URL(req.url).pathname, { status: 200 }) }
}
let pass = 0, fail = 0
const check = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? '✅' : '❌') + ' ' + name) }
const call = (path, init) => worker.fetch(new Request('https://x' + path, init), env, {})

async function postMessage(msg) {
  sent.length = 0
  const payload = JSON.stringify({ entry: [{ changes: [{ field: 'messages', value: {
    metadata: { phone_number_id: env.PHONE_NUMBER_ID },
    contacts: [{ profile: { name: 'Testeur' } }], messages: [msg] } }] }] })
  const sig = 'sha256=' + createHmac('sha256', env.APP_SECRET).update(payload).digest('hex')
  const res = await call('/webhook', { method: 'POST', headers: { 'x-hub-signature-256': sig, 'content-type': 'application/json' }, body: payload })
  return res
}
const text = (body, from = '261000000001') => ({ type: 'text', from, text: { body } })
const bodies = () => sent.map(s => JSON.stringify(s.body)).join('\n')

// 1. Vérification webhook GET
let r = await call('/webhook?hub.mode=subscribe&hub.verify_token=verify-123&hub.challenge=CH42')
check('GET verify -> challenge', r.status === 200 && (await r.text()) === 'CH42')
r = await call('/webhook?hub.mode=subscribe&hub.verify_token=mauvais&hub.challenge=CH42')
check('GET verify mauvais token -> 403', r.status === 403)

// 2. Signature invalide
r = await call('/webhook', { method: 'POST', headers: { 'x-hub-signature-256': 'sha256=00' }, body: '{}' })
check('POST signature invalide -> 403', r.status === 403)

// 3. CATALOGUE WEB
r = await postMessage(text('CATALOGUE WEB'))
check('CATALOGUE WEB -> bouton CTA catalogue Workers', r.status === 200 && bodies().includes('universal-hub-bot.example.workers.dev/catalogue.html'))

// 4. LANGUE -> chooser, puis choix Français (bouton), persistance KV
await postMessage(text('LANGUE'))
check('LANGUE -> chooser MG/FR', bodies().includes('Malagasy') && bodies().includes('Français'))
await postMessage({ type: 'interactive', from: '261000000001', interactive: { button_reply: { id: 'lang:fr', title: '🇫🇷 Français' } } })
check('Choix Français -> confirmation FR', bodies().includes('Langue définie'))
check('Langue persistée en KV', (kvData.get('bot-sessions:lang/261000000001') || '').includes('"fr"'))
await postMessage(text('MENU'))
check('MENU après choix -> français', /Que recherchez|Catalogue/.test(bodies()))

// 5. Fiche produit (Music Premium, index 4) via bouton liste : fonctionnement + Hividy/Acheter
await postMessage({ type: 'interactive', from: '261000000001', interactive: { list_reply: { id: 'prod:4', title: 'Music Premium' } } })
check('Fiche produit -> FONCTIONNEMENT + prix 9 000', bodies().includes('FONCTIONNEMENT') && bodies().includes('9 000'))
check('Fiche sans "Voir plus"', !bodies().includes('Voir plus'))

// 6. Log utilisateur en KV + dashboard
check('Utilisateur loggé en KV', kvData.has('bot-users:u/261000000001'))
r = await call('/dashboard?key=dashkey')
check('Dashboard avec clé -> 200 + utilisateur', r.status === 200 && (await r.text()).includes('Testeur'))
r = await call('/dashboard')
check('Dashboard sans clé -> accès refusé', (await r.text()).includes('Accès refusé'))

// 7. Assets statiques
r = await call('/catalogue.html')
check('/catalogue.html -> assets', (await r.text()) === 'ASSET:/catalogue.html')
r = await call('/privacy.html')
check('/privacy.html -> assets', r.status === 200)

console.log(`\n${pass} OK, ${fail} échec(s)`)
process.exit(fail ? 1 : 0)
