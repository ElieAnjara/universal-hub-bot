// Version serverless (Vercel) du bot WhatsApp Your Shop.
// Meme logique que bot.cjs, adaptee en fonction HTTP.
const crypto = require('node:crypto')
const env = process.env
function answer(body) {
  const key = body.trim().toLowerCase().replace(/[?!.]+$/, '').trim()
  if (['1','vidiny','prix'].includes(key))
    return env.PRICE_INFO || 'Inona ny vokatra tianao ho fantatra ny vidiny? Alefaso amin’ny mpivarotra eto ny anarany.'
  if (['2','ora','horaire'].includes(key))
    return env.HOURS_INFO || 'Mbola tsy voafaritra eto ny ora fisokafana.'
  return 'Salama 👋 Bot automatique aho. Alefaso ny isa iray.\n1 – Vidiny\n2 – Ora fisokafana\n0 – Menu'
}
async function send(to, text) {
  const url = 'https://graph.facebook.com/'+env.GRAPH_VERSION+'/'+env.PHONE_NUMBER_ID+'/messages'
  const result = await fetch(url,{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.ACCESS_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify({messaging_product:'whatsapp',to,type:'text',text:{body:text}})})
  if (!result.ok) throw Error('Meta HTTP '+result.status)
}
function signature(raw) {
  return 'sha256='+crypto.createHmac('sha256',env.APP_SECRET).update(raw).digest('hex')
}
module.exports = async (req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost')
    if (req.method === 'GET') {
      const q = url.searchParams
      if (q.get('hub.mode')==='subscribe' && q.get('hub.verify_token')===env.VERIFY_TOKEN)
        return res.status(200).send(q.get('hub.challenge'))
      return res.status(403).send('')
    }
    if (req.method !== 'POST') return res.status(405).send('')
    const parts=[]
    for await (const part of req) parts.push(part)
    const raw=Buffer.concat(parts)
    const actual=Buffer.from(req.headers['x-hub-signature-256'] || '')
    const expected=Buffer.from(signature(raw))
    if(actual.length!==expected.length || !crypto.timingSafeEqual(actual,expected)) return res.status(403).send('')
    const data=JSON.parse(raw)
    for(const entry of data.entry || []) for(const change of entry.changes || []) {
      if(change.field!=='messages' || change.value?.metadata?.phone_number_id!==env.PHONE_NUMBER_ID) continue
      for(const m of change.value.messages || []) {
        if (m.type==='text' && m.text?.body && m.from) await send(m.from, answer(m.text.body))
      }
    }
    res.status(200).send('OK')
  } catch(e) { console.error(e.message); res.status(500).send('') }
}
module.exports.config = { api: { bodyParser: false } }
