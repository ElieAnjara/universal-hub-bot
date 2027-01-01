// Tests Prospecting Bot (bot mitokana) — KV mock, aucun envoi réel.
import worker from '../worker.mjs'
let pass=0,fail=0; const ok=(c,n)=>{c?pass++:fail++;console.log((c?'✅':'❌')+' '+n)}
const kv=new Map()
const BOT_KV={async get(k){return kv.has(k)?JSON.parse(kv.get(k)):null},
  async put(k,v){kv.set(k,v)},
  async list({prefix}){return{keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
const env={BOT_KV,DASHBOARD_KEY:'testkey',PUBLIC_BASE_URL:'https://x.workers.dev',ASSETS:{fetch:async()=>new Response('asset')}}
const call=(path,opts={})=>worker.fetch(new Request('https://x.workers.dev'+path,opts),env,{waitUntil(){}})
const post=(path,body,ct='application/x-www-form-urlencoded')=>call(path,{method:'POST',headers:{'content-type':ct},body})

// 1. Accès refusé sans clé / identité séparée avec clé
ok((await call('/prospection')).status===403,'/prospection sans clé = 403')
let html=await (await call('/prospection?key=testkey')).text()
ok(html.includes('Prospecting Bot')&&html.includes('tsy ilay bot WhatsApp'),'dashboard identité séparée du bot WhatsApp')
ok(html.includes('Plan du jour'),'plan du jour affiché')

// 2. Import pistes vérifiées + score + dédoublonnage + candidature écartée
const seed=[{entreprise:'Example Agency',ville:'Antananarivo',secteur:'Agence de communication',besoin:'agence design/marketing digital',produit:'Design Pro, Office Suite',contact:'hello@example-agency.invalid',source:'https://example-agency.invalid/legal'},
 {entreprise:'Example Agency',ville:'Antananarivo',contact:'hello@example-agency.invalid',source:'https://example-agency.invalid/legal'},
 {entreprise:'Example Studio',contact:'job@example-studio.invalid',source:'https://www.linkedin.com/company/example-studio'}]
let r=await (await post('/prospection?key=testkey',JSON.stringify(seed),'application/json')).json()
ok(r.ajoutes===1,'import : 1 ajouté (doublon + candidature écartés) -> '+JSON.stringify(r.resultats))
ok(r.resultats[0].score>=60,'score qualification élevé : '+r.resultats[0].score)
html=await (await call('/prospection?key=testkey')).text()
ok(html.includes('Example Agency')&&html.includes('Brouillon'),'prospect + brouillon à valider au dashboard')
ok(html.includes('répondez simplement'),'brouillon avec opt-out')
const id=r.resultats[0].id
const form=o=>new URLSearchParams(o).toString()

// 3. E-mails EN PAUSE par défaut (collecte uniquement, the maintainer 21/12/2026) :
// même validé + expéditeur configuré, aucun appel Brevo, collecte continue.
html=await (await call('/prospection?key=testkey')).text()
ok(html.includes('E-mails en pause — collecte uniquement')&&html.includes('Envoyer (⏸️ en pause)'),'bandeau pause e-mails + bouton Envoyer désactivé')
let brevoCalls=0; const realFetch=globalThis.fetch
globalThis.fetch=async(url,...a)=>{ if(String(url).includes('api.brevo.com'))brevoCalls++; return realFetch(url,...a) }
env.BREVO_API_KEY='test-only'; env.PROSP_EMAIL_FROM='infos@test.invalid'
await post('/prospection?key=testkey',form({action:'prospect',id,op:'valider-draft'}))
await post('/prospection?key=testkey',form({action:'prospect',id,op:'envoyer'}))
let p=JSON.parse(kv.get('prospecting-prospects:p/'+id))
ok(brevoCalls===0&&p.status!=='contacte'&&p.draftStatus==='valide','pause e-mails : aucun appel Brevo, pas contacté, brouillon reste validé')
ok(p.history.some(h=>/envoi en pause — collecte uniquement/.test(h.event)),'historique : envoi en pause consigné')
r=await (await post('/prospection?key=testkey',JSON.stringify([{entreprise:'Collecte Continue',contact:'hello@collecte.invalid',source:'https://collecte.invalid'}]),'application/json')).json()
ok(r.ajoutes===1,'collecte continue pendant la pause e-mails')
delete env.BREVO_API_KEY; delete env.PROSP_EMAIL_FROM; globalThis.fetch=realFetch
// Reprise explicite via dashboard (décocher la pause) : retour au garde-fou config, toujours aucun faux envoi
const sf=new FormData(); sf.set('action','settings'); sf.set('pauseProspectionEmails_present','1'); await call('/dashboard?key=testkey',{method:'POST',body:sf})
await post('/prospection?key=testkey',form({action:'prospect',id,op:'envoyer'}))
p=JSON.parse(kv.get('prospecting-prospects:p/'+id))
ok(p.draftStatus==='valide_en_attente_config','pause levée au dashboard : validé mais en_attente_config sans expéditeur (aucun faux envoi)')
// Remettre la pause pour la suite des tests
const sf2=new FormData(); sf2.set('action','settings'); sf2.set('pauseProspectionEmails_present','1'); sf2.set('pauseProspectionEmails','1'); await call('/dashboard?key=testkey',{method:'POST',body:sf2})

// 4. Relances max 2 + opt-out bloque ré-ajout
await post('/prospection?key=testkey',form({action:'prospect',id,op:'contacte'}))
for(let i=0;i<3;i++) await post('/prospection?key=testkey',form({action:'prospect',id,op:'relance'}))
p=JSON.parse(kv.get('prospecting-prospects:p/'+id))
ok(p.relances===2,'relances plafonnées à 2')
await post('/prospection?key=testkey',form({action:'prospect',id,op:'optout'}))
r=await (await post('/prospection?key=testkey',JSON.stringify([{entreprise:'Example Agency',contact:'hello@example-agency.invalid'}]),'application/json')).json()
ok(r.ajoutes===0&&/opt-out/.test(r.resultats[0].raison),'opt-out bloque tout ré-ajout')

// 5. Run quotidien (cron 06h30 EAT) sans API recherche : plan enregistré, aucun envoi
let waited; await worker.scheduled({cron:'30 3 * * *'},env,{waitUntil(p){waited=p}}); await waited
const runs=[...kv.keys()].filter(k=>k.startsWith('prospecting-runs:'))
ok(runs.length===1,'run quotidien enregistré en KV')
const run=JSON.parse(kv.get(runs[0]))
ok(run.mode==='plan_a_executer_sans_api_recherche'&&run.plan.queries.length>=3,'run = plan de recherche FR/MG, mode honnête sans API')
ok(run.alertStatus==='en_attente_config','alerte run en_attente_config (pas de faux envoi)')

// 6. Export CSV + bot WhatsApp intact
const csv=await (await call('/prospection?key=testkey&export=csv')).text()
ok(csv.includes('Example Agency')&&csv.startsWith('entreprise;'),'export CSV prospects')
ok((await call('/webhook')).status===403,'webhook WhatsApp intact (403 sans token)')
ok((await call('/dashboard?key=testkey')).status===200,'dashboard WhatsApp intact')

// 7. PWA installable + origine par prospect (avy aiza) + filtre par canal
const man=await (await call('/prospection/manifest.webmanifest?key=testkey')).json()
ok(man.short_name==='Prospecting'&&man.display==='standalone'&&man.start_url.includes('/prospection?key='),'manifest PWA Prospecting (start_url avec clé)')
ok(man.icons.some(i=>i.sizes==='512x512')&&man.icons.some(i=>i.purpose==='maskable'),'icônes PWA 192/512/maskable')
ok((await call('/prospection/manifest.webmanifest')).status===403,'manifest sans clé = 403')
const seed2=[{entreprise:'Agence FB',contact:'contact@agencefb.invalid',source:'https://www.facebook.com/agencefb'},
 {entreprise:'Studio LI',contact:'hello@studioli.invalid',source:'https://www.linkedin.com/company/studioli'},
 {entreprise:'Ecole G',contact:'info@ecoleg.invalid',source:'https://www.google.com/maps/place/ecoleg'},
 {entreprise:'Site Direct',contact:'bonjour@sitedirect.invalid',source:'https://sitedirect.invalid/contact'}]
r=await (await post('/prospection?key=testkey',JSON.stringify(seed2),'application/json')).json()
ok(r.ajoutes===4,'import 4 prospects multi-canaux')
html=await (await call('/prospection?key=testkey')).text()
ok(html.includes('Avy aiza')&&html.includes('📘 Facebook')&&html.includes('💼 LinkedIn')&&html.includes('🔎 Google')&&html.includes('🌐 Site web entreprise'),'origine affichée par prospect (Facebook/LinkedIn/Google/Site web)')
ok(html.includes('sitedirect.invalid')&&html.includes('lien source'),'détail origine = domaine + lien source')
ok(html.includes('rel="manifest"')&&html.includes('Installer')&&html.includes('prospecting-sw.js'),'page PWA : manifest + bouton installer + service worker')
html=await (await call('/prospection?key=testkey&canal=LinkedIn')).text()
ok(html.includes('Studio LI')&&!html.includes('Agence FB'),'filtre par origine LinkedIn uniquement')
const csv2=await (await call('/prospection?key=testkey&export=csv')).text()
ok(csv2.includes('canal_origine')&&csv2.includes('"LinkedIn"'),'export CSV avec canal_origine')

console.log(`\nProspecting Bot : ${pass} pass, ${fail} fail`)
process.exit(fail?1:0)
