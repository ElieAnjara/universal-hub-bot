import worker from '../worker.mjs'
let pass=0,fail=0; const ok=(c,n)=>{c?pass++:fail++;console.log((c?'✅':'❌')+' '+n)}
const kv=new Map(); const BOT_KV={async get(k){return kv.has(k)?JSON.parse(kv.get(k)):null},async put(k,v){kv.set(k,v)},async list({prefix}){return{keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
const env={BOT_KV,DASHBOARD_KEY:'testkey',PUBLIC_BASE_URL:'https://x.workers.dev',ASSETS:{fetch:async()=>new Response('asset')}}
const call=(p,o={})=>worker.fetch(new Request('https://x.workers.dev'+p,o),env,{waitUntil(){}})
const seed=[{entreprise:'Agence G',ville:'Antananarivo',secteur:'Agence de communication',besoin:'design',produit:'Design',contact:'a@agenceg.invalid',source:'https://www.google.com/maps/place/agenceg'},
{entreprise:'Studio LI',ville:'Antananarivo',secteur:'Studio photo',besoin:'video',contact:'b@studioli.invalid',source:'https://www.linkedin.com/company/studioli'}]
let r=await (await call('/prospection?key=testkey',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(seed)})).json()
ok(r.ajoutes===2,'2 prospects importés (aucun fabriqué)')
let html=await (await call('/prospection?key=testkey')).text()
ok(html.includes('Objectifs 83 prospects / 250 e-mails')&&html.includes('/ 83')&&html.includes('/ 250')&&html.includes('2 500 recherches/mois'),'dashboard objectifs 83/250 (Exa 2500/mois)')
ok(html.includes('Google')&&html.includes('28')&&html.includes('LinkedIn')&&html.includes('22')&&html.includes('Facebook')&&html.includes('17')&&html.includes('Instagram')&&html.includes('TikTok'),'répartition plateformes 28/22/17/8/8 = 83')
ok(html.includes('7 derniers jours')&&html.includes('30 derniers jours'),'progression hebdo/mensuelle')
ok(html.includes('Écarts expliqués')&&html.includes('BRAVE_SEARCH_API_KEY'),'écart expliqué sans API recherche')
html=await (await call('/crm?key=testkey')).text()
ok(html.includes('Objectifs 83')&&html.includes('Graphique'),'CRM graphiques par plateforme')
// rapport quotidien 20:15 via job manuel CRM
await call('/crm?key=testkey',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'run',job:'daily'}).toString()})
const rep=[...kv.entries()].find(([k])=>k.startsWith('bot-reports:r/daily-'))
ok(!!rep,'rapport quotidien stocké')
const text=JSON.parse(rep[1]).text
ok(text.includes('Prospects qualifiés')&&text.includes('/ 83')&&text.includes('E-mails envoyés')&&text.includes('/ 250')&&text.includes('2 500 recherches/mois'),'rapport métriques 83/250')
ok(text.includes('Taux de conversion')&&text.includes('Recommandations demain')&&text.includes('aucun chiffre inventé'),'rapport conversion + recommandations + honnêteté CA')
console.log(`\nObjectifs : ${pass} pass, ${fail} fail`); process.exit(fail?1:0)
