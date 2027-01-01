// Génère worker.mjs (Cloudflare Workers) depuis ../netlify/functions/webhook.mjs (v8)
// Usage : node build-worker.mjs   (à relancer après toute modification du webhook Netlify)
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
let src = readFileSync(here + '/../netlify/functions/webhook.mjs', 'utf8')

const must = (cond, msg) => { if (!cond) throw new Error('Transformation impossible: ' + msg) }

// 1. En-tête + imports Node/Netlify -> Workers
must(src.includes("import crypto from 'node:crypto'"), 'import crypto introuvable')
src = src.replace(/^\/\/ Bot WhatsApp[^\n]*/, '// Bot WhatsApp Your Shop v8 Universal Hub Bot — Cloudflare Workers (généré par build-worker.mjs, ne pas éditer à la main)')
src = src.replace("import crypto from 'node:crypto'\nimport { getStore } from '@netlify/blobs'\nconst env = process.env\n", `// env = bindings Workers (secrets + vars), assigné à chaque requête dans fetch()
let env = {}
// Shim Netlify Blobs -> Cloudflare KV (binding BOT_KV)
// stores: 'bot-sessions' (lang/<numéro>), 'bot-users' (u/<numéro>)
function getStore(name){
  const kv = env.BOT_KV
  const pfx = name + ':'
  return {
    async get(key){ if(!kv) return null; return await kv.get(pfx + key, 'json') },
    async setJSON(key, value){ if(!kv) return; await kv.put(pfx + key, JSON.stringify(value)) },
    async list({prefix} = {}){ if(!kv) return {blobs:[]};
      const out = []; let cursor
      do { const r = await kv.list({prefix: pfx + (prefix || ''), cursor})
        for(const k of r.keys) out.push({key: k.name.slice(pfx.length)})
        cursor = r.list_complete ? undefined : r.cursor } while(cursor)
      return {blobs: out} }
  }
}
`)

// 2. URL catalogue : domaine Workers (var PUBLIC_BASE_URL), fallback Netlify
must(src.includes("const CATALOGUE_WEB='https://your-bot.example.com/catalogue.html'"), 'CATALOGUE_WEB introuvable')
src = src.replace("const CATALOGUE_WEB='https://your-bot.example.com/catalogue.html'",
  "const catalogueWebUrl=()=>(env.PUBLIC_BASE_URL||'https://your-bot.example.com').replace(/\\/$/,'')+'/catalogue.html'")
src = src.replace('url:CATALOGUE_WEB', 'url:catalogueWebUrl()')
must(src.includes('url:catalogueWebUrl()'), 'remplacement url catalogue échoué')

// 3. Signature HMAC : node:crypto -> WebCrypto (async)
must(src.includes("function signature(raw){ return 'sha256='+crypto.createHmac('sha256',env.APP_SECRET).update(raw).digest('hex') }"), 'signature introuvable')
src = src.replace("function signature(raw){ return 'sha256='+crypto.createHmac('sha256',env.APP_SECRET).update(raw).digest('hex') }",
`async function signature(rawBytes){
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.APP_SECRET), {name:'HMAC', hash:'SHA-256'}, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, rawBytes)
  return 'sha256=' + [...new Uint8Array(mac)].map(b=>b.toString(16).padStart(2,'0')).join('')
}
function safeEqual(a,b){ if(a.length!==b.length) return false; let d=0; for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i); return d===0 }`)

// 4. Handler webhook : export default Netlify -> fonction nommée + Buffer -> Uint8Array
must(src.includes('export default async (req)=>{'), 'handler introuvable')
src = src.replace('export default async (req)=>{', 'async function handleWebhook(req){')
must(src.includes('const raw=Buffer.from(await req.arrayBuffer())'), 'Buffer raw introuvable')
src = src.replace(`    const raw=Buffer.from(await req.arrayBuffer())
    const actual=Buffer.from(req.headers.get('x-hub-signature-256')||'')
    const expected=Buffer.from(signature(raw))
    if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected)) return new Response('',{status:403})
    const data=JSON.parse(raw)`,
`    const raw=new Uint8Array(await req.arrayBuffer())
    const actual=req.headers.get('x-hub-signature-256')||''
    const expected=await signature(raw)
    if(!safeEqual(actual,expected)) return new Response('',{status:403})
    const data=JSON.parse(new TextDecoder().decode(raw))`)
must(src.includes("export const config={path:'/webhook'}"), 'config webhook introuvable')
src = src.replace("export const config={path:'/webhook'}", '')

// 5. Dashboard (depuis dashboard.mjs, clé via secret DASHBOARD_KEY au lieu du hardcode)
let dash = readFileSync(here + '/../netlify/functions/dashboard.mjs', 'utf8')
dash = dash.replace("import { getStore } from '@netlify/blobs'\n", '')
must(!/const KEY\s*=\s*['"][^'"]{8,}['"]/.test(dash), 'clé dashboard en dur interdite')
dash = dash.replace('export default async (req)=>{', 'async function handleDashboard(req){')
dash = dash.replace("export const config={path:'/dashboard'}", '')
// le store.list du dashboard utilise {prefix:'u/'} et store.get(key,{type:'json'}) : couverts par le shim

// 6. Canal Messenger (fragment source messenger.mjs, inséré avant le routeur)
//    Réutilise catalogue/logique WhatsApp ; secret PAGE_ACCESS_TOKEN requis.
const messenger = readFileSync(here + '/messenger.mjs', 'utf8')
const prospecting = readFileSync(here + '/prospecting.mjs', 'utf8')
const automations = readFileSync(here + '/automations.mjs', 'utf8')
const control = readFileSync(here + '/control.mjs', 'utf8')
must(control.includes('async function handleControlPost(f)'), 'handleControlPost introuvable dans control.mjs')
must(automations.includes('async function handleCrm(req)'), 'handleCrm introuvable')
must(prospecting.includes('async function handleProspection(req)'), 'handleProspection introuvable dans prospecting.mjs')
must(messenger.includes('async function handleMessenger(req)'), 'handleMessenger introuvable dans messenger.mjs')

// 7. Routeur Workers : /webhook, /messenger, /dashboard, sinon assets statiques (public/)
const router = `
// --- Routeur Cloudflare Workers ---
export default {
  async fetch(req, bindings, ctx){
    env = bindings
    const url = new URL(req.url)
    if(url.pathname === '/webhook') return handleWebhook(req)
    if(url.pathname === '/messenger') return handleMessenger(req)
    if(url.pathname === '/dashboard') return handleDashboard(req)
    if(url.pathname === '/prospection' || url.pathname === '/prospection/manifest.webmanifest') return handleProspection(req)
    if(url.pathname === '/crm') return handleCrm(req)
    if(bindings.ASSETS) return bindings.ASSETS.fetch(req)
    return new Response('Not found', {status:404})
  },
  async scheduled(event, bindings, ctx){
    env = bindings
    const cron = event.cron || ''
    if(cron === '*/15 * * * *'){ ctx.waitUntil(v2Dispatch()); return }
    const job = V2_CRON_JOB[cron]
    if(job){ ctx.waitUntil(v2Job(job,'cron')); return }
    ctx.waitUntil(scheduledReport('daily'))
  }
}
`
writeFileSync(here + '/worker.mjs', src + '\n' + dash + '\n' + messenger + '\n' + prospecting + '\n' + automations + '\n' + control + router)

// 8. Assets statiques synchronisés depuis la racine du bot
for (const f of ['catalogue.html','catalogue-data.json','privacy.html','manifest.webmanifest','sw.js','prospecting-sw.js'])
  copyFileSync(here + '/../' + f, here + '/public/' + f)
console.log('worker.mjs généré + assets copiés dans public/')
