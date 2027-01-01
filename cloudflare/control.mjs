// 🎛️ Universal Hub - Bot : panneau de contrôle manuel + automatique (sécurité par défaut)
// POWER / PAUSE / REPRENDRE / STOP URGENCE, modes manuel-automatique-hybride,
// boutons d'actions, paramètres, monitoring, journal. État durable KV bot-settings.control
// + journal bot-control. L'assistance humaine reste toujours ouverte.
// ⚠️ La pause e-mails prospection (collecte uniquement, 21/12/2026) prime sur
// les boutons e-mails/relances : aucun envoi tant qu'elle n'est pas levée au dashboard.
function ctrlDefaults(){ return {power:'on',mode:'hybride',
  modules:{collecte:true,emails:true,relances:true,suivi:true,rapport:true},
  params:{objectifProspects:83,objectifEmails:250,paysVilles:'Madagascar — Antananarivo',
    secteurs:'Agence, studio, école/formation, PME, imprimerie, IT, hôtel',
    produits:'Design Pro, Office Suite, Office Suite, AI Assistant, Video Editor Pro',
    plateformes:'Google, LinkedIn, Facebook, Instagram, TikTok',
    horaires:'06:00-20:15',relance1:3,relance2:7,reportEmail:''},
  updated:''} }
function ctrlOf(settings){ const d=ctrlDefaults(), c=(settings&&settings.control)||{}
  return {power:['on','off','pause'].includes(c.power)?c.power:d.power,
    mode:['manuel','automatique','hybride'].includes(c.mode)?c.mode:d.mode,
    modules:{...d.modules,...(c.modules||{})},params:{...d.params,...(c.params||{})},updated:c.updated||''} }
function ctrlPower(settings){ return ctrlOf(settings).power }
async function ctrlSave(patch){
  const prev=await getSettings().catch(()=>({})); const control={...ctrlOf(prev),...patch,updated:new Date().toISOString()}
  if(patch.modules) control.modules={...ctrlOf(prev).modules,...patch.modules}
  if(patch.params) control.params={...ctrlOf(prev).params,...patch.params}
  await getStore('bot-settings').setJSON('settings',{...prev,control}); return control }
async function ctrlLog(action,status,detail){
  const now=new Date().toISOString()
  const entry={id:now+'-'+Math.random().toString(36).slice(2,6),at:now,action,status,detail:String(detail||'').slice(0,500)}
  try{ await getStore('bot-control').setJSON('j/'+entry.id,entry) }catch(e){}
  return entry }
async function ctrlJournal(limit){ return (await kvListAll(getStore('bot-control'),'j/'))
  .sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,limit||30) }
// Verrou anti-double-exécution (KV, TTL 10 min ; cohérence éventuelle KV notée honnêtement)
async function ctrlLock(action){
  const store=getStore('bot-control'); const cur=await store.get('lock/'+action,{type:'json'}).catch(()=>null)
  if(cur&&Date.now()-Date.parse(cur.at)<600000) return false
  await store.setJSON('lock/'+action,{action,at:new Date().toISOString()}); return true }
async function ctrlUnlock(action){ try{ await getStore('bot-control').setJSON('lock/'+action,{action,at:new Date(0).toISOString(),libere:true}) }catch(e){} }
async function ctrlActiveTasks(){ const locks=await kvListAll(getStore('bot-control'),'lock/')
  return locks.filter(l=>Date.now()-Date.parse(l.at)<600000).map(l=>l.action) }
function ctrlCapEmails(params){ return Math.max(0,Math.min(250,parseInt(params.objectifEmails,10)||250)) }

async function ctrlSendEmails(kind){ // kind: 'emails' (premiers contacts validés) | 'relances' (J+3/J+7 dues)
  const settings=await getSettings().catch(()=>({})); const ctrl=ctrlOf(settings)
  if(prospEmailsPaused(settings)) return {envoyes:0,pause:true,
    message:'⏸️ E-mails en pause — collecte uniquement (le réglage par défaut) : aucun e-mail envoyé. Pour reprendre : Pauses → décocher « Pause e-mails prospection ».'}
  if(!(env.BREVO_API_KEY&&env.PROSP_EMAIL_FROM)) return {envoyes:0,config:true,
    message:'⚠️ Expéditeur non configuré (BREVO_API_KEY + PROSP_EMAIL_FROM vérifié) : brouillons conservés, aucun envoi.'}
  const cap=ctrlCapEmails(ctrl.params); const all=await prospAll()
  let restant=Math.max(0,cap-prospMetrics(all,1).emails); let envoyes=0,prepares=0,echecs=0
  const today=eatNow().toISOString().slice(0,10); const plus=j=>new Date(Date.now()+j*864e5).toISOString().slice(0,10)
  const store=getStore('prospecting-prospects')
  const cibles=kind==='relances'
    ? all.filter(p=>p.nextAction&&p.nextAction<=today&&['contacte','relance'].includes(p.status)&&(p.relances||0)<2)
    : all.filter(p=>p.draftStatus==='valide'&&!['optout','client','perdu','repondu','contacte','relance'].includes(p.status)&&prospEmail(p))
  for(const p of cibles){
    if(restant<=0) break
    if(kind==='relances'&&p.draftStatus!=='valide'){ // relance = nouveau brouillon à valider, jamais d'envoi sans validation
      p.relances=(p.relances||0)+1; p.status='relance'; p.draft=prospDraftRelance(p,p.relances,p.lang); p.draftStatus='a_valider'
      p.nextAction=p.relances>=2?'':plus(Math.max(1,(ctrl.params.relance2||7)-(ctrl.params.relance1||3)))
      p.history.push({t:new Date().toISOString(),event:'relance '+p.relances+' préparée (panneau) — à valider avant envoi'})
      p.updated=new Date().toISOString(); await store.setJSON('p/'+p.id,p); prepares++; continue }
    if(!prospEmail(p)) continue
    try{ const r=await brevoSendEmail({from:env.PROSP_EMAIL_FROM,to:prospEmail(p),
          subject:p.draft.split('\n')[0].replace(/^Objet — /,''),text:p.draft.split('\n').slice(2).join('\n')})
      const now=new Date().toISOString()
      if(r.ok){ envoyes++; restant--
        p.emailLog=[...(p.emailLog||[]),{t:now,type:kind==='relances'?'relance':'premier'}]
        if(kind==='relances'){ p.status='relance'; p.nextAction=(p.relances||0)>=2?'':plus(Math.max(1,(ctrl.params.relance2||7)-(ctrl.params.relance1||3))) }
        else { p.status='contacte'; p.nextAction=plus(ctrl.params.relance1||3) }
        p.draftStatus='envoye'; p.history.push({t:now,event:'e-mail envoyé à '+prospEmail(p)+' (panneau de contrôle)'}) }
      else { echecs++; p.history.push({t:now,event:'échec envoi panneau '+r.status}) }
      p.updated=now; await store.setJSON('p/'+p.id,p)
    }catch(e){ echecs++ }
  }
  return {envoyes,prepares,echecs,cibles:cibles.length,plafond:cap,restant,
    message:(kind==='relances'?'🔄 Relances':'📧 E-mails')+' : '+envoyes+' envoyé(s)'+(prepares?', '+prepares+' brouillon(s) de relance préparé(s) à valider':'')
      +(echecs?', '+echecs+' échec(s)':'')+' — plafond du jour '+cap+' (relances incluses), restant '+restant+'.'} }

async function ctrlRun(action,trigger){
  const settings=await getSettings().catch(()=>({})); const ctrl=ctrlOf(settings)
  const done=async(status,message,extra)=>{ await ctrlLog(action,status,message); return {action,status,message,...(extra||{})} }
  if(ctrl.power!=='on') return done('bloque','⛔ Bot '+(ctrl.power==='off'?'arrêté (POWER OFF)':'en pause')+' : action « '+action+' » non exécutée. Assistance client toujours ouverte.')
  const moduleOf={collecte:'collecte',emails:'emails',relances:'relances',suivi:'suivi',rapport:'rapport'}
  if(action!=='tout'&&ctrl.modules[moduleOf[action]]===false)
    return done('bloque','⛔ Module « '+action+' » désactivé (interrupteur OFF) : rien exécuté.')
  if(!(await ctrlLock(action))) return done('bloque','⏳ « '+action+' » déjà en cours : double exécution empêchée.')
  await ctrlLog(action,'en_cours','Démarrage ('+(trigger||'manuel')+')')
  try{
    let r
    if(action==='collecte'){
      if(settings.pauseProspection) r={message:'⏸️ Prospection en pause (dashboard) : collecte non lancée.'}
      else { const run=await dailyProspectionRun('panneau')
        r={message:'🔍 Collecte lancée ('+ctrl.params.plateformes+' — accès officiels uniquement, aucun scraping/cold DM) : mode '+run.mode+', +'+run.ajoutes+' ajouté(s), '+run.doublons+' doublon(s), total '+run.total+' prospects. Objectif '+ctrl.params.objectifProspects+' qualifiés/jour, zones : '+ctrl.params.paysVilles+'.'
          +(run.mode==='plan_a_executer_sans_api_recherche'?' ⚠️ Aucune API de recherche (BRAVE_SEARCH_API_KEY) ni accès officiel LinkedIn/Facebook/Instagram/TikTok : plan prêt, aucun prospect fabriqué.':'')} }
    }
    else if(action==='emails') r=await ctrlSendEmails('emails')
    else if(action==='relances') r=await ctrlSendEmails('relances')
    else if(action==='suivi'){
      const q=await v2Job('queue','panneau'); const all=await prospAll()
      const devis=all.filter(p=>/devis/i.test(p.status+' '+(p.history||[]).map(h=>h.event).join(' '))).length
      r={message:'📋 Suivi client : '+q.result.ouverts+' ticket(s) ouvert(s) ('+q.result.urgents+' urgent(s), '+q.result.sansResponsable+' sans responsable), '
        +all.filter(p=>p.status==='repondu').length+' réponse(s) prospect, '+devis+' devis mentionné(s). Paiements/abonnements expirés : non connectés (API example.com requise) — aucun chiffre inventé.'} }
    else if(action==='rapport'){
      const text=await buildObjectivesReport(); const today=eatNow().toISOString().slice(0,10)
      let status=await sendAlert('Your Shop | Rapport | '+today,text,{period:'panneau'})
      const dest=String(ctrl.params.reportEmail||'').trim()
      if(dest&&env.BREVO_API_KEY&&(env.ALERT_EMAIL_FROM||env.PROSP_EMAIL_FROM)){
        try{ const rr=await brevoSendEmail({from:env.ALERT_EMAIL_FROM||env.PROSP_EMAIL_FROM,to:dest,subject:'Your Shop | Rapport | '+today,text})
          status=rr.ok?'email_envoye':'email_echec_'+rr.status }catch(e){ status='email_echec' } }
      try{ await getStore('bot-reports').setJSON('r/panneau-'+today,{id:'panneau-'+today,period:'panneau',text,status,at:new Date().toISOString()}) }catch(e){}
      r={message:'📊 Rapport généré et enregistré. Envoi direction : '+(status==='en_attente_config'
        ?'en attente de configuration (adresse rapport + expéditeur vérifié requis) — rapport visible au dashboard/CRM, aucun faux envoi annoncé.':status+'.')} }
    else if(action==='tout'){
      const parts=[]
      for(const a of ['collecte','emails','relances','suivi','rapport']){
        if(ctrl.modules[a]===false){ parts.push('⛔ '+a+' : module OFF, sauté'); continue }
        const sub=await ctrlRun(a,'tout'); parts.push(sub.message) }
      r={message:'🚀 Tout lancer terminé :\n'+parts.join('\n')} }
    else r={message:'Action inconnue.'}
    return done(r.pause||r.config?'bloque':'ok',r.message,r)
  }catch(e){ return done('erreur','❌ Erreur « '+action+' » : '+String(e.message||e).slice(0,200)) }
  finally{ await ctrlUnlock(action) }
}

async function ctrlState(){
  const settings=await getSettings().catch(()=>({})); const ctrl=ctrlOf(settings)
  const prospects=await prospAll().catch(()=>[]); const m=prospMetrics(prospects,1)
  const journal=await ctrlJournal(30); const today=eatNow().toISOString().slice(0,10)
  return {power:ctrl.power,mode:ctrl.mode,modules:ctrl.modules,params:ctrl.params,
    emailsPause:prospEmailsPaused(settings),pauseProspection:!!settings.pauseProspection,
    compteurs:{qualifies:m.qualifies,objectifProspects:parseInt(ctrl.params.objectifProspects,10)||83,
      emails:m.emails,objectifEmails:ctrlCapEmails(ctrl.params),relances:m.relances,reponses:m.reponses,
      chauds:m.chauds,clients:m.clients,taches:(await ctrlActiveTasks()).length,
      erreurs:journal.filter(j=>j.status==='erreur'&&String(j.at).slice(0,10)===today).length,
      tokens:'non disponible (aucune clé IA / aucun compteur connecté)'},
    journal} }

async function handleControlPost(f){
  const op=String(f.get('op')||'')
  if(op==='power-on'){ await ctrlSave({power:'on'}); await ctrlLog('power','ok','🟢 POWER ON — bot activé'); return '🟢 POWER ON : bot activé.' }
  if(op==='power-off'){ await ctrlSave({power:'off'}); await ctrlLog('power','ok','🔴 POWER OFF — bot arrêté (assistance ouverte)'); return '🔴 POWER OFF : bot arrêté. Assistance client toujours ouverte.' }
  if(op==='pause'){ await ctrlSave({power:'pause'}); await ctrlLog('power','ok','🟠 PAUSE — activités suspendues'); return '🟠 PAUSE : activités suspendues, progression et quotas conservés.' }
  if(op==='reprendre'){ await ctrlSave({power:'on'}); await ctrlLog('power','ok','🔵 REPRENDRE — reprise des tâches'); return '🔵 REPRENDRE : le bot continue (quotas du jour inchangés).' }
  if(op==='stop-urgence'){ await ctrlSave({power:'off'}); await ctrlLog('stop-urgence','ok','🛑 STOP D\'URGENCE'); return '🛑 STOP D\'URGENCE : tout est arrêté (assistance ouverte). POWER ON pour repartir.' }
  if(op==='mode'){ const mode=String(f.get('mode')||'hybride'); await ctrlSave({mode})
    await ctrlLog('mode','ok','Mode '+mode); return 'Mode : '+mode+(mode==='manuel'?' — uniquement tes boutons (planning automatique suspendu, assistance active).'
      :mode==='automatique'?' — planning quotidien automatique.':' — planning automatique + tes commandes manuelles à tout moment.') }
  if(op==='module'){ const name=String(f.get('module')||''); const on=f.get('on')==='1'
    await ctrlSave({modules:{[name]:on}}); await ctrlLog('module','ok',name+' '+(on?'ON':'OFF')); return 'Module '+name+' : '+(on?'ON':'OFF') }
  if(op==='params'){
    const num=(k,def,min,max)=>Math.max(min,Math.min(max,parseInt(f.get(k),10)||def))
    const params={objectifProspects:num('objectifProspects',83,1,5000),objectifEmails:num('objectifEmails',250,0,250),
      paysVilles:String(f.get('paysVilles')||'').slice(0,200),secteurs:String(f.get('secteurs')||'').slice(0,300),
      produits:String(f.get('produits')||'').slice(0,300),plateformes:String(f.get('plateformes')||'').slice(0,200),
      horaires:String(f.get('horaires')||'06:00-20:15').slice(0,30),relance1:num('relance1',3,1,30),relance2:num('relance2',7,1,60),
      reportEmail:String(f.get('reportEmail')||'').trim().slice(0,120)}
    await ctrlSave({params}); await ctrlLog('params','ok',JSON.stringify(params).slice(0,300))
    return '⚙️ Paramètres enregistrés : '+params.objectifProspects+' prospects/jour, '+params.objectifEmails+' e-mails/jour max (plafond dur 250), relances J+'+params.relance1+'/J+'+params.relance2+'.' }
  if(['collecte','emails','relances','suivi','rapport','tout'].includes(op)){
    const r=await ctrlRun(op,'panneau'); return r.message }
  return 'Commande inconnue.'
}

function ctrlPanelHtml(key,state,msg){
  const c=state.compteurs,p=state.params
  const bar=(v,o)=>'<div style="background:#e6edf7;border-radius:99px;height:14px;overflow:hidden"><div style="height:14px;width:'+Math.min(100,o?v/o*100:0)+'%;background:linear-gradient(90deg,#0b6bcb,#22c55e);transition:width .6s"></div></div>'
  const btn=(op,label,bg)=>'<form method="post" action="/dashboard?key='+key+'" style="display:inline"><input type="hidden" name="action" value="control"><button name="op" value="'+op+'" style="background:'+bg+'">'+label+'</button></form>'
  const powerLabel=state.power==='on'?'🟢 EN MARCHE':state.power==='pause'?'🟠 EN PAUSE':'🔴 ARRÊTÉ'
  const mod=(name,label)=>'<div class="mod"><span>'+label+'</span><form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="control"><input type="hidden" name="op" value="module"><input type="hidden" name="module" value="'+name+'"><input type="hidden" name="on" value="'+(state.modules[name]?'0':'1')+'"><button class="toggle '+(state.modules[name]?'on':'off')+'">'+(state.modules[name]?'ON':'OFF')+'</button></form></div>'
  const act=(op,label,desc)=>'<div class="act"><form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="control"><button name="op" value="'+op+'" class="bigbtn">'+label+'</button></form><small>'+desc+'</small></div>'
  return '<section id="panneau"><h2>🎛️ Panneau de contrôle — Universal Hub Bot</h2>'
  +(msg?'<div class="ctrlmsg">'+esc(msg)+'</div>':'')
  +(state.emailsPause?'<div class="ctrlmsg warn">⏸️ <b>E-mails en pause — collecte uniquement</b> (ton instruction) : les boutons e-mails/relances ne enverront rien tant que la pause n\'est pas levée ci-dessous (Pauses).</div>':'')
  +'<div class="power"><div class="powerstate">'+powerLabel+'<br><small>Mode : '+esc(state.mode)+' • état réel du système</small></div>'
  +'<div class="row" style="justify-content:center">'+btn('power-on','🟢 POWER ON','#16a34a')+btn('power-off','🔴 POWER OFF','#dc2626')
  +btn('pause','🟠 PAUSE','#f59e0b')+btn('reprendre','🔵 REPRENDRE','#2563eb')+'</div>'
  +'<div class="row" style="justify-content:center">'+btn('stop-urgence','🛑 STOP D\'URGENCE','#7f1d1d')+'</div></div>'
  +'<h3>🚀 Actions</h3><div class="acts">'
  +act('collecte','🔍 LANCER LA COLLECTE','Prospects via sources autorisées (Google/LinkedIn/Facebook/TikTok/Instagram officiels), dédoublonnage, objectif '+p.objectifProspects+'/jour')
  +act('emails','📧 LANCER L\'ENVOI D\'E-MAILS','Brouillons validés uniquement, plafond '+c.objectifEmails+'/jour relances incluses'+(state.emailsPause?' — ⏸️ EN PAUSE':''))
  +act('relances','🔄 LANCER LES RELANCES','J+'+p.relance1+'/J+'+p.relance2+', exclut réponses/achats/refus/opt-out')
  +act('suivi','📋 LANCER LE SUIVI CLIENT','Tickets, réponses, devis ; paiements/expirations si API site connectée')
  +act('rapport','📊 GÉNÉRER UN RAPPORT','Statistiques immédiates + envoi direction si configuré')
  +act('tout','🚀 TOUT LANCER','Collecte → e-mails → relances → suivi → rapport, dans l\'ordre')
  +'</div>'
  +'<h3>⚙️ Mode de fonctionnement</h3><form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="control"><input type="hidden" name="op" value="mode"><div class="row">'
  +['manuel','automatique','hybride'].map(mo=>'<label class="mode'+(state.mode===mo?' actif':'')+'"><input type="radio" name="mode" value="'+mo+'" '+(state.mode===mo?'checked':'')+' style="width:auto"> '+(mo==='manuel'?'🖐️ MANUEL':mo==='automatique'?'🤖 AUTOMATIQUE':'🔀 HYBRIDE')+'</label>').join('')
  +'</div><button>Appliquer le mode</button><small> Manuel = tes boutons uniquement • Automatique = planning quotidien • Hybride = planning + tes commandes.</small></form>'
  +'<h3>🔌 Modules ON/OFF</h3><div class="mods">'+mod('collecte','🔍 Collecte')+mod('emails','📧 E-mails')+mod('relances','🔄 Relances')+mod('suivi','📋 Suivi client')+mod('rapport','📊 Rapport')+'</div>'
  +'<h3>📈 Monitoring temps réel (aujourd\'hui)</h3><div id="ctrl-counters">'
  +'<p>Prospects qualifiés <b>'+c.qualifies+' / '+c.objectifProspects+'</b>'+bar(c.qualifies,c.objectifProspects)+'</p>'
  +'<p>E-mails envoyés <b>'+c.emails+' / '+c.objectifEmails+'</b>'+bar(c.emails,c.objectifEmails)+'</p>'
  +'<div class="stats"><div class="stat"><b>'+c.relances+'</b>relances</div><div class="stat"><b>'+c.reponses+'</b>réponses</div>'
  +'<div class="stat"><b>'+c.chauds+'</b>prospects chauds</div><div class="stat"><b>'+c.clients+'</b>clients convertis</div>'
  +'<div class="stat"><b>'+c.taches+'</b>tâches en cours</div><div class="stat"><b>'+c.erreurs+'</b>erreurs (jour)</div></div>'
  +'<p><small>Consommation tokens : '+esc(c.tokens)+'</small></p></div>'
  +'<h3>⚙️ Paramètres</h3><form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="control"><input type="hidden" name="op" value="params">'
  +'<label>Prospects à collecter / jour<input type="number" name="objectifProspects" value="'+p.objectifProspects+'" min="1" max="5000"></label>'
  +'<label>E-mails à envoyer / jour (max 250)<input type="number" name="objectifEmails" value="'+p.objectifEmails+'" min="0" max="250"></label>'
  +'<label>Pays et villes ciblés<input name="paysVilles" value="'+esc(p.paysVilles)+'"></label>'
  +'<label>Secteurs d\'activité<input name="secteurs" value="'+esc(p.secteurs)+'"></label>'
  +'<label>Produits à promouvoir<input name="produits" value="'+esc(p.produits)+'"></label>'
  +'<label>Plateformes<input name="plateformes" value="'+esc(p.plateformes)+'"></label>'
  +'<label>Horaires de fonctionnement (EAT)<input name="horaires" value="'+esc(p.horaires)+'"></label>'
  +'<label>Relance 1 (J+)<input type="number" name="relance1" value="'+p.relance1+'" min="1" max="30"></label>'
  +'<label>Relance 2 (J+)<input type="number" name="relance2" value="'+p.relance2+'" min="1" max="60"></label>'
  +'<label>E-mail réception des rapports<input type="email" name="reportEmail" value="'+esc(p.reportEmail)+'" placeholder="you@example.com"></label>'
  +'<button>💾 Enregistrer les paramètres</button></form>'
  +'<h3>🧾 Journal d\'activité</h3><div id="ctrl-journal">'
  +(state.journal.length?state.journal.map(j=>'<div class="jline"><small>'+esc(String(j.at).replace('T',' ').slice(0,16))+' UTC</small> <b>'+esc(j.action)+'</b> <span class="badge">'+esc(j.status)+'</span><br>'+esc(j.detail)+'</div>').join(''):'<p>Aucune activité du panneau pour le moment.</p>')
  +'</div><p><small>Actualisation auto toutes les 15 s • anti-double-envoi et anti-double-exécution actifs • quotas jamais réinitialisés par un redémarrage • assistance toujours ouverte même prospection arrêtée.</small></p></section>'
  +'<style>#panneau{background:linear-gradient(180deg,#ffffff,#eef5ff);border:2px solid #0b6bcb;border-radius:18px;padding:16px;margin:14px 0}'
  +'.power{text-align:center;background:#fff;border-radius:16px;padding:18px;box-shadow:0 2px 10px #0002}.powerstate{font-size:30px;font-weight:800}'
  +'.power button{font-size:17px;padding:14px 18px;border-radius:99px}.ctrlmsg{background:#e6f7e9;border:1px solid #22c55e;border-radius:12px;padding:12px;margin:10px 0;white-space:pre-wrap}'
  +'.ctrlmsg.warn{background:#fff6d9;border-color:#f59e0b}.acts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}'
  +'.act{background:#fff;border-radius:14px;padding:12px;box-shadow:0 1px 4px #0002}.bigbtn{width:100%;font-size:16px;padding:14px}'
  +'.mods{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.mod{display:flex;justify-content:space-between;align-items:center;background:#fff;border-radius:12px;padding:10px}'
  +'.toggle.on{background:#16a34a}.toggle.off{background:#94a3b8}.mode{background:#fff;border:2px solid #cbd6e6;border-radius:12px;padding:10px 14px;margin:4px}.mode.actif{border-color:#0b6bcb;background:#e3ecff}'
  +'.jline{background:#fff;border-radius:10px;padding:8px 10px;margin:6px 0}</style>'
  +'<script>setInterval(async()=>{try{const r=await fetch("/dashboard?key='+key+'&panel=json");if(!r.ok)return;const s=await r.json();'
  +'const j=document.getElementById("ctrl-journal");if(j&&s.journal)j.innerHTML=s.journal.map(x=>\'<div class="jline"><small>\'+x.at.replace("T"," ").slice(0,16)+\' UTC</small> <b>\'+x.action+\'</b> <span class="badge">\'+x.status+\'</span><br>\'+String(x.detail).replace(/</g,"&lt;")+\'</div>\').join("")}catch(e){}},15000)</script>'
}
