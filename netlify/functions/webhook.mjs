// Bot WhatsApp Your Shop v8 Universal Hub Bot (+ catalogue web, menu langue MG/FR) — conversation naturelle (Netlify Functions).
// Intentions analysées avant toute recherche produit. IA conversationnelle
// optionnelle via AI_API_KEY (API compatible OpenAI), secours naturel sinon.
import crypto from 'node:crypto'
import { getStore } from '@netlify/blobs'
const env = process.env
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
const CATALOGUE_WEB='https://your-bot.example.com/catalogue.html'
function catalogueWeb(fr){
  const body=fr
    ? '🌐 *Catalogue web Your Shop*\n\nTous nos produits avec recherche, filtres par catégorie et prix, et le détail de chaque produit : fonctionnement, prix et durée.\n\nLe paiement se fait ensuite sur example.com.'
    : '🌐 *Catalogue web Your Shop*\n\nAo ny produits rehetra misy recherche, filtre sokajy sy prix, ary détail isaky ny produit : fonctionnement, prix ary durée.\n\nNy paiement dia atao ao amin\'ny example.com.'
  return [{cta:{body,footer:FOOTER,button_text:'🌐 Catalogue web',url:CATALOGUE_WEB}}]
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
function signature(raw){ return 'sha256='+crypto.createHmac('sha256',env.APP_SECRET).update(raw).digest('hex') }
export default async (req)=>{
  try{
    const url=new URL(req.url)
    if(req.method==='GET'){
      const q=url.searchParams
      if(q.get('hub.mode')==='subscribe'&&q.get('hub.verify_token')===env.VERIFY_TOKEN)
        return new Response(q.get('hub.challenge'),{status:200})
      return new Response('',{status:403})
    }
    if(req.method!=='POST') return new Response('',{status:405})
    const raw=Buffer.from(await req.arrayBuffer())
    const actual=Buffer.from(req.headers.get('x-hub-signature-256')||'')
    const expected=Buffer.from(signature(raw))
    if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected)) return new Response('',{status:403})
    const data=JSON.parse(raw)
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
export const config={path:'/webhook'}
