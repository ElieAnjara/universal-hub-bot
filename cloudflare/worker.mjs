// Bot WhatsApp Your Shop v8 Universal Hub Bot — Cloudflare Workers (généré par build-worker.mjs, ne pas éditer à la main)
// Intentions analysées avant toute recherche produit. IA conversationnelle
// optionnelle via AI_API_KEY (API compatible OpenAI), secours naturel sinon.
// env = bindings Workers (secrets + vars), assigné à chaque requête dans fetch()
let env = {}
// Shim Netlify Blobs -> Cloudflare KV (binding BOT_KV)
// stores: 'bot-sessions' (lang/<numéro>), 'bot-users' (u/<numéro>)
function getStore(name){
  const kv = env.BOT_KV
  const pfx = name + ':'
  return {
    async get(key){ if(!kv) return null; return await kv.get(pfx + key, 'json') },
    async setJSON(key, value){ if(!kv) return; await kv.put(pfx + key, JSON.stringify(value)) },
    async list({prefix} = {}){ if(!kv) return {blobs:[]};
      const out = []; let cursor
      do { const r = await kv.list({prefix: pfx + (prefix || ''), cursor})
        for(const k of r.keys) out.push({key: k.name.slice(pfx.length)})
        cursor = r.list_complete ? undefined : r.cursor } while(cursor)
      return {blobs: out} }
  }
}
const PRODUCTS = [{"e": "🤖", "n": "AI Assistant Pro", "p": "10 000 Ar", "l": "https://example.com/product/ai-assistant-pro", "s": "Disponible"}, {"e": "🎨", "n": "Design Pro", "p": "8 000 Ar", "l": "https://example.com/product/design-pro", "s": "Disponible"}, {"e": "🎥", "n": "Video Editor Pro", "p": "15 000 Ar", "l": "https://example.com/product/video-editor-pro", "s": "Disponible"}, {"e": "📺", "n": "Streaming Plus", "p": "12 000 Ar", "l": "https://example.com/product/streaming-plus", "s": "Disponible"}, {"e": "🎵", "n": "Music Premium", "p": "9 000 Ar", "l": "https://example.com/product/music-premium", "s": "Disponible"}, {"e": "💼", "n": "Office Suite", "p": "20 000 Ar", "l": "https://example.com/product/office-suite", "s": "Disponible"}, {"e": "☁️", "n": "Cloud Storage 200 Go", "p": "18 000 Ar", "l": "https://example.com/product/cloud-storage", "s": "Disponible"}, {"e": "🔒", "n": "VPN Secure", "p": "7 000 Ar", "l": "https://example.com/product/vpn-secure", "s": "Disponible"}, {"e": "🎓", "n": "Online Course", "p": "25 000 Ar", "l": "https://example.com/product/online-course", "s": "Disponible"}, {"e": "📣", "n": "Social Ads Starter", "p": "30 000 Ar", "l": "https://example.com/product/social-ads", "s": "Disponible"}, {"e": "🎮", "n": "Gaming Pass", "p": "14 000 Ar", "l": "https://example.com/product/gaming-pass", "s": "Disponible"}, {"e": "📦", "n": "Other Service", "p": "5 000 Ar", "l": "https://example.com/product/other-service", "s": "Disponible"}]
const DETAILS = [{"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}, {"d": "1 mois", "t": "Exemple — remplacez par vos conditions", "f": ["Produit exemple du template open source.", "Remplacez ce catalogue par vos propres produits, prix et liens."]}]
const PAYMENT = 'MVola, Orange Money, Airtel Money'
const sessions = new Map() // wa_id -> {product, lang, greeted, history:[{role,content}], ts}
function session(id){
  let s = sessions.get(id)
  if(!s || Date.now()-s.ts > 6*3600*1000){ s = {id, product:null, lang:'mg', langExplicit:false, langLoaded:false, greeted:false, history:[], ts:Date.now()}; sessions.set(id,s) }
  s.id=id; s.ts = Date.now(); return s
}
// Langue choisie explicitement : persistée dans Netlify Blobs (survit aux redémarrages)
async function loadLang(s){
  if(s.langLoaded) return; s.langLoaded=true
  try{ const v=await getStore('bot-sessions').get('lang/'+s.id,{type:'json'})
    if(v&&(v.lang==='mg'||v.lang==='fr')){ s.lang=v.lang; s.langExplicit=true } }catch(e){}
}
async function saveLang(s){
  try{ await getStore('bot-sessions').setJSON('lang/'+s.id,{lang:s.lang,ts:new Date().toISOString()}) }catch(e){ console.error('saveLang '+e.message) }
}
function isLangCommand(text){
  const n=norm(text)
  return /^(langue|langues|fiteny|language|mifidy langue|misafidy fiteny|changer de langue|changer langue|choisir la langue|ovay ny fiteny|ovay ny langue)$/.test(n)
    || /mifidy langue|changer de langue|misafidy fiteny/.test(n)
}
function languageChooser(){
  return {buttons:{body:'🌐 *Langue / Fiteny*\n\nSafidio ny fiteny tianao ampiasaina / Choisissez votre langue :',
    footer:FOOTER,buttons:[
    {id:'lang:mg',title:'🇲🇬 Malagasy'},
    {id:'lang:fr',title:'🇫🇷 Français'},
    {id:'nav:retour',title:'↩️ Hiverina'}]}}
}
function norm(s){ return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim() }
function detectLang(t){
  const fr = /\b(bonjour|bonsoir|salut|merci|combien|prix|je|vous|est|pour|avec|disponible|acheter|comment|quel|quelle|duree|paiement)\b/
  const mg = /\b(salama|manao ahoana|misaotra|ohatrinona|misy|ve|aho|ianao|tompoko|ilaina|vidiny|maharitra|firy|ahoana|mbola|veloma|azafady)\b/
  const n = norm(t); const f = fr.test(n), m = mg.test(n)
  if(f && !m) return 'fr'; if(m) return 'mg'; return null
}
function line(p){ return p.e+' '+p.n+' — '+p.p+(p.s&&p.s!=='Disponible'?' ('+p.s+')':'')+'\n🔗 '+p.l }
function chunks(list,size){ const out=[]; for(let i=0;i<list.length;i+=size) out.push(list.slice(i,i+size)); return out }
function findProducts(q){
  const stop=['misy','ve','prix','vidiny','ohatrinona','combien','disponible','ahoana','maharitra','firy','mois','volana','taona','an','coute','cherche','mitady','ilaina','besoin','pour','avec','quel','quelle','est','les','des','une','dans','sur','tompoko','azafady','svp','merci','misaotra']
  const words = norm(q).split(' ').filter(w=>w.length>=3 && !stop.includes(w) && !/^\d+$/.test(w))
  if(!words.length) return []
  // Prix mentionné dans la question, ex. "70 000" ou "70000" -> 70000
  const digits=(q||'').replace(/[^0-9]/g,'')
  const askedPrice = digits.length>=4 ? parseInt(digits,10) : null
  const scored = PRODUCTS.map(p=>{
    const n = norm(p.n); const toks=n.split(' '); let score = 0, nameScore = 0, matched = 0
    for(const w of words){ if(toks.includes(w)){ score+=3; nameScore+=3; matched++ } else if(n.includes(w)){ score+=2; nameScore+=2; matched++ } }
    if(norm(q).includes(n) && n.length>3) score+=5
    if(askedPrice && parseInt(p.p.replace(/[^0-9]/g,''),10)===askedPrice) score+=10
    score -= Math.min(1, Math.max(0,toks.length-words.length)*0.25) // nom le plus proche d'abord (Design Pro avant Design 1 An)
    return {p,score,nameScore,matched}
  }).filter(x=>x.nameScore>=2 && x.score>=1.5).sort((a,b)=>b.score-a.score)
  const strict = scored.filter(x=>x.matched>=words.length)
  return (strict.length?strict:scored).slice(0,6).map(x=>x.p)
}
const R = {
  greetMg:["Salama tompoko 😊 Inona no azonay anampiana anao androany ?","Manao ahoana tompoko ! Inona no ilainao ?"],
  greetFr:["Bonjour 😊 Bienvenue chez Your Shop ! Comment puis-je vous aider ?"],
  eveningFr:["Bonsoir ! Que puis-je faire pour vous ?"],
  thanksMg:["Tsy misy fisaorana tompoko 😊","Mankasitraka tompoko 😊 Mbola misy azoko anampiana ve ?"],
  thanksFr:["Avec plaisir 😊","Je vous en prie 😊 Autre chose ?"],
  byeMg:["Veloma tompoko, mirary soa ho anao 😊"],
  byeFr:["Au revoir, et merci de votre visite chez Your Shop 😊"],
  okMg:["D'accord tompoko 😊"], okFr:["D'accord 😊"],
  thinkMg:["Tsy maninona tompoko, afaka miverina eto foana ianao rehefa vonona 😊"],
  thinkFr:["Pas de souci, prenez votre temps 😊 Je reste disponible quand vous serez prêt."],
  clarifyMg:["Azafady tompoko, afaka hazavainao kely ve izay ilainao ? 😊"],
  clarifyFr:["Pardon, pouvez-vous préciser ce qu'il vous faut ? 😊"],
}
function pick(arr,s){ return arr[Math.floor(Math.random()*arr.length)] }
function durationOf(p){
  const n = norm(p.n)
  if(/12 mois|1 an|1 taona/.test(n)) return '12 mois / 1 taona'
  if(/6 mois/.test(n)) return '6 mois'
  if(/3 mois/.test(n)) return '3 mois'
  if(/7 jours/.test(n)) return '7 jours'
  if(/14 jours/.test(n)) return '14 jours'
  return null
}
function ruleAnswer(text, s){
  const raw = text.trim(); const n = norm(raw)
  const lang = detectLang(raw); if(lang && !s.langExplicit) s.lang = lang
  const fr = s.lang==='fr'
  // Catalogue / menu : uniquement sur demande explicite
  if(/budget/.test(n)){
    const digits=raw.replace(/[^0-9]/g,''); const budget=digits.length>=4?parseInt(digits,10):null
    if(budget){
      const fits=PRODUCTS.filter(x=>x.s==='Disponible'&&parseInt(x.p.replace(/[^0-9]/g,''),10)<=budget)
        .sort((a,b)=>parseInt(b.p.replace(/[^0-9]/g,''),10)-parseInt(a.p.replace(/[^0-9]/g,''),10)).slice(0,5)
      if(fits.length) return ['💰 *Budget : '+budget.toLocaleString('fr-FR')+' Ar*\n\nIreto misy offres mety aminao tompoko :\n\n'+fits.map(line).join('\n\n')]
    }
    return [fr?'Quel est votre budget environ ?':'Ohatrinona ny budget-nao tompoko ?']
  }
  if(n==='menu') return [mainMenuList(fr)]
  if(isCatalogueWebCommand(raw)) return catalogueWeb(fr)
  if(/^(catalogue|produits|produit|liste|rehetra|3|0|start|commencer)$/.test(n) || /produits rehetra|liste des produits|voir le catalogue|ny produits rehetra/.test(n)){
    return [categoriesList(fr,0)]
  }
  if(n==='promo'||n==='promotions') return interactiveAnswer('menu:promo',{lang:s.lang})
  if(n==='support'||n==='fanampiana'){ s.support=true; return [supportList(fr)] }
  if(n==='commande'||n==='commandes') return interactiveAnswer('menu:orders',{lang:s.lang})
  if(n==='retour') return [welcome(s)]
  if(isLangCommand(raw)) return [languageChooser()]
  if(/^(1|vidiny|prix)$/.test(n)) return [env.PRICE_INFO || (fr?'Dites-moi le produit qui vous intéresse et je vous donne son prix 😊':'Lazao ahy ny produit tadiavinao dia omeko ny vidiny 😊')]
  if(/^(2|ora|horaire|horaires)$/.test(n)) return [fr?'Nous sommes ouverts 7j/7, de 08h à 20h 😊':'Misokatra 7 andro amin\'ny 7 izahay, amin\'ny 08h ka hatramin\'ny 20h 😊']
  // Salutations
  if(/^(salama|manao ahoana|salut|slt|cc|hello|hi|bonjour|bonsoir|bonne journee|bonne soiree)\b/.test(n) && n.split(' ').length<=5){
    if(!s.langExplicit && /bonsoir|bonne soiree/.test(n)) return [welcome({lang:'fr'})]
    if(!s.langExplicit && fr && /bonjour|salut/.test(n)) return [welcome({lang:'fr'})]
    if(s.greeted) return [fr?'Oui, je suis là 😊 Que puis-je faire pour vous ?':'Eny tompoko, eto foana aho 😊 Inona no ilainao ?']
    s.greeted = true; return [welcome(s)]
  }
  if(/mbola misy olona|misy olona ve|quelqu un|il y a quelqu/.test(n))
    return [fr?'Oui, je suis là 😊 Comment puis-je vous aider ?':'Eny tompoko, afaka manampy anao aho 😊']
  if(/robot|olona ve ianao|tu es un robot|etes vous un robot|humain/.test(n))
    return [fr?'Je suis l\'assistant automatique de Your Shop 🤖 Je peux vous renseigner sur nos produits, prix et commandes.':'Bot automatique an\'ny Your Shop aho 🤖 Afaka manampy anao amin\'ny produits, vidiny ary commande aho.']
  // Remerciements / au revoir / accord / réflexion
  if(/misaotra|merci|mankasitraka/.test(n)) return [pick(fr?R.thanksFr:R.thanksMg,s)]
  if(/^(veloma|au revoir|bonne nuit|tafandria mandry|a plus|bye)\b/.test(n)) return fr?R.byeFr:R.byeMg
  if(/^(ok|okay|d accord|eny|oui|voaray|mety|parfait|super|tsara)$/.test(n)) return fr?R.okFr:R.okMg
  if(/hieritreritra|mbola hisaina|je vais reflechir|je reflechis|plus tard|amin ny manaraka/.test(n)) return fr?R.thinkFr:R.thinkMg
  // Réclamation
  if(/tsy mandeha|ne marche pas|ne fonctionne pas|probleme|olana|bug|erreur|bloque|tsy tafiditra|mot de passe/.test(n))
    return [fr?'Je suis désolé pour ce souci. Pouvez-vous me décrire ce qui s\'affiche quand vous essayez de vous connecter ?':'Miala tsiny amin\'izany tompoko. Inona ilay olana miseho rehefa miditra ianao ?']
  // Négociation / budget
  if(/lafo|trop cher|\bcher\b|reduction|remise|discount|mihena|ambany kokoa/.test(n)){
    const p = s.product
    return [fr?('Je comprends. '+(p?'Pour '+p.n+', le prix est de '+p.p+'. ':'')+'Quel est votre budget environ, que je cherche l\'offre qui vous convient ?')
              :('Azoko tsara tompoko. '+(p?'Ny '+p.n+' dia '+p.p+'. ':'')+'Ohatrinona eo ho eo ny budget-nao mba hijereko izay offre mety aminao ?')]
  }
  // Paiement
  if(/mvola|orange money|airtel|paiement|payer|fandoavana|andoavana|carte bancaire/.test(n)){
    const p = s.product
    return [(fr?'Oui, nous acceptons '+PAYMENT+'. ':'Eny tompoko, mety ny '+PAYMENT+'. ')+
      (p?(fr?'Pour commander '+p.n+' ('+p.p+'), c\'est ici :\n🔗 '+p.l:'Raha hividy '+p.n+' ('+p.p+') ianao dia eto :\n🔗 '+p.l)
        :(fr?'Le paiement se fait sur example.com, sur la page du produit.':'Ny paiement dia atao ao amin\'ny example.com, ao amin\'ny pejin\'ny produit.'))]
  }
  // Procédure d'achat
  if(/ahoana.*(ahazoana|mividy|commande)|comment (acheter|commander|ca marche|obtenir)|procedure|etapes/.test(n)){
    const p = s.product
    const steps = fr
      ? 'C\'est simple 😊\n1️⃣ Ouvrez le lien du produit\n2️⃣ Créez votre compte sur example.com\n3️⃣ Payez en Ariary ('+PAYMENT+')\n4️⃣ Vous recevez votre accès, en général sous 5 à 15 minutes'
      : 'Tsotra izany tompoko 😊\n1️⃣ Sokafy ny lien produit\n2️⃣ Mamoròna compte ao amin\'ny example.com\n3️⃣ Aloavy amin\'ny Ariary ('+PAYMENT+')\n4️⃣ Mahazo ny accès ianao, matetika ao anatin\'ny 5 ka hatramin\'ny 15 minitra'
    return [steps + (p?'\n\n'+line(p):'')]
  }
  // Changement de durée en contexte : "Et pour un an ?", "ary raha herintaona ?"
  if(s.product && /(un an|1 an|12 mois|herintaona|taona iray|enim bolana|6 mois|telo volana|3 mois)/.test(n) && !/ohatrinona|combien|prix|vidiny/.test(n)){
    const base = norm(s.product.n).split(' ')[0]
    const want = /enim|6 mois/.test(n) ? /6 mois/ : /telo|3 mois/.test(n) ? /3 mois/ : /12 mois|1 an/
    const alt = PRODUCTS.find(p=>norm(p.n).split(' ')[0]===base && want.test(norm(p.n)) && p!==s.product)
    if(alt){ s.product = alt; return [fr?('Pour cette durée, voici l\'offre 😊\n'+line(alt)):('Ho an\'io faharetana io, ity ny offre tompoko 😊\n'+line(alt))] }
    return [fr?('Je n\'ai pas cette durée pour '+s.product.n+' ; l\'offre actuelle est '+s.product.p+'.\n🔗 '+s.product.l):('Tsy misy io faharetana io ho an\'ny '+s.product.n+' tompoko ; ny offre misy dia '+s.product.p+'.\n🔗 '+s.product.l)]
  }
  // Durée (contexte)
  if(/maharitra|duree|combien de temps|firy volana|firy andro/.test(n)){
    const found = findProducts(raw); if(found.length) s.product = found[0]
    const p = s.product
    if(p){ const d = durationOf(p)
      return [d ? (fr?('L\'offre '+p.n+' dure '+d+', pour '+p.p+'.') : ('Ny '+p.n+' dia maharitra '+d+', '+p.p+' ny vidiny.'))
                : (fr?('Pour '+p.n+' ('+p.p+'), la durée exacte est indiquée sur sa page :\n🔗 '+p.l) : ('Ho an\'ny '+p.n+' ('+p.p+'), ao amin\'ny pejiny ny faharetana marina :\n🔗 '+p.l))] }
    return [fr?'De quel produit parlez-vous ? 😊':'Produit inona no tianao ho fantatra ny faharetany tompoko ?']
  }
  // Prix (contexte ou produit nommé)
  if(/ohatrinona|combien|vidiny|prix|tarif/.test(n)){
    const found = findProducts(raw); if(found.length) s.product = found[0]
    const p = s.product
    if(p) return [(fr?('Le '+p.n+' est à '+p.p+(p.s!=='Disponible'?' (actuellement en rupture de stock)':'')+'.')
                     :('Ny '+p.n+' dia '+p.p+(p.s!=='Disponible'?' (rupture de stock amin\'izao)':'')+' tompoko.'))+'\n🔗 '+p.l]
    return [fr?'Pour quel produit souhaitez-vous le prix ? 😊':'Produit inona no tianao ho fantatra ny vidiny tompoko ?']
  }
  // Disponibilité / recherche produit
  const found = findProducts(raw)
  if(found.length){
    s.product = found[0]
    const head = fr ? 'Voici ce que nous avons 😊' : 'Ireto no misy ato aminay tompoko 😊'
    return [head+'\n\n'+found.map(line).join('\n\n')+'\n\n'+(fr?'Le paiement se fait sur example.com ('+PAYMENT+').':'Ny paiement dia ao amin\'ny example.com ('+PAYMENT+').')]
  }
  if(/misy|disponible|avez vous|chercher|mitady|ilaina|besoin/.test(n))
    return [fr?'Je n\'ai pas trouvé ce produit dans notre catalogue. Pouvez-vous me donner son nom exact, ou un produit similaire qui vous intéresserait ?'
              :'Tsy hitako ato amin\'ny catalogue-nay io produit io tompoko. Afaka omenao ahy ve ny anarany marina, sa misy produit hafa mitovitovy tianao ?']
  return fr?R.clarifyFr:R.clarifyMg
}

// Modèle d'intentions entraîné sur les 10 000 expressions Your Shop
const INTENT_MODEL = {"salutation": {}, "presence": {}, "merci": {"misaotra": 37.1, "merci": 29.1}, "fin": {"bonne": 23.5}, "precision": {}, "choix_position": {}, "ambiguite": {}, "refus": {}, "paiement_signale": {"efa": 22.1, "vola": 14.9}, "humain": {}, "budget": {"000": 2166.2, "inona": 553.8, "budget": 511.4, "misy": 477.9, "maximum": 423.0, "amin": 388.7, "mihoatra": 306.0, "streaming": 306.0, "mety": 303.8, "moins": 278.8, "offre": 260.1, "peux": 259.7, "raha": 237.2, "tsy": 193.4, "ananako": 173.3, "atolotrareo": 173.3, "tetibola": 173.3, "pelatanako": 173.3, "latsaky": 173.3, "mettre": 173.3, "abonnements": 173.3, "depasser": 173.3, "autour": 173.3, "suggestions": 173.3, "logiciel": 173.3, "design": 173.3, "formation": 173.3, "outil": 173.3, "montage": 173.3, "appli": 173.3, "musique": 173.3, "choisir": 173.3, "100": 173.3, "120": 173.3, "150": 173.3, "180": 173.3, "200": 173.3, "250": 173.3, "280": 173.3, "300": 173.3, "350": 173.3, "500": 173.3, "azo": 171.8, "abonnement": 171.4, "choix": 158.4, "quels": 150.6, "cherche": 150.6, "vola": 149.3, "ihany": 148.4, "manana": 142.7, "dia": 142.7, "mon": 142.7, "avez": 142.7, "proposez": 132.4, "pas": 121.9, "formule": 111.6}, "choix_duree": {"mois": 396.5, "volana": 330.2, "iray": 155.9, "taona": 155.7, "formule": 148.9, "aleoko": 123.3, "safidiko": 123.3, "tadiaviko": 123.3, "seulement": 123.3, "plait": 123.3, "choisis": 123.3, "iny": 121.5, "version": 109.5, "tiako": 97.6, "prefere": 97.6, "plutot": 92.9, "herintaona": 91.9, "douze": 91.9, "six": 91.9, "enim": 91.9, "bolana": 91.9, "trois": 91.9, "telo": 91.9, "possible": 80.2, "svp": 77.9}, "achat": {"mois": 396.5, "prends": 365.0, "acheter": 337.6, "volana": 330.2, "hividy": 285.2, "hanao": 285.2, "voudrais": 285.2, "commander": 285.2, "commande": 266.6, "haka": 257.9, "raisiko": 219.9, "afaka": 219.4, "halaiko": 218.9, "veux": 202.0, "manafatra": 196.9, "suis": 196.9, "interesse": 196.9, "par": 164.5, "iray": 155.9, "taona": 155.7, "lien": 153.4, "mila": 141.0, "svp": 136.4, "alaina": 123.3, "izao": 123.3, "souscrire": 123.3, "confirme": 123.3, "pars": 123.3, "alaiko": 109.5, "choix": 105.6, "envoyez": 103.7, "mon": 95.1, "alefaso": 94.0, "herintaona": 91.9, "douze": 91.9, "six": 91.9, "enim": 91.9, "bolana": 91.9, "trois": 91.9, "telo": 91.9, "formule": 74.4}, "prix_duree": {"mois": 396.5, "ohatrinona": 356.5, "volana": 330.2, "prix": 318.8, "vidin": 180.0, "ariary": 180.0, "tarif": 180.0, "raha": 158.1, "iray": 155.9, "taona": 155.7, "firy": 142.2, "vidiny": 123.3, "paie": 123.3, "total": 123.3, "coute": 103.7, "fait": 97.6, "dia": 95.1, "manao": 93.8, "omeo": 93.8, "herintaona": 91.9, "douze": 91.9, "six": 91.9, "enim": 91.9, "bolana": 91.9, "trois": 91.9, "telo": 91.9, "mba": 87.5, "budget": 85.2, "indray": 81.3, "svp": 77.9, "formule": 74.4, "ahoana": 70.0}, "disponibilite_duree": {"mois": 396.5, "volana": 330.2, "misy": 265.5, "formule": 223.3, "existe": 219.9, "disponible": 195.2, "mbola": 168.3, "iray": 155.9, "taona": 155.7, "maka": 123.3, "koa": 123.3, "reste": 123.3, "aussi": 123.3, "prendre": 123.3, "encore": 123.3, "version": 109.5, "safidy": 103.7, "peut": 103.7, "ianareo": 103.3, "ary": 97.6, "manana": 95.1, "avez": 95.1, "herintaona": 91.9, "douze": 91.9, "six": 91.9, "enim": 91.9, "bolana": 91.9, "trois": 91.9, "telo": 91.9, "proposez": 88.3, "atao": 84.4, "possible": 80.2, "afaka": 79.8, "raha": 79.1, "mety": 67.5, "azo": 57.3}, "changement_duree": {"mois": 396.5, "volana": 330.2, "indray": 325.0, "ihany": 197.9, "finalement": 195.2, "voulais": 195.2, "aleo": 194.7, "plutot": 185.8, "iray": 155.9, "taona": 155.7, "ataovy": 123.3, "diso": 123.3, "changez": 123.3, "remplacez": 123.3, "part": 123.3, "pardon": 123.3, "izy": 122.4, "alaiko": 109.5, "ovay": 103.7, "kosa": 103.7, "dire": 103.7, "change": 103.7, "tiako": 97.6, "ary": 97.6, "prefere": 97.6, "fait": 97.6, "par": 94.0, "non": 93.8, "herintaona": 91.9, "douze": 91.9, "six": 91.9, "enim": 91.9, "bolana": 91.9, "trois": 91.9, "telo": 91.9, "atao": 84.4, "svp": 77.9, "veux": 73.5, "mety": 67.5, "tsy": 64.5}, "disponibilite": {"mitady": 196.9, "mahazo": 196.9, "stock": 196.9, "salama": 195.0, "misy": 185.8, "ianareo": 180.9, "cherche": 175.7, "bonjour": 172.7, "disponible": 170.8, "manana": 166.5, "avez": 166.5, "proposez": 154.5, "mbola": 147.2, "afaka": 139.6}, "prix": {"tarif": 315.1, "ariary": 315.1, "prix": 278.9, "firy": 248.8, "coute": 181.5, "bonjour": 172.7, "fait": 170.8, "manao": 164.1, "vidin": 157.5, "ohatrinona": 156.0, "svp": 136.4, "ahoana": 122.5}, "formules": {"offres": 346.3, "quelles": 318.3, "inona": 215.4, "avy": 196.9, "rehetra": 196.9, "maha": 196.9, "samy": 196.9, "hafa": 196.9, "detail": 196.9, "momba": 196.9, "formules": 196.9, "comparez": 196.9, "options": 196.9, "details": 196.9, "versions": 196.9, "safidy": 181.5, "alefaso": 164.5, "omeo": 164.1, "proposez": 154.5, "mba": 153.1, "offre": 151.7, "svp": 136.4, "formule": 130.2, "veux": 128.6, "firy": 124.4, "misy": 92.9}, "lien": {"lien": 671.1, "site": 346.3, "aiza": 298.3, "rohy": 196.9, "ahitana": 196.9, "url": 196.9, "trouver": 196.9, "page": 196.9, "direct": 196.9, "eto": 196.0, "envoyez": 181.5, "hividianana": 173.2, "alefaso": 164.5, "omeo": 164.1, "acheter": 157.5, "svp": 136.4, "amin": 90.7}, "duree": {"duree": 477.4, "maharitra": 346.3, "hafiriana": 346.3, "firy": 248.8, "andro": 196.9, "lazao": 196.9, "dure": 196.9, "validite": 196.9, "jours": 196.9, "propose": 196.9, "ampiasaina": 159.1, "temps": 159.1, "mba": 153.1, "azo": 100.2, "volana": 96.3, "mois": 86.7}, "paiement": {"money": 596.6, "mvola": 346.3, "orange": 346.3, "airtel": 346.3, "payer": 346.3, "mety": 236.3, "fandoavana": 196.9, "andoavana": 196.9, "handoavana": 196.9, "accepte": 196.9, "regler": 196.9, "hividianana": 173.2, "par": 164.5, "puis": 159.1, "aiza": 149.2, "marche": 149.2, "commande": 124.4, "ahoana": 122.5, "azo": 100.2, "amin": 90.7}, "activation": {"ahoana": 367.5, "inona": 215.4, "activation": 196.9, "fampandehanana": 196.9, "voavidy": 196.9, "hanombohana": 196.9, "hampiasako": 196.9, "activer": 196.9, "demarrer": 196.9, "achat": 196.9, "guide": 196.9, "mise": 196.9, "route": 196.9, "active": 196.9, "voalohany": 196.0, "rehefa": 173.2, "apres": 173.2, "manao": 164.1, "faire": 159.1, "atao": 147.7, "mila": 141.0}, "livraison": {"livraison": 346.3, "azo": 300.6, "rahoviana": 196.9, "ela": 196.9, "vao": 196.9, "minitra": 196.9, "androany": 196.9, "recevoir": 196.9, "delai": 196.9, "immediate": 196.9, "attendre": 196.9, "avoir": 196.9, "aujourd": 196.9, "hui": 196.9, "vais": 196.0, "azoko": 173.2, "faut": 173.2, "dia": 166.5, "tonga": 159.1, "temps": 159.1, "peux": 151.5, "firy": 124.4}, "non_recu": {"pas": 426.6, "tsy": 338.5, "tonga": 318.3, "mail": 298.3, "mbola": 294.4, "commande": 248.8, "nataoko": 196.9, "miandry": 196.9, "recu": 196.9, "attends": 196.9, "toujours": 196.9, "livree": 196.9, "mais": 196.9, "nandoa": 196.0, "paye": 196.0, "efa": 193.3, "azoko": 173.2, "non": 164.1, "aiza": 149.2}, "incident": {"erreur": 346.3, "tsy": 338.5, "olana": 196.9, "misokatra": 196.9, "tafiditra": 196.9, "probleme": 196.9, "impossible": 196.9, "ouvrir": 196.9, "connexion": 196.9, "arrive": 196.9, "misy": 185.8, "amin": 181.4, "rehefa": 173.2, "mandeha": 159.1, "mampiasa": 159.1, "utiliser": 159.1, "marche": 149.2, "mety": 118.1}, "renouvellement": {"renouvellement": 346.3, "veux": 257.1, "havaozina": 196.9, "hanavao": 196.9, "tapitra": 196.9, "hanavaozana": 196.9, "azy": 196.9, "prolonger": 196.9, "reprendre": 196.9, "expiration": 196.9, "continuer": 196.9, "hanohy": 173.2, "renouveler": 173.2, "apres": 173.2, "utiliser": 159.1, "possible": 140.4, "ahoana": 122.5, "azo": 100.2, "misy": 92.9}, "promotion": {"promo": 596.6, "misy": 371.7, "code": 346.3, "fihenam": 196.9, "bidy": 196.9, "ahena": 196.9, "lafo": 196.9, "loatra": 196.9, "mora": 196.9, "kokoa": 196.9, "reduction": 196.9, "faites": 196.9, "chere": 196.9, "moins": 162.6, "vidin": 157.5, "prix": 139.5, "formule": 130.2, "azo": 100.2, "amin": 90.7}, "compatibilite": {"amin": 453.5, "android": 346.3, "iphone": 346.3, "tablette": 346.3, "mac": 346.3, "fonctionne": 346.3, "mety": 236.3, "azo": 200.4, "compatible": 196.9, "peut": 181.5, "mandeha": 159.1, "ampiasaina": 159.1, "utiliser": 159.1, "marche": 149.2, "atao": 147.7}, "appareils": {"finday": 346.3, "roa": 346.3, "limite": 346.3, "appareils": 346.3, "deux": 346.3, "amin": 272.1, "azo": 200.4, "fitaovana": 196.9, "ampiasana": 196.9, "appareil": 196.9, "ordinateur": 196.9, "telephones": 196.9, "telephone": 196.9, "meme": 196.9, "ordinateurs": 196.9, "ampiasaina": 159.1, "mampiasa": 159.1, "temps": 159.1, "possible": 140.4, "afaka": 139.6, "firy": 124.4, "mety": 118.1, "misy": 92.9}, "compte": {"compte": 1000.2, "personnel": 346.3, "partage": 346.3, "mail": 298.3, "mila": 282.0, "vaovao": 196.9, "creer": 196.9, "garder": 196.9, "adresse": 196.9, "necessaire": 196.9, "faut": 173.2, "mon": 166.5, "haka": 164.1, "mampiasa": 159.1, "peux": 151.5, "afaka": 139.6, "raha": 138.3, "amin": 90.7}, "annulation": {"commande": 373.2, "veux": 257.1, "hanafoana": 196.9, "ajanona": 196.9, "hanafoanana": 196.9, "ajanony": 196.9, "annuler": 196.9, "arreter": 196.9, "annulation": 196.9, "souhaite": 196.9, "resilier": 196.9, "intsony": 196.0, "aloha": 195.0, "hanohy": 173.2, "renouveler": 173.2, "possible": 140.4, "ahoana": 122.5, "tsy": 112.8, "azo": 100.2}, "remboursement": {"remboursement": 810.3, "averina": 196.9, "naloako": 196.9, "hangataka": 196.9, "famerenam": 196.9, "bola": 196.9, "rembourser": 196.9, "demande": 196.9, "conditions": 196.9, "etre": 196.9, "rembourse": 196.9, "tamin": 196.0, "vola": 174.2, "mandeha": 159.1, "faire": 159.1, "quelles": 159.1, "puis": 159.1, "marche": 149.2, "pas": 142.2, "mila": 141.0, "possible": 140.4, "raha": 138.3, "ahoana": 122.5, "tsy": 112.8, "azo": 100.2, "misy": 92.9, "amin": 90.7}, "usage": {"inona": 430.8, "ilana": 196.9, "hazavao": 196.9, "kely": 196.9, "tombony": 196.9, "sert": 196.9, "expliquez": 196.9, "simplement": 196.9, "avantages": 196.9, "moi": 196.0, "amin": 181.4, "quels": 175.7, "puis": 159.1, "faire": 159.1, "mba": 153.1, "offre": 151.7, "atao": 147.7, "azo": 100.2}, "changement_produit": {"indray": 284.4, "parlons": 196.9, "kosa": 181.5, "ovay": 181.5, "change": 181.5, "dire": 181.5, "tiako": 170.8, "ary": 170.8, "finalement": 170.8, "prefere": 170.8, "voulais": 170.8, "aleo": 170.3, "non": 164.1, "plutot": 162.6, "tsy": 112.8}}
function classify(text){
  const toks = norm(text).split(' ').filter(t=>t.length>=3)
  let best=null, bestScore=0
  for(const [intent,weights] of Object.entries(INTENT_MODEL)){
    let score=0; for(const t of toks) score += weights[t]||0
    if(score>bestScore){ bestScore=score; best=intent }
  }
  return bestScore>=8 ? best : null
}
function intentAnswer(intent, text, s){
  const fr = s.lang==='fr'; const p = s.product
  const found = findProducts(text); if(found.length) s.product = found[0]
  const prod = s.product
  const prodLine = prod ? '\n'+line(prod) : ''
  const askProd = fr?'De quel produit s\'agit-il ? 😊':'Produit inona izany tompoko ?'
  const T = {
    budget: fr?'Je comprends. Quel est votre budget environ, que je cherche l\'offre qui vous convient ?':'Azoko tsara tompoko. Ohatrinona eo ho eo ny budget-nao mba hijereko izay offre mety aminao ?',
    achat: prod ? (fr?'Parfait 😊 Pour commander '+prod.n+' ('+prod.p+'), c\'est ici :\n🔗 '+prod.l+'\nPaiement en Ariary : '+PAYMENT+'.':'Tsara izany tompoko 😊 Raha hividy '+prod.n+' ('+prod.p+') ianao dia eto :\n🔗 '+prod.l+'\nPaiement amin\'ny Ariary : '+PAYMENT+'.') : askProd,
    prix: prod ? (fr?'Le '+prod.n+' est à '+prod.p+'.\n🔗 '+prod.l:'Ny '+prod.n+' dia '+prod.p+' tompoko.\n🔗 '+prod.l) : askProd,
    prix_duree: prod ? (fr?'Pour '+prod.n+', le prix est '+prod.p+(durationOf(prod)?' pour '+durationOf(prod):'')+'.\n🔗 '+prod.l:'Ny '+prod.n+' dia '+prod.p+(durationOf(prod)?' mandritra ny '+durationOf(prod):'')+' tompoko.\n🔗 '+prod.l) : askProd,
    disponibilite: prod ? (prod.s==='Disponible' ? (fr?'Oui, '+prod.n+' est disponible à '+prod.p+' 😊\n🔗 '+prod.l:'Eny tompoko, misy ny '+prod.n+', '+prod.p+' 😊\n🔗 '+prod.l) : (fr?'Désolé, '+prod.n+' est actuellement en rupture de stock. Souhaitez-vous une alternative ?':'Miala tsiny tompoko, rupture de stock ny '+prod.n+' amin\'izao. Misy produit hafa mitovitovy tianao ve ?')) : askProd,
    disponibilite_duree: prod ? (fr?'Oui, pour cette durée voici l\'offre :'+prodLine:'Eny tompoko, ho an\'io faharetana io dia ity ny offre :'+prodLine) : askProd,
    formules: found.length ? (fr?'Voici les formules disponibles 😊\n\n':'Ireto ny formules misy tompoko 😊\n\n')+found.map(line).join('\n\n') : askProd,
    lien: prod ? (fr?'Voici le lien direct 😊\n🔗 '+prod.l:'Ity ny lien mivantana tompoko 😊\n🔗 '+prod.l) : askProd,
    duree: prod ? (durationOf(prod) ? (fr?'L\'offre '+prod.n+' dure '+durationOf(prod)+'.':'Ny '+prod.n+' dia maharitra '+durationOf(prod)+' tompoko.') : (fr?'La durée exacte de '+prod.n+' est sur sa page :\n🔗 '+prod.l:'Ao amin\'ny pejin\'ny '+prod.n+' ny faharetana marina tompoko :\n🔗 '+prod.l)) : askProd,
    choix_duree: prod ? (fr?'C\'est noté 😊 Voici l\'offre correspondante :'+prodLine:'Voaray tompoko 😊 Ity ny offre mifanaraka :'+prodLine) : askProd,
    changement_duree: found.length ? (fr?'Bien sûr, voici les autres durées 😊\n\n':'Eny tompoko, ireto ny faharetana hafa 😊\n\n')+found.map(line).join('\n\n') : askProd,
    changement_produit: found.length ? (fr?'Bien sûr 😊\n\n':'Eny tompoko 😊\n\n')+found.map(line).join('\n\n') : askProd,
    paiement: (fr?'Nous acceptons '+PAYMENT+', en Ariary, sur example.com.':'Manaiky '+PAYMENT+' izahay, amin\'ny Ariary, ao amin\'ny example.com tompoko.')+prodLine,
    activation: fr?'Après le paiement, l\'activation se fait en général sous 5 à 15 minutes (jusqu\'à 24h). Vous recevrez les instructions par WhatsApp ou e-mail.':'Rehefa vita ny paiement dia matetika ao anatin\'ny 5 ka hatramin\'ny 15 minitra ny activation (hatramin\'ny 24h). Ho azonao amin\'ny WhatsApp na e-mail ny torolalana tompoko.',
    livraison: fr?'La livraison est en général de 5 à 15 minutes après paiement, jusqu\'à 24h maximum.':'Matetika 5 ka hatramin\'ny 15 minitra aorian\'ny paiement ny livraison, hatramin\'ny 24h farafahabetsany tompoko.',
    non_recu: fr?'Je suis désolé. Pouvez-vous me donner le produit commandé et l\'heure du paiement, que je vérifie ?':'Miala tsiny tompoko. Afaka omenao ahy ve ny produit novidinao sy ny ora nandoavanao, mba hohamariniko ?',
    incident: fr?'Je suis désolé pour ce souci. Décrivez-moi ce qui s\'affiche exactement, je vous aide.':'Miala tsiny tompoko. Lazao ahy izay miseho marina eo, dia ampiko ianao.',
    renouvellement: prod ? (fr?'Pour renouveler '+prod.n+', repassez commande ici :\n🔗 '+prod.l:'Raha hanavao ny '+prod.n+' ianao dia miverina manao commande eto tompoko :\n🔗 '+prod.l) : askProd,
    promotion: (/lafo|trop cher/.test(norm(text)) && !/promo|code|reduction|fihenam/.test(norm(text))) ? (fr?'Je comprends. '+(prod?'Pour '+prod.n+', le prix est de '+prod.p+'. ':'')+'Quel est votre budget environ, que je cherche l\'offre qui vous convient ?':'Azoko tsara tompoko. '+(prod?'Ny '+prod.n+' dia '+prod.p+'. ':'')+'Ohatrinona eo ho eo ny budget-nao mba hijereko izay offre mety aminao ?') : fr?'Nos prix actuels sont ceux affichés sur example.com, sans promotion supplémentaire en ce moment.'+(prodLine||''): 'Ny vidiny amin\'izao dia izay ao amin\'ny example.com tompoko, tsy misy promotion fanampiny amin\'izao.'+(prodLine||''),
    compatibilite: fr?'Cela dépend de l\'offre. Dites-moi votre appareil (Android, iPhone, PC…) et je vérifie pour ce produit.':'Miankina amin\'ny offre izany tompoko. Lazao ahy ny fitaovanao (Android, iPhone, PC…) dia vérifieko.',
    appareils: fr?'Le nombre d\'appareils dépend de la formule choisie, indiqué sur la page du produit.'+prodLine:'Miankina amin\'ny formule ny isan\'ny fitaovana tompoko, voalaza ao amin\'ny pejin\'ny produit.'+prodLine,
    compte: fr?'Selon l\'offre, nous activons sur votre compte ou nous fournissons un compte. C\'est précisé sur la page du produit.'+prodLine:'Miankina amin\'ny offre tompoko : na activé-na amin\'ny compte-nao, na compte fourni. Voalaza ao amin\'ny pejin\'ny produit izany.'+prodLine,
    annulation: fr?'Pour une annulation, donnez-moi le produit et l\'heure de la commande, je transmets à l\'équipe.':'Ho an\'ny annulation tompoko, omeo ahy ny produit sy ny ora commande, dia ampitaiko amin\'ny équipe.',
    remboursement: fr?'Je transmets votre demande à l\'équipe. Pouvez-vous me donner le produit et la raison ?':'Ampitaiko amin\'ny ekipa ny fangatahanao tompoko. Afaka omenao ahy ve ny produit sy ny antony ?',
    usage: prod ? (fr?'Je peux vous expliquer l\'utilisation de '+prod.n+'. Que voulez-vous faire exactement ?':'Afaka manazava ny fampiasana ny '+prod.n+' aho tompoko. Inona marina no tianao hatao ?') : askProd,
  }
  return T[intent] ? [T[intent]] : null
}

async function aiAnswer(text, s){
  if(!env.AI_API_KEY) return null
  const found = findProducts(text)
  if(found.length) s.product = found[0]
  const context = [
    s.product ? 'Produit en cours de discussion : '+s.product.n+' — '+s.product.p+' — '+s.product.s+' — '+s.product.l : '',
    found.length ? 'Produits pertinents du catalogue :\n'+found.map(line).join('\n') : '',
  ].filter(Boolean).join('\n')
  const system = 'Tu es l\'assistant commercial WhatsApp de Your Shop (example.com), boutique malgache d\'abonnements digitaux. '+
    'Réponds naturellement, brièvement, poliment, dans la langue du client (malgache, français, ou mélange). Emojis avec modération. '+
    'Analyse l\'intention avant tout : salutation, remerciement, prix, achat, négociation, réclamation, conversation ordinaire. '+
    'N\'affiche jamais le catalogue complet ni de menu numéroté sauf demande explicite. '+
    'N\'invente jamais prix, promotion, garantie ni disponibilité : utilise uniquement les produits fournis en contexte, avec leur lien. '+
    'Paiement en Ariary via '+PAYMENT+' sur example.com. Horaires : 7j/7, 08h-20h. '+
    'Ne confirme jamais un paiement. Ne prétends pas être humain. Si tu ne sais pas, demande une précision naturellement.\n'+context
  try{
    const res = await fetch((env.AI_BASE_URL||'https://api.openai.com/v1')+'/chat/completions',{
      method:'POST', signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer '+env.AI_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:env.AI_MODEL||'gpt-4o-mini', temperature:0.6, max_tokens:400,
        messages:[{role:'system',content:system}, ...s.history.slice(-10), {role:'user',content:text}]})})
    if(!res.ok){ console.error('AI HTTP '+res.status); return null }
    const data = await res.json()
    const out = data.choices?.[0]?.message?.content?.trim()
    return out ? [out] : null
  }catch(e){ console.error('AI '+e.message); return null }
}

// --- Universal Hub Bot : interface interactive WhatsApp ---
const CATS=[
 ['ia','🤖 Intelligence Artificielle',['🤖','🧠','✍️','📓']],
 ['streaming','🎬 Streaming',['📺','👻','❤️']],
 ['music','🎵 Music',['🎵','🎙️']],
 ['microsoft','💻 Microsoft',['💼','🔑']],
 ['design','🎨 Conception et Design',['🎨','🎬','🎥','📸']],
 ['premium','💎 Compte Premium',['📧','☁️','📝','📄','📊']],
 ['vpn','🛡️ VPN & Antivirus',['🔒','🛡️','🌐']],
 ['formation','🎓 Cours & Formation',['🎓']],
 ['pub','📢 Publicité',['📣']],
 ['engagement','📈 Platform Engagement',['📱','📘']],
 ['gaming','🎮 Gaming',['🎮']],
 ['autres','📦 Autres',[]],
]
function catProducts(key){
  if(key==='autres'){ const used=new Set(CATS.flatMap(c=>c[2])); return PRODUCTS.filter(x=>!used.has(x.e)) }
  const c=CATS.find(c=>c[0]===key); return c?PRODUCTS.filter(x=>c[2].includes(x.e)):[]
}
const FOOTER='Your Shop • example.com'
const catalogueWebUrl=()=>(env.PUBLIC_BASE_URL||'https://your-bot.example.com').replace(/\/$/,'')+'/catalogue.html'
function catalogueWeb(fr){
  const body=fr
    ? '🌐 *Catalogue web Your Shop*\n\nTous nos produits avec recherche, filtres par catégorie et prix, et le détail de chaque produit : fonctionnement, prix et durée.\n\nLe paiement se fait ensuite sur example.com.'
    : '🌐 *Catalogue web Your Shop*\n\nAo ny produits rehetra misy recherche, filtre sokajy sy prix, ary détail isaky ny produit : fonctionnement, prix ary durée.\n\nNy paiement dia atao ao amin\'ny example.com.'
  return [{cta:{body,footer:FOOTER,button_text:'🌐 Catalogue web',url:catalogueWebUrl()}}]
}
function isCatalogueWebCommand(text){
  const n=norm(text)
  return /^(catalogue web|web|site|lien catalogue|catalogue en ligne|voir le site|site web)$/.test(n)
    || /catalogue web|lien (du )?catalogue|site (du )?catalogue/.test(n)
}
function welcome(s){
  const fr=s.lang==='fr'
  const body=fr?
`🌐 *Universal Hub Bot*

Bienvenue chez *Your Shop* ! 👋

Je suis l'assistant virtuel qui vous aide à trouver le produit adapté à vos besoins.

🤖 Intelligence Artificielle
🎬 Streaming & Musique
💻 Logiciels & Licences
🎨 Design & Création
🛡️ VPN & Sécurité
🎮 Gaming & Services

*Que recherchez-vous aujourd'hui ?*

Vous pouvez aussi écrire directement le nom du produit recherché, ou *CATALOGUE WEB* pour voir tous les produits avec recherche et filtres. Écrivez *LANGUE* pour changer de langue.`:
`🌐 *Universal Hub Bot*

Tongasoa eto amin'ny *Your Shop* ! 👋

Izaho no assistant virtuel hanampy anao hahita ny vokatra sy tolotra mifanaraka amin'ny filanao.

🤖 Intelligence Artificielle
🎬 Streaming & Musique
💻 Logiciels & Licences
🎨 Design & Création
🛡️ VPN & Sécurité
🎮 Gaming & Services

*Inona no tadiavinao androany ?*

Azonao soratana mivantana eto koa ny anaran'ny vokatra tadiavinao, na soraty *CATALOGUE WEB* hijerena ny produits rehetra misy recherche sy filtre. Soraty *LANGUE* raha hanova fiteny.`
  return {buttons:{body,footer:FOOTER,buttons:[
    {id:'menu:produits',title:fr?'🛍️ Produits & Prix':'🛍️ Vokatra & Vidiny'},
    {id:'menu:promo',title:'🔥 Promotions'},
    {id:'menu:support',title:fr?'💬 Aide':'💬 Fanampiana'}]}}
}
function menuButtons(fr){ return welcome({lang:fr?'fr':'mg'}) }
function categoriesList(fr,page=0){
  const per=8, pages=Math.ceil(CATS.length/per), pg=Math.min(Math.max(page,0),pages-1)
  const rows=CATS.slice(pg*per,pg*per+per).map(c=>({id:'cat:'+c[0]+':0',title:c[1].slice(0,24),description:catProducts(c[0]).length+' produits'}))
  if(pg<pages-1) rows.push({id:'cats:'+(pg+1),title:fr?'➡️ Suivant':'➡️ Manaraka',description:fr?'Catégories suivantes':'Catégories manaraka'})
  if(pg>0) rows.push({id:'cats:'+(pg-1),title:fr?'⬅️ Précédent':'⬅️ Teo aloha',description:fr?'Catégories précédentes':'Catégories teo aloha'})
  rows.push({id:'menu:home',title:'🏠 Menu',description:fr?'Menu principal':'Menu lehibe'})
  const body=fr?'🛍️ *CATALOGUE YOUR SHOP*\n\nVoici tous nos produits et services.\n\n🔎 Vous pouvez écrire directement le nom du produit recherché.\n\nEx. : AI Assistant, Design, Design...\n\n🌐 Ou écrivez *CATALOGUE WEB* pour tout voir avec recherche et filtres.'
    :'🛍️ *CATALOGUE YOUR SHOP*\n\nIreto ny produits sy services rehetra misy ato aminay.\n\n🔎 Afaka manoratra mivantana ny anaran\'ny produit tadiavinao ianao.\n\nOhatra : ChatGPT, Streaming, Design, Design...\n\n🌐 Na soraty *CATALOGUE WEB* hijerena azy rehetra misy recherche sy filtre.'
  return {list:{body,footer:FOOTER,button:fr?'📂 Voir catégories':'📂 Hijery catégories',sections:[{title:'Catégories',rows:rows.slice(0,10)}]}}
}
function productsList(key,fr,page=0){
  const list=catProducts(key)
  const per=8, pages=Math.max(1,Math.ceil(list.length/per)), pg=Math.min(Math.max(page,0),pages-1)
  const rows=list.slice(pg*per,pg*per+per).map(x=>({id:'prod:'+PRODUCTS.indexOf(x),title:(x.e+' '+x.n).slice(0,24),description:x.p+(x.s!=='Disponible'?' • '+x.s:'')}))
  if(pg<pages-1) rows.push({id:'cat:'+key+':'+(pg+1),title:fr?'➡️ Suivant':'➡️ Manaraka',description:'Page '+(pg+2)+'/'+pages})
  if(pg>0) rows.push({id:'cat:'+key+':'+(pg-1),title:fr?'⬅️ Précédent':'⬅️ Teo aloha',description:'Page '+pg+'/'+pages})
  rows.push({id:'menu:produits',title:'↩️ Catégories',description:fr?'Retour aux catégories':'Hiverina catégories'})
  const cat=CATS.find(c=>c[0]===key)
  return {list:{body:(cat?cat[1]:'Produits')+'\n\n'+list.length+' produits — page '+(pg+1)+'/'+pages+(fr?'\n🔎 Écrivez le nom pour chercher directement.':'\n🔎 Soraty ny anarana raha hitady mivantana.'),
    footer:FOOTER,button:fr?'📂 Voir produits':'📂 Hijery produits',sections:[{title:'Produits',rows:rows.slice(0,10)}]}}
}
function productDetail(x,fr){
  const i=PRODUCTS.indexOf(x), d=DETAILS[i]||{}
  const dur=d.d||durationOf(x)
  let fiche='💎 *'+x.n+'*\n\n💰 *'+(fr?'Prix':'Vidiny')+' :* '+x.p
  if(dur) fiche+='\n📅 *Durée :* '+dur
  if(d.t) fiche+='\n👤 *Type :* '+d.t
  fiche+='\n'+(x.s==='Disponible'?'🟢':'🔴')+' *Stock :* '+x.s
  fiche+='\n\n━━━━━━━━━━━━━━━━━━\n\n⚙️ *FONCTIONNEMENT*\n'
  if(d.f&&d.f.length) fiche+='\n'+d.f.map(pt=>'✅ '+pt).join('\n')
  else fiche+='\n'+(fr?'Consultez la fiche officielle pour connaître les modalités de fonctionnement de ce produit.':'Jereo ny fiche officielle raha te hahafantatra ny fonctionnement an\'ity produit ity.')
  if(d.a&&d.a.length) fiche+='\n\n⚠️ *'+(fr?'À SAVOIR':'FANTARO')+'*\n\n'+d.a.slice(0,2).map(pt=>'• '+pt).join('\n')
  fiche+='\n\n🛡️ *Garantie :* '+(fr?'garantie complète sur la durée souscrite (voir fiche officielle)':'garantie feno mandritra ny durée nosafidiana (jereo fiche officielle)')
  return [fiche,{cta:{body:'💎 *'+x.n+'* — '+x.p,button_text:fr?'🛒 Acheter':'🛒 Hividy',url:x.l}}]
}
function supportList(fr){
  const opts=[['pay','💳 Problème de paiement'],['order','📦 Commande non reçue'],['activation','🔑 Problème d\'activation'],
    ['account','👤 Problème de compte'],['renew','🔄 Renouvellement'],['warranty','🛡️ Garantie'],
    ['human','👨‍💻 Parler à un conseiller'],['other','❓ Autre question'],['home','🏠 Menu principal']]
  return {list:{body:fr?'💬 *SUPPORT YOUR SHOP*\n\nNous sommes là pour vous aider.\n\nQuel est votre problème ?':'💬 *SUPPORT YOUR SHOP*\n\nVonona hanampy anao izahay.\n\nInona ny problème-nao ?',
    footer:FOOTER,button:fr?'📋 Choisir':'📋 Hisafidy problème',
    sections:[{title:'Support',rows:opts.map(o=>({id:'support:'+o[0],title:o[1].slice(0,24)}))}]}}
}
function mainMenuList(fr){
  const opts=[['menu:produits','🛍️ Catalogue'],['menu:promo','🔥 Promotions'],['menu:catalogue-web','🌐 Catalogue web'],
    ['menu:search','🔍 Recherche'],['menu:orders','📦 Mes commandes'],['menu:payment','💳 Paiement'],
    ['menu:warranty','🛡️ Garantie & SAV'],['menu:about','🏢 Your Shop'],['menu:lang','🌐 Langue / Fiteny'],['menu:support','💬 Support']]
  return {list:{body:'🌐 *Universal Hub Bot*\n\n*'+(fr?'Que recherchez-vous aujourd\'hui ?':'Inona no tadiavinao androany ?')+'*',footer:FOOTER,button:'📋 Menu',
    sections:[{title:'Menu',rows:opts.map(o=>({id:o[0],title:o[1].slice(0,24)}))}]}}
}
function navButtons(fr){
  return {buttons:{body:fr?'Que souhaitez-vous faire ?':'Inona no tianao hatao ?',footer:FOOTER,buttons:[
    {id:'nav:retour',title:fr?'↩️ Retour':'↩️ Hiverina'},
    {id:'menu:home',title:'🏠 Menu'},
    {id:'menu:produits',title:'🛍️ Produits'}]}}
}
function withNav(replies,s){
  const last=replies[replies.length-1]
  // Boutons Hiverina/Menu/Produits après chaque réponse, sauf accueil déjà équipé
  if(last && typeof last==='object' && last.buttons && last.buttons.buttons.some(b=>b.id==='menu:promo')) return replies
  if(last && typeof last==='object' && last.buttons && last.buttons.buttons.some(b=>(b.id==='nav:retour'||b.id.startsWith('buy:')))) return replies
  return [...replies, navButtons(s.lang==='fr')]
}
function interactiveAnswer(id,s){
  const fr=s.lang==='fr'
  if(id==='menu:home') return [welcome(s)]
  if(id==='nav:retour') return [categoriesList(fr,0)]
  if(id==='menu:produits') return [categoriesList(fr,0)]
  if(id==='menu:catalogue-web') return catalogueWeb(fr)
  if(id.startsWith('cats:')) return [categoriesList(fr,parseInt(id.slice(5),10)||0)]
  if(id==='menu:prix') return [env.PRICE_INFO||(fr?'Dites-moi le produit et je vous donne son prix 😊':'Lazao ahy ny produit dia omeko ny vidiny 😊')]
  if(id==='menu:promo') return [fr?'🔥 *PROMOTIONS DU MOMENT*\n\nProfitez des offres spéciales chez Your Shop.\n\n🌐 https://example.com/shops\n\nÉcrivez le nom du produit recherché et je vous donne son prix actuel.':'🔥 *PROMOTIONS DU MOMENT*\n\nAraraoty ireo tolotra manokana ato amin\'ny Your Shop.\n\n🌐 https://example.com/shops\n\nSoraty ny anaran\'ny produit tadiavinao dia omeko ny vidiny marina ankehitriny.']
  if(id==='menu:support'){ s.support=true; return [supportList(fr)] }
  if(id.startsWith('support:')){
    const k=id.slice(8); s.support=true
    if(k==='home'){ s.support=false; return [welcome(s)] }
    if(k==='human'){ s.human=true; return [fr?'Un conseiller va prendre le relais. Décrivez votre souci ici, nous répondons 7j/7, 08h-20h.':'Handray ny resaka ny conseiller. Lazao eto ny olanao, mamaly 7j/7, 08h-20h izahay.'] }
    const ask={pay:'Lazao ahy ny produit sy ny moyen de paiement nampiasainao (MVola, Orange Money, Airtel Money). Aza alefa mihitsy ny code PIN na OTP.',
      order:'Lazao ahy ny produit novidinao sy ny ora nandoavanao, dia vérifieko.',
      activation:'Lazao ahy ny produit sy izay miseho eo amin\'ny écran-nao.',
      account:'Lazao ahy ny produit sy ny olana amin\'ny compte-nao. Aza alefa ny mot de passe-nao.',
      renew:'Produit inona no tianao renouveler-na ?',
      warranty:'Lazao ahy ny produit sy ny olana, dia ampitaiko amin\'ny équipe.',
      other:'Lazao ahy ny fanontanianao, eto foana aho.'}
    return [(ask[k]||ask.other)]
  }
  if(id==='menu:new') return [productsList('ia',fr,0)]
  if(id==='menu:search') return [fr?'Écrivez le nom du produit recherché 🔎':'Soraty ny anaran\'ny produit tadiavinao 🔎']
  if(id==='menu:orders') return [fr?'Vos commandes sont dans votre espace client sur example.com. Un souci ? Décrivez-le ici.':'Ao amin\'ny espace client example.com ny commande-nao. Misy olana ve ? Lazao eto.']
  if(id==='menu:payment') return ['💳 *Paiement*\n\n'+PAYMENT+', en Ariary, sur example.com.\n\n🌐 https://example.com']
  if(id==='menu:warranty') return [fr?'🛡️ *Garantie & SAV*\n\nSupport 7j/7, 08h-20h. Dites-nous le produit et le problème, nous vous aidons.':'🛡️ *Garantie & SAV*\n\nSupport 7j/7, 08h-20h. Lazao eto ny produit sy ny olana dia ampianay ianao.']
  if(id==='menu:about') return ['🏢 *Your Shop*\n\nBoutique malgache d\'abonnements digitaux, paiement en Ariary.\n\n🌐 https://example.com\nSupport 7j/7, 08h-20h.']
  if(id==='menu:lang') return [languageChooser()]
  if(id==='lang:mg'||id==='lang:fr'){
    s.lang=id.slice(5); s.langExplicit=true; saveLang(s)
    const confirm=s.lang==='fr'?'🇫🇷 Langue définie : *Français* ✅':'🇲🇬 Fiteny voafidy : *Malagasy* ✅'
    return [confirm, welcome(s)]
  }
  if(id.startsWith('cat:')){ const parts=id.split(':'); return [productsList(parts[1],fr,parseInt(parts[2],10)||0)] }
  if(id.startsWith('prod:')){ const x=PRODUCTS[parseInt(id.slice(5),10)]; if(x){s.product=x; return productDetail(x,fr)} }
  if(id.startsWith('buy:')){ const x=PRODUCTS[parseInt(id.slice(4),10)]; if(x){s.product=x;
    return ['🛒 *'+x.n+'* — '+x.p+'\n\nCommandez et payez ici en Ariary ('+PAYMENT+') :\n🔗 '+x.l+'\n\nRehefa vita ny paiement dia alefaso eto ny porofo, dia karakarainay ny activation.']} }
  return [welcome(s)]
}

// --- v8 : assistance humaine, tickets, alertes, prospects, rapports ---
// Stockage durable KV (shim getStore) : bot-tickets t/<ref> + index,
// bot-prospects p/<id>, bot-settings settings, bot-reports r/<id>.
// Alerte interne : webhook (ALERT_WEBHOOK_URL) et/ou e-mail Brevo
// (BREVO_API_KEY + ALERT_EMAIL_FROM + ALERT_EMAIL_TO) si configurés ;
// sinon l'alerte reste "en_attente_config", visible au dashboard.
function eatNow(){ return new Date(Date.now()+3*3600*1000) }
// Envoi e-mail via Brevo (remplace Resend, 22/12/2026) : POST /v3/smtp/email,
// header api-key = secret Worker BREVO_API_KEY, expéditeur vérifié Brevo
// (PROSP_EMAIL_FROM / ALERT_EMAIL_FROM, format "Nom <email>" ou email seul).
async function brevoSendEmail({from,to,subject,text}){
  const m=String(from||'').match(/^(.*?)<([^>]+)>\s*$/)
  const sender=m?{name:m[1].trim()||'Your Shop',email:m[2].trim()}:{name:'Your Shop',email:String(from||'').trim()}
  const dest=(Array.isArray(to)?to:[to]).map(x=>String(x).trim()).filter(Boolean).map(email=>({email}))
  return fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',signal:AbortSignal.timeout(10000),
    headers:{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json',accept:'application/json'},
    body:JSON.stringify({sender,to:dest,subject,textContent:text})})
}
function ticketRef(){
  const d=eatNow().toISOString().slice(0,10).replace(/-/g,'')
  return 'UH-'+d+'-'+Math.random().toString(36).slice(2,6).toUpperCase()
}
function isHumanRequest(text){
  const n=norm(text)
  return /^(assistance|conseiller|humain|olona)$/.test(n)
    || /mila (olona|assistant|conseiller|mpiasa|humain)|hiresaka amin|parler a (un )?(conseiller|humain|quelqu|une personne)|je veux parler|mila fanampiana olona|olona tena izy|tsy robot|pas un robot|agent humain|support humain/.test(n)
}
function ticketMotif(text){
  const n=norm(text)
  if(/efa nandoa|deja paye|paye mais|nandoa.*tsy|debit|double debit|vola lasa/.test(n)&&/tsy|pas|non|mbola/.test(n)) return {motif:'paiement_sans_livraison',urgence:'haute'}
  if(/rembours|fitarainana|reclamation|plainte|annul/.test(n)) return {motif:'reclamation',urgence:'haute'}
  if(/tsy mandeha|ne marche pas|ne fonctionne pas|tsy tafiditra|bloque|erreur|incident/.test(n)) return {motif:'incident_technique',urgence:'normale'}
  if(/tsy nahazo|non recu|pas recu|tsy tonga|livraison/.test(n)) return {motif:'commande_non_recue',urgence:'haute'}
  if(/devis|facture|entreprise|societe/.test(n)) return {motif:'devis_entreprise',urgence:'normale'}
  return {motif:'assistance_humaine',urgence:'normale'}
}
async function kvListAll(store,prefix){
  try{ const {blobs}=await store.list({prefix}); const out=[]
    for(const b of blobs){ const v=await store.get(b.key,{type:'json'}).catch(()=>null); if(v) out.push(v) }
    return out }catch(e){ return [] }
}
async function getSettings(){
  try{ return (await getStore('bot-settings').get('settings',{type:'json'}))||{} }catch(e){ return {} }
}
async function sendAlert(subject,body,data){
  const results=[]
  if(env.ALERT_WEBHOOK_URL){
    try{ const r=await fetch(env.ALERT_WEBHOOK_URL,{method:'POST',signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify({subject,body,data,at:new Date().toISOString()})})
      results.push(r.ok?'webhook_envoye':'webhook_echec_'+r.status) }catch(e){ results.push('webhook_echec') }
  }
  if(env.BREVO_API_KEY&&env.ALERT_EMAIL_FROM&&env.ALERT_EMAIL_TO){
    try{ const r=await brevoSendEmail({from:env.ALERT_EMAIL_FROM,to:String(env.ALERT_EMAIL_TO).split(','),subject,text:body})
      results.push(r.ok?'email_envoye':'email_echec_'+r.status) }catch(e){ results.push('email_echec') }
  }
  return results.length?results.join(','):'en_attente_config'
}
async function createTicket(s,channel,text,name){
  const store=getStore('bot-tickets')
  // Réutiliser un ticket ouvert du même client (pas de doublon)
  const existing=await kvListAll(store,'t/')
  const open=existing.find(t=>t.clientId===s.id&&['nouveau','en_cours','en_attente_client'].includes(t.status))
  const now=new Date().toISOString()
  if(open){
    open.messages.push({t:now,from:'client',text:String(text).slice(0,500)}); open.updated=now
    if(!open.name&&name) open.name=name
    await store.setJSON('t/'+open.ref,open); s.ticketRef=open.ref; s.humanPaused=true
    return {ticket:open,created:false}
  }
  const m=ticketMotif(text)
  const t={ref:ticketRef(),channel,clientId:s.id,name:name||'',lang:s.lang,
    product:s.product?s.product.n:null,motif:m.motif,urgence:m.urgence,
    status:'nouveau',responsable:'',created:now,updated:now,alertStatus:'en_cours',
    messages:[{t:now,from:'client',text:String(text).slice(0,500)}],notes:[]}
  await store.setJSON('t/'+t.ref,t)
  t.alertStatus=await sendAlert('[Your Shop] Ticket '+t.ref+' — '+t.motif,
    'Nouvelle demande d\'assistance\nRéférence : '+t.ref+'\nCanal : '+channel+'\nClient : '+(name||s.id)+'\nLangue : '+s.lang+'\nUrgence : '+t.urgence+'\nProduit : '+(t.product||'—')+'\nMessage : '+String(text).slice(0,500)+'\nDashboard : '+(env.PUBLIC_BASE_URL||'')+'/dashboard',
    {ref:t.ref,motif:t.motif,urgence:t.urgence,channel})
  await store.setJSON('t/'+t.ref,t)
  s.ticketRef=t.ref; s.humanPaused=true
  return {ticket:t,created:true}
}
function ticketAck(t,fr,created){
  const h=eatNow().getUTCHours(); const open=h>=8&&h<20
  const paid=t.motif==='paiement_sans_livraison'||t.motif==='commande_non_recue'
  if(fr) return (paid?'Je comprends, et surtout ne payez pas une deuxième fois. ':'Bien reçu, je transmets à un conseiller. ')
    +'Votre dossier est enregistré sous la référence *'+t.ref+'*.\n'
    +(open?'Notre équipe répond 7j/7, de 08h à 20h (heure de Madagascar).':'Nous sommes hors horaires (08h-20h, 7j/7) : votre dossier est ouvert et sera pris en charge à la prochaine plage.')
    +'\nÉcrivez ici tout complément (produit, heure du paiement, n° de commande si vous l\'avez). N\'envoyez jamais de code PIN, OTP ou mot de passe.\nÉcrivez *MENU* si vous voulez reprendre avec le bot.'
  return (paid?'Azoko tompoko, ary aza mandoa fanindroany aloha. ':'Voaray tompoko, ampitaiko amin\'ny conseiller. ')
    +'Voarakitra ny dossier-nao, référence *'+t.ref+'*.\n'
    +(open?'Mamaly 7j/7, 08h-20h (ora Madagascar) ny ekipanay.':'Ivelan\'ny ora fiasana izahay (08h-20h, 7j/7) : misokatra ny dossier-nao ary horaisina amin\'ny fotoana manaraka.')
    +'\nSoraty eto ny fanampiny (produit, ora nandoavana, laharan\'ny commande raha misy). Aza mandefa code PIN, OTP na mot de passe mihitsy.\nSoraty *MENU* raha hiverina amin\'ny bot ianao.'
}
async function appendToTicket(s,text){
  if(!s.ticketRef) return null
  const store=getStore('bot-tickets')
  const t=await store.get('t/'+s.ticketRef,{type:'json'}).catch(()=>null)
  if(!t||['resolu','ferme'].includes(t.status)){ s.humanPaused=false; s.ticketRef=null; return null }
  t.messages.push({t:new Date().toISOString(),from:'client',text:String(text).slice(0,500)})
  t.updated=new Date().toISOString(); if(t.status==='en_attente_client') t.status='en_cours'
  await store.setJSON('t/'+t.ref,t); return t
}
async function buildReport(period){
  const tickets=await kvListAll(getStore('bot-tickets'),'t/')
  const prospects=await kvListAll(getStore('bot-prospects'),'p/')
  const users=await kvListAll(getStore('bot-users'),'u/')
  const now=Date.now(), span=period==='monthly'?30*864e5:period==='weekly'?7*864e5:864e5
  const since=new Date(now-span).toISOString()
  const tk=tickets.filter(t=>t.created>=since)
  const open=tickets.filter(t=>['nouveau','en_cours','en_attente_client'].includes(t.status))
  const urgent=open.filter(t=>t.urgence==='haute')
  const unanswered=open.filter(t=>t.status==='nouveau')
  const pr=prospects.filter(p=>p.created>=since)
  const lines=['Your Shop | Rapport '+(period==='monthly'?'mensuel':period==='weekly'?'hebdomadaire':'quotidien')+' | '+eatNow().toISOString().slice(0,10),
    'Période : depuis '+since.slice(0,10)+' (Indian/Antananarivo)',
    '',
    'Actions prioritaires :',
    '1. Tickets sans prise en charge : '+unanswered.length+(unanswered.length?' ('+unanswered.slice(0,5).map(t=>t.ref).join(', ')+')':''),
    '2. Tickets urgents ouverts : '+urgent.length,
    '3. Prospects à relancer : '+prospects.filter(p=>p.nextAction&&p.nextAction<=eatNow().toISOString().slice(0,10)&&!['optout','client','perdu'].includes(p.status)).length,
    '',
    'Tickets créés : '+tk.length+' | ouverts : '+open.length+' | résolus (période) : '+tickets.filter(t=>t.status==='resolu'&&t.updated>=since).length,
    'Clients ayant écrit au bot : '+users.filter(u=>u.last>=since).length+' | messages reçus (total journal) : '+users.reduce((a,u)=>a+(u.count||0),0),
    'Prospects ajoutés : '+pr.length+' | total prospects : '+prospects.length+' | opt-out : '+prospects.filter(p=>p.status==='optout').length,
    'Alertes en attente de configuration : '+tickets.filter(t=>t.alertStatus==='en_attente_config').length,
    '',
    'Données non disponibles (non connectées) : commandes/paiements du site, e-mails envoyés, ventes — aucun chiffre inventé.']
  return lines.join('\n')
}
async function scheduledReport(period){
  const text=await buildReport(period)
  const id=period+'-'+eatNow().toISOString().slice(0,10)
  const status=await sendAlert('Your Shop | Rapport '+period+' | '+eatNow().toISOString().slice(0,10),text,{period})
  try{ await getStore('bot-reports').setJSON('r/'+id,{id,period,text,status,at:new Date().toISOString()}) }catch(e){}
  return {id,status}
}

async function logUse(from,name,text){
  try{
    const store=getStore('bot-users')
    const k='u/'+from
    let u=await store.get(k,{type:'json'}).catch(()=>null)
    const now=new Date().toISOString()
    if(!u) u={from,name:name||'',first:now,count:0,last:'',messages:[]}
    if(name) u.name=name
    u.count++; u.last=now
    u.messages.push({t:now,text:String(text).slice(0,200)})
    u.messages=u.messages.slice(-30)
    await store.setJSON(k,u)
  }catch(e){ console.error('log '+e.message) }
}
async function send(to,msg){
  const url='https://graph.facebook.com/'+env.GRAPH_VERSION+'/'+env.PHONE_NUMBER_ID+'/messages'
  let payload
  if(typeof msg==='string') payload={messaging_product:'whatsapp',to,type:'text',text:{body:msg}}
  else if(msg.buttons) payload={messaging_product:'whatsapp',to,type:'interactive',interactive:{type:'button',body:{text:msg.buttons.body},...(msg.buttons.footer?{footer:{text:msg.buttons.footer}}:{}),
    action:{buttons:msg.buttons.buttons.map(b=>({type:'reply',reply:{id:b.id,title:b.title.slice(0,20)}}))}}}
  else if(msg.cta) payload={messaging_product:'whatsapp',to,type:'interactive',interactive:{type:'cta_url',body:{text:msg.cta.body},...(msg.cta.footer?{footer:{text:msg.cta.footer}}:{}),
    action:{name:'cta_url',parameters:{display_text:msg.cta.button_text.slice(0,20),url:msg.cta.url}}}}
  else if(msg.list) payload={messaging_product:'whatsapp',to,type:'interactive',interactive:{type:'list',body:{text:msg.list.body},...(msg.list.footer?{footer:{text:msg.list.footer}}:{}),
    action:{button:msg.list.button.slice(0,20),sections:msg.list.sections}}}
  else return
  try{
    const result=await fetch(url,{method:'POST',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+env.ACCESS_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify(payload)})
    if(!result.ok) console.error('Meta HTTP '+result.status)
  }catch(e){ console.error('send '+e.message) }
}
async function signature(rawBytes){
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.APP_SECRET), {name:'HMAC', hash:'SHA-256'}, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, rawBytes)
  return 'sha256=' + [...new Uint8Array(mac)].map(b=>b.toString(16).padStart(2,'0')).join('')
}
function safeEqual(a,b){ if(a.length!==b.length) return false; let d=0; for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i); return d===0 }
async function handleWebhook(req){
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
    for(const entry of data.entry||[]) for(const change of entry.changes||[]){
      if(change.field!=='messages'||change.value?.metadata?.phone_number_id!==env.PHONE_NUMBER_ID) continue
      for(const m of change.value.messages||[]){
        const cname=change.value.contacts?.[0]?.profile?.name||''
        if(m.type==='interactive'&&m.from){
          await logUse(m.from,cname,'[bouton] '+(m.interactive?.button_reply?.title||m.interactive?.list_reply?.title||''))
          const s=session(m.from); await loadLang(s)
          const id=m.interactive?.button_reply?.id||m.interactive?.list_reply?.id||''
          if(id==='lang:mg'||id==='lang:fr'){ s.lang=id.slice(5); s.langExplicit=true; await saveLang(s) }
          if(id==='support:human'||id.startsWith('support:')&&id!=='support:home'){
            const motif=id==='support:human'?'assistance':id.slice(8)
            const {ticket,created}=await createTicket(s,'whatsapp','['+motif+'] demande via menu support',cname)
            await send(m.from,ticketAck(ticket,s.lang==='fr',created)); continue
          }
          const replies=withNav(interactiveAnswer(id,s),s)
          for(const r of replies) await send(m.from,r)
        }
        if(m.type==='text'&&m.text?.body&&m.from){
          await logUse(m.from,cname,m.text.body)
          const s = session(m.from); await loadLang(s)
          const settings=await getSettings()
          if(norm(m.text.body)==='menu'&&s.humanPaused){ s.humanPaused=false; s.ticketRef=null }
          else if(isHumanRequest(m.text.body)||/efa nandoa|deja paye|paye mais pas|nandoa.*tsy nahazo/.test(norm(m.text.body))){
            const {ticket,created}=await createTicket(s,'whatsapp',m.text.body,cname)
            await send(m.from,ticketAck(ticket,s.lang==='fr',created)); continue
          }
          else if(s.humanPaused){
            const t=await appendToTicket(s,m.text.body)
            if(t){ await send(m.from,(s.lang==='fr'?'Bien reçu, ajouté à votre dossier *':'Voaray tompoko, nampiana tamin\'ny dossier-nao *')+t.ref+'*.'); continue }
          }
          if(settings.pauseWhatsapp||ctrlPower(settings)!=='on'){ await send(m.from,'Your Shop : le bot est en pause, un conseiller vous répondra 7j/7, 08h-20h. Écrivez ASSISTANCE pour ouvrir un dossier.'); continue }
          if(isLangCommand(m.text.body)){
            const replies=withNav([languageChooser()],s)
            for(const r of replies) await send(m.from,r)
            continue
          }
          const lang0 = detectLang(m.text.body); if(lang0 && !s.langExplicit) s.lang = lang0
          if(isCatalogueWebCommand(m.text.body)){
            const replies=withNav(catalogueWeb(s.lang==='fr'),s)
            for(const r of replies) await send(m.from,r)
            continue
          }
          const intent = classify(m.text.body)
          const INTENT_FIRST=['livraison','non_recu','incident','remboursement','annulation','renouvellement','promotion','compatibilite','appareils','compte','usage','activation','formules','lien','changement_duree','changement_produit','choix_duree']
          let replies = (intent && INTENT_FIRST.includes(intent)) ? intentAnswer(intent, m.text.body, s) : null
          if(!replies) replies = await aiAnswer(m.text.body, s)
          if(!replies) replies = ruleAnswer(m.text.body, s)
          replies=withNav(replies,s)
          s.history.push({role:'user',content:m.text.body},{role:'assistant',content:replies.map(r=>typeof r==='string'?r:'[interface]').join('\n')})
          s.history = s.history.slice(-12)
          for(const text of replies) await send(m.from,text)
        }
      }
    }
    return new Response('OK',{status:200})
  }catch(e){ console.error(e.message); return new Response('OK',{status:200}) }
}


// Dashboard mobile Universal Hub Bot v8 : tickets, prospects, rapports, pauses.
// Clé : secret DASHBOARD_KEY (jamais en dur dans le code).
const esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
async function handleDashboard(req){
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

// --- Routeur Cloudflare Workers ---
export default {
  async fetch(req, bindings, ctx){
    env = bindings
    const url = new URL(req.url)
    if(url.pathname === '/webhook') return handleWebhook(req)
    if(url.pathname === '/messenger') return handleMessenger(req)
    if(url.pathname === '/dashboard') return handleDashboard(req)
    if(url.pathname === '/prospection' || url.pathname === '/prospection/manifest.webmanifest') return handleProspection(req)
    if(url.pathname === '/crm') return handleCrm(req)
    if(bindings.ASSETS) return bindings.ASSETS.fetch(req)
    return new Response('Not found', {status:404})
  },
  async scheduled(event, bindings, ctx){
    env = bindings
    const cron = event.cron || ''
    if(cron === '*/15 * * * *'){ ctx.waitUntil(v2Dispatch()); return }
    const job = V2_CRON_JOB[cron]
    if(job){ ctx.waitUntil(v2Job(job,'cron')); return }
    ctx.waitUntil(scheduledReport('daily'))
  }
}
