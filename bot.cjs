// WhatsApp Business Cloud API | Node.js 22+ | Tsy mila npm install.
// Fitsapana: node bot.cjs --test
// Mamoròna .env manokana. Aza zaraina na alefa amin'ny Git.
// GRAPH_VERSION=vXX.0   (soloina ny version hita ao amin'ny Meta)
// PHONE_NUMBER_ID=...   (ID omen'ny Meta, tsy ilay laharana finday)
// ACCESS_TOKEN=...      (WhatsApp Cloud API)
// APP_SECRET=...        (Meta App Settings)
// VERIFY_TOKEN=...      (teny miafina noforoninao ho an'ny webhook)
// Safidy fanampiny: PRICE_INFO, HOURS_INFO, PORT
// Alefa amin'ny: node --env-file=.env bot.cjs
// Meta: https://anarana-nao/webhook + VERIFY_TOKEN, misorata amin'ny messages.
// Ho an'ny serveur iray. Very ny lisitry ny hafatra efa voavaly rehefa averina alefa.
const http = require('node:http')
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
const handled = new Map()
async function reply(m, send) {
  if (!m.id || !m.from || m.type !== 'text' || !m.text?.body) return
  if (handled.has(m.id)) return handled.get(m.id)
  const job = send({messaging_product:'whatsapp',to:m.from,type:'text',text:{body:answer(m.text.body)}})
  handled.set(m.id,job)
  try {
    await job
    setTimeout(()=>handled.delete(m.id),86400000).unref()
  } catch(e) { handled.delete(m.id); throw e }
}
async function send(payload) {
  const url = 'https://graph.facebook.com/'+env.GRAPH_VERSION+'/'+env.PHONE_NUMBER_ID+'/messages'
  const result = await fetch(url,{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+env.ACCESS_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify(payload)})
  if (!result.ok) throw Error('Meta HTTP '+result.status)
}
function signature(raw) {
  return 'sha256='+crypto.createHmac('sha256',env.APP_SECRET).update(raw).digest('hex')
}
function server(deliver) {
  return http.createServer(async (req,res)=>{
    function done(status,body='') { res.writeHead(status,{'Content-Type':'text/plain'}); res.end(body) }
    try {
      const url = new URL(req.url,'http://localhost')
      if (url.pathname !== '/webhook') return done(404)
      const q = url.searchParams
      if (req.method === 'GET') {
        if (q.get('hub.mode')==='subscribe' && q.get('hub.verify_token')===env.VERIFY_TOKEN)
          return done(200,q.get('hub.challenge'))
        return done(403)
      }
      if (req.method !== 'POST') return done(405)
      const parts=[]
      let size=0
      for await (const part of req) {
        size+=part.length
        if(size>3000000) return done(413)
        parts.push(part)
      }
      const raw=Buffer.concat(parts)
      const actual=Buffer.from(req.headers['x-hub-signature-256'] || '')
      const expected=Buffer.from(signature(raw))
      if(actual.length!==expected.length || !crypto.timingSafeEqual(actual,expected)) return done(403)
      const data=JSON.parse(raw)
      for(const entry of data.entry || []) for(const change of entry.changes || []) {
        if(change.field!=='messages' || change.value?.metadata?.phone_number_id!==env.PHONE_NUMBER_ID) continue
        for(const m of change.value.messages || []) await reply(m,deliver)
      }
      done(200,'OK')
    } catch(e) { console.error(e.message); done(500) }
  })
}
async function test() {
  const assert=require('node:assert/strict')
  Object.assign(env,{APP_SECRET:'test',VERIFY_TOKEN:'check',PHONE_NUMBER_ID:'123',PRICE_INFO:'100 Ar'})
  const sent=[]
  const app=server(async p=>sent.push(p))
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
  try {
    const url='http://127.0.0.1:'+app.address().port+'/webhook'
    assert.equal(await (await fetch(url+'?hub.mode=subscribe&hub.verify_token=check&hub.challenge=42')).text(),'42')
    const body=JSON.stringify({entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:'123'},messages:[{type:'text',from:'456',id:'abc',text:{body:'1'}}]}}]}]})
    const post=s=>fetch(url,{method:'POST',body,headers:{'x-hub-signature-256':s}})
    assert.equal((await post('bad')).status,403)
    for(let i=0;i<2;i++) assert.equal((await post(signature(body))).status,200)
    assert.equal(sent.length,1)
    assert.equal(sent[0].text.body,'100 Ar')
    assert.equal(sent[0].to,'456')
    assert.match(answer('Salama'),/Menu/)
    console.log('OK')
  } finally {app.close()}
}
if(process.argv.includes('--test')) test().catch(e=>{console.error(e);process.exitCode=1})
else {
  for(const name of ['GRAPH_VERSION','PHONE_NUMBER_ID','ACCESS_TOKEN','APP_SECRET','VERIFY_TOKEN'])
    if(!env[name]) throw Error('Tsy ampy ny '+name)
  server(send).listen(Number(env.PORT || 3000))
}
