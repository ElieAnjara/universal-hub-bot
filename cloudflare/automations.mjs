// Universal Hub - Bot V2 : automatisations centralisées (planning EAT, CRM, matrice canaux)
// Compliant uniquement : pas de scraping tiers, cold DM, commentaires automatisés, envoi sans validation.
const V2_PLANNING=[
 {eat:'06:00',cron:'0 3 * * *',job:'health',label:'Santé connexions + catalogue (liens)'},
 {eat:'06:30',cron:'30 3 * * *',job:'prospection',label:'Prospection matin'},
 {eat:'08:00',cron:'0 5 * * *',job:'queue',label:'File dossiers nuit / priorités'},
 {eat:'08:00 lundi',cron:'0 5 * * 1',job:'weekly',label:'Rapport hebdomadaire'},
 {eat:'09:00',cron:'0 6 * * 1-5',job:'emails',label:'E-mails B2B validés (jours ouvrés)'},
 {eat:'09:00 1er',cron:'0 6 1 * *',job:'monthly',label:'Rapport mensuel'},
 {eat:'10:00',cron:'0 7 * * *',job:'subscriptions',label:'Abonnements / livraisons / paiements à rapprocher'},
 {eat:'11:30',cron:'30 8 * * *',job:'content',label:'Contenus du jour (brouillons à valider)'},
 {eat:'14:00',cron:'0 11 * * *',job:'prospection_pm',label:'Prospection après-midi'},
 {eat:'15:30',cron:'30 12 * * 1-5',job:'followups',label:'Réponses / devis / relances échues'},
 {eat:'19:45',cron:'45 16 * * *',job:'tickets_review',label:'Revue tickets ouverts'},
 {eat:'20:15',cron:'15 17 * * *',job:'daily',label:'Rapport quotidien'},
]
const V2_CHANNELS=[
 {canal:'WhatsApp',lecture:'opérationnel',reponse:'opérationnel',premierContact:'validation requise (fenêtre 24h / modèle approuvé)',publication:'accès manquant',manquant:'modèles approuvés hors fenêtre, vérification business (limite 250/j)'},
 {canal:'Messenger / Facebook Pages',lecture:'accès requis',reponse:'construit, test à faire',premierContact:'validation requise',publication:'validation requise',manquant:'PAGE_ACCESS_TOKEN Page Universal Hub, App Review pages_messaging, vérification business'},
 {canal:'Google / recherche entreprises',lecture:'validation requise',reponse:'accès manquant',premierContact:'validation requise',publication:'accès manquant',manquant:'BRAVE_SEARCH_API_KEY ou alertes Gmail; Google Business Profile'},
 {canal:'LinkedIn',lecture:'accès manquant',reponse:'accès manquant',premierContact:'validation requise (manuel)',publication:'accès manquant',manquant:'Page entreprise + accès officiel LinkedIn'},
 {canal:'TikTok',lecture:'accès manquant',reponse:'brouillons à valider',premierContact:'indisponible (pas de cold DM)',publication:'validation requise',manquant:'compte pro TikTok connecté officiellement'},
 {canal:'Instagram',lecture:'accès manquant',reponse:'accès manquant',premierContact:'validation requise',publication:'validation requise',manquant:'compte pro IG lié + App Review'},
 {canal:'E-mail B2B',lecture:'accès manquant',reponse:'brouillons à valider',premierContact:'validation requise',publication:'—',manquant:'BREVO_API_KEY + expéditeur pro vérifié + destinataires rapports'},
 {canal:'Site example.com',lecture:'catalogue exemple, pas de sync auto',reponse:'—',premierContact:'—',publication:'—',manquant:'API/admin commandes-paiements-livraison'},
 {canal:'Telegram alertes',lecture:'accès manquant',reponse:'—',premierContact:'—',publication:'—',manquant:'bot/canal Telegram équipe autorisé (optionnel)'},
]
// --- Logique pure testable (18 scénarios) ---
function v2DedupeProspects(list){ const seen=new Map(); for(const p of list){ const k=prospKey(p); if(!seen.has(k)) seen.set(k,p) } return [...seen.values()] }
function v2StopRelances(p,event){ if(['repondu','optout','client','perdu','desinscrit'].includes(event)) return {...p,status:event==='desinscrit'?'optout':event,nextAction:'',relancesStop:true}; return p }
function v2DevisCheck(postes,offre){ if(postes>1&&/personnel|perso|individuel/i.test(offre||'')) return {ok:false,raison:'offre individuelle inadaptée à '+postes+' postes — étude commerciale requise'}; return {ok:true} }
function v2PriceGuard(cached,fiche){ if(!fiche) return {ok:false,action:'suspendre offre, alerter responsable'}; if(cached!==fiche.prix) return {ok:false,action:'revérifier fiche avant réponse',prix:fiche.prix}; return {ok:true,prix:fiche.prix} }
function v2RenewalReminders(sub){ if(sub.renouvele||sub.refus||sub.incidentOuvert) return []; return ['J-15','J-7','J-3','J-1','J+1'] }
function v2PaymentOnce(seen,eventId){ if(seen.has(eventId)) return {ok:false,raison:'événement déjà traité — une seule commande/livraison'}; seen.add(eventId); return {ok:true} }
function v2ChannelDown(matrix,canal){ return matrix.map(c=>c.canal===canal?{...c,lecture:'panne signalée'}:c) } // autres canaux inchangés
function v2PauseProspection(settings,queue){ return {settings:{...settings,pauseProspection:true},queue:queue.map(q=>({...q,status:'suspendu'})),assistance:'active'} }
function v2PriceQuestion(text,contexte){ if(/ohatrinona|prix/i.test(text)){ if(contexte?.produit) return {action:'répondre prix vérifié de '+contexte.produit,public:true,prive:false}; return {action:'demander durée/usage (une précision)',public:true,prive:false} } return {action:'classer'} }
function v2SingleWelcome(nativeConfigured,botConfigured){ return {accueils:1,conseiller:true,note:nativeConfigured&&botConfigured?'un seul accueil — éviter double réponse native+bot':''} }
function v2GoogleReview(texte){ const sansRef=String(texte).replace(/\b\d{6,}\b/g,'[masqué]'); return {reponsePublique:sansRef,ticketPrive:/négatif|paiement|rembours/i.test(texte),ecraseReponseEquipe:false} }
function v2WhatsappWindow(dernierMsgClient,now,modeleApprouve){ const h=(now-dernierMsgClient)/3600e3; if(h<=24) return {envoi:'libre autorisé'}; return modeleApprouve?{envoi:'modèle approuvé uniquement'}:{envoi:'aucun message libre',dossier:'visible'} }
function v2Virement(ordreRecu,fondsConfirmes){ return {livraison:!!fondsConfirmes,relances:ordreRecu?'suspendues pendant contrôle':'actives'} }
function v2SendReconcile(preuve){ return preuve?{action:'preuve retrouvée — pas de deuxième envoi'}:{action:'marquer à vérifier, pas de renvoi aveugle'} }
async function v2RecordRun(job,result){ const id=job+'-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')
 try{ await getStore('bot-automations').setJSON('run/'+id,{id,job,result,at:new Date().toISOString(),tz:'Indian/Antananarivo'}) }catch(e){}
 return id }
async function v2Job(job,trigger){
 const today=eatNow().toISOString().slice(0,10); let result={}
 const settings=await getSettings().catch(()=>({}))
 if(job==='health'){ let site='non vérifié'; try{ const r=await fetch('https://example.com/shops',{signal:AbortSignal.timeout(8000)}); site='HTTP '+r.status }catch(e){ site='injoignable' }
   result={site,produits:PRODUCTS.length,rupture:PRODUCTS.filter(p=>p.s!=='Disponible').length,note:'catalogue exemple — remplacez par vos données — pas de sync auto sans API site'} }
 else if(job==='prospection'||job==='prospection_pm'){ if(settings.pauseProspection) result={pause:true}; else result=await dailyProspectionRun(trigger||job) }
 else if(job==='queue'||job==='tickets_review'){ const t=await kvListAll(getStore('bot-tickets'),'t/')
   const open=t.filter(x=>['nouveau','en_cours','en_attente_client'].includes(x.status))
   result={ouverts:open.length,sansResponsable:open.filter(x=>!x.responsable).length,urgents:open.filter(x=>x.urgence==='haute').length,refs:open.slice(0,10).map(x=>x.ref)}
   if(result.urgents||result.sansResponsable) result.alerte=await sendAlert('[Your Shop] File tickets '+today,JSON.stringify(result,null,1),{job}) }
 else if(job==='emails'){ const all=await prospAll().catch(()=>[])
   const eligibles=all.filter(p=>p.draftStatus==='valide'&&!['optout','client','perdu','repondu'].includes(p.status))
   const mm=prospMetrics(all,1); const emailsPause=prospEmailsPaused(settings)
   result={eligiblesValides:eligibles.length,emailsAujourdhui:mm.emails,plafondJour:250,restant:Math.max(0,250-mm.emails),pauseEmails:emailsPause,
    envoi:emailsPause?'en pause — collecte uniquement (réglage par défaut), aucun e-mail envoyé':(env.BREVO_API_KEY?'prêt (envoi via dashboard prospection)':'en_attente_config — BREVO_API_KEY + expéditeur manquants'),
    note:emailsPause?'collecte/qualification continue, brouillons conservés, aucun envoi':'aucun envoi sans validation the maintainer'} }
 else if(job==='subscriptions'){ result={note:'commandes/paiements/abonnements site non connectés — aucun chiffre inventé',accesRequis:'API/admin example.com'} }
 else if(job==='content'){ const dispo=PRODUCTS.filter(p=>p.s==='Disponible'); const p=dispo[new Date().getDate()%dispo.length]
   const draft='Brouillon du jour (à valider avant publication) : '+p.e+' '+p.n+' — '+p.p+'\n🔗 '+p.l+'\nPaiement Ariary : MVola, Orange Money, Airtel Money. Support 7j/7 08h-20h.'
   try{ await getStore('bot-automations').setJSON('content/'+today,{date:today,draft,status:'a_valider'}) }catch(e){}
   result={brouillon:draft,statut:'a_valider — aucune publication automatique'} }
 else if(job==='followups'){ const all=await prospAll().catch(()=>[])
   const dues=all.filter(p=>p.nextAction&&p.nextAction<=today&&!['optout','client','perdu','repondu'].includes(p.status))
   result={relancesDues:dues.length,refs:dues.slice(0,10).map(p=>p.id),pauseEmails:prospEmailsPaused(settings),note:prospEmailsPaused(settings)?'e-mails en pause — collecte uniquement, aucune relance envoyée':'relances max 2, stop si réponse/opt-out'} }
 else if(job==='daily'){ const text=await buildObjectivesReport(); const status=await sendAlert('Your Shop | Rapport quotidien | '+today,text,{period:'daily'})
   try{ await getStore('bot-reports').setJSON('r/daily-'+today,{id:'daily-'+today,period:'daily',text,status,at:new Date().toISOString()}) }catch(e){}
   result={id:'daily-'+today,status,rapport:text} }
 else if(['weekly','monthly'].includes(job)){ result=await scheduledReport(job) }
 else result={note:'job inconnu'}
 const runId=await v2RecordRun(job,result); return {job,runId,result}
}
const V2_CRON_JOB=Object.fromEntries(V2_PLANNING.map(x=>[x.cron,x.job]))
async function handleCrm(req){
 const KEY=(typeof env!=='undefined'&&env.DASHBOARD_KEY)||''; const url=new URL(req.url)
 if(!KEY||url.searchParams.get('key')!==KEY) return new Response('Accès refusé — lien privé requis.',{status:403,headers:{'content-type':'text/plain; charset=utf-8'}})
 const key=encodeURIComponent(KEY)
 if(req.method==='POST'){ const f=await req.formData(); if(f.get('action')==='run') await v2Job(String(f.get('job')||'health'),'manuel')
   return new Response(null,{status:303,headers:{location:'/crm?key='+key}}) }
 const [tickets,prospects,users,runs,settings]=await Promise.all([kvListAll(getStore('bot-tickets'),'t/'),prospAll().catch(()=>[]),kvListAll(getStore('bot-users'),'u/'),kvListAll(getStore('bot-automations'),'run/'),getSettings().catch(()=>({}))])
 const open=tickets.filter(t=>['nouveau','en_cours','en_attente_client'].includes(t.status))
 const lastRun=j=>runs.filter(r=>r.job===j).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0]
 const html='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
 +'<title>Universal Hub Bot — CRM central V2</title><style>body{font-family:system-ui;margin:16px;background:#0b1e3a;color:#eef}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #355;padding:6px;text-align:left}a{color:#8cf}button{padding:6px 10px}</style>'
 +'<h1>🌐 Universal Hub Bot — CRM central V2</h1><p>Tickets ouverts: <b>'+open.length+'</b> (urgents '+open.filter(t=>t.urgence==='haute').length+') • Prospects: <b>'+prospects.length+'</b> • Clients bot: <b>'+users.length+'</b></p>'
 +(()=>{const bar=(v,o)=>'<div style="background:#234;border-radius:99px;height:12px"><div style="height:12px;width:'+Math.min(100,o?v/o*100:0)+'%;background:#f59e0b;border-radius:99px"></div></div>'
 const mj=prospMetrics(prospects,1),ms=prospMetrics(prospects,7),mm=prospMetrics(prospects,30)
 const bloc=(l,m)=>'<p><b>'+l+'</b> — Qualifiés '+m.qualifies+'/'+m.objectifProspects+' ('+m.pctProspects+'%)'+bar(m.qualifies,m.objectifProspects)+'E-mails '+m.emails+'/'+m.objectifEmails+' ('+m.pctEmails+'%)'+bar(m.emails,m.objectifEmails)+'</p>'
 return '<h2>🎯 Objectifs 83 prospects / 250 e-mails par jour</h2><p>83/jour = budget Exa ~2 500 recherches/mois ÷ 30.</p>'+bloc("Aujourd'hui",mj)+bloc('7 jours',ms)+bloc('30 jours',mm)
 +'<table><tr><th>Plateforme</th><th>Qualifiés aujourd\'hui</th><th>Objectif</th><th>Graphique</th><th>Accès</th></tr>'
 +Object.entries(mj.parPlateforme).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+v.qualifies+'</td><td>'+v.objectif+'</td><td style="min-width:140px">'+bar(v.qualifies,v.objectif)+'</td><td>'+esc(PROSP_OBJECTIFS.acces[k])+'</td></tr>').join('')+'</table>'
 +'<p>Écarts : '+prospGapReasons(settings).map(esc).join(' • ')+'</p>'})()
 +'<p><a href="/dashboard?key='+key+'">Dashboard bot</a> • <a href="/prospection?key='+key+'">Prospection</a></p>'
 +'<h2>⏰ Planning automatisations (Indian/Antananarivo)</h2><table><tr><th>Heure EAT</th><th>Action</th><th>Dernière exécution</th><th></th></tr>'
 +V2_PLANNING.map(x=>{const r=lastRun(x.job);return '<tr><td>'+esc(x.eat)+'</td><td>'+esc(x.label)+'</td><td>'+(r?esc(r.at):'pas encore')+'</td><td><form method="post" action="/crm?key='+key+'"><input type="hidden" name="action" value="run"><input type="hidden" name="job" value="'+x.job+'"><button>▶️ Lancer</button></form></td></tr>'}).join('')
 +'</table><h2>📡 Matrice canaux</h2><table><tr><th>Canal</th><th>Lecture</th><th>Réponse</th><th>Premier contact</th><th>Publication</th><th>Manquant</th></tr>'
 +V2_CHANNELS.map(c=>'<tr><td>'+esc(c.canal)+'</td><td>'+esc(c.lecture)+'</td><td>'+esc(c.reponse)+'</td><td>'+esc(c.premierContact)+'</td><td>'+esc(c.publication)+'</td><td>'+esc(c.manquant)+'</td></tr>').join('')
 +'</table><p>Modes: Automatique / Validation requise / Accès manquant. Aucun brouillon n\'est présenté comme envoyé. Pause prospection via dashboard principal (assistance toujours active).</p></html>'
 return new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}})
}
// Plan gratuit Cloudflare = 5 cron triggers max/compte : 1 seul trigger */15, dispatch EAT ci-dessous couvre tout le planning.
async function v2Dispatch(){
 const settings=await getSettings().catch(()=>({})); const ctrl=ctrlOf(settings)
 const eat=eatNow(); const hh=String(eat.getUTCHours()).padStart(2,'0'), mm=String(eat.getUTCMinutes()).padStart(2,'0')
 const time=hh+':'+mm, dow=eat.getUTCDay(), dom=eat.getUTCDate(); const jobs=[]
 for(const x of V2_PLANNING){ const m=x.eat.match(/^(\d\d:\d\d)(.*)$/); if(!m||m[1]!==time) continue
   if(m[2].includes('lundi')&&dow!==1) continue; if(m[2].includes('1er')&&dom!==1) continue
   if(['emails','followups'].includes(x.job)&&(dow===0||dow===6)) continue; jobs.push(x.job) }
 // Panneau de contrôle : POWER OFF/PAUSE ou mode MANUEL = aucun job commercial auto
 // (assistance queue/tickets_review toujours active). Horaires + modules respectés.
 const assistance=['queue','tickets_review']
 const moduleJob={prospection:'collecte',prospection_pm:'collecte',emails:'emails',followups:'relances',daily:'rapport',weekly:'rapport',monthly:'rapport'}
 const hm=String(ctrl.params.horaires||'').match(/(\d\d:\d\d)\s*-\s*(\d\d:\d\d)/)
 const dansHoraires=!hm||(time>=hm[1]&&time<=hm[2])
 const retenus=jobs.filter(j=>{
   if(assistance.includes(j)) return true
   if(ctrl.power!=='on'||ctrl.mode==='manuel') return false
   if(!dansHoraires) return false
   const mod=moduleJob[j]; if(mod&&ctrl.modules[mod]===false) return false
   return true })
 for(const j of retenus) await v2Job(j,'cron15')
 await v2RecordRun('dispatch',{time,dow,dom,jobs:retenus,ignores:jobs.filter(j=>!retenus.includes(j)),power:ctrl.power,mode:ctrl.mode}); return retenus
}
