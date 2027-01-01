// Exa (gratuit sans carte) : mock fetch, aucun appel réel, aucun e-mail.
import worker from '../worker.mjs'
let pass=0,fail=0; const ok=(c,n)=>{c?pass++:fail++;console.log((c?'✅':'❌')+' '+n)}
const kv=new Map(); const BOT_KV={async get(k){return kv.has(k)?JSON.parse(kv.get(k)):null},async put(k,v){kv.set(k,v)},async list({prefix}){return{keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}}}
const env={BOT_KV,DASHBOARD_KEY:'testkey',EXA_API_KEY:'test-exa',ASSETS:{fetch:async()=>new Response('asset')}}
let exaCalls=0,brevoCalls=0
globalThis.fetch=async(url,opts={})=>{ const u=String(url)
  if(u.includes('api.brevo.com')){brevoCalls++;return new Response('{}',{status:200})}
  if(u.includes('api.exa.ai')){exaCalls++
    ok(opts.headers['x-api-key']==='test-exa','Exa: clé en x-api-key')
    const body=JSON.parse(opts.body); ok(body.type==='lite'&&body.contents.highlights===true,'Exa: lite + highlights')
    return new Response(JSON.stringify({results:[
      {title:'Agence Test | Antananarivo',url:'https://agence-test.invalid/contact',highlights:['Contact : hello@agence-test.invalid — +261 34 00 000 00']},
      {title:'Studio Recrutement',url:'https://studio.invalid/jobs',highlights:['candidature : job@studio.invalid']}]}),{status:200,headers:{'content-type':'application/json'}})}
  throw new Error('fetch inattendu '+u) }
let waited; await worker.scheduled({cron:'30 3 * * *'},env,{waitUntil(p){waited=p}}); await waited
const run=JSON.parse(kv.get([...kv.keys()].find(k=>k.startsWith('prospecting-runs:'))))
ok(run.mode==='recherche_api'&&exaCalls>=1,'run collecte via Exa ('+exaCalls+' requêtes)')
const prospects=[...kv.entries()].filter(([k])=>k.startsWith('prospecting-prospects:p/')).map(([,v])=>JSON.parse(v))
const agence=prospects.find(p=>p.entreprise==='Agence Test')
ok(!!agence&&agence.contact==='hello@agence-test.invalid'&&/34 00 000 00/.test(agence.telephone),'e-mail + téléphone publiés extraits des highlights')
ok(!prospects.some(p=>/job@/.test(p.contact||'')),'adresse candidature écartée')
ok(brevoCalls===0,'aucun e-mail envoyé (collecte uniquement)')
console.log(`\nExa : ${pass} pass, ${fail} fail`); process.exit(fail?1:0)
