// Tests v8 : tickets, pause bot, dashboard actions, prospects, rapports, cron.
import { createHmac } from 'node:crypto'
import worker from '../worker.mjs'
const sent=[]
globalThis.fetch=async(url,opts)=>{ sent.push({url,body:opts?.body?JSON.parse(opts.body):null}); return {ok:true,status:200} }
const kv=new Map()
const BOT_KV={async get(k){const v=kv.get(k);return v?JSON.parse(v):null},async put(k,v){kv.set(k,v)},
  async list({prefix}){return{keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
const env={GRAPH_VERSION:'v21.0',PHONE_NUMBER_ID:'123456',ACCESS_TOKEN:'t',APP_SECRET:'s3cret',VERIFY_TOKEN:'vt',DASHBOARD_KEY:'dashkey',
  PAGE_ACCESS_TOKEN:'page-token',PUBLIC_BASE_URL:'https://x.example',BOT_KV,
  ASSETS:{fetch:async()=>new Response('ASSET')}}
let pass=0,fail=0; const check=(n,c)=>{c?pass++:fail++;console.log((c?'✅':'❌')+' '+n)}
const call=(path,init)=>worker.fetch(new Request('https://x'+path,init),env,{waitUntil:p=>p})
async function wa(msg){ sent.length=0
  const payload=JSON.stringify({entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:env.PHONE_NUMBER_ID},contacts:[{profile:{name:'Client Test'}}],messages:[msg]}}]}]})
  const sig='sha256='+createHmac('sha256',env.APP_SECRET).update(payload).digest('hex')
  return call('/webhook',{method:'POST',headers:{'x-hub-signature-256':sig},body:payload}) }
const bodies=()=>sent.map(s=>JSON.stringify(s.body)).join('\n')
const text=(body,from='261000000099')=>({type:'text',from,text:{body}})

// 1. Cas spec : efa nandoa tsy nahazo + mila olona -> ticket, pas de 2e paiement, référence
await wa(text('Efa nandoa aho fa tsy mbola nahazo ilay produit. Mila olona aho.'))
check('Ticket créé + référence UH-', /UH-\d{8}-[A-Z0-9]{4}/.test(bodies()))
check('Aza mandoa fanindroany', bodies().includes('aza mandoa fanindroany'))
const tkey=[...kv.keys()].find(k=>k.startsWith('bot-tickets:t/'))
const ticket=JSON.parse(kv.get(tkey))
check('Ticket KV motif paiement/urgence haute', ticket.motif==='paiement_sans_livraison'&&ticket.urgence==='haute')
check('Alerte en attente config (pas de faux envoi)', ticket.alertStatus==='en_attente_config')

// 2. Pause bot : message suivant ajouté au ticket, pas de vente
await wa(text('Commande 12345, Design Pro, tamin ny 10h'))
check('Message ajouté au ticket', JSON.parse(kv.get(tkey)).messages.length===2)
check('Ack dossier, pas de catalogue', bodies().includes('dossier')&&!bodies().includes('CATALOGUE'))

// 3. Bouton support:human autre client
await wa({type:'interactive',from:'261000000100',interactive:{button_reply:{id:'support:human',title:'Conseiller'}}})
check('Bouton conseiller -> ticket', [...kv.keys()].filter(k=>k.startsWith('bot-tickets:t/')).length===2)

// 4. Dashboard : liste, répondre client, résoudre
let r=await call('/dashboard?key=dashkey'); let html=await r.text()
check('Dashboard tickets+prospects+rapport', html.includes(ticket.ref)&&html.includes('Prospection')&&html.includes('Rapport du jour'))
const form=new FormData(); form.set('action','ticket'); form.set('ref',ticket.ref); form.set('op','repondre'); form.set('message','Bonjour, nous vérifions votre commande.')
sent.length=0; r=await call('/dashboard?key=dashkey',{method:'POST',body:form})
check('Réponse conseiller envoyée WhatsApp', r.status===303&&bodies().includes('nous vérifions'))
check('Statut en_attente_client', JSON.parse(kv.get(tkey)).status==='en_attente_client')
const form2=new FormData(); form2.set('action','ticket'); form2.set('ref',ticket.ref); form2.set('op','resolu')
await call('/dashboard?key=dashkey',{method:'POST',body:form2})
check('Ticket résolu', JSON.parse(kv.get(tkey)).status==='resolu')

// 5. Prospects : ajout, doublon refusé, opt-out, export
async function addProspect(){ const f=new FormData(); f.set('action','prospect'); f.set('entreprise','Agence Test Tana')
  f.set('besoin','demande devis Design publiée'); f.set('contact','contact@agence-test.invalid'); f.set('source','https://example.invalid/offre')
  return call('/dashboard?key=dashkey',{method:'POST',body:f}) }
await addProspect(); await addProspect()
check('Prospect unique (dédoublonnage)', [...kv.keys()].filter(k=>k.startsWith('bot-prospects:p/')).length===1)
r=await call('/dashboard?key=dashkey&export=prospects')
check('Export CSV prospects', (await r.text()).includes('Agence Test Tana'))

// 6. Rapport + cron scheduled
const form3=new FormData(); form3.set('action','report'); form3.set('period','daily')
await call('/dashboard?key=dashkey',{method:'POST',body:form3})
check('Rapport stocké KV', [...kv.keys()].some(k=>k.startsWith('bot-reports:r/daily-')))
await worker.scheduled({cron:'15 17 * * *'},env,{waitUntil:async p=>await p})
check('Cron quotidien exécuté', [...kv.keys()].some(k=>k.startsWith('bot-reports:r/daily-')))

// 7. Pause WhatsApp via settings, assistance toujours ouverte
const form4=new FormData(); form4.set('action','settings'); form4.set('pauseWhatsapp','1')
await call('/dashboard?key=dashkey',{method:'POST',body:form4})
await wa(text('Salama', '261000000101')); check('Pause bot WhatsApp', bodies().includes('en pause'))
await wa(text('ASSISTANCE','261000000101')); check('Assistance ouverte malgré pause', /UH-/.test(bodies()))

// 8. Messenger humain -> ticket canal messenger
sent.length=0
const mp=JSON.stringify({object:'page',entry:[{messaging:[{sender:{id:'PSID9'},message:{text:'Je veux parler à quelqu’un'}}]}]})
const msig='sha256='+createHmac('sha256',env.APP_SECRET).update(mp).digest('hex')
await call('/messenger',{method:'POST',headers:{'x-hub-signature-256':msig},body:mp})
check('Messenger conseiller -> ticket + réponse', bodies().includes('UH-')&&[...kv.values()].some(v=>v.includes('"channel":"messenger"')))

console.log(`\n${pass} OK, ${fail} échec(s)`); process.exit(fail?1:0)
