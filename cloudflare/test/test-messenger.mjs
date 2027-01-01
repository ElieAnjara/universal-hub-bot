// Tests locaux du canal Messenger (fetch + KV mockés). Usage: node test/test-messenger.mjs
import { createHmac } from 'node:crypto'
import worker from '../worker.mjs'

const sent = []
globalThis.fetch = async (url, opts) => { sent.push({ url, headers: opts.headers, body: JSON.parse(opts.body) }); return { ok: true, status: 200 } }
const kvData = new Map()
const BOT_KV = {
  async get(k) { const v = kvData.get(k); return v ? JSON.parse(v) : null },
  async put(k, v) { kvData.set(k, v) },
  async list({ prefix }) { return { keys: [...kvData.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true } }
}
const env = {
  GRAPH_VERSION: 'v21.0', PHONE_NUMBER_ID: '123456', ACCESS_TOKEN: 'wa-token',
  PAGE_ACCESS_TOKEN: 'page-token', APP_SECRET: 'test-secret', VERIFY_TOKEN: 'verify-123',
  DASHBOARD_KEY: 'dashkey', PUBLIC_BASE_URL: 'https://universal-hub-bot.example.workers.dev', BOT_KV,
  ASSETS: { fetch: async (req) => new Response('ASSET:' + new URL(req.url).pathname, { status: 200 }) }
}
let pass = 0, fail = 0
const check = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? '✅' : '❌') + ' ' + name) }
const call = (path, init, e = env) => worker.fetch(new Request('https://x' + path, init), e, {})
const bodies = () => sent.map(s => JSON.stringify(s.body)).join('\n')

async function postEvent(ev, e = env) {
  sent.length = 0
  const payload = JSON.stringify({ object: 'page', entry: [{ id: 'PAGE1', messaging: [ev] }] })
  const sig = 'sha256=' + createHmac('sha256', env.APP_SECRET).update(payload).digest('hex')
  return call('/messenger', { method: 'POST', headers: { 'x-hub-signature-256': sig, 'content-type': 'application/json' }, body: payload }, e)
}
const msg = (text, psid = 'PSID1') => ({ sender: { id: psid }, recipient: { id: 'PAGE1' }, message: { mid: 'm1', text } })
const qr = (payload, psid = 'PSID1') => ({ sender: { id: psid }, message: { mid: 'm2', text: 'x', quick_reply: { payload } } })

// 1. Vérification GET
let r = await call('/messenger?hub.mode=subscribe&hub.verify_token=verify-123&hub.challenge=CH99')
check('GET verify -> challenge', r.status === 200 && (await r.text()) === 'CH99')
r = await call('/messenger?hub.mode=subscribe&hub.verify_token=mauvais&hub.challenge=CH99')
check('GET verify mauvais token -> 403', r.status === 403)
r = await call('/messenger', { method: 'POST', headers: { 'x-hub-signature-256': 'sha256=00' }, body: '{}' })
check('POST signature invalide -> 403', r.status === 403)

// 2. Salama -> welcome + quick replies menu, via me/messages avec PAGE_ACCESS_TOKEN
r = await postEvent(msg('Salama'))
check('Salama -> 200 EVENT_RECEIVED', r.status === 200)
check('Welcome envoyé via me/messages', sent.length > 0 && sent[0].url.includes('/me/messages') && bodies().includes('Universal Hub'))
check('Quick replies menu (produits/promo/support)', bodies().includes('menu:produits') && bodies().includes('menu:promo'))
check('Authorization Bearer PAGE_ACCESS_TOKEN', sent[0].headers.Authorization === 'Bearer page-token')
check('Recipient = PSID', sent[0].body.recipient.id === 'PSID1')

// 3. Quick reply catégories -> liste catégories en quick replies
await postEvent(qr('menu:produits'))
check('Catégories -> quick replies cat:', bodies().includes('cat:ia:0') && bodies().includes('cat:streaming:0'))

// 4. Catégorie -> produits paginés
await postEvent(qr('cat:ia:0'))
check('Produits IA -> quick replies prod:', bodies().includes('prod:'))

// 5. Recherche produit par nom -> fiche + bouton Hividy web_url
await postEvent(msg('Design Pro', 'PSID2'))
check('Recherche Design Pro -> fiche FONCTIONNEMENT + prix', bodies().includes('FONCTIONNEMENT') && bodies().includes('8 000'))
check('Bouton Hividy web_url example.com', bodies().includes('"type":"web_url"') && bodies().includes('example.com/product/'))
check('Nav Hiverina/Menu après fiche', bodies().includes('nav:retour') && bodies().includes('menu:home'))

// 6. LANGUE -> chooser, choix Français persisté KV (fb:)
await postEvent(msg('LANGUE', 'PSID3'))
check('LANGUE -> chooser MG/FR', bodies().includes('lang:mg') && bodies().includes('lang:fr'))
await postEvent(qr('lang:fr', 'PSID3'))
check('Choix Français -> confirmation', bodies().includes('Langue définie'))
check('Langue persistée KV lang/fb:PSID3', (kvData.get('bot-sessions:lang/fb:PSID3') || '').includes('"fr"'))

// 7. Postback Get Started -> welcome ; écho ignoré ; journal KV
await postEvent({ sender: { id: 'PSID4' }, postback: { payload: 'GET_STARTED', title: 'Démarrer' } })
check('GET_STARTED -> welcome', bodies().includes('Universal Hub'))
await postEvent({ sender: { id: 'PAGE1' }, message: { mid: 'e1', text: 'Salama', is_echo: true } })
check('Écho ignoré (aucun envoi)', sent.length === 0)
check('Journal KV u/fb:PSID1', kvData.has('bot-users:u/fb:PSID1'))

// 8. Sans PAGE_ACCESS_TOKEN : 200 mais aucun envoi
const envNoToken = { ...env, PAGE_ACCESS_TOKEN: undefined }
r = await postEvent(msg('Salama', 'PSID5'), envNoToken)
check('Sans PAGE_ACCESS_TOKEN -> 200, aucun envoi', r.status === 200 && sent.length === 0)

console.log(`\n${pass} OK, ${fail} échec(s)`)
process.exit(fail ? 1 : 0)
