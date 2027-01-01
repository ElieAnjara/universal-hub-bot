import { getStore } from '@netlify/blobs'
// Dashboard mobile Universal Hub Bot v8 : tickets, prospects, rapports, pauses.
// Clé : secret DASHBOARD_KEY (jamais en dur dans le code).
const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
export default async (req)=>{
  const KEY=(typeof env!=='undefined'&&env.DASHBOARD_KEY)||''
  const url=new URL(req.url)
  if(!KEY||url.searchParams.get('key')!==KEY) return new Response('<!doctype html><meta charset="utf-8"><script>const k=localStorage.getItem("dashkey");if(k&&!location.search.includes("key="))location.href="/dashboard?key="+k;else document.write("Accès refusé — ouvrez d\'abord votre lien privé du dashboard.")</script>',{headers:{'content-type':'text/html; charset=utf-8'}})
  const key=encodeURIComponent(KEY)
  // --- Actions POST ---
  if(req.method==='POST'){
    const f=await req.formData(); const action=f.get('action')
    if(action==='ticket'){
      const store=getStore('bot-tickets'); const t=await store.get('t/'+f.get('ref'),{type:'json'}).catch(()=>null)
      if(t){
        const op=f.get('op')
        if(op==='prendre'){ t.status='en_cours'; t.responsable=String(f.get('responsable')||'équipe') }
        if(op==='resolu') t.status='resolu'
        if(op==='rouvrir') t.status='en_cours'
        if(op==='note'&&f.get('note')) t.notes.push({t:new Date().toISOString(),text:String(f.get('note')).slice(0,500)})
        if(op==='repondre'&&f.get('message')){
          const msg=String(f.get('message')).slice(0,1500)
          if(t.channel==='messenger') await fbSend(String(t.clientId).replace(/^fb:/,''),msg)
          else await send(t.clientId,msg)
          t.messages.push({t:new Date().toISOString(),from:'conseiller',text:msg}); t.status='en_attente_client'
        }
        t.updated=new Date().toISOString(); await store.setJSON('t/'+t.ref,t)
      }
    }
    if(action==='prospect'){
      const store=getStore('bot-prospects')
      const entreprise=String(f.get('entreprise')||'').trim()
      if(entreprise){
        const all=await kvListAll(store,'p/')
        const dup=all.find(x=>norm(x.entreprise)===norm(entreprise)&&(norm(x.contact||'')===norm(String(f.get('contact')||''))||!f.get('contact')))
        if(!dup){
          const id='P-'+Date.now().toString(36).toUpperCase()
          await store.setJSON('p/'+id,{id,entreprise,ville:String(f.get('ville')||''),secteur:String(f.get('secteur')||''),
            besoin:String(f.get('besoin')||''),produit:String(f.get('produit')||''),contact:String(f.get('contact')||''),
            source:String(f.get('source')||''),priorite:String(f.get('priorite')||'moyenne'),
            status:'nouveau',nextAction:String(f.get('nextAction')||''),created:new Date().toISOString(),relances:0})
        }
      }
    }
    if(action==='prospect-status'){
      const store=getStore('bot-prospects'); const pr=await store.get('p/'+f.get('id'),{type:'json'}).catch(()=>null)
      if(pr){ pr.status=String(f.get('status')); if(pr.status==='relance') pr.relances=(pr.relances||0)+1
        pr.updated=new Date().toISOString(); await store.setJSON('p/'+pr.id,pr) }
    }
    if(action==='settings'){
      const prev=await getSettings().catch(()=>({}))
      await getStore('bot-settings').setJSON('settings',{...prev,
        pauseWhatsapp:f.get('pauseWhatsapp')==='1',pauseMessenger:f.get('pauseMessenger')==='1',
        pauseProspection:f.get('pauseProspection')==='1',
        // Ancien formulaire sans le marqueur : conserver la pause e-mails (ne jamais relancer par accident)
        pauseProspectionEmails:f.get('pauseProspectionEmails_present')==='1'?f.get('pauseProspectionEmails')==='1':prev.pauseProspectionEmails!==false,
        updated:new Date().toISOString()})
    }
    if(action==='report'){
      const period=String(f.get('period')||'daily'); await scheduledReport(period)
    }
    if(action==='control'){
      const msg=await handleControlPost(f)
      return new Response(null,{status:303,headers:{location:'/dashboard?key='+key+'&msg='+encodeURIComponent(msg)}})
    }
    return new Response(null,{status:303,headers:{location:'/dashboard?key='+key}})
  }
  // --- Export CSV prospects ---
  const prospects=(await kvListAll(getStore('bot-prospects'),'p/')).sort((a,b)=>b.created.localeCompare(a.created))
  if(url.searchParams.get('export')==='prospects'){
    const csv='entreprise;ville;secteur;besoin;produit;contact;source;priorite;statut;prochaine_action\n'
      +prospects.map(p=>[p.entreprise,p.ville,p.secteur,p.besoin,p.produit,p.contact,p.source,p.priorite,p.status,p.nextAction].map(x=>'"'+String(x||'').replace(/"/g,'""')+'"').join(';')).join('\n')
    return new Response(csv,{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="prospects-universal-move.csv"'}})
  }
  if(url.searchParams.get('panel')==='json'){
    return new Response(JSON.stringify(await ctrlState()),{headers:{'content-type':'application/json; charset=utf-8'}})
  }
  const panelState=await ctrlState().catch(()=>null)
  const users=(await kvListAll(getStore('bot-users'),'u/')).sort((a,b)=>b.last.localeCompare(a.last))
  let tickets=(await kvListAll(getStore('bot-tickets'),'t/')).sort((a,b)=>b.updated.localeCompare(a.updated))
  const settings=await getSettings()
  const q=(url.searchParams.get('q')||'').toLowerCase()
  if(q){
    if(/conseiller|sans reponse|tsy voavaly|nouveau/.test(q)) tickets=tickets.filter(t=>t.status==='nouveau')
    else if(/urgent|maika/.test(q)) tickets=tickets.filter(t=>t.urgence==='haute'&&!['resolu','ferme'].includes(t.status))
    else if(/paye|nandoa|livraison/.test(q)) tickets=tickets.filter(t=>/paiement|commande/.test(t.motif))
    else tickets=tickets.filter(t=>JSON.stringify(t).toLowerCase().includes(q))
  }
  const open=tickets.filter(t=>!['resolu','ferme'].includes(t.status))
  const today=eatNow().toISOString().slice(0,10)
  const report=await buildReport('daily')
  const ticketHtml=t=>'<div class="card"><b>'+esc(t.ref)+'</b> <span class="badge '+(t.urgence==='haute'?'red':'')+'">'+esc(t.urgence)+'</span> <span class="badge">'+esc(t.status)+'</span><br>'
    +esc(t.channel)+' • '+esc(t.name||t.clientId)+' • '+esc(t.lang)+' • '+esc(t.motif)+(t.product?' • '+esc(t.product):'')+'<br>'
    +'<small>'+esc(t.created.replace('T',' ').slice(0,16))+' UTC • alerte : '+esc(t.alertStatus)+'</small>'
    +t.messages.slice(-6).map(m=>'<div class="msg '+esc(m.from)+'">'+esc(m.from)+' : '+esc(m.text)+'</div>').join('')
    +(t.notes.length?'<div class="msg note">Notes : '+t.notes.map(n=>esc(n.text)).join(' | ')+'</div>':'')
    +'<form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="ticket"><input type="hidden" name="ref" value="'+esc(t.ref)+'">'
    +'<textarea name="message" placeholder="Répondre au client…" rows="2"></textarea>'
    +'<div class="row"><button name="op" value="repondre">📩 Répondre</button><button name="op" value="prendre">✋ Prendre</button>'
    +'<button name="op" value="resolu">✅ Résolu</button><button name="op" value="rouvrir">↩️ Rouvrir</button></div>'
    +'<input name="note" placeholder="Note privée…"><button name="op" value="note">📝 Note</button></form></div>'
  const prospectHtml=p=>'<div class="card"><b>'+esc(p.entreprise)+'</b> <span class="badge">'+esc(p.status)+'</span> <span class="badge">'+esc(p.priorite)+'</span><br>'
    +esc([p.ville,p.secteur,p.besoin,p.produit].filter(Boolean).join(' • '))+'<br>'
    +(p.contact?esc(p.contact)+'<br>':'')+(p.source?'<a href="'+esc(p.source)+'">source</a> ':'')
    +'<small>prochaine action : '+esc(p.nextAction||'—')+' • relances : '+(p.relances||0)+'/2</small>'
    +'<form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="prospect-status"><input type="hidden" name="id" value="'+esc(p.id)+'">'
    +'<div class="row"><button name="status" value="contacte">Contacté</button><button name="status" value="relance">Relance</button>'
    +'<button name="status" value="repondu">Répondu</button><button name="status" value="optout">⛔ Opt-out</button><button name="status" value="client">Client</button></div></form></div>'
  const draft='Objet — Besoin de licences pour votre équipe ?\n\nBonjour,\n\nJe vous contacte au nom d\'Your Shop au sujet de [besoin vérifié]. Avez-vous déjà prévu les licences nécessaires pour votre équipe ? Si vous me précisez les outils, le nombre de postes et la durée souhaitée, je pourrai vous proposer un devis adapté.\n\nBien cordialement,\n[Signature professionnelle validée]\nSi vous préférez ne plus recevoir de propositions de notre part, dites-le-nous simplement en réponse.'
  const html='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0b1220"><link rel="icon" href="/icon.png"><title>Universal Hub Bot</title>'
    +'<style>body{font-family:system-ui;margin:0;background:#f4f7fb;color:#12233d}header{background:#0b2a5b;color:#fff;padding:16px}main{max-width:900px;margin:auto;padding:12px}'
    +'.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.stat,.card{background:#fff;border-radius:14px;padding:14px;margin:10px 0;box-shadow:0 1px 4px #0002}'
    +'.stat b{font-size:28px;display:block}.badge{background:#e3ecff;border-radius:99px;padding:2px 9px;font-size:12px}.red{background:#ffd9d9}'
    +'input,textarea,select{width:100%;box-sizing:border-box;padding:11px;margin:5px 0;border:1px solid #cbd6e6;border-radius:10px;font-size:16px}'
    +'button{background:#0b6bcb;color:#fff;border:0;border-radius:10px;padding:11px 14px;margin:4px 2px;font-size:15px}.row{display:flex;flex-wrap:wrap}'
    +'.msg{background:#eef4ff;border-radius:10px;padding:8px;margin:6px 0}.msg.conseiller{background:#e6f7e9}.msg.note{background:#fff6d9}pre{white-space:pre-wrap;background:#fff;border-radius:14px;padding:14px}h2{margin:22px 0 4px}</style>'
    +'<header><h1>🌐 Universal Hub Bot</h1><p>Tickets, clients, prospects et rapports — contrôle depuis le téléphone</p></header><main>'
    +(panelState?ctrlPanelHtml(key,panelState,url.searchParams.get('msg')||''):'')
    +'<div class="stats"><div class="stat"><b>'+open.length+'</b>tickets ouverts</div><div class="stat"><b>'+open.filter(t=>t.urgence==='haute').length+'</b>urgents</div>'
    +'<div class="stat"><b>'+users.length+'</b>clients bot</div><div class="stat"><b>'+prospects.length+'</b>prospects</div></div>'
    +'<form method="get"><input type="hidden" name="key" value="'+esc(KEY)+'"><input name="q" value="'+esc(url.searchParams.get('q')||'')+'" placeholder="🔎 Ex. demandes de conseiller sans réponse, urgents, efa nandoa…"><button>Rechercher</button></form>'
    +'<h2>🎫 Tickets assistance</h2>'+(tickets.length?tickets.slice(0,50).map(ticketHtml).join(''):'<p>Aucun ticket.</p>')
    +'<h2>👥 Clients récents</h2>'+users.slice(0,20).map(u=>'<div class="card"><b>'+esc(u.name||'—')+'</b> '+esc(u.from)+' • '+u.count+' messages<br><small>'+esc(u.last.replace('T',' ').slice(0,16))+'</small><div class="msg">'+esc(u.messages.slice(-1)[0]?.text||'')+'</div></div>').join('')
    +'<h2>🎯 Prospection (compliant : sources autorisées, validation avant envoi)</h2>'
    +'<form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="prospect">'
    +'<input name="entreprise" required placeholder="Entreprise *"><input name="ville" placeholder="Ville"><input name="secteur" placeholder="Secteur (agence, école, PME…)">'
    +'<input name="besoin" placeholder="Besoin observé (fait, pas hypothèse)"><input name="produit" placeholder="Produit possible">'
    +'<input name="contact" placeholder="Contact professionnel publié pour cet usage"><input name="source" placeholder="Lien source">'
    +'<select name="priorite"><option>moyenne</option><option>haute</option><option>veille</option></select>'
    +'<label>Prochaine action <input type="date" name="nextAction"></label><button>➕ Ajouter prospect</button></form>'
    +'<p><a href="/dashboard?key='+key+'&export=prospects">⬇️ Export CSV prospects</a> • Relances max J+3/J+7, stop si réponse/opt-out.</p>'
    +(prospects.length?prospects.slice(0,50).map(prospectHtml).join(''):'<p>Aucun prospect. Ajoutez une piste vérifiée (lien source) — aucun scraping, aucun spam.</p>')
    +'<h2>✉️ Modèle e-mail (à valider avant envoi)</h2><pre>'+esc(draft)+'</pre>'
    +'<h2>📊 Rapport du jour</h2><pre>'+esc(report)+'</pre>'
    +'<form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="report"><select name="period"><option value="daily">Quotidien</option><option value="weekly">Hebdomadaire</option><option value="monthly">Mensuel</option></select><button>Générer + alerter</button></form>'
    +'<h2>⏸️ Pauses</h2><form method="post" action="/dashboard?key='+key+'"><input type="hidden" name="action" value="settings"><input type="hidden" name="pauseProspectionEmails_present" value="1">'
    +'<label><input type="checkbox" name="pauseWhatsapp" value="1" '+(settings.pauseWhatsapp?'checked':'')+'> Pause bot WhatsApp (assistance toujours ouverte)</label><br>'
    +'<label><input type="checkbox" name="pauseMessenger" value="1" '+(settings.pauseMessenger?'checked':'')+'> Pause bot Messenger</label><br>'
    +'<label><input type="checkbox" name="pauseProspection" value="1" '+(settings.pauseProspection?'checked':'')+'> Pause prospection (arrête aussi la collecte)</label><br>'
    +'<label><input type="checkbox" name="pauseProspectionEmails" value="1" '+(settings.pauseProspectionEmails!==false?'checked':'')+'> ⏸️ Pause e-mails prospection — collecte uniquement (aucun e-mail envoyé, collecte continue)</label><br><button>Enregistrer</button></form>'
    +'<p><small>Catalogue : <a href="/catalogue.html">catalogue web (produits exemple — remplacez par vos données)</a></small></p>'
    +'</main></html>'
  return new Response(html,{headers:{'content-type':'text/html; charset=utf-8'}})
}
export const config={path:'/dashboard'}
