// Tests panneau de contrôle — KV mock, aucun envoi réel (Brevo mocké).
import worker from '../worker.mjs'
let pass=0,fail=0; const ok=(c,n)=>{c?pass++:fail++;console.log((c?'✅':'❌')+' '+n)}
const kv=new Map()
const BOT_KV={async get(k){return kv.has(k)?JSON.parse(kv.get(k)):null},
  async put(k,v){kv.set(k,v)},
  async list({prefix}){return{keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
const env={BOT_KV,DASHBOARD_KEY:'testkey',PUBLIC_BASE_URL:'https://x.workers.dev',ASSETS:{fetch:async()=>new Response('asset')}}
const call=(path,opts={})=>worker.fetch(new Request('https://x.workers.dev'+path,opts),env,{waitUntil(){}})
const form=o=>new URLSearchParams(o).toString()
const ctrl=async o=>{ const r=await call('/dashboard?key=testkey',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:form({action:'control',...o})})
  return decodeURIComponent(new URL(r.headers.get('location'),'https://x').searchParams.get('msg')||'') }
const settings=()=>JSON.parse(kv.get('bot-settings:settings')||'{}')

// 1. Rendu panneau complet
let html=await (await call('/dashboard?key=testkey')).text()
for(const t of ['Panneau de contrôle','POWER ON','POWER OFF','PAUSE','REPRENDRE',"STOP D'URGENCE",
 'LANCER LA COLLECTE',"LANCER L'ENVOI D'E-MAILS",'LANCER LES RELANCES','LANCER LE SUIVI CLIENT',
 'GÉNÉRER UN RAPPORT','TOUT LANCER','MANUEL','AUTOMATIQUE','HYBRIDE','Modules ON/OFF',
 'Monitoring temps réel','Journal d\'activité','Paramètres','E-mails en pause — collecte uniquement'])
  ok(html.includes(t),'panneau affiche : '+t)
ok((await call('/dashboard')).status!==200||!(await (await call('/dashboard')).text()).includes('Panneau'),'sans clé : pas de panneau')
let st=await (await call('/dashboard?key=testkey&panel=json')).json()
ok(st.power==='on'&&st.mode==='hybride'&&st.emailsPause===true&&st.compteurs.objectifProspects===83,'état JSON initial (on/hybride/pause e-mails/83)')

// 2. Boutons e-mails + relances respectent la pause collecte-uniquement (0 appel Brevo)
let brevoCalls=0,brevoPayload=null,brevoHeaders=null; const realFetch=globalThis.fetch
globalThis.fetch=async(url,...a)=>{ const u=String(url)
  if(u.includes('api.brevo.com')){brevoCalls++;brevoPayload=JSON.parse(a[0].body);brevoHeaders=a[0].headers;return new Response('{}',{status:201})}
  if(u.includes('example.com'))return new Response('ok',{status:200})
  return realFetch(url,...a) }
env.BREVO_API_KEY='test'; env.PROSP_EMAIL_FROM='infos@test.invalid'
let msg=await ctrl({op:'emails'}); ok(brevoCalls===0&&/en pause — collecte uniquement/.test(msg),'bouton e-mails : pause respectée, 0 Brevo')
msg=await ctrl({op:'relances'}); ok(brevoCalls===0&&/en pause/.test(msg),'bouton relances : pause respectée, 0 Brevo')

// 3. Collecte / suivi / rapport / tout
msg=await ctrl({op:'collecte'}); ok(/Collecte lancée/.test(msg)&&/aucun prospect fabriqué/.test(msg),'bouton collecte : run réel, écart accès honnête')
msg=await ctrl({op:'suivi'}); ok(/Suivi client/.test(msg)&&/non connectés/.test(msg),'bouton suivi : tickets + paiements non connectés honnête')
msg=await ctrl({op:'rapport'}); ok(/Rapport généré/.test(msg),'bouton rapport : généré')
msg=await ctrl({op:'tout'}); ok(/Tout lancer terminé/.test(msg)&&brevoCalls===0,'tout lancer : séquence complète, toujours 0 e-mail en pause')

// 4. POWER / PAUSE / REPRENDRE / STOP + blocage actions
msg=await ctrl({op:'pause'}); ok(settings().control.power==='pause','PAUSE enregistrée')
msg=await ctrl({op:'collecte'}); ok(/en pause.*non exécutée/.test(msg),'action bloquée en PAUSE')
msg=await ctrl({op:'reprendre'}); ok(settings().control.power==='on','REPRENDRE -> on')
msg=await ctrl({op:'stop-urgence'}); ok(settings().control.power==='off','STOP URGENCE -> off')
msg=await ctrl({op:'emails'}); ok(/arrêté.*non exécutée/.test(msg)&&brevoCalls===0,'action bloquée POWER OFF')
msg=await ctrl({op:'power-on'}); ok(settings().control.power==='on','POWER ON -> on')

// 5. Modes + modules + paramètres
msg=await ctrl({op:'mode',mode:'manuel'}); ok(settings().control.mode==='manuel','mode manuel')
await ctrl({op:'mode',mode:'hybride'})
msg=await ctrl({op:'module',module:'collecte',on:'0'}); ok(settings().control.modules.collecte===false,'module collecte OFF')
msg=await ctrl({op:'collecte'}); ok(/Module « collecte » désactivé/.test(msg),'collecte bloquée module OFF')
await ctrl({op:'module',module:'collecte',on:'1'})
msg=await ctrl({op:'params',objectifProspects:'150',objectifEmails:'999',paysVilles:'Madagascar — Toamasina',
  secteurs:'Hôtel',produits:'Design Pro',plateformes:'Google',horaires:'06:00-20:15',relance1:'3',relance2:'7',reportEmail:'you@example.com'})
ok(settings().control.params.objectifProspects===150&&settings().control.params.objectifEmails===250,'paramètres : 150 prospects, e-mails plafonnés 250')
st=await (await call('/dashboard?key=testkey&panel=json')).json()
ok(st.compteurs.objectifProspects===150&&st.journal.length>=8,'monitoring + journal après actions ('+st.journal.length+' entrées)')

// 6. Anti-double-exécution : verrou présent -> bloqué
kv.set('bot-control:lock/collecte',JSON.stringify({action:'collecte',at:new Date().toISOString()}))
msg=await ctrl({op:'collecte'}); ok(/déjà en cours/.test(msg),'double exécution empêchée (verrou)')
kv.set('bot-control:lock/collecte',JSON.stringify({action:'collecte',at:new Date(0).toISOString()}))

// 7. Pause levée explicitement : envoi validé réel (mock) + quota conservé après redémarrage
await call('/prospection?key=testkey',{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify([{entreprise:'Panel Test',ville:'Antananarivo',secteur:'Agence',besoin:'licences',produit:'Design Pro',contact:'hello@example.com',source:'https://example.com'}])})
const pid=[...kv.keys()].find(k=>k.startsWith('prospecting-prospects:p/')).split(':p/')[1]
await call('/prospection?key=testkey',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
  body:form({action:'prospect',id:pid,op:'valider-draft'})})
const sf=new FormData(); sf.set('action','settings'); sf.set('pauseProspectionEmails_present','1')
await call('/dashboard?key=testkey',{method:'POST',body:sf}) // décocher = reprise explicite
ok(settings().control&&settings().control.params.objectifProspects===150,'formulaire Pauses : contrôle/paramètres conservés')
msg=await ctrl({op:'emails'}); await ctrl({op:'power-off'}); await ctrl({op:'power-on'})
st=await (await call('/dashboard?key=testkey&panel=json')).json()
ok(st.compteurs.emails===1,'quota du jour conservé après POWER OFF/ON (pas de reset)')
ok(brevoPayload&&brevoPayload.sender.email.includes('@')&&brevoPayload.to[0].email==='hello@example.com'&&!!brevoPayload.textContent&&!!brevoHeaders['api-key'],'payload Brevo /v3/smtp/email : sender/to/textContent + header api-key')
// remettre la pause (état the maintainer) et vérifier relances préparées sans envoi
const sf2=new FormData(); sf2.set('action','settings'); sf2.set('pauseProspectionEmails_present','1'); sf2.set('pauseProspectionEmails','1')
await call('/dashboard?key=testkey',{method:'POST',body:sf2})
msg=await ctrl({op:'relances'}); ok(brevoCalls===1&&/en pause/.test(msg),'pause remise : relances de nouveau bloquées')

globalThis.fetch=realFetch
console.log('\n'+pass+' ok, '+fail+' échec(s)')
process.exit(fail?1:0)
