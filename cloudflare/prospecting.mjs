// 🎯 Universal Hub Bot — Prospecting (bot MITOKANA, tsy ilay bot WhatsApp mpivarotra)
// Prospection compliant ihany : sources professionnelles publiques / autorisées,
// qualification + dédoublonnage + brouillons e-mail à valider avant tout envoi.
// Interdit : scraping Facebook tiers, commentaires automatisés, cold DM, listes achetées,
// adresses devinées, adresses de candidature utilisées pour démarcher.
// Stockage KV séparé : prospecting-prospects p/<id>, prospecting-runs r/<date>,
// prospecting-optout o/<clé>. Pause : bot-settings.pauseProspection (dashboard principal).
// E-MAILS EN PAUSE — COLLECTE UNIQUEMENT (réglage par défaut :
// « Aza mbola mandefa e-mail aloha, collect ihany atao ») : la collecte/qualification
// continue, aucun e-mail de prospection n'est envoyé tant que
// bot-settings.pauseProspectionEmails n'est pas explicitement false
// (case « Pause e-mails prospection » du dashboard principal, décocher pour reprendre).
const PROSP_SECTORS=[
 {secteur:'Agence de communication / design',produit:'Design Pro, Office Suite, IA (AI Assistant)',queries:['agence de communication Antananarivo contact','agence digitale Madagascar entreprise contact email','mitady abonnement Design agence Madagascar']},
 {secteur:'Studio photo / vidéo',produit:'Video Editor Pro, Cloud Storage, stockage cloud',queries:['studio photo vidéo Antananarivo entreprise contact','production audiovisuelle Madagascar contact professionnel']},
 {secteur:'École / centre de formation',produit:'Office Suite, Google Workspace, IA éducation',queries:['centre de formation informatique Antananarivo contact','école privée Madagascar contact administration','mila licence Office école Madagascar']},
 {secteur:'PME / bureau',produit:'Office Suite, Office, antivirus, VPN',queries:['PME Antananarivo entreprise contact email','demande de devis logiciels Madagascar','renouvellement licences entreprise Madagascar']},
 {secteur:'Imprimerie / PAO',produit:'Design Pro, Office Suite, Office Suite',queries:['imprimerie Antananarivo Madagascar contact','impression grand format Madagascar entreprise contact']},
 {secteur:'Centre d\'appels / IT',produit:'Office Suite, IA, VPN, outils collaboratifs',queries:['centre d\'appels Antananarivo recrutement entreprise contact','société informatique Madagascar contact professionnel']},
 {secteur:'Hôtel / tourisme',produit:'Office Suite, Design Pro, IA contenu',queries:['hôtel Antananarivo Madagascar contact réservation entreprise','agence de voyage Madagascar contact professionnel']},
]
function prospPlan(date=new Date()){
  const doy=Math.floor((date-Date.UTC(date.getUTCFullYear(),0,0))/864e5)
  const today=PROSP_SECTORS[doy%PROSP_SECTORS.length]
  const veille=PROSP_SECTORS[(doy+3)%PROSP_SECTORS.length]
  return {date:date.toISOString().slice(0,10),secteur:today.secteur,produit:today.produit,
    queries:today.queries.concat(['appel d\'offres abonnements logiciels Madagascar','mitady ChatGPT entreprise Madagascar']),
    veille:veille.secteur,objectif:'83 prospects qualifiés/jour (budget Exa ~2 500 recherches/mois ÷ 30 ; Google/sites 28, LinkedIn 22, Facebook 17, Instagram 8, TikTok 8) + 250 e-mails/jour relances incluses — objectifs, jamais de prospects fabriqués : si les sources autorisées sont insuffisantes, l\'écart et la raison sont affichés'}
}
function prospEmail(p){ const m=String(p.contact||'').match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/); return m?m[0].toLowerCase():'' }
const PROSP_CANAUX={'Google':'🔎 Google','LinkedIn':'💼 LinkedIn','Facebook':'📘 Facebook','Instagram':'📸 Instagram','TikTok':'🎵 TikTok','Site web':'🌐 Site web entreprise','Annuaire':'📒 Annuaire','Appel d\'offres':'📋 Appel d\'offres','Recherche web':'🔎 Recherche web','Import':'📥 Import','Manuel':'✍️ Manuel','Autre':'📌 Autre'}

// --- Objectifs commerciaux (valeur par défaut configurable : 83/jour = budget Exa ~2 500 recherches/mois ÷ 30) ---
const PROSP_OBJECTIFS={prospectsJour:83,emailsJour:250,parPlateforme:{'Google':28,'LinkedIn':22,'Facebook':17,'Instagram':8,'TikTok':8},
 acces:{'Google':'recherche API (EXA_API_KEY gratuit sans carte, ou BRAVE_SEARCH_API_KEY) ou import vérifié','LinkedIn':'accès officiel requis — aucun scraping','Facebook':'Page connectée/App Review requis — aucun scraping tiers','Instagram':'compte pro + App Review requis','TikTok':'compte pro officiel requis — pas de cold DM'}}
function prospPlateforme(p){ return ['Google','LinkedIn','Facebook','Instagram','TikTok'].includes(p.canal)?p.canal:(p.canal==='Site web'||p.canal==='Recherche web'||p.canal==='Annuaire')?'Google':'Autre' }
function prospQualifie(p){ return (p.score||0)>=40 && !!prospEmail(p) && p.status!=='optout' }
function prospEmails(p){ if((p.emailLog||[]).length) return p.emailLog; return (p.history||[]).filter(h=>/e-mail envoyé/.test(h.event)).map(h=>({t:h.t,type:'premier'})) } // emailLog prioritaire : pas de double comptage quota
function prospMetrics(prospects,days=1,now=new Date()){
  const since=new Date(now-days*864e5).toISOString(), today=eatNow().toISOString().slice(0,10)
  const inP=d=>d&&String(d)>=since
  const nouveaux=prospects.filter(p=>inP(p.created)), qualifies=nouveaux.filter(prospQualifie)
  const parPlateforme={}; for(const k of Object.keys(PROSP_OBJECTIFS.parPlateforme)) parPlateforme[k]={objectif:PROSP_OBJECTIFS.parPlateforme[k]*days,nouveaux:0,qualifies:0}
  for(const p of nouveaux){const k=prospPlateforme(p); if(parPlateforme[k])parPlateforme[k].nouveaux++}
  for(const p of qualifies){const k=prospPlateforme(p); if(parPlateforme[k])parPlateforme[k].qualifies++}
  let premiers=0,relances=0; for(const p of prospects) for(const e of prospEmails(p)) if(inP(e.t)){ if(e.type==='relance')relances++; else premiers++ }
  const reponses=prospects.filter(p=>p.status==='repondu'&&inP(p.updated)).length
  const chauds=prospects.filter(p=>prospQualifie(p)&&((p.score||0)>=65||p.status==='repondu')).length
  const clients=prospects.filter(p=>p.status==='client'&&inP(p.updated)).length
  const objP=PROSP_OBJECTIFS.prospectsJour*days, objE=PROSP_OBJECTIFS.emailsJour*days
  const parSecteur={}; for(const p of prospects){const k=p.secteur||'Non précisé'; parSecteur[k]=parSecteur[k]||{total:0,reponses:0,clients:0}; parSecteur[k].total++; if(p.status==='repondu')parSecteur[k].reponses++; if(p.status==='client')parSecteur[k].clients++}
  const topSecteurs=Object.entries(parSecteur).sort((a,b)=>(b[1].clients*3+b[1].reponses)-(a[1].clients*3+a[1].reponses)).slice(0,3)
  return {days,depuis:since.slice(0,10),nouveaux:nouveaux.length,qualifies:qualifies.length,objectifProspects:objP,
    pctProspects:objP?Math.round(qualifies.length/objP*1000)/10:0,parPlateforme,
    emails:premiers+relances,premiers,relances,objectifEmails:objE,pctEmails:objE?Math.round((premiers+relances)/objE*1000)/10:0,
    reponses,chauds,clients,conversion:qualifies.length?Math.round(clients/qualifies.length*1000)/10:0,topSecteurs,
    ecartProspects:Math.max(0,objP-qualifies.length),ecartEmails:Math.max(0,objE-premiers-relances)}
}
function prospEmailsPaused(settings){ return !settings||settings.pauseProspectionEmails!==false }
function prospGapReasons(settings){
  const r=[]
  if(prospEmailsPaused(settings)) r.push('E-mails prospection : EN PAUSE — collecte uniquement (réglage par défaut), aucun envoi tant que la pause n\'est pas levée au dashboard')
  if(!(env.EXA_API_KEY||env.BRAVE_SEARCH_API_KEY)) r.push('Google/sites (28/j, budget Exa ~2 500 recherches/mois) : aucune API de recherche configurée dans le Worker (EXA_API_KEY gratuit sans carte, ou BRAVE_SEARCH_API_KEY) — collecte via connecteur Muse ou pistes importées/saisies uniquement')
  r.push('LinkedIn (22/j), Facebook (17/j), Instagram (8/j), TikTok (8/j) : accès officiels/App Review non connectés — scraping et cold DM interdits, aucun prospect fabriqué')
  if(!(env.BREVO_API_KEY&&env.PROSP_EMAIL_FROM)) r.push('E-mails (250/j) : expéditeur non configuré (BREVO_API_KEY + PROSP_EMAIL_FROM, ex. you@example.com) — brouillons en validation, aucun envoi')
  else if(!prospEmailsPaused(settings)) r.push('E-mails : envoi uniquement après validation des brouillons, plafond 250/jour appliqué')
  return r
}
function prospDraftRelance(p,n,lang){
  const info=n===1?'Information utile : activation rapide et paiement en Ariary (MVola, Orange Money, Airtel Money), support 7j/7 08h-20h en malagasy et français.'
    :'Dernière relance : je peux vous préparer un devis précis dès que je connais les outils, postes et durée — sans engagement.'
  return (lang==='mg'?'Salama tompoko,\n\nMiverina kely momba ny licences ho an\'ny '+p.entreprise+'. ':'Bonjour,\n\nJe reviens vers vous au sujet des licences pour '+p.entreprise+'. ')+info+'\nCatalogue : https://example.com\n\nYour Shop\nRépondez « stop » / « ajanony » pour ne plus recevoir de propositions.'
}
async function buildObjectivesReport(){
  const prospects=await prospAll(); const tickets=await kvListAll(getStore('bot-tickets'),'t/')
  const settings=await getSettings().catch(()=>({}))
  const m=prospMetrics(prospects,1), today=eatNow().toISOString().slice(0,10)
  const open=tickets.filter(t=>['nouveau','en_cours','en_attente_client'].includes(t.status))
  const devis=prospects.filter(p=>/devis/i.test(p.status+' '+(p.history||[]).map(h=>h.event).join(' '))).length
  const lines=['Your Shop | Rapport quotidien | '+today,'Objectifs : 83 prospects qualifiés/jour (budget Exa ~2 500 recherches/mois) • 250 e-mails/jour (relances incluses)','',
   'Nouveaux prospects détectés : '+m.nouveaux,'Prospects qualifiés : '+m.qualifies+' / 83 ('+m.pctProspects+'%)',
   ...Object.entries(m.parPlateforme).map(([k,v])=>'  - '+k+' : '+v.qualifies+' qualifiés / '+v.objectif+' ('+v.nouveaux+' détectés)'),
   'E-mails envoyés : '+m.emails+' / 250 ('+m.pctEmails+'%) — premiers contacts '+m.premiers+', relances '+m.relances,
   'Réponses reçues : '+m.reponses,'Prospects chauds : '+m.chauds,'Devis envoyés : '+devis,
   'Ventes réalisées : '+m.clients+' (prospection) — commandes site non connectées','Chiffre d\'affaires confirmé : non disponible (API site non connectée, aucun chiffre inventé)',
   'Paiements en attente : non disponible (API site non connectée)',
   'Clients nécessitant une intervention humaine : '+open.length+' tickets ouverts ('+open.filter(t=>t.urgence==='haute').length+' urgents)',
   'Taux de conversion (clients/qualifiés du jour) : '+m.conversion+'%','',
   'Problèmes / écarts aux objectifs :',...prospGapReasons(settings).map(x=>'  - '+x),'',
   'Amélioration continue — secteurs les plus prometteurs : '+(m.topSecteurs.length?m.topSecteurs.map(([k,v])=>k+' ('+v.total+' prospects, '+v.reponses+' réponses, '+v.clients+' clients)').join(' ; '):'données insuffisantes'),
   'Recommandations demain : connecter les accès officiels ci-dessus, valider les brouillons en attente, prioriser les secteurs qui répondent, garder J0/J+3/J+7 et stop immédiat si réponse/opt-out.']
  return lines.join('\n')
}
function prospHost(u){ try{return new URL(u).hostname.replace(/^www\./,'')}catch{return ''} }
// Avy aiza ilay prospect ? Canal explicite > domaine de la source > mode de création.
function prospCanal(p){
  if(p.canal&&PROSP_CANAUX[p.canal]) return {canal:p.canal,detail:p.canalDetail||prospHost(p.source)||''}
  const h=prospHost(p.source)
  if(/(^|\.)linkedin\.com$/.test(h)) return {canal:'LinkedIn',detail:h}
  if(/(^|\.)(facebook\.com|fb\.com|fb\.watch)$/.test(h)) return {canal:'Facebook',detail:h}
  if(/(^|\.)instagram\.com$/.test(h)) return {canal:'Instagram',detail:h}
  if(/(^|\.)tiktok\.com$/.test(h)) return {canal:'TikTok',detail:h}
  if(/(^|\.)google\./.test(h)||h==='maps.app.goo.gl'||h==='goo.gl') return {canal:'Google',detail:h}
  if(/pagesjaunes|annuaire|kompass|europages|madagascar.*directory/i.test(h)) return {canal:'Annuaire',detail:h}
  if(p.origin==='recherche') return {canal:'Recherche web',detail:h||'Brave Search'}
  if(h) return {canal:'Site web',detail:h}
  if(p.origin==='import') return {canal:'Import',detail:'lot importé'}
  return {canal:'Manuel',detail:'saisie manuelle'}
}
function prospEnrich(p){ const c=prospCanal(p); return {...p,canal:c.canal,canalDetail:c.detail,canalLabel:PROSP_CANAUX[c.canal]||c.canal} }
function prospKey(p){ const e=prospEmail(p); return norm(p.entreprise)+'|'+(e?e.split('@')[1]:norm(p.ville||'')) }
function prospScore(p){
  let s=0; const raisons=[]
  if(p.besoinExplicite){s+=40;raisons.push('besoin explicite daté')}
  else if(p.besoin){s+=18;raisons.push('besoin probable à confirmer')}
  if(/agence|studio|école|ecole|formation|imprim|centre d|pme|hôtel|hotel|informatique/i.test(p.secteur||'')){s+=20;raisons.push('secteur cible')}
  const e=prospEmail(p)
  if(e&&!/@(gmail|yahoo|hotmail|outlook)\./.test(e)){s+=15;raisons.push('e-mail pro publié (domaine entreprise)')}
  else if(e){s+=8;raisons.push('e-mail publié')}
  if(p.source&&/^https?:\/\//.test(p.source)){s+=10;raisons.push('source publique vérifiable')}
  if(/antananarivo|madagascar|toamasina|mahajanga|antsirabe|fianarantsoa|toliara|antsiranana/i.test((p.ville||'')+' '+(p.entreprise||''))){s+=10;raisons.push('Madagascar')}
  if(p.telephone){s+=5;raisons.push('téléphone pro publié')}
  return {score:Math.min(100,s),raisons,priorite:s>=65?'haute':s>=40?'moyenne':'veille'}
}
function prospDraft(p,lang){
  const besoin=p.besoin||('vos outils logiciels ('+(p.produit||'licences')+')')
  if(lang==='mg') return 'Objet — Licences logiciels ho an\'ny ekipan\'ny '+p.entreprise+' ?\n\nSalama tompoko,\n\nManoratra amin\'ny anaran\'ny Your Shop aho momba ny '+besoin+'. Efa voaomana ve ny licences ilain\'ny ekipanareo ? Raha lazainao ny outils, ny isan\'ny postes ary ny faharetana tianao, dia afaka manolotra devis mifanaraka amin\'izany izahay (fandoavana amin\'ny Ariary : MVola, Orange Money, Airtel Money).\n\nCatalogue : https://example.com\n\nMisaotra tompoko,\nYour Shop — Universal Hub Prospecting Bot\nRaha tsy te handray tolotra avy aminay intsony ianao, valio fotsiny hoe « ajanony ».'
  return 'Objet — Licences logiciels pour l\'équipe de '+p.entreprise+' ?\n\nBonjour,\n\nJe vous contacte au nom d\'Your Shop au sujet de '+besoin+'. Avez-vous déjà prévu les licences nécessaires pour votre équipe ? Si vous me précisez les outils, le nombre de postes et la durée souhaitée, je pourrai vous proposer un devis adapté (paiement en Ariary : MVola, Orange Money, Airtel Money).\n\nCatalogue : https://example.com\n\nBien cordialement,\nYour Shop — Universal Hub Prospecting Bot\nSi vous préférez ne plus recevoir de propositions de notre part, répondez simplement « stop ».'
}
async function prospAll(){ // index explicite (KV list = cohérence éventuelle) + fallback list, fusion dédoublonnée
  const store=getStore('prospecting-prospects'); const byId={}
  for(const p of await kvListAll(store,'p/')) byId[p.id]=p
  const idx=await store.get('index',{type:'json'}).catch(()=>null)
  for(const id of (idx?.ids||[])){ if(!byId[id]){ const p=await store.get('p/'+id,{type:'json'}).catch(()=>null); if(p)byId[id]=p } }
  return Object.values(byId).map(prospEnrich).sort((a,b)=>(b.score||0)-(a.score||0)||String(b.created).localeCompare(String(a.created))) }
async function prospAdd(input,origin){
  const entreprise=String(input.entreprise||'').trim(); if(!entreprise) return {ok:false,raison:'entreprise manquante'}
  const contact=String(input.contact||'').trim()
  if(/^(job|jobs|recrutement|candidature|rh|hr|careers?)[.@]/i.test(contact)) return {ok:false,raison:'adresse de candidature écartée (règle cahier des charges)'}
  const p={entreprise,ville:String(input.ville||''),secteur:String(input.secteur||''),besoin:String(input.besoin||''),
    besoinExplicite:!!input.besoinExplicite,produit:String(input.produit||''),contact,telephone:String(input.telephone||''),
    source:String(input.source||''),site:String(input.site||input.source||''),interet:String(input.interet||''),canal:String(input.canal||''),canalDetail:String(input.canalDetail||''),lang:input.lang==='mg'?'mg':'fr'}
  const key=prospKey(p)
  const optouts=await kvListAll(getStore('prospecting-optout'),'o/')
  if(optouts.some(o=>o.key===key||(prospEmail(p)&&o.email===prospEmail(p)))) return {ok:false,raison:'opt-out enregistré — contact interdit'}
  const all=await prospAll()
  const dup=all.find(x=>x.key===key||(prospEmail(p)&&prospEmail(x)===prospEmail(p)))
  if(dup) return {ok:false,raison:'doublon de '+dup.id+' ('+dup.entreprise+')',dup:dup.id}
  const cc=prospCanal({...p,origin}); p.canal=cc.canal; p.canalDetail=cc.detail
  const q=prospScore(p); const now=new Date().toISOString()
  const rec={id:'PR-'+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,5).toUpperCase(),key,...p,
    score:q.score,raisons:q.raisons,priorite:q.priorite,status:origin==='recherche'?'a_verifier':'nouveau',
    draft:prospDraft(p,p.lang),draftStatus:'a_valider',relances:0,nextAction:'',created:now,updated:now,origin:origin||'manuel',history:[{t:now,event:'créé ('+(origin||'manuel')+') via '+cc.canal+(cc.detail?' / '+cc.detail:'')+' score '+q.score}]}
  const store=getStore('prospecting-prospects'); await store.setJSON('p/'+rec.id,rec)
  const idx=await store.get('index',{type:'json'}).catch(()=>null); const ids=new Set(idx?.ids||[]); ids.add(rec.id)
  await store.setJSON('index',{ids:[...ids].slice(-500)})
  return {ok:true,prospect:rec}
}
function prospSearchConfigured(){ return !!(env.EXA_API_KEY||env.BRAVE_SEARCH_API_KEY) }
function prospExtractContact(text){
  const t=String(text||'')
  const emails=[...t.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].map(m=>m[0].toLowerCase())
    .filter(e=>!/^(job|jobs|recrutement|candidature|rh|hr|careers?)[.@]/.test(e)&&!/\.(png|jpe?g|gif|webp|svg)$/.test(e)&&!/example\.|sentry|wixpress/.test(e))
  const tel=(t.match(/(?:\+261|0)\s?[23]\d[\s.-]?\d{2}[\s.-]?\d{3}[\s.-]?\d{2}/)||[])[0]||''
  return {contact:emails[0]||'',telephone:tel.replace(/\s+/g,' ').trim()}
}
async function prospSearchExa(query){
  // Exa : palier gratuit mensuel sans carte (vérifié 22/12/2026), type lite.
  // highlights inclus -> extraction e-mail/téléphone publiés sur la page source,
  // jamais devinés. Candidats à vérifier, jamais contactés auto (pause e-mails).
  const r=await fetch('https://api.exa.ai/search',{method:'POST',
    headers:{'x-api-key':env.EXA_API_KEY,'content-type':'application/json',Accept:'application/json'},
    body:JSON.stringify({query,type:'lite',numResults:10,contents:{highlights:true}}),
    signal:AbortSignal.timeout(15000)})
  if(!r.ok) throw new Error('Exa '+r.status)
  const d=await r.json(); return (d.results||[]).map(x=>{
    const c=prospExtractContact([x.title,...(x.highlights||[]),x.text||''].join(' '))
    return {entreprise:String(x.title||'').split(/[|–-]/)[0].trim().slice(0,80),
      source:x.url,canal:'Recherche web',canalDetail:prospHost(x.url),besoin:'',secteur:'',ville:'Madagascar',...c}})
}
async function prospSearchWeb(query){ return env.EXA_API_KEY?prospSearchExa(query):prospSearchBrave(query) }
async function prospSearchBrave(query){
  // Recherche web officielle via API (secret BRAVE_SEARCH_API_KEY) — résultats = candidats à vérifier, jamais contactés auto.
  const r=await fetch('https://api.search.brave.com/res/v1/web/search?count=10&country=MG&q='+encodeURIComponent(query),
    {headers:{'X-Subscription-Token':env.BRAVE_SEARCH_API_KEY,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
  if(!r.ok) throw new Error('Brave '+r.status)
  const d=await r.json(); return (d.web?.results||[]).map(x=>({entreprise:String(x.title||'').split(/[|–-]/)[0].trim().slice(0,80),
    source:x.url,canal:'Recherche web',canalDetail:prospHost(x.url),besoin:'',secteur:'',ville:'Madagascar'}))
}
async function dailyProspectionRun(trigger){
  const plan=prospPlan(eatNow()); const settings=await getSettings(); const now=new Date().toISOString()
  const run={id:'run-'+plan.date,date:plan.date,trigger:trigger||'cron',plan,ajoutes:0,doublons:0,ecartes:0,mode:'',relancesDues:[],at:now}
  const prospects=await prospAll()
  run.relancesDues=prospects.filter(p=>p.nextAction&&p.nextAction<=plan.date&&['contacte','relance'].includes(p.status)&&(p.relances||0)<2)
    .map(p=>({id:p.id,entreprise:p.entreprise,relances:p.relances||0,nextAction:p.nextAction}))
  if(settings.pauseProspection||ctrlPower(settings)!=='on'||ctrlOf(settings).modules.collecte===false){ run.mode='pause'; }
  else if(prospSearchConfigured()){
    run.mode='recherche_api'
    for(const q of plan.queries.slice(0,4)){
      try{ for(const c of await prospSearchWeb(q)){ c.secteur=plan.secteur; c.produit=plan.produit
        const r=await prospAdd(c,'recherche'); if(r.ok)run.ajoutes++; else if(/doublon/.test(r.raison))run.doublons++; else run.ecartes++ } }
      catch(e){ run.erreur=String(e.message||e) }
    }
  } else run.mode='plan_a_executer_sans_api_recherche'
  run.emailsPause=prospEmailsPaused(settings)
  run.total=(await prospAll()).length; run.objectifs=prospMetrics(await prospAll(),1)
  run.resume='🎯 Prospecting Bot | '+plan.date+'\nSecteur du jour : '+plan.secteur+' ('+plan.produit+')\nRequêtes : '+plan.queries.join(' ; ')
    +'\nMode : '+run.mode+' | ajoutés : '+run.ajoutes+' | doublons : '+run.doublons+' | écartés : '+run.ecartes+' | total prospects : '+run.total
    +'\nRelances dues (max 2, J+3/J+7) : '+(run.relancesDues.length?run.relancesDues.map(x=>x.entreprise).join(', '):'aucune')
    +(run.emailsPause?'\n⏸️ E-mails prospection EN PAUSE — collecte uniquement, aucun envoi.':'')
    +'\nObjectifs : qualifiés '+run.objectifs.qualifies+'/83 ('+run.objectifs.pctProspects+'%) • e-mails '+run.objectifs.emails+'/250 — écart expliqué, aucun prospect fabriqué : '+prospGapReasons(settings).join(' | ')
    +(run.mode==='plan_a_executer_sans_api_recherche'?'\n⚠️ Aucune API de recherche configurée (secret BRAVE_SEARCH_API_KEY) : le plan est prêt, les pistes se saisissent/importent au dashboard /prospection — aucun envoi automatique.':'')
  run.alertStatus=await sendAlert('[Your Shop] Prospecting Bot — run '+plan.date,run.resume,{run:run.id})
  await getStore('prospecting-runs').setJSON('r/'+run.id,run)
  return run
}
async function handleProspection(req){
  const KEY=env.DASHBOARD_KEY||''; const url=new URL(req.url)
  if(url.pathname==='/prospection/manifest.webmanifest'){
    if(!KEY||url.searchParams.get('key')!==KEY) return new Response('Accès refusé',{status:403})
    const man={name:'Universal Hub Bot — Prospecting',short_name:'Prospecting',description:'Bot prospection Your Shop : prospects, sources, brouillons à valider.',
      id:'/prospection',start_url:'/prospection?key='+encodeURIComponent(KEY),scope:'/prospection',display:'standalone',orientation:'portrait',
      background_color:'#5b2a0b',theme_color:'#5b2a0b',lang:'fr',
      icons:[{src:'/prospecting-icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
             {src:'/prospecting-icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
             {src:'/prospecting-icon-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]}
    return new Response(JSON.stringify(man),{headers:{'content-type':'application/manifest+json; charset=utf-8'}})
  }
  if(!KEY||url.searchParams.get('key')!==KEY) return new Response('Accès refusé — ouvrez votre lien privé.',{status:403,headers:{'content-type':'text/plain; charset=utf-8'}})
  const key=encodeURIComponent(KEY); const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
  if(req.method==='POST'){
    const ct=req.headers.get('content-type')||''
    if(ct.includes('application/json')){ // import en lot (pistes vérifiées depuis sources publiques)
      const body=await req.json().catch(()=>({})); const items=Array.isArray(body)?body:(body.prospects||[])
      const out=[]; for(const it of items.slice(0,50)) out.push(await prospAdd(it,'import'))
      return new Response(JSON.stringify({ajoutes:out.filter(x=>x.ok).length,resultats:out.map(x=>x.ok?{ok:true,id:x.prospect.id,entreprise:x.prospect.entreprise,score:x.prospect.score}:{ok:false,raison:x.raison})}),
        {headers:{'content-type':'application/json'}})
    }
    const f=await req.formData(); const action=f.get('action')
    if(action==='add') await prospAdd({entreprise:f.get('entreprise'),ville:f.get('ville'),secteur:f.get('secteur'),besoin:f.get('besoin'),
      besoinExplicite:f.get('besoinExplicite')==='1',produit:f.get('produit'),contact:f.get('contact'),telephone:f.get('telephone'),
      source:f.get('source'),canal:f.get('canal'),lang:f.get('lang')},'manuel')
    if(action==='run') await dailyProspectionRun('manuel')
    if(action==='prospect'){
      const store=getStore('prospecting-prospects'); const p=await store.get('p/'+f.get('id'),{type:'json'}).catch(()=>null)
      if(p){ const op=f.get('op'); const now=new Date().toISOString(); const plus=j=>new Date(Date.now()+j*864e5).toISOString().slice(0,10)
        if(op==='valider-draft'){p.draftStatus='valide';p.status=p.status==='a_verifier'?'nouveau':p.status}
        if(op==='rejeter-draft')p.draftStatus='rejete'
        if(op==='envoyer'){ // envoi réel uniquement si pause levée + draft validé + expéditeur configuré ; sinon rien n'est envoyé
          if(prospEmailsPaused(await getSettings().catch(()=>({}))))p.history.push({t:now,event:'envoi en pause — collecte uniquement (réglage par défaut), aucun e-mail envoyé'})
          else if(p.draftStatus!=='valide')p.history.push({t:now,event:'envoi refusé : brouillon non validé'})
          else if(!(env.BREVO_API_KEY&&env.PROSP_EMAIL_FROM&&prospEmail(p))){p.draftStatus='valide_en_attente_config';p.history.push({t:now,event:'envoi en attente config (BREVO_API_KEY + PROSP_EMAIL_FROM)'})}
          else if(prospMetrics(await prospAll(),1).emails>=PROSP_OBJECTIFS.emailsJour){p.history.push({t:now,event:'envoi refusé : plafond 250 e-mails/jour atteint'})}
          else{ try{ const r=await brevoSendEmail({from:env.PROSP_EMAIL_FROM,to:prospEmail(p),subject:p.draft.split('\n')[0].replace(/^Objet — /,''),text:p.draft.split('\n').slice(2).join('\n')})
            if(r.ok){p.status='contacte';p.draftStatus='envoye';p.nextAction=plus(3);p.emailLog=[...(p.emailLog||[]),{t:now,type:(p.relances||0)>0?'relance':'premier'}];p.history.push({t:now,event:'e-mail envoyé à '+prospEmail(p)})}
            else p.history.push({t:now,event:'échec envoi '+r.status}) }catch(e){ p.history.push({t:now,event:'échec envoi réseau'}) } }
        }
        if(op==='contacte'){p.status='contacte';p.nextAction=plus(3)}
        if(op==='relance'&&(p.relances||0)<2&&!['repondu','optout','client','perdu'].includes(p.status)){p.relances=(p.relances||0)+1;p.status='relance';p.draft=prospDraftRelance(p,p.relances,p.lang);p.draftStatus='a_valider';p.nextAction=p.relances>=2?'':plus(4)}
        if(op==='repondu'){p.status='repondu';p.nextAction=''}
        if(op==='client'){p.status='client';p.nextAction=''}
        if(op==='perdu'){p.status='perdu';p.nextAction=''}
        if(op==='optout'){p.status='optout';p.nextAction=''
          await getStore('prospecting-optout').setJSON('o/'+p.id,{key:p.key,email:prospEmail(p),entreprise:p.entreprise,at:now})}
        p.history.push({t:now,event:op}); p.updated=now; await store.setJSON('p/'+p.id,p)
      }
    }
    return new Response(null,{status:303,headers:{location:'/prospection?key='+key}})
  }
  const prospects=await prospAll()
  if(url.searchParams.get('export')==='csv'){
    const csv='entreprise;ville;secteur;besoin;produit;contact;canal_origine;detail_origine;source;score;priorite;statut;brouillon;prochaine_action\n'
      +prospects.map(p=>[p.entreprise,p.ville,p.secteur,p.besoin,p.produit,p.contact,p.canal,p.canalDetail,p.source,p.score,p.priorite,p.status,p.draftStatus,p.nextAction]
        .map(x=>'"'+String(x||'').replace(/"/g,'""')+'"').join(';')).join('\n')
    return new Response(csv,{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="prospects-prospecting-bot.csv"'}})
  }
  const runs=(await kvListAll(getStore('prospecting-runs'),'r/')).sort((a,b)=>String(b.date).localeCompare(String(a.date)))
  const plan=prospPlan(eatNow()); const settings=await getSettings()
  const canalFiltre=url.searchParams.get('canal')||''
  const parCanal={}; for(const p of prospects) parCanal[p.canal]=(parCanal[p.canal]||0)+1
  const affiches=canalFiltre?prospects.filter(p=>p.canal===canalFiltre):prospects
  const stats={total:prospects.length,haute:prospects.filter(p=>p.priorite==='haute').length,
    aValider:prospects.filter(p=>p.draftStatus==='a_valider').length,contactes:prospects.filter(p=>['contacte','relance'].includes(p.status)).length,
    repondus:prospects.filter(p=>p.status==='repondu').length,clients:prospects.filter(p=>p.status==='client').length,
    optout:prospects.filter(p=>p.status==='optout').length}
  const card=p=>'<div class="card"><b>'+esc(p.entreprise)+'</b> <span class="badge">score '+p.score+'</span> <span class="badge">'+esc(p.priorite)+'</span> <span class="badge">'+esc(p.status)+'</span><br>'
    +'<div class="origine">📍 Avy aiza : <b>'+esc(p.canalLabel)+'</b>'+(p.canalDetail?' — '+esc(p.canalDetail):'')+(p.source?' • <a href="'+esc(p.source)+'" target="_blank" rel="noopener">lien source</a>':'')+'</div>'
    +esc([p.ville,p.secteur,p.produit].filter(Boolean).join(' • '))+'<br>'+(p.besoin?'Besoin observé : '+esc(p.besoin)+'<br>':'')
    +(p.contact?esc(p.contact)+'<br>':'')
    +'<small>'+esc((p.raisons||[]).join(', '))+' • relances '+(p.relances||0)+'/2 • prochaine action '+(p.nextAction||'—')+'</small>'
    +'<details><summary>✉️ Brouillon ('+esc(p.draftStatus)+')</summary><pre>'+esc(p.draft)+'</pre></details>'
    +'<form method="post" action="/prospection?key='+key+'"><input type="hidden" name="action" value="prospect"><input type="hidden" name="id" value="'+esc(p.id)+'"><div class="row">'
    +'<button name="op" value="valider-draft">✅ Valider brouillon</button>'+(prospEmailsPaused(settings)?'<button name="op" value="envoyer" disabled title="E-mails en pause — collecte uniquement">📩 Envoyer (⏸️ en pause)</button>':'<button name="op" value="envoyer">📩 Envoyer</button>')
    +'<button name="op" value="contacte">Contacté</button><button name="op" value="relance">Relance</button>'
    +'<button name="op" value="repondu">Répondu</button><button name="op" value="client">Client</button>'
    +'<button name="op" value="optout">⛔ Opt-out</button><button name="op" value="perdu">Perdu</button></div></form></div>'
  const html='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<link rel="icon" href="/prospecting-icon-192.png"><link rel="apple-touch-icon" href="/prospecting-icon-192.png">'
    +'<link rel="manifest" href="/prospection/manifest.webmanifest?key='+key+'"><meta name="theme-color" content="#5b2a0b">'
    +'<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Prospecting">'
    +'<title>Universal Hub Bot — Prospecting</title>'
    +'<style>body{font-family:system-ui;margin:0;background:#f4f7fb;color:#12233d}header{background:#5b2a0b;color:#fff;padding:16px}main{max-width:900px;margin:auto;padding:12px}'
    +'.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}.stat,.card{background:#fff;border-radius:14px;padding:14px;margin:10px 0;box-shadow:0 1px 4px #0002}'
    +'.stat b{font-size:26px;display:block}.badge{background:#ffe9d6;border-radius:99px;padding:2px 9px;font-size:12px}'
    +'input,textarea,select{width:100%;box-sizing:border-box;padding:11px;margin:5px 0;border:1px solid #cbd6e6;border-radius:10px;font-size:16px}'
    +'button{background:#c25e0b;color:#fff;border:0;border-radius:10px;padding:11px 14px;margin:4px 2px;font-size:15px}.row{display:flex;flex-wrap:wrap}'
    +'.origine{background:#fff3e6;border:1px solid #f0c9a0;border-radius:10px;padding:8px 10px;margin:8px 0}.chip{display:inline-block;background:#fff;border:1px solid #e0b184;border-radius:99px;padding:8px 13px;margin:3px;text-decoration:none;color:#5b2a0b}.chip.actif{background:#c25e0b;color:#fff}#installBtn{display:none;background:#fff;color:#5b2a0b;font-weight:700}pre{white-space:pre-wrap;background:#fff8f0;border-radius:10px;padding:10px}h2{margin:22px 0 4px}</style>'
    +'<header><h1>🎯 Universal Hub Bot — Prospecting</h1><button id="installBtn">📲 Installer l\'application</button><p id="installHint"><small>Application : bouton Installer, ou menu du navigateur ⋮ → « Ajouter à l\'écran d\'accueil ».</small></p><p>Bot prospection mitokana — tsy ilay bot WhatsApp mpivarotra (+261 XX XX XXX XX). Sources publiques, validation avant envoi, aucun cold DM.</p>'
    +(prospEmailsPaused(settings)?'<p style="background:#fff;color:#5b2a0b;border-radius:10px;padding:10px"><b>⏸️ E-mails en pause — collecte uniquement.</b> Tsy mandefa e-mail aloha, collect ihany : les prospects continuent d\'être collectés/qualifiés, aucun e-mail de prospection n\'est envoyé. Reprise : dashboard principal → Pauses → décocher « Pause e-mails prospection ».</p>':'')
    +'</header><main>'
    +'<div class="stats"><div class="stat"><b>'+stats.total+'</b>prospects</div><div class="stat"><b>'+stats.haute+'</b>priorité haute</div>'
    +'<div class="stat"><b>'+stats.aValider+'</b>brouillons à valider</div><div class="stat"><b>'+stats.contactes+'</b>contactés</div>'
    +'<div class="stat"><b>'+stats.repondus+'</b>réponses</div><div class="stat"><b>'+stats.clients+'</b>clients</div><div class="stat"><b>'+stats.optout+'</b>opt-out</div></div>'
    +(()=>{const bar=(v,o)=>'<div style="background:#eee;border-radius:99px;height:14px;overflow:hidden"><div style="height:14px;width:'+Math.min(100,o?v/o*100:0)+'%;background:#c25e0b"></div></div>'
  const bloc=(label,m)=>'<div class="card"><b>'+label+'</b><br>Prospects qualifiés '+m.qualifies+' / '+m.objectifProspects+' ('+m.pctProspects+'%)'+bar(m.qualifies,m.objectifProspects)
   +'E-mails '+m.emails+' / '+m.objectifEmails+' ('+m.pctEmails+'%) — premiers '+m.premiers+', relances '+m.relances+bar(m.emails,m.objectifEmails)
   +'<small>Réponses '+m.reponses+' • chauds '+m.chauds+' • clients '+m.clients+' • conversion '+m.conversion+'%</small></div>'
  const mj=prospMetrics(prospects,1),ms=prospMetrics(prospects,7),mm=prospMetrics(prospects,30)
  return '<h2>🎯 Objectifs 83 prospects / 250 e-mails par jour</h2><p><small>83/jour = budget Exa ~2 500 recherches/mois ÷ 30 (réglage par défaut 22/12/2026).</small></p>'+bloc('Aujourd\'hui',mj)+bloc('7 derniers jours',ms)+bloc('30 derniers jours',mm)
   +'<div class="card"><b>Par plateforme (aujourd\'hui)</b>'+Object.entries(mj.parPlateforme).map(([k,v])=>'<br>'+esc(PROSP_CANAUX[k]||k)+' : '+v.qualifies+' / '+v.objectif+' qualifiés ('+v.nouveaux+' détectés)'+bar(v.qualifies,v.objectif)+'<small>'+esc(PROSP_OBJECTIFS.acces[k])+'</small>').join('')
   +'<br><b>Écarts expliqués :</b><br>'+prospGapReasons(settings).map(x=>'• '+esc(x)).join('<br>')
   +'<br><b>Amélioration continue :</b> '+(mj.topSecteurs.length?esc(mj.topSecteurs.map(([k,v])=>k+' ('+v.reponses+' rép., '+v.clients+' clients)').join(' ; ')):'données insuffisantes')+'</div>'})()
    +'<h2>📅 Plan du jour — '+esc(plan.date)+'</h2><div class="card"><b>'+esc(plan.secteur)+'</b> → '+esc(plan.produit)+'<br>Requêtes : '+esc(plan.queries.join(' ; '))
    +'<br><small>'+esc(plan.objectif)+(settings.pauseProspection?' • ⏸️ PROSPECTION EN PAUSE':'')+(prospEmailsPaused(settings)?' • ⏸️ E-MAILS EN PAUSE (collecte uniquement)':'')+'</small>'
    +'<form method="post" action="/prospection?key='+key+'"><input type="hidden" name="action" value="run"><button>▶️ Lancer le run du jour</button></form></div>'
    +'<h2>➕ Ajouter une piste vérifiée</h2><form method="post" action="/prospection?key='+key+'"><input type="hidden" name="action" value="add">'
    +'<input name="entreprise" required placeholder="Entreprise *"><input name="ville" placeholder="Ville"><input name="secteur" placeholder="Secteur">'
    +'<input name="besoin" placeholder="Besoin observé (fait vérifié)"><label><input type="checkbox" name="besoinExplicite" value="1" style="width:auto"> Besoin explicite et daté</label>'
    +'<input name="produit" placeholder="Produit possible"><input name="contact" placeholder="E-mail pro publié"><input name="telephone" placeholder="Téléphone pro publié">'
    +'<input name="source" placeholder="Lien source publique (détermine le canal si laissé en Auto)">'
    +'<label>📍 Avy aiza / Canal d\'origine<select name="canal"><option value="">Auto (depuis le lien source)</option>'
    +Object.keys(PROSP_CANAUX).map(c=>'<option value="'+esc(c)+'">'+esc(PROSP_CANAUX[c])+'</option>').join('')+'</select></label><select name="lang"><option value="fr">Français</option><option value="mg">Malagasy</option></select>'
    +'<button>Ajouter (dédoublonnage + score automatiques)</button></form>'
    +'<p><a href="/prospection?key='+key+'&export=csv">⬇️ Export CSV</a> • <a href="/dashboard?key='+key+'">🌐 Dashboard bot WhatsApp</a></p>'
    +'<h2>🎯 Prospects — filtrer par origine (avy aiza ?)</h2><p><a class="chip'+(!canalFiltre?' actif':'')+'" href="/prospection?key='+key+'">Tous ('+prospects.length+')</a>'
    +Object.keys(parCanal).sort().map(c=>'<a class="chip'+(canalFiltre===c?' actif':'')+'" href="/prospection?key='+key+'&canal='+encodeURIComponent(c)+'">'+esc(PROSP_CANAUX[c]||c)+' ('+parCanal[c]+')</a>').join('')+'</p>'
    +(affiches.length?affiches.slice(0,60).map(card).join(''):'<p>Aucun prospect pour cette origine.</p>')
    +'<h2>🗂️ Runs quotidiens</h2>'+(runs.length?runs.slice(0,14).map(r=>'<div class="card"><b>'+esc(r.date)+'</b> '+esc(r.mode)+' • ajoutés '+r.ajoutes+' • doublons '+r.doublons+'<pre>'+esc(r.resume||'')+'</pre></div>').join(''):'<p>Aucun run enregistré. Cron quotidien 06h30 EAT.</p>')
    +'</main><script>let deferred;const btn=document.getElementById("installBtn");'
    +'window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;btn.style.display="inline-block"});'
    +'btn.addEventListener("click",async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;btn.style.display="none"});'
    +'if(window.matchMedia("(display-mode: standalone)").matches){btn.style.display="none";document.getElementById("installHint").textContent="✅ Application installée — Prospecting Bot."}'
    +'if("serviceWorker" in navigator)navigator.serviceWorker.register("/prospecting-sw.js",{scope:"/prospection"}).catch(()=>{});'
    +'</script></html>'
  return new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}})
}
