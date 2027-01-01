// --- Universal Hub Bot : canal Messenger (Facebook Page) ---
// Source de vérité du canal Messenger. build-worker.mjs insère ce fichier
// tel quel dans worker.mjs (avant le routeur) : il réutilise les fonctions
// et données WhatsApp déjà définies (PRODUCTS, DETAILS, session, welcome,
// categoriesList, productDetail, interactiveAnswer, ruleAnswer, ...).
// Ne pas importer/exporter ici : c'est un fragment du Worker.
//
// Webhook : GET/POST /messenger
//   - GET  : vérification Meta (même VERIFY_TOKEN que WhatsApp)
//   - POST : événements "page" (entry[].messaging[]), signature
//            X-Hub-Signature-256 (HMAC APP_SECRET), comme WhatsApp
// Envoi : POST graph.facebook.com/<GRAPH_VERSION>/me/messages
//   avec le secret PAGE_ACCESS_TOKEN (token de la Page Facebook).
//   Sans ce secret, le webhook répond 200 mais n'envoie rien (log explicite).
//
// Conversion des réponses WhatsApp -> Messenger :
//   string        -> texte (markdown * retiré, tronqué à 2000 car.)
//   {buttons}     -> texte + quick replies (payload = id du bouton)
//   {list}        -> texte + quick replies (payload = id de la ligne, max 13)
//   {cta}         -> button template web_url (Hividy / Catalogue web)
// Les payloads sont les mêmes ids que WhatsApp (menu:produits, cat:ia:0,
// prod:4, lang:fr, nav:retour...) : interactiveAnswer() est réutilisé tel quel.
// Session Messenger : id préfixé "fb:" pour ne pas collisionner avec WhatsApp
// (langue persistée en KV sous lang/fb:<psid>, journal sous u/fb:<psid>).

function fbText(t){ return String(t||'').replace(/\*/g,'').slice(0,2000) }
function fbQuickReplies(items){
  return items.slice(0,13).map(b=>({content_type:'text',title:String(b.title||'').slice(0,20),payload:b.id}))
}
function fbConvert(msg){
  if(typeof msg==='string') return {text:fbText(msg)}
  if(msg.buttons) return {text:fbText(msg.buttons.body),quick_replies:fbQuickReplies(msg.buttons.buttons)}
  if(msg.list){
    const rows=(msg.list.sections||[]).flatMap(s=>s.rows||[])
    const body=msg.list.body+(rows.length?'\n\n'+rows.map(r=>'• '+r.title+(r.description?' — '+r.description:'')).join('\n'):'')
    return {text:fbText(body),quick_replies:fbQuickReplies(rows)}
  }
  if(msg.cta) return {attachment:{type:'template',payload:{template_type:'button',text:fbText(msg.cta.body).slice(0,640),
    buttons:[{type:'web_url',url:msg.cta.url,title:String(msg.cta.button_text||'Ouvrir').slice(0,20)}]}}}
  return null
}
async function fbSend(psid,msg){
  const message=fbConvert(msg)
  if(!message) return
  if(!env.PAGE_ACCESS_TOKEN){ console.error('Messenger: PAGE_ACCESS_TOKEN manquant, réponse non envoyée'); return }
  const url='https://graph.facebook.com/'+(env.GRAPH_VERSION||'v21.0')+'/me/messages'
  try{
    const result=await fetch(url,{method:'POST',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+env.PAGE_ACCESS_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify({recipient:{id:psid},messaging_type:'RESPONSE',message})})
    if(!result.ok) console.error('Messenger Meta HTTP '+result.status)
  }catch(e){ console.error('fbSend '+e.message) }
}
// Recherche produit par nom sur Messenger : fiche complète du meilleur
// résultat + quick replies vers les autres résultats éventuels.
function fbProductSearch(text,s){
  const found=findProducts(text)
  if(!found.length) return null
  s.product=found[0]
  const replies=productDetail(found[0],s.lang==='fr')
  if(found.length>1){
    const fr=s.lang==='fr'
    replies.push({buttons:{body:fr?'Autres offres proches :':'Misy offre hafa akaiky :',footer:FOOTER,
      buttons:found.slice(1,4).map(x=>({id:'prod:'+PRODUCTS.indexOf(x),title:(x.e+' '+x.n).slice(0,20)}))}})
  }
  return replies
}
async function fbHandleEvent(ev){
  const psid=ev.sender?.id
  if(!psid||ev.message?.is_echo) return // ignorer nos propres échos, delivery/read, etc.
  const payload=ev.message?.quick_reply?.payload||ev.postback?.payload||null
  const text=ev.message?.text||null
  if(!payload&&!text) return
  const s=session('fb:'+psid); await loadLang(s)
  if(payload){
    const id=payload==='GET_STARTED'?'menu:home':payload
    await logUse('fb:'+psid,'','[messenger bouton] '+id)
    if(id==='lang:mg'||id==='lang:fr'){ s.lang=id.slice(5); s.langExplicit=true; await saveLang(s) }
    if(id==='support:human'||id.startsWith('support:')&&id!=='support:home'){
      const {ticket,created}=await createTicket(s,'messenger','['+(id==='support:human'?'assistance':id.slice(8))+'] demande via menu support','')
      await fbSend(psid,ticketAck(ticket,s.lang==='fr',created)); return
    }
    const replies=withNav(interactiveAnswer(id,s),s)
    for(const r of replies) await fbSend(psid,r)
    return
  }
  await logUse('fb:'+psid,'',text)
  const settings=await getSettings()
  if(norm(text)==='menu'&&s.humanPaused){ s.humanPaused=false; s.ticketRef=null }
  else if(isHumanRequest(text)||/efa nandoa|deja paye|paye mais pas|nandoa.*tsy nahazo/.test(norm(text))){
    const {ticket,created}=await createTicket(s,'messenger',text,'')
    await fbSend(psid,ticketAck(ticket,s.lang==='fr',created)); return
  }
  else if(s.humanPaused){
    const t=await appendToTicket(s,text)
    if(t){ await fbSend(psid,(s.lang==='fr'?'Bien reçu, ajouté à votre dossier ':'Voaray tompoko, nampiana tamin\'ny dossier-nao ')+t.ref+'.'); return }
  }
  if(settings.pauseMessenger||ctrlPower(settings)!=='on'){ await fbSend(psid,'Your Shop : le bot Messenger est en pause, un conseiller vous répondra 7j/7, 08h-20h. Écrivez ASSISTANCE pour ouvrir un dossier.'); return }
  if(isLangCommand(text)){
    for(const r of withNav([languageChooser()],s)) await fbSend(psid,r)
    return
  }
  const lang0=detectLang(text); if(lang0&&!s.langExplicit) s.lang=lang0
  if(isCatalogueWebCommand(text)){
    for(const r of withNav(catalogueWeb(s.lang==='fr'),s)) await fbSend(psid,r)
    return
  }
  const intent=classify(text)
  const INTENT_FIRST=['livraison','non_recu','incident','remboursement','annulation','renouvellement','promotion','compatibilite','appareils','compte','usage','activation','formules','lien','changement_duree','changement_produit','choix_duree']
  let replies=(intent&&INTENT_FIRST.includes(intent))?intentAnswer(intent,text,s):null
  if(!replies) replies=await aiAnswer(text,s)
  if(!replies){
    // Nom de produit tapé directement (ex. "Design Pro") -> fiche complète,
    // sauf si la question porte sur prix/durée/paiement (ruleAnswer gère).
    const n=norm(text)
    if(!/ohatrinona|combien|vidiny|prix|tarif|maharitra|duree|mvola|orange money|airtel|paiement|budget|lafo|cher/.test(n))
      replies=fbProductSearch(text,s)
  }
  if(!replies) replies=ruleAnswer(text,s)
  replies=withNav(replies,s)
  s.history.push({role:'user',content:text},{role:'assistant',content:replies.map(r=>typeof r==='string'?r:'[interface]').join('\n')})
  s.history=s.history.slice(-12)
  for(const r of replies) await fbSend(psid,r)
}
async function handleMessenger(req){
  try{
    const url=new URL(req.url)
    if(req.method==='GET'){
      const q=url.searchParams
      if(q.get('hub.mode')==='subscribe'&&q.get('hub.verify_token')===env.VERIFY_TOKEN)
        return new Response(q.get('hub.challenge'),{status:200})
      return new Response('',{status:403})
    }
    if(req.method!=='POST') return new Response('',{status:405})
    const raw=new Uint8Array(await req.arrayBuffer())
    const actual=req.headers.get('x-hub-signature-256')||''
    const expected=await signature(raw)
    if(!safeEqual(actual,expected)) return new Response('',{status:403})
    const data=JSON.parse(new TextDecoder().decode(raw))
    if(data.object==='page'){
      for(const entry of data.entry||[])
        for(const ev of entry.messaging||[]) await fbHandleEvent(ev)
    }
    return new Response('EVENT_RECEIVED',{status:200})
  }catch(e){ console.error('messenger '+e.message); return new Response('EVENT_RECEIVED',{status:200}) }
}
