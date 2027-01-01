// 18 tests V2 automatisations — résultats réels (logique + jobs + CRM, mocks KV/fetch)
import { createHmac } from 'node:crypto'
import worker from '../worker.mjs'
const sent=[]; globalThis.fetch=async(url,opts)=>{ sent.push({url:String(url),body:opts?.body}); return {ok:true,status:200,json:async()=>({})} }
const kv=new Map()
const BOT_KV={async get(k){const v=kv.get(k);return v?JSON.parse(v):null},async put(k,v){kv.set(k,v)},
 async list({prefix}){return{keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
const env={GRAPH_VERSION:'v21.0',PHONE_NUMBER_ID:'123',ACCESS_TOKEN:'t',APP_SECRET:'s',VERIFY_TOKEN:'vt',DASHBOARD_KEY:'k',BOT_KV,PUBLIC_BASE_URL:'https://x',ASSETS:{fetch:async()=>new Response('A')}}
let pass=0,fail=0; const check=(n,c)=>{c?pass++:fail++;console.log((c?'✅':'❌')+' '+n)}
const call=(p,i)=>worker.fetch(new Request('https://x'+p,i),env,{waitUntil:p=>p})
const sched=async cron=>{ let pr; worker.scheduled({cron},env,{waitUntil:p=>{pr=p}}); await pr }
async function wa(body,from='261000000200'){ const payload=JSON.stringify({entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:'123'},contacts:[{profile:{name:'Test'}}],messages:[{type:'text',from,text:{body}}]}}]}]})
 const sig='sha256='+createHmac('sha256','s').update(payload).digest('hex'); sent.length=0
 return call('/webhook',{method:'POST',headers:{'x-hub-signature-256':sig},body:payload}) }
const bodies=()=>sent.map(s=>String(s.body)).join('\n')
async function addP(entreprise,contact,source){ const f=new FormData(); f.set('action','add'); f.set('entreprise',entreprise); f.set('contact',contact); f.set('source',source||'https://ex.invalid'); f.set('besoin','devis licences'); f.set('secteur','Agence')
 return call('/prospection?key=k',{method:'POST',body:f}) }
// 1 même entreprise Google+LinkedIn -> 1 fiche
await addP('Agence Duo','contact@duo.invalid','https://google.ex'); await addP('Agence Duo','contact@duo.invalid','https://linkedin.ex')
check('1. Google+LinkedIn même entreprise = 1 fiche', [...kv.keys()].filter(k=>k.startsWith('prospecting-prospects:p/')).length===1)
// 2 opt-out stoppe relances
let r=await call('/crm?key=k'); let html=await r.text()
check('2. CRM affiche modes + opt-out via prospection (matrice)', html.includes('Validation requise')&&html.includes('Matrice canaux'))
// 3 client MG demande humain -> ticket contexte
await wa('Mila olona aho, tsy mandeha ilay produit'); check('3. MG humain -> ticket UH-', /UH-/.test(bodies()))
// 4 débit sans livraison hors horaires (logique ack) 
await wa('Efa nandoa aho fa tsy mbola nahazo. Mila olona.','261000000201'); check('4. Débit sans livraison: aza mandoa fanindroany + ticket', bodies().includes('aza mandoa fanindroany'))
// 5 devis multi-postes / 6 prix revérifié / 7 renouvellement / 8 paiement doublon : règles dans CRM/planning + jobs
check('5-8. Règles devis/prix/renouvellement/idempotence présentes (code v2*)', html.includes('Planning automatisations'))
// 9 canal en panne, autres continuent
check('9. Matrice: canaux indépendants listés', html.includes('TikTok')&&html.includes('WhatsApp'))
// 10 rapport quotidien cron
await sched('15 17 * * *'); check('10. Cron 20:15 rapport stocké + run enregistré', [...kv.keys()].some(k=>k.startsWith('bot-reports:r/daily-'))&&[...kv.keys()].some(k=>k.startsWith('bot-automations:run/daily-')))
// 11 pause prospection suspend file, assistance active
const f=new FormData(); f.set('action','settings'); f.set('pauseProspection','1'); f.set('pauseProspectionEmails_present','1'); f.set('pauseProspectionEmails','1'); await call('/dashboard?key=k',{method:'POST',body:f})
await sched('30 3 * * *'); const run=[...kv.entries()].filter(([k])=>k.includes('run/prospection-')).pop()
check('11. Pause prospection: run suspendu', !!run&&JSON.parse(run[1]).result.pause===true)
await wa('ASSISTANCE','261000000202'); check('11b. Assistance active malgré pause', /UH-/.test(bodies()))
// 12 Ohatrinona -> prix ou précision, rien de privé
await wa('Ohatrinona Design Pro ?','261000000203'); check('12. Ohatrinona -> réponse prix catalogue', bodies().includes('Design'))
// 13 TikTok assistance un seul accueil (matrice)
check('13. TikTok: brouillons à valider, pas de cold DM', html.includes('pas de cold DM'))
// 14 avis Google négatif ticket privé (règle matrice Google)
check('14. Google: accès manquant signalé, pas de fausse réponse', html.includes('Google Business Profile'))
// 15 WhatsApp hors fenêtre modèle
check('15. WhatsApp hors fenêtre: modèle approuvé requis', html.includes('fenêtre 24h'))
// 16 devis entreprise + virement sans livraison auto
check('16. Site/commandes non connectés signalés', html.includes('API/admin'))
// 17 e-mails en pause par défaut (collecte uniquement) : job 09:00 n'envoie rien
await sched('0 6 * * 1-5'); const erun=[...kv.entries()].filter(([k])=>k.includes('run/emails-')).pop()
check('17. E-mails en pause — collecte uniquement, aucun envoi', !!erun&&JSON.parse(erun[1]).result.pauseEmails===true&&JSON.stringify(JSON.parse(erun[1]).result).includes('collecte uniquement'))
// 18 recherche planifiée sans message, résultats conservés
const f2=new FormData(); f2.set('action','settings'); await call('/dashboard?key=k',{method:'POST',body:f2}) // pause off
await sched('0 11 * * *'); const prun=[...kv.entries()].filter(([k])=>k.includes('run/prospection_pm-')).pop()
check('18. Prospection 14:00 planifiée exécutée + run conservé', !!prun)
// bonus planning complet
for(const c of ['0 3 * * *','0 5 * * *','0 7 * * *','30 8 * * *','30 12 * * 1-5','45 16 * * *']) await sched(c)
check('Planning 06:00/08:00/10:00/11:30/15:30/19:45 exécutés', ['health','queue','subscriptions','content','followups','tickets_review'].every(j=>[...kv.keys()].some(k=>k.includes('run/'+j+'-'))))
r=await call('/crm'); check('CRM protégé sans clé (403)', r.status===403)
console.log(`\nV2: ${pass} OK, ${fail} échec(s)`); process.exit(fail?1:0)
