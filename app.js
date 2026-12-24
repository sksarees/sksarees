/* ============================================================================
   SK SAREES — app.js (FRESH CLEAN REWRITE)
   Pages: index · shop · product · cart · checkout · orders · profile
   Simple, defensive, no errors. All links are plain <a href> — nothing blocks
   navigation, so every URL works.
   ========================================================================== */
'use strict';

/* ============================ INIT ============================ */
async function init(){
  try{ injectChrome(); }catch(e){ console.warn(e); }
  try{ renderCartBadge(); }catch(e){}
  try{ readRef(); }catch(e){}                    /* capture ?ref= reseller from URL */
  try{ if (Auth.current()) Auth.quietSync(); }catch(e){}   /* 🔑 logged-in? pull her latest orders */
  try{ Store.orders.forEach(dispatchOrder); Store.saveOrders(); }catch(e){}
  try{ purgeOldOrders(90); }catch(e){}   /* user sees only last 90 days of orders */
  try{ setTimeout(maybeAutoDeliver, 2000); setInterval(maybeAutoDeliver, 30000); }catch(e){}
  try{ Sync.run(); }catch(e){}
  try{ setTimeout(showPriceDrops, 3500); }catch(e){}   /* wishlist price-drop alert */
  /* ⚡ instant: load the static catalog (local file) before first render so
     Firestore product pages appear immediately — no "Loading product…".
     🔥 Never blocks first paint: if catalog.json is slow/unreachable, the page
     renders after 1.2s max (product pages already have their own fast path). */
  /* ⚡ V56: a pre-rendered product page already carries its product in
     window.__PRODUCT_DATA — skip the catalogue fetch entirely (0 network,
     0 Firestore reads, instant paint). */
  const __pre = !!(window.__PRODUCT_DATA && window.__PRODUCT_DATA.id && document.body.dataset.page === 'product');
  /* 🚫 V86 — if this device already holds the product (device cache / inline
     data), paint it NOW: catalog.json and then Firestore only PATCH the page
     in place afterwards, so the shopper never sees a blank "loading" frame. */
  const __haveNow = (function(){
    try{
      if (document.body.dataset.page !== 'product') return false;
      const m = location.search.match(/[?&]id=([^&]+)/);
      const id = m ? decodeURIComponent(m[1]) : '';
      return !!id && !!(typeof byId === 'function') && !!byId(id);
    }catch(e){ return false; }
  })();
  if (!__pre && !__haveNow) { try{ await Promise.race([preloadCatalog(), new Promise(r => setTimeout(r, 1200))]); }catch(e){} }
  const page = document.body.dataset.page;
  try{
    if (page === 'home') renderHome();
    else if (page === 'shop') renderShop();
    else if (page === 'product') renderProduct();
    else if (page === 'cart') renderCartPage();
    else if (page === 'checkout') renderCheckoutPage();
    else if (page === 'orders') renderOrdersPage();
    else if (page === 'profile') renderProfilePage();
    else if (page === 'feed') renderFeedPage();
    else if (page === 'reels') renderReelsPage();
    else if (page === 'combo') renderComboPage();
    else if (page === 'pay') renderPayPage();
    else if (page === 'collection') renderCollectionPage();   /* 🔎 V69 */
  /* 💬 V71 — the floating WhatsApp button is gone, so there is nothing to
       re-target here. (waFloatMessage() is kept: it is a plain helper.) */
  }catch(e){ console.warn('page render error', e); }
  try{ renderStatsText(); }catch(e){}   /* fill hero visitor/order counters after render */
  try{ startActiveEngine(); }catch(e){} /* ⏱️ counts REAL browsing seconds (visible tab only) */
  /* 🚫 V54: the “what is your name?” popup is removed (owner request) */
  try{ LS.set('sk_name_asked', 1); }catch(e){}
  try{ initDwellTracking(); }catch(e){} /* ⏱️ how long she studies each saree → taste engine */
  try{ startOfferTimers(); }catch(e){}  /* ⏰ legacy ticker — no .ot-t chips remain */
  try{ startDispatchTimer(); }catch(e){}
  try{ skAiAssistant(); }catch(e){}   /* ✨ V98 Gemini shopping assistant */
    try{ loadCustomerStories(); }catch(e){}  /* 🚚 V88 same-day dispatch cutoff clock */
  try{ initReelCards(); }catch(e){}     /* 🎞️ swipeable shop cards */
  try{ initReelDoubleTap(); }catch(e){} /* ❤️ double-tap reel = like */
  /* 🔔 V69 — price-drop + back-in-stock alerts. `showPriceDrops()` existed for
     months but nothing ever called it, and `sk_notify` was never re-checked, so
     both features were silently dead. Once a day, customer pages only, and only
     with real computed changes. Small delay so it never competes with paint. */
  try{ setTimeout(() => { try{ showPriceDrops(); }catch(e2){} }, 4200); }catch(e){}

}
document.addEventListener('DOMContentLoaded', init);
/* Refresh the active customer page if catalog.json finishes after first paint. */
window.addEventListener('skcatalogready', () => {
  try{
    const page = document.body && document.body.dataset.page;
    if (page === 'home') renderHome();
    else if (page === 'shop') renderShop();
    else if (page === 'reels') renderReelsPage();
    else if (page === 'combo') renderComboPage();
    else if (page === 'collection') renderCollectionPage();   /* 🔎 V69 */
    else if (page === 'product'){
      /* 🚫 V86 — catalog.json finished AFTER first paint (slow network / LS
         cache painted first). Merge it the no-blink way: patch the blocks that
         really changed, never rebuild the page. */
      try{
        const painted = window.__pdPainted;
        const live = painted && byId(painted.id);
        if (live && pdLiveDiffers(painted, live)) pdApplyLive(live);
      }catch(e){}
    }
  }catch(e){}
});


/* ============================ 🤖 SK AI ASSISTANT ============================
   Finds the right saree in seconds — type what you need (occasion, colour,
   fabric, budget) and it recommends matching sarees with prices + links.
   100% client-side, no server, works on any static host. */
function aiCard(p){
  return '<div class="ai-card"><a href="' + productUrl(p) + '"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)"></a>' +
    '<div class="ai-card-b"><b><a href="' + productUrl(p) + '">' + esc(p.name) + '</a></b>' +
    '<div class="price-row"><b>' + money(p.price) + '</b>' + (p.mrp ? '<s>' + money(p.mrp) + '</s>' : '') + (offPct(p) ? '<span class="off">' + offPct(p) + '%</span>' : '') + '</div>' +
    '<div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="btn btn-maroon btn-sm" data-add="' + esc(p.id) + '">🛒 Add</button>' +
    '<a class="btn btn-outline btn-sm" href="' + productUrl(p) + '">View</a></div></div></div>';
}
function aiMsgHTML(role, html){
  return '<div class="ai-msg ' + role + '">' + html + '</div>';
}
function aiPushMsg(role, html){
  const ms = document.getElementById('aiMsgs'); if (!ms) return;
  ms.insertAdjacentHTML('beforeend', aiMsgHTML(role, html));
  ms.scrollTop = ms.scrollHeight;
}
function aiRespond(q){
  q = String(q || '').trim();
  /* 🎨 COLOUR SYNONYMS — Indian colour names all mean the same family */
  const COLOUR_SYN = {
    red: ['red','maroon','wine','rose','rani','cherry','ruby'],
    maroon: ['maroon','red','wine'],
    blue: ['blue','navy','teal','sky','indigo','turquoise'],
    green: ['green','emerald','olive','mint','pistachio'],
    yellow: ['yellow','mustard','turmeric','haldi'],
    gold: ['gold','golden','zari','kasavu'],
    purple: ['purple','violet','lavender','mauve','lilac'],
    pink: ['pink','rose','blush','rani','fuchsia'],
    white: ['white','ivory','cream','off-white'],
    black: ['black','kohl','coal'],
    orange: ['orange','saffron','kumkuma'],
  };
  /* 🇮🇳 TAMIL BRIDGE — she can ask in Tamil! Tamil words map to English intents
     so the scoring engine understands: பட்டு→silk, சிவப்பு→red, திருமண→wedding… */
  const TA_BRIDGE = [
    [/திருமண|கல்யாண|மாப்பிள|மணப்பெண்/, ' wedding '],
    [/பார்ட்டி|விழா|ஃபங்க்ஷன்|பிறந்தநாள்/, ' party '],
    [/அலுவலக|ஆபீஸ|ஆபீசு/, ' office '],
    [/தினசரி|அன்றாட/, ' daily '],
    [/பொங்கல்|தீபாவளி|நவராத்திரி|பண்டிகை|கோவில்|பூஜை|ஆடி/, ' festival '],
    [/பட்டு|காஞ்சிபுரம்|சில்க்|கஞ்சிவரம்|பட்டுச்?சேலை/, ' silk '],
    [/பருத்தி|காட்டன்/, ' cotton '],
    [/லினன்/, ' linen '],
    [/சிவப்பு|செம்மை/, ' red '],
    [/நீலம்|நீல நிற/, ' blue '],
    [/பச்சை/, ' green '],
    [/மஞ்சள்/, ' yellow '],
    [/ஊதா/, ' purple '],
    [/வெள்ளை/, ' white '],
    [/கருப்பு/, ' black '],
    [/தங்க நிற|பொன்நிற/, ' gold '],
    [/மலிவான|குறைந்த விலை/, ' cheap '],
    [/எனக்கு|பரிந்துரை|எனக்காக/, ' recommend for me '],
    [/பரிசு|கிஃப்ட்/, ' gift '],
  ];
  let bridged = q;
  try{ TA_BRIDGE.forEach(b => { if (b[0].test(q)) bridged += ' ' + b[1]; }); }catch(e){}
  const input = bridged.replace(/[?.!]/g, ' ').toLowerCase();
  const has = re => new RegExp(re).test(input);
  let pool = [];
  try{ pool = PRODUCTS.filter(p => !p.hidden && p.stock != null && p.stock > 0); }catch(e){}
  /* 🧠 TASTE-AWARE: "recommend for me / எனக்கு பிடிச்ச மாதிரி" → the taste
     engine answers with HER categories, colours & budget (learned AI) */
  if (has('for me|recommend|suggest|my taste|my style|personal|எனக்கு|பிடிக்கும்|என் சுவை')){
    try{
      const tp = tasteProfile();
      if (tp.signals){
        const mine = pool.map(p => ({ p, s: tasteScore(p, tp) })).sort((a, b) => b.s - a.s).slice(0, 3).map(x => x.p);
        if (mine.length){
          aiPushMsg('bot', loc('உங்கள் browsing-ஐ வைத்து AI கற்றுக்கொண்டது! இதோ உங்களுக்கான பிக்ஸ்: 🎯', 'AI మీ browsing నుండి నేర్చుకుంది! మీ పిక్స్: 🎯', 'AI ನಿಮ್ಮ browsing ನಿಂದ ಕಲಿತಿದೆ! ನಿಮ್ಮ ಪಿಕ್ಸ್: 🎯', 'AI learned from your browsing! Here are YOUR picks: 🎯') +
            '<div class="ai-cards">' + mine.map(aiCard).join('') + '</div>' + tasteSummaryHTML());
          return;
        }
      }
    }catch(e){}
  }
  const hint = has('wedding|bride|bridal|kalyana|marriage') ? 'Wedding collection' :
               has('office|work|formal') ? 'Office wear' :
               has('party|function|reception|birthday') ? 'Party wear' :
               has('puja|festival|aadi|pongal|diwali|temple') ? 'Festival collection' :
               has('gift|surprise') ? 'Gift picks' :
               has('silk|kanjivaram|banarasi') ? 'Silk sarees' :
               has('cotton') ? 'Cotton sarees' :
               has('linen') ? 'Linen sarees' : '';
  const score = (p) => {
    let s = 0;
    const t = (p.name + ' ' + p.fabric + ' ' + p.color + ' ' + p.cat + ' ' + (p.desc || '')).toLowerCase();
    s += tasteScore(p) / 2;   /* 🧠 her taste gives every answer a personal boost */
    if (has('wedding|bride|bridal|kalyana|marriage')){ if (/wedding|bridal|kalyana/.test(p.cat) || /bridal|wedding|bride/.test(t)) s += 4; }
    if (has('office|work|formal')){ if (p.cat === 'office' || /office|formal/.test(t)) s += 4; }
    if (has('party|function|reception|birthday')){ if (p.cat === 'party' || p.cat === 'fancy' || /party|reception/.test(t)) s += 4; }
    if (has('puja|festival|aadi|pongal|diwali|temple')){ if (p.cat === 'festival' || /festival|puja|temple/.test(t)) s += 4; }
    for (const fab of ['silk','cotton','linen','organza','georgette','net','kanjivaram','banarasi']) if (has(fab) && t.indexOf(fab) !== -1) s += 3;
    /* 🎨 colour synonyms — "red" also means maroon/wine/rose/rani… so she finds
       her colour even when the saree is tagged differently */
    for (const col of Object.keys(COLOUR_SYN)) if (has(col) && COLOUR_SYN[col].some(syn => t.indexOf(syn) !== -1)) s += 3;
    const bm = input.match(/under\s*₹?\s*(\d+)|(?:₹|rs\.?\s*)(\d{3,5})|below\s*(\d+)|(?:^|\s)(\d{3,5})(?:\s|$)/);
    if (bm){ const budget = +(bm[1] || bm[2] || bm[3] || bm[4]); if (p.price <= budget) s += 3; else s -= 2; }
    if (has('cheap|budget|low price')){ if (p.price <= 1200) s += 3; }
    if (has('gift')) s += 1;
    return s;
  };
  let picks = pool.map(p => ({ p, s: score(p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3).map(x => x.p);
  if (!picks.length) picks = pool.slice().sort((a, b) => (b.reviews || 0) - (a.reviews || 0)).slice(0, 3);
  if (!picks.length){ aiPushMsg('bot', '😊 We will get fresh stock soon! Meanwhile, <b>ask us on WhatsApp</b> — we will help you find the perfect saree.'); return; }
  /* 🎨 HONEST COLOUR CHECK — if she asked a colour and NOTHING matches, say it
     honestly + show trending + WhatsApp (never show wrong-colour sarees) */
  const askedCols = Object.keys(COLOUR_SYN).filter(c => has(c));
  if (askedCols.length){
    const anyMatch = picks.some(p => {
      const t = (p.name + ' ' + p.fabric + ' ' + p.color + ' ' + (p.colors || []).join(' ') + ' ' + p.cat + ' ' + (p.desc || '')).toLowerCase();
      return askedCols.some(c => COLOUR_SYN[c].some(syn => t.indexOf(syn) !== -1));
    });
    if (!anyMatch){
      aiPushMsg('bot', '😔 ' + loc('அந்த நிறத்தில் இப்போது exact-ஆ stock இல்லை — ஆனா இதோ இப்போது இருக்கிற அழகான சேலைகள்:', 'ఆ రంగులో ప్రస్తుతం స్టాక్ లేదు — కానీ ఇవి మా ప్రస్తుత అందమైన చీరలు:', 'ಆ ಬಣ್ಣದಲ್ಲಿ ಈಗ ಸ್ಟಾಕ್ ಇಲ್ಲ — ಆದರೆ ಇವು ಈಗ ಇರುವ ಅಂದವಾದ ಸೀರೆಗಳು:', 'That exact colour is out of stock right now — but here are today\'s beautiful picks:') +
        '<div class="ai-cards">' + picks.map(aiCard).join('') + '</div>' +
        '<a class="btn btn-wa btn-sm" style="margin-top:8px" href="' + waLink('Hi! I am looking for a ' + askedCols.join('/') + ' saree. Do you have it? 🙏') + '" target="_blank" rel="noopener">💬 ' + loc('அந்த நிறம் வேண்டுமா? WhatsApp-ல கேளுங்கள் — வந்ததும் சொல்கிறோம்!', 'ఆ రంగు కావాలా? WhatsApp లో అడగండి!', 'ಆ ಬಣ್ಣ ಬೇಕಾ? WhatsApp ನಲ್ಲಿ ಕೇಳಿ!', 'Want that colour? Ask on WhatsApp — we will inform you!') + '</a>');
      return;
    }
  }
  aiPushMsg('bot', (hint ? 'Here are <b>' + hint + '</b> picks for you: 🎯' : 'Here are your best matches: 🎯') +
    '<div class="ai-cards">' + picks.map(aiCard).join('') + '</div>' +
    tasteSummaryHTML() +
    '<a class="btn btn-wa btn-sm" style="margin-top:8px" href="' + waLink('Hi! I am looking for: ' + q + '. Please help me choose. 🙏') + '" target="_blank" rel="noopener">💬 Not sure? Ask us on WhatsApp</a>');
}
/* 🛒 Smart upsell — right after "Add to Cart" show 2-3 similar sarees
   (Amazon-style "You may also like") → bigger cart → more orders.
   Shows once per 60s so it never feels spammy. */
function maybeShowUpsell(id){
  /* 🚫 V54: disabled — no “choose a saree” popup after Add to Cart */
  return;
  try{
    const page = document.body.dataset.page;
    if (page === 'cart' || page === 'checkout' || page === 'orders') return;   /* those pages already upsell */
    try{ if (+sessionStorage.getItem('sk_upsell_t') && Date.now() - +sessionStorage.getItem('sk_upsell_t') < 60000) return; }catch(e){}
    const p = byId(id); if (!p) return;
    let recs = [];
    try{
      if (window.REC && REC.recommendFor) recs = REC.recommendFor(p, 4).map(r => byId(r.id)).filter(Boolean);
    }catch(e){}
    if (recs.length < 2) recs = PRODUCTS.filter(x => !x.hidden && x.id !== p.id && x.cat === p.cat && x.stock > 0).slice(0, 3);
    recs = recs.filter(x => !Store.cart.some(c => c.id === x.id)).slice(0, 3);
    if (recs.length < 2) return;
    try{ sessionStorage.setItem('sk_upsell_t', String(Date.now())); }catch(e){}
    openModal('<div class="upsell">' +
      '<div class="upsell-ok">✅ <b>Added to cart!</b></div>' +
      '<h3 style="font-size:1rem;margin:10px 0 2px">🎁 You may also like</h3>' +
      '<p class="small muted" style="margin-bottom:10px">Customers who liked this also bought these…</p>' +
      '<div class="prow">' + recs.map(cardHTML).join('') + '</div>' +
      '<div style="display:grid;gap:8px;grid-template-columns:1fr 1fr;margin-top:12px">' +
        '<a class="btn btn-maroon" href="cart.html">🛒 Go to Cart</a>' +
        '<button type="button" class="btn btn-outline" data-close>Continue Shopping</button>' +
      '</div></div>');
  }catch(e){}
}

/* 🤖 "Recommended for You" — top of the home page, powered by what this visitor
   viewed / liked (REC engine). Falls back to a trending strip when no history. */
/* ============================ 🎬 REELS PAGE (ShareChat-style) ============================
   Full-screen vertical swipe reels — each reel = a beautiful saree photo +
   a daily wish. 100 quotes (Good Morning / Good Night / தத்துவம் / கவிதை)
   in Tamil, Telugu & Kannada — the reel speaks HER language. Infinite feed,
   taste-ranked, with Instagram-style action rail. */
const REEL_QUOTES = [
  /* ☀️ Good Morning (20) */
  { g: 'gm', ta: 'காலை வணக்கம்! 🌞 இன்று உங்கள் நாள் சேலை மாதிரி அழகாக அமையட்டும்!', te: 'శుభోదయం! 🌞 ఈరోజు మీ రోజు చీర లాగా అందంగా సాగాలి!', kn: 'ಶುಭೋದಯ! 🌞 ಇಂದು ನಿಮ್ಮ ದಿನ ಸೀರೆಯಂತೆ ಅಂದವಾಗಿ ಸಾಗಲಿ!', en: 'Good morning! 🌞 May your day unfold beautifully, just like a saree!' },
  { g: 'gm', ta: 'அழகான காலை... அழகான சேலை... இன்றைய நாள் இனிமையாக இருக்கட்டும்! ✨', te: 'అందమైన ఉదయం... అందమైన చీర... ఈరోజు ఇంపుగా ఉండాలి! ✨', kn: 'ಅಂದವಾದ ಬೆಳಗು... ಅಂದವಾದ ಸೀರೆ... ಇಂದು ಇಂಪಾಗಿರಲಿ! ✨', en: 'A beautiful morning... a beautiful saree... may today be sweet! ✨' },
  { g: 'gm', ta: 'சூரியன் எழுந்தது போல... உங்கள் முகத்திலும் புன்னகை மலரட்டும்! 🌼', te: 'సూర్యుడు ఉదయించినట్టే... మీ ముఖంలో చిరునవ్వు వికసించాలి! 🌼', kn: 'ಸೂರ್ಯ ಉದಿಸಿದಂತೆ... ನಿಮ್ಮ ಮುಖದಲ್ಲಿ ನಗು ಅರಳಲಿ! 🌼', en: 'Like the rising sun... may a smile bloom on your face! 🌼' },
  { g: 'gm', ta: 'ஒவ்வொரு காலையும் ஒவ்வொரு புது தொடக்கம்! இனிய காலை வணக்கம் ☀️', te: 'ప్రతి ఉదయం ఒక కొత్త ప్రారంభం! శుభోదయం ☀️', kn: 'ಪ್ರತಿ ಬೆಳಗು ಒಂದು ಹೊಸ ಆರಂಭ! ಶುಭೋದಯ ☀️', en: 'Every morning is a new beginning! Good morning ☀️' },
  { g: 'gm', ta: 'காலை வணக்கம்! இன்றைய அழகில் நீங்கள் தான் ஃபர்ஸ்ட்! 💐', te: 'శుభోదయం! ఈరోజు అందంలో మీరే ఫస్ట్! 💐', kn: 'ಶುಭೋದಯ! ಇಂದಿನ ಅಂದದಲ್ಲಿ ನೀವೇ ಫಸ್ಟ್! 💐', en: 'Good morning! In today’s beauty, you come first! 🎐' },
  { g: 'gm', ta: 'பொன்னான காலை வணக்கம் 🌻 உங்கள் நாள் தங்கம் போல பிரகாசிக்கட்டும்!', te: 'బంగారు ఉదయ వందనాలు 🌻 మీ రోజు బంగారంలా మెరవాలి!', kn: 'ಚಿನ್ನದ ಬೆಳಗಿನ ವಂದನೆ 🌻 ನಿಮ್ಮ ದಿನ ಚಿನ್ನದಂತೆ ಹೊಳೆಯಲಿ!', en: 'A golden good morning 🌻 May your day shine like gold!' },
  { g: 'gm', ta: 'விடிந்தால் விஷயம் இருக்கு — இன்று நல்ல நாள்! காலை வணக்கம் 🌄', te: 'తెల్లవారింది అంటే విషయం ఉంది — ఈరోజు మంచి రోజు! 🌄', kn: 'ಬೆಳಗಾಯಿತು ಅಂದರೆ ವಿಷಯ ಇದೆ — ಇಂದು ಒಳ್ಳೆಯ ದಿನ! 🌄', en: 'Dawn brings promise — today will be a good day! Good morning 🌄' },
  { g: 'gm', ta: 'காலை வணக்கம்! காபி கசப்பா இருந்தாலும் நாள் இனிக்கட்டும் ☕✨', te: 'శుభోదయం! కాఫీ చేదుగా ఉన్నా రోజు తీపిగా ఉండాలి ☕✨', kn: 'ಶುಭೋದಯ! ಕಾಫಿ ಕಹಿಯಿದ್ದರೂ ದಿನ ಸಿಹಿಯಾಗಿರಲಿ ☕✨', en: 'Good morning! Even if the coffee is bitter, may your day be sweet ☕✨' },
  { g: 'gm', ta: 'இனிய காலை! புது மலர் போல புத்துணர்ச்சியா இருங்கள்! 🌸', te: 'ఇంపైన ఉదయం! కొత్త పువ్వులా చైతన్యంగా ఉండండి! 🌸', kn: 'ಇಂಪಾದ ಬೆಳಗು! ಹೊಸ ಹೂವಿನಂತೆ ಉತ್ಸಾಹದಿಂದ ಇರಿ! 🌸', en: 'Sweet morning! Stay fresh like a new flower! 🌸' },
  { g: 'gm', ta: 'காலை வணக்கம்! இன்று ஒரு அழகான சேலை உங்களை காத்திருக்கிறது 🥻', te: 'శుభోదయం! ఈరోజు ఒక అందమైన చీర మిమ్మల్ని వేచి ఉంది 🥻', kn: 'ಶುಭೋದಯ! ಇಂದು ಒಂದು ಅಂದವಾದ ಸೀರೆ ನಿಮ್ಮನ್ನು ಕಾಯುತ್ತಿದೆ 🥻', en: 'Good morning! A beautiful saree is waiting for you today 🦻' },
  { g: 'gm', ta: 'மலர் மணம் மாதிரி இனிய காலை வணக்கம்! 🌺', te: 'పువ్వు సువాసన లాగా ఇంపైన శుభోదయం! 🌺', kn: 'ಹೂವಿನ ಸುಗಂಧದಂತೆ ಇಂಪಾದ ಶುಭೋದಯ! 🌺', en: 'A sweet good morning, like the scent of flowers! 🌺' },
  { g: 'gm', ta: 'காலை வணக்கம்! இன்றைய சூரிய ஒளி உங்கள் மனசுக்கும் தெரியட்டும்! 🌞', te: 'శుభోదయం! ఈరోజు సూర్యకాంతి మీ మనసుకు కూడా తగలాలి! 🌞', kn: 'ಶುಭೋದಯ! ಇಂದಿನ ಸೂರ್ಯಬೆಳಕು ನಿಮ್ಮ ಮನಸಿಗೂ ತಟ್ಟಲಿ! 🌞', en: 'Good morning! May today’s sunshine reach your heart too! 🌞' },
  { g: 'gm', ta: 'நல்ல காலை! நல்ல எண்ணங்கள் பொறிக்கட்டும் 💭✨', te: 'మంచి ఉదయం! మంచి ఆలోచనలు మొలకెత్తాలి 💭✨', kn: 'ಒಳ್ಳೆಯ ಬೆಳಿಗ್ಗೆ! ಒಳ್ಳೆಯ ಯೋಚನೆಗಳು ಮೊಳೆಯಲಿ 💭✨', en: 'Good morning! May good thoughts blossom 💭✨' },
  { g: 'gm', ta: 'காலை வணக்கம்! இன்று உங்கள் புன்னகையால் யாரையாவது மகிழ்வியுங்கள் 😊', te: 'శుభోదయం! ఈరోజు మీ చిరునవ్వుతో ఎవరినైనా సంతోషపెట్టండి 😊', kn: 'ಶುಭೋದಯ! ಇಂದು ನಿಮ್ಮ ನಗುವಿನಿಂದ ಯಾರನ್ನಾದರೂ ಸಂತೋಷಪಡಿಸಿ 😊', en: 'Good morning! Make someone smile with yours today 😊' },
  { g: 'gm', ta: 'விடியல் பொழுது வணக்கம்! புது நம்பிக்கை பொறிக்கட்டும் 🌅', te: 'వేకువ వేళ వందనాలు! కొత్త నమ్మకం మొలకెత్తాలి 🌅', kn: 'ಬೆಳಗಿನ ವೇಳೆಯ ವಂದನೆ! ಹೊಸ ನಂಬಿಕೆ ಮೊಳೆಯಲಿ 🌅', en: 'Greetings at dawn! May new hope blossom 🌅' },
  { g: 'gm', ta: 'காலை வணக்கம்! அழகான நாள், அழகான ஆரம்பம் ✨', te: 'శుభోదయం! అందమైన రోజు, అందమైన ప్రారంభం ✨', kn: 'ಶುಭೋದಯ! ಅಂದವಾದ ದಿನ, ಅಂದವಾದ ಆರಂಭ ✨', en: 'Good morning! A beautiful day, a beautiful start ✨' },
  { g: 'gm', ta: 'தேன் இனிப்பு காலை வணக்கம்! 🍯 உங்கள் நாள் தேன் மாதிரி இனிக்கட்டும்!', te: 'తేనె ఇంపు శుభోదయం! 🍯 మీ రోజు తేనెలా తీపిగా ఉండాలి!', kn: 'ಜೇನು ಸಿಹಿಯ ಶುಭೋದಯ! 🍯 ನಿಮ್ಮ ದಿನ ಜೇನಿನಂತೆ ಸಿಹಿಯಾಗಿರಲಿ!', en: 'A honey-sweet good morning! 🍯 May your day be as sweet as honey!' },
  { g: 'gm', ta: 'காலை வணக்கம்! இன்று உங்களுக்கு நல்லதே நடக்கட்டும் 🙏', te: 'శుభోదయం! ఈరోజు మీకు మంచిదే జరగాలి 🙏', kn: 'ಶುಭೋದಯ! ಇಂದು ನಿಮಗೆ ಒಳ್ಳೆಯದೇ ಆಗಲಿ 🙏', en: 'Good morning! May only good things come to you today 🙏' },
  { g: 'gm', ta: 'சுத்தமான காற்று, சுகமான காலை — இனிய வணக்கம்! 🍃', te: 'స్వచ్ఛమైన గాలి, హాయిగా ఉదయం — ఇంపైన వందనాలు! 🍃', kn: 'ಶುದ್ಧ ಗಾಳಿ, ಆರಾಮದ ಬೆಳಗು — ಇಂಪಾದ ವಂದನೆ! 🍃', en: 'Fresh air, a gentle morning — sweet greetings! 🍃' },
  { g: 'gm', ta: 'காலை வணக்கம்! நல்ல சேலை + நல்ல மூட் = பெர்ஃபெக்ட் டே! 🥻', te: 'శుభోదయం! మంచి చీర + మంచి మూడ్ = పర్‌ఫెక్ట్ డే! 🥻', kn: 'ಶುಭೋದಯ! ಒಳ್ಳೆಯ ಸೀರೆ + ಒಳ್ಳೆಯ ಮೂಡ್ = ಪರ್ಫೆಕ್ಟ್ ಡೇ! 🥻', en: 'Good morning! Nice saree + good mood = perfect day! 🦻' },
  /* 🌙 Good Night (16) */
  { g: 'gn', ta: 'இனிய இரவு வணக்கம் 🌙 நல்ல கனவுகள் தெரியட்டும்!', te: 'ఇంపైన రాత్రి వందనాలు 🌙 మంచి కలలు కావాలి!', kn: 'ಇಂಪಾದ ರಾತ್ರಿ ವಂದನೆ 🌙 ಒಳ್ಳೆಯ ಕನಸುಗಳು ಬರಲಿ!', en: 'Sweet good night 🌙 May good dreams visit you!' },
  { g: 'gn', ta: 'நல்ல இரவு! நாளை இன்னும் அழகான சேலையோட சந்திப்போம் 🌙✨', te: 'మంచి రాత్రి! రేపు మరింత అందమైన చీరతో కలుద్దాం 🌙✨', kn: 'ಒಳ್ಳೆಯ ರಾತ್ರಿ! ನಾಳೆ ಇನ್ನಷ್ಟು ಅಂದವಾದ ಸೀರೆಯೊಂದಿಗೆ ಭೇಟಿಯಾಗೋಣ 🌙✨', en: 'Good night! Tomorrow we meet an even more beautiful saree 🌙✨' },
  { g: 'gn', ta: 'நிலவு மாதிரி அமைதியான தூக்கம் வரட்டும்... Good Night 🌙', te: 'నెలలాగా ప్రశాంతమైన నిద్ర వస్తుంది... Good Night 🌙', kn: 'ಚಂದ್ರನಂತೆ ಶಾಂತವಾದ ನಿದ್ರೆ ಬರಲಿ... Good Night 🌙', en: 'May sleep be as peaceful as the moon... Good Night 🌙' },
  { g: 'gn', ta: 'இன்றைய சோர்வு எல்லாம் தூக்கத்தில் மறையட்டும்! இனிய இரவு ✨', te: 'ఈరోజు అలసట అంతా నిద్రలో మాయం కావాలి! ఇంపైన రాత్రి ✨', kn: 'ಇಂದಿನ ಆಯಾಸ ಎಲ್ಲವೂ ನಿದ್ರೆಯಲ್ಲಿ ಮರೆಯಾಗಲಿ! ಇಂಪಾದ ರಾತ್ರಿ ✨', en: 'May today’s tiredness vanish in your sleep! Sweet night ✨' },
  { g: 'gn', ta: 'கனவுகளில் அழகான சேலைகள் வரட்டும்... நல்ல இரவு 🌙', te: 'కలల్లో అందమైన చీరలు రావాలి... మంచి రాత్రి 🌙', kn: 'ಕನಸಿನಲ್ಲಿ ಅಂದವಾದ ಸೀರೆಗಳು ಬರಲಿ... ಒಳ್ಳೆಯ ರಾತ್ರಿ 🌙', en: 'May beautiful sarees visit your dreams... good night 🌙' },
  { g: 'gn', ta: 'இரவு வணக்கம்! நாளை ஒரு புது தினம்... புது வெற்றி 🌟', te: 'రాత్రి వందనాలు! రేపు కొత్త రోజు... కొత్త విజయం 🌟', kn: 'ರಾತ್ರಿ ವಂದನೆ! ನಾಳೆ ಹೊಸ ದಿನ... ಹೊಸ ಜಯ 🌟', en: 'Good night! Tomorrow is a new day... a new victory 🌟' },
  { g: 'gn', ta: 'நட்சத்திரங்கள் உங்கள் கனவுகளை காவல் காட்டும் ✨ Good Night!', te: 'నక్షత్రాలు మీ కలలను కాపాడతాయి ✨ Good Night!', kn: 'ನಕ್ಷತ್ರಗಳು ನಿಮ್ಮ ಕನಸುಗಳನ್ನು ಕಾಪಾಡುತ್ತವೆ ✨ Good Night!', en: 'The stars will guard your dreams ✨ Good Night!' },
  { g: 'gn', ta: 'இனிய இரவு! நாளை காலையில் புது ஆற்றலோட எழுந்திருங்கள் 🌅', te: 'ఇంపైన రాత్రి! రేపు ఉదయం కొత్త శక్తితో మేల్కొనండి 🌅', kn: 'ಇಂಪಾದ ರಾತ್ರಿ! ನಾಳೆ ಬೆಳಿಗ್ಗೆ ಹೊಸ ಶಕ್ತಿಯೊಂದಿಗೆ ಏಳಿ 🌅', en: 'Sweet night! Wake up tomorrow with fresh energy 🌅' },
  { g: 'gn', ta: 'தூங்குங்கள் அமைதியா... விழியுங்கள் வெற்றியா! நல்ல இரவு 🌙', te: 'ప్రశాంతంగా నిద్రించండి... విజయంతో మేల్కొనండి! మంచి రాత్రి 🌙', kn: 'ಶಾಂತವಾಗಿ ನಿದ್ರಿಸಿ... ವಿಜಯದೊಂದಿಗೆ ಏಳಿ! ಒಳ್ಳೆಯ ರಾತ್ರಿ 🌙', en: 'Sleep peacefully... wake up victorious! Good night 🌙' },
  { g: 'gn', ta: 'இரவு வணக்கம்! இன்றைய நினைவுகள் இனிமையா இருக்கட்டும் 💫', te: 'రాత్రి వందనాలు! ఈరోజు జ్ఞాపకాలు ఇంపుగా ఉండాలి 💫', kn: 'ರಾತ್ರಿ ವಂದನೆ! ಇಂದಿನ ನೆನಪುಗಳು ಇಂಪಾಗಿರಲಿ 💫', en: 'Good night! May today’s memories stay sweet 💫' },
  { g: 'gn', ta: 'நிலா ஒளியில் நல்ல தூக்கம்! Good Night 🌕', te: 'నెలవెలుతురులో మంచి నిద్ర! Good Night 🌕', kn: 'ಬೆಳದಿಂಗಳ ಬೆಳಕಿನಲ್ಲಿ ಒಳ್ಳೆಯ ನಿದ್ರೆ! Good Night 🌕', en: 'Sleep well in the moonlight! Good Night 🌕' },
  { g: 'gn', ta: 'இன்றைய கஷ்டம் எல்லாம் இரவில் மறக்கட்டும்... நாளை புது தொடக்கம் 🌙', te: 'ఈరోజు కష్టం అంతా రాత్రిలో మరచిపోవాలి... రేపు కొత్త ప్రారంభం 🌙', kn: 'ಇಂದಿನ ಕಷ್ಟ ಎಲ್ಲವೂ ರಾತ್ರಿಯಲ್ಲಿ ಮರೆತುಹೋಗಲಿ... ನಾಳೆ ಹೊಸ ಆರಂಭ 🌙', en: 'May today’s hardships fade into the night... tomorrow is a new beginning 🌙' },
  { g: 'gn', ta: 'இனிய இரவு வணக்கம்! மனசு நிம்மதியா தூங்கட்டும் ✨', te: 'ఇంపైన రాత్రి వందనాలు! మనసు ప్రశాంతంగా నిద్రించాలి ✨', kn: 'ಇಂಪಾದ ರಾತ್ರಿ ವಂದನೆ! ಮನಸ್ಸು ಶಾಂತವಾಗಿ ನಿದ್ರಿಸಲಿ ✨', en: 'Sweet good night! May your heart sleep in peace ✨' },
  { g: 'gn', ta: 'நல்ல இரவு! கனவுகளில் அழகான உலகம் இருக்கட்டும் 🌍💫', te: 'మంచి రాత్రి! కలల్లో అందమైన ప్రపంచం ఉండాలి 🌍💫', kn: 'ಒಳ್ಳೆಯ ರಾತ್ರಿ! ಕನಸಿನಲ್ಲಿ ಅಂದವಾದ ಜಗತ್ತಿರಲಿ 🌍💫', en: 'Good night! May your dreams hold a beautiful world 🌍F4AB' },
  { g: 'gn', ta: 'இரவு வணக்கம்! நாளை இன்னும் நல்லா இருக்கும் 🌟', te: 'రాత్రి వందనాలు! రేపు మరింత బాగుంటుంది 🌟', kn: 'ರಾತ್ರಿ ವಂದನೆ! ನಾಳೆ ಇನ್ನಷ್ಟು ಚೆನ್ನಾಗಿರುತ್ತದೆ 🌟', en: 'Good night! Tomorrow will be even better F31F' },
  { g: 'gn', ta: 'தூக்கம் தெய்வத்தோட சமம் — நல்லா தூங்குங்கள் 😴', te: 'నిద్ర దేవతతో సమానం — బాగా నిద్రించండి 😴', kn: 'ನಿದ್ರೆ ದೇವರಿಗೆ ಸಮಾನ — ಚೆನ್ನಾಗಿ ನಿದ್ರಿಸಿ 😴', en: 'Sleep is as good as prayer — sleep well 😴' },
  /* 🧵 தத்துவம் / Wisdom (34) */
  { g: 'th', ta: 'சேலை ஒரு உடை அல்ல — அது ஒரு தலைமுறையின் கதை 🧵', te: 'చీర ఒక వస్త్రం కాదు — అది ఒక తరానికి కథ 🧵', kn: 'ಸೀರೆ ಒಂದು ಉಡುಪಲ್ಲ — ಅದು ಒಂದು ತಲೆಮಾರಿನ ಕಥೆ 🧵', en: 'A saree is not just clothing — it is a generation’s story 🧵' },
  { g: 'th', ta: 'பெண்ணின் அழகு சேலையில் மட்டும் இல்லை — அவளுடைய அன்பிலும் இருக்கிறது ❤️', te: 'స్త్రీ అందం చీరలో మాత్రమే కాదు — ఆమె ప్రేమలో కూడా ఉంటుంది ❤️', kn: 'ಹೆಣ್ಣಿನ ಅಂದ ಸೀರೆಯಲ್ಲಿ ಮಾತ್ರವಲ್ಲ — ಅವಳ ಪ್ರೀತಿಯಲ್ಲೂ ಇರುತ್ತದೆ ❤️', en: 'A woman’s beauty lies not only in her saree — but in her love ❤️' },
  { g: 'th', ta: 'நல்ல நட்பு நல்ல சேலை மாதிரி — எவ்வளவு காலமும் ஒட்டிக்கிடக்கும்!', te: 'మంచి స్నేహం మంచి చీర లాగా — ఎంత కాలమైనా ఒదిగి ఉంటుంది!', kn: 'ಒಳ್ಳೆಯ ಸ್ನೇಹ ಒಳ್ಳೆಯ ಸೀರೆಯಂತೆ — ಎಷ್ಟು ಕಾಲವಾದರೂ ಅಂಟಿಕೊಂಡಿರುತ್ತದೆ!', en: 'True friendship is like a good saree — it stays close forever!' },
  { g: 'th', ta: 'வாழ்க்கை சேலை மாதிரிதான் — எப்படி உடுத்துகிறோம்ன்னது தான் முக்கியம்!', te: 'జీవితం చీర లాగా ఉంటుంది — ఎలా ధరిస్తామో అదే ముఖ్యం!', kn: 'ಬದುಕು ಸೀರೆಯಂತೆ — ಹೇಗೆ ಧರಿಸುತ್ತೇವೆ ಎಂಬುದೇ ಮುಖ್ಯ!', en: 'Life is like a saree — how you drape it is what matters!' },
  { g: 'th', ta: 'தைரியம் என்பது புது சேலை மாதிரி — உடுத்தினா தான் தெரியும் அதோட அழகு!', te: 'ధైర్యం కొత్త చీర లాగా — ధరిస్తేనే దాని అందం తెలుస్తుంది!', kn: 'ಧೈರ್ಯ ಹೊಸ ಸೀರೆಯಂತೆ — ಧರಿಸಿದರೆ ಮಾತ್ರ ಅದರ ಅಂದ ಗೊತ್ತಾಗುತ್ತದೆ!', en: 'Confidence is like a new saree — only when you wear it does its beauty show!' },
  { g: 'th', ta: 'மனசு நிறைந்தவங்களுக்கு எந்த சேலையும் கம்பெர்ட்டபுள் ❤️', te: 'మనసు నిండిన వాళ్ళకు ఏ చీర అయినా కంఫర్టబుల్ ❤️', kn: 'ಮನಸ್ಸು ತುಂಬಿದವರಿಗೆ ಯಾವ ಸೀರೆಯೇ ಆದರೂ ಕಾಮ್ಫರ್ಟಬಲ್ ❤️', en: 'For a contented heart, any saree is comfortable ❤️' },
  { g: 'th', ta: 'நேரம் காலம் மாறும் — ஆனா பாரம்பரிய அழகு மாறாது 🪡', te: 'కాలం మారుతుంది — కానీ సంప్రదాయ అందం మారదు 🪡', kn: 'ಕಾಲ ಬದಲಾಗುತ್ತದೆ — ಆದರೆ ಪರಂಪರೆಯ ಅಂದ ಬದಲಾಗುವುದಿಲ್ಲ 🪡', en: 'Time and seasons change — but classic beauty never fades 🪡' },
  { g: 'th', ta: 'சிரிச்சு பேசுனா எல்லா சேலையும் ஒத்துப்போகும் 😄', te: 'నవ్వుతూ మాట్లాడితే అన్ని చీరలు ఒదిగిపోతాయి 😄', kn: 'ನಗುತ್ತಾ ಮಾತನಾಡಿದರೆ ಎಲ್ಲಾ ಸೀರೆಯೂ ಒಪ್ಪುತ್ತದೆ 😄', en: 'Speak with a smile, and every saree suits you 😄' },
  { g: 'th', ta: 'தன்னம்பிக்கையோட இருந்தா எந்த நிறமும் உங்களுக்கு அழகா இருக்கும்!', te: 'ఆత్మవిశ్వాసంతో ఉంటే ఏ రంగు అయినా మీకు అందంగా ఉంటుంది!', kn: 'ಆತ್ಮವಿಶ್ವಾಸದಿಂದ ಇದ್ದರೆ ಯಾವ ಬಣ್ಣವೇ ಆದರೂ ನಿಮಗೆ ಅಂದವಾಗಿರುತ್ತದೆ!', en: 'With self-confidence, every colour looks beautiful on you!' },
  { g: 'th', ta: 'எளிமையான வாழ்க்கைதான் அழகான வாழ்க்கை — எளிமையான சேலையும் அப்படியே!', te: 'సరళమైన జీవితమే అందమైన జీవితం — సరళమైన చీర కూడా అలాగే!', kn: 'ಸರಳವಾದ ಬದುಕೇ ಅಂದವಾದ ಬದುಕು — ಸರಳವಾದ ಸೀರೆಯೂ ಹಾಗೆಯೇ!', en: 'A simple life is a beautiful life — and so is a simple saree!' },
  { g: 'th', ta: 'அம்மா சொன்ன வார்த்தைகள் அம்மா கட்டின சேலை மாதிரி — எப்போதும் நெஞ்சோட ஒட்டிக்கிடக்கும்', te: 'అమ్మ చెప్పిన మాటలు అమ్మ కట్టిన చీర లాగా — ఎప్పుడూ గుండెలో ఒదిగి ఉంటాయి', kn: 'ಅಮ್ಮ ಹೇಳಿದ ಮಾತುಗಳು ಅಮ್ಮ ಕಟ್ಟಿದ ಸೀರೆಯಂತೆ — ಎಂದಿಗೂ ಎದೆಯಲ್ಲಿ ಅಂಟಿಕೊಂಡಿರುತ್ತವೆ', en: 'A mother’s words, like the saree she draped — stay close to the heart forever' },
  { g: 'th', ta: 'வீண் பெருமை தேவையில்லை — நல்ல பண்புதான் உண்மையான அழகு', te: 'గర్వం అక్కర్లేదు — మంచి నడతనే నిజమైన అందం', kn: 'ಹೆಮ್ಮೆ ಬೇಡ — ಒಳ್ಳೆಯ ನಡತೆಯೇ ನಿಜವಾದ ಅಂದ', en: 'No need for empty pride — good character is the true beauty' },
  { g: 'th', ta: 'பொறுமை இருந்தா பாதி வெற்றி கிடைச்சிடும் — மீதி முயற்சி!', te: 'ఓర్పు ఉంటే సగం విజయం వస్తుంది — మిగతా ప్రయత్నం!', kn: 'ತಾಳ್ಮೆ ಇದ್ದರೆ ಅರ್ಧ ಜಯ ಸಿಗುತ್ತದೆ — ಉಳಿದದು ಪ್ರಯತ್ನ!', en: 'With patience, half the victory is won — the rest is effort!' },
  { g: 'th', ta: 'கொடுத்தா தான் கிடைக்கும் — அன்பு கொடுத்தா அன்பு கிடைக்கும் ❤️', te: 'ఇస్తేనే దక్కుతుంది — ప్రేమ ఇస్తే ప్రేమ దక్కుతుంది ❤️', kn: 'ಕೊಟ್ಟರೆ ಮಾತ್ರ ಸಿಗುತ್ತದೆ — ಪ್ರೀತಿ ಕೊಟ್ಟರೆ ಪ್ರೀತಿ ಸಿಗುತ್ತದೆ ❤️', en: 'Only what you give comes back — give love, receive love ❤️' },
  { g: 'th', ta: 'எந்த கஷ்டமும் எப்போதும் இருக்காது — நல்ல நேரம் வரும் 🌈', te: 'ఏ కష్టమూ శాశ్వతం కాదు — మంచి కాలం వస్తుంది 🌈', kn: 'ಯಾವ ಕಷ್ಟವೂ ಶಾಶ್ವತವಲ್ಲ — ಒಳ್ಳೆಯ ಕಾಲ ಬರುತ್ತದೆ 🌈', en: 'No hardship lasts forever — good times will come 🌈' },
  { g: 'th', ta: 'நம்ம பிள்ளைகளுக்கு நாம விட்டுப்போற பாரம்பரியம் தான் நம்ம அடையாளம் 🧵', te: 'పిల్లలకు మనం వదిలే సంప్రదాయమే మన గుర్తింపు 🧵', kn: 'ಮಕ್ಕಳಿಗೆ ನಾವು ಬಿಟ್ಟುಹೋಗುವ ಪರಂಪರೆಯೇ ನಮ್ಮ ಗುರುತು 🧵', en: 'The heritage we leave our children is our true identity 🧵' },
  { g: 'th', ta: 'உண்மையான அழகு முகத்துல இல்லை — மனசுல இருக்கு 💛', te: 'నిజమైన అందం ముఖంలో లేదు — మనసులో ఉంటుంది 💛', kn: 'ನಿಜವಾದ ಅಂದ ಮುಖದಲ್ಲಿಲ್ಲ — ಮನಸ್ಸಿನಲ್ಲಿರುತ್ತದೆ 💛', en: 'True beauty is not on the face — it lives in the heart 💛' },
  { g: 'th', ta: 'கற்றுக்கொள்ளுறதுல வயசு இல்லை — அது சேலை மாதிரி, எப்போ வேணும்னாலும் அழகா இருக்கும்!', te: 'నేర్చుకోవడంలో వయసు లేదు — అది చీర లాగా, ఎప్పుడైనా అందంగా ఉంటుంది!', kn: 'ಕಲಿಯುವುದರಲ್ಲಿ ವಯಸ್ಸಿಲ್ಲ — ಅದು ಸೀರೆಯಂತೆ, ಯಾವಾಗಲೂ ಅಂದವಾಗಿರುತ್ತದೆ!', en: 'Learning has no age — like a saree, it looks beautiful whenever you wear it!' },
  { g: 'th', ta: 'சுற்றம் என்பது சொகம் — அவங்க கொடுக்குற பாசம் வேற எதுவும் இல்ல ❤️', te: 'బంధువులు అనేది సుఖం — వాళ్ళ ప్రేమకు మించినది లేదు ❤️', kn: 'ಸಂಬಂಧಿಕರೆಂಬುದು ಸುಖ — ಅವರ ಪ್ರೀತಿಗೆ ಬೇರೇನೂ ಸಮನಿಲ್ಲ ❤️', en: 'Family is pure joy — their love is beyond compare ❤️' },
  { g: 'th', ta: 'விதி என்ன செய்யும் — முயற்சி நம்ம கைல தான் இருக்கு!', te: 'విధి ఏం చేస్తుందో — ప్రయత్నం మన చేతుల్లోనే ఉంది!', kn: 'ವಿಧಿ ಏನು ಮಾಡುತ್ತದೋ — ಪ್ರಯತ್ನ ನಮ್ಮ ಕೈಯಲ್ಲೇ ಇದೆ!', en: 'What can fate do — effort is in our hands!' },
  { g: 'th', ta: 'சேலையோட அழகு அதோட விலையில இல்லை — அதை கட்டுற மனசுல இருக்கு', te: 'చీర అందం దాని ధరలో లేదు — దాన్ని ధరించే మనసులో ఉంటుంది', kn: 'ಸೀರೆಯ ಅಂದ ಅದರ ಬೆಲೆಯಲ್ಲಿಲ್ಲ — ಅದನ್ನು ಧರಿಸುವ ಮನಸ್ಸಿನಲ್ಲಿದೆ', en: 'A saree’s beauty is not in its price — it is in the heart that drapes it' },
  { g: 'th', ta: 'தவறு செய்யாதவங்க கிடையாது — திருத்திக்கிறவங்க தான் உண்மையான வெற்றியாளர்', te: 'తప్పు చేయని వాళ్ళు లేరు — సరిచేసుకునేవాళ్ళే నిజమైన విజేతలు', kn: 'ತಪ್ಪು ಮಾಡದವರಿಲ್ಲ — ತಿದ್ದಿಕೊಳ್ಳುವವರೇ ನಿಜವಾದ ವಿಜೇತರು', en: 'No one is without mistakes — those who correct themselves are the true winners' },
  { g: 'th', ta: 'புது சேலை கட்டினா மனசுக்கு தெரியும் — சின்ன சந்தோஷம்தான் வாழ்க்கை!', te: 'కొత్త చీర ధరిస్తే మనసుకు తెలుస్తుంది — చిన్న సంతోషమే జీవితం!', kn: 'ಹೊಸ ಸೀರೆ ಧರಿಸಿದರೆ ಮನಸಿಗೆ ಗೊತ್ತಾಗುತ್ತದೆ — ಸಣ್ಣ ಸಂತೋಷವೇ ಬದುಕು!', en: 'Wear a new saree and your heart knows — little joys ARE life!' },
  { g: 'th', ta: 'யாரும் முழு நிலவு இல்லை — குறை இருந்தா தான் அழகு 🌕', te: 'ఎవరూ పూర్ణ చంద్రుడు కారు — లోపం ఉంటేనే అందం 🌕', kn: 'ಯಾರೂ ಪೂರ್ಣ ಚಂದ್ರನಲ್ಲ — ಕೊರತೆ ಇದ್ದರೆ ಮಾತ್ರ ಅಂದ 🌕', en: 'No one is a full moon — beauty lies in imperfection 🌕' },
  { g: 'th', ta: 'அடுத்தவங்க நல்லா இருக்குறத பார்த்து பொறாமை படாதீங்க — நீங்களும் நல்லா இருங்க!', te: 'ఇతరులు బాగున్నారని అసూయ పడకండి — మీరు కూడా బాగుండండి!', kn: 'ಇತರರು ಚೆನ್ನಾಗಿದ್ದಾರೆ ಎಂದು ಅಸೂಯೆ ಪಡಬೇಡಿ — ನೀವೂ ಚೆನ್ನಾಗಿರಿ!', en: 'Don’t envy others’ good fortune — you flourish too!' },
  { g: 'th', ta: 'மௌனம் என்பது பலவீனம் இல்லை — அது புத்திசாலித்தனம் 🤫', te: 'మౌనం బలహీనత కాదు — అది తెలివైన తనం 🤫', kn: 'ಮೌನ ದೌರ್ಬಲ್ಯವಲ್ಲ — ಅದು ಬುದ್ಧಿಮತ್ತೆ 🤫', en: 'Silence is not weakness — it is wisdom 🤫' },
  { g: 'th', ta: 'முதல் மதிப்பு கண்ணுக்கு — ஆனா நிலைக்குற மதிப்பு மனசுக்கு!', te: 'మొదటి మెప్పు కంటికి — నిలిచే మెప్పు మనసుకు!', kn: 'ಮೊದಲ ಮೆಚ್ಚುಗೆ ಕಣ್ಣಿಗೆ — ಉಳಿಯುವ ಮೆಚ್ಚುಗೆ ಮನಸಿಗೆ!', en: 'First impressions are for the eyes — lasting worth is for the heart!' },
  { g: 'th', ta: 'ஒரு நல்ல சேலை ஒரு நல்ல நண்பன் — எப்போதும் உங்களோட இருக்கும்!', te: 'మంచి చీర మంచి స్నేహితుడిలా — ఎప్పుడూ మీతో ఉంటుంది!', kn: 'ಒಳ್ಳೆಯ ಸೀರೆ ಒಳ್ಳೆಯ ಸ್ನೇಹಿತ — ಎಂದಿಗೂ ನಿಮ್ಮೊಂದಿಗೆ ಇರುತ್ತದೆ!', en: 'A good saree is like a good friend — always with you!' },
  { g: 'th', ta: 'கஷ்டப்பட்டு சம்பாதிச்சது தான் இனிக்கும் — அது சேலையா இருந்தாலும் சரி!', te: 'కష్టపడి సంపాదించిందే తీపిగా ఉంటుంది — అది చీరైనా సరే!', kn: 'ಶ್ರಮಪಟ್ಟು ಸಂಪಾದಿಸಿದ್ದೇ ಸವಿಯಾಗಿರುತ್ತದೆ — ಅದು ಸೀರೆಯಾದರೂ ಸರಿ!', en: 'What is earned with hard work tastes sweetest — even a saree!' },
  { g: 'th', ta: 'மறந்துட்டு மன்னிக்கணும் வாழ்க்கைல — அதுதான் நிம்மதி 🕊️', te: 'మరచిపోయి క్షమించాలి జీవితంలో — అదే శాంతి 🕊️', kn: 'ಮರೆತು ಕ್ಷಮಿಸಬೇಕು ಬದುಕಿನಲ್ಲಿ — ಅದೇ ಶಾಂತಿ 🕊️', en: 'Life asks us to forget and forgive — that is peace 🕊' },
  { g: 'th', ta: 'நல்லவங்களுக்கு நல்லது நடக்கும் — கொஞ்சம் நேரம் எடுத்தாலும் ⏳', te: 'మంచివాళ్ళకు మంచిది జరుగుతుంది — కొంచెం సమయం పట్టినా ⏳', kn: 'ಒಳ್ಳೆಯವರಿಗೆ ಒಳ್ಳೆಯದು ಆಗುತ್ತದೆ — ಸ್ವಲ್ಪ ಸಮಯ ತೆಗೆದುಕೊಂಡರೂ ⏳', en: 'Good things happen to good people — even if it takes time ⏳' },
  { g: 'th', ta: 'அழகும் அறிவும் சேர்ந்தா — அது தான் பெண்மை 💪', te: 'అందమూ అనుభవమూ కలిస్తే — అదే స్త్రీత్వం 💪', kn: 'ಅಂದವೂ ಬುದ್ಧಿಯೂ ಸೇರಿದರೆ — ಅದೇ ಹೆಣ್ಣಿಮೆ 💪', en: 'When beauty and wisdom unite — that is womanhood 💪' },
  { g: 'th', ta: 'ஒவ்வொரு சேலையும் ஒரு கலை — ஒவ்வொரு பெண்ணும் ஒரு கலைஞர் 🎨', te: 'ప్రతి చీర ఒక కళ — ప్రతి స్త్రీ ఒక కళాకారిణి 🎨', kn: 'ಪ್ರತಿ ಸೀರೆ ಒಂದು ಕಲೆ — ಪ್ರತಿ ಹೆಣ್ಣೂ ಒಬ್ಬ ಕಲಾವಿದೆ 🎨', en: 'Every saree is an art — every woman is an artist 🎨' },
  { g: 'th', ta: 'முடிஞ்சத பத்திரமா வெச்சுக்கோங்க — பழையது தான் அழகு!', te: 'ఉన్నది సురక్షితంగా దాచుకోండి — పాతదే అందం!', kn: 'ಇರುವುದನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಇಟ್ಟುಕೊಳ್ಳಿ — ಹಳೆಯದೇ ಅಂದ!', en: 'Treasure what you have — the old is beautiful too!' },
  { g: 'th', ta: 'பணம் வந்து போகும் — ஆனா நல்ல பேரு நிலைக்கும் ✨', te: 'డబ్బు వస్తుంది పోతుంది — కానీ మంచి పేరు నిలుస్తుంది ✨', kn: 'ಹಣ ಬರುತ್ತದೆ ಹೋಗುತ್ತದೆ — ಆದರೆ ಒಳ್ಳೆಯ ಹೆಸರು ಉಳಿಯುತ್ತದೆ ✨', en: 'Money comes and goes — but a good name lasts ✨' },
  { g: 'th', ta: 'நல்ல மனசு பெரிய ஆபரணம் — அது எந்த சேலைக்கும் match ஆகும் 💎', te: 'మంచి మనసు పెద్ద ఆభరణం — అది ఏ చీరకైనా సరిపోతుంది 💎', kn: 'ಒಳ್ಳೆಯ ಮನಸ್ಸು ದೊಡ್ಡ ಆಭರಣ — ಅದು ಯಾವ ಸೀರೆಗೂ ಹೊಂದುತ್ತದೆ 💎', en: 'A good heart is the greatest ornament — it matches any saree 💎' },
  /* ✨ கவிதை / Poetry (30) */
  { g: 'ka', ta: 'நூலில் நெய்த கனவுகள்... சேலையில் சுமக்கும் கவிதைகள்... 🧵✨', te: 'నూలులో నేసిన కలలు... చీరలో మోసే కవితలు... 🧵✨', kn: 'ನೂಲಲ್ಲಿ ಹೆಣೆದ ಕನಸುಗಳು... ಸೀರೆಯಲ್ಲಿ ಹೊತ್ತ ಕವನಗಳು... 🧵✨', en: 'Dreams woven in thread... poems carried in sarees... 🧵✨' },
  { g: 'ka', ta: 'அம்மா கட்டின சேலையில் இருக்கு உலகின் மென்மையான அணிசல் ❤️', te: 'అమ్మ కట్టిన చీరలో ఉంది లోకపు మెత్తని ఆతిథ్యం ❤️', kn: 'ಅಮ್ಮ ಕಟ್ಟಿದ ಸೀರೆಯಲ್ಲಿದೆ ಜಗತ್ತಿನ ಮೃದುವಾದ ಆತಿಥ್ಯ ❤️', en: 'In a mother’s saree lives the world’s gentlest embrace ❤️' },
  { g: 'ka', ta: 'பட்டும் பஞ்சையும் பேசும் கவிதை... அது தான் சேலை!', te: 'పట్టును పంచెను మాట్లాడే కవిత... అదే చీర!', kn: 'ರೇಷ್ಮೆಯನ್ನು ಪಂಚೆಯನ್ನು ಮಾತನಾಡುವ ಕವನ... ಅದೇ ಸೀರೆ!', en: 'Silk and cotton speak poetry... that is a saree!' },
  { g: 'ka', ta: 'ஒரு சேலை — ஆயிரம் நினைவுகள்... ஒரு பார்வை — ஆயிரம் கவிதைகள் ✨', te: 'ఒక చీర — వెయ్యి జ్ఞాపకాలు... ఒక చూపు — వెయ్యి కవితలు ✨', kn: 'ಒಂದು ಸೀರೆ — ಸಾವಿರ ನೆನಪುಗಳು... ಒಂದು ನೋಟ — ಸಾವಿರ ಕವನಗಳು ✨', en: 'One saree — a thousand memories... one glance — a thousand poems ✨' },
  { g: 'ka', ta: 'பெண்மை என்னும் கோவிலுக்கு சேலை தான் மாலை 🌸', te: 'స్త్రీత్వమనే ఆలయానికి చీరే పూలమాల 🌸', kn: 'ಹೆಣ್ಣಿಮೆಯೆಂಬ ದೇವಾಲಯಕ್ಕೆ ಸೀರೆಯೇ ಪುಷ್ಪಹಾರ 🌸', en: 'The saree is the garland for the temple of womanhood 🌸' },
  { g: 'ka', ta: 'மஞ்சள் நிற முகில் மாதிரி... பட்டுச் சேலை மனசுக்குள்ள மெதுவா விழுந்தா மாதிரி 🌅', te: 'పసుపు రంగు మేఘం లాగా... పట్టు చీర మనసులో నెమ్మదిగా వాలినట్టు 🌅', kn: 'ಹಳದಿ ಬಣ್ಣದ ಮೋಡದಂತೆ... ರೇಷ್ಮೆ ಸೀರೆ ಮನಸಿನಲ್ಲಿ ನಿಧಾನವಾಗಿ ಉದುರಿದಂತೆ 🌅', en: 'Like a golden cloud... like silk falling softly into the heart 🌅' },
  { g: 'ka', ta: 'தையல் கலைஞரின் கைகளில் வாழும் கவிதை ஒவ்வொரு சேலையும் 🪡', te: 'కుట్టు కళాకారుడి చేతుల్లో బతికే కవిత ప్రతి చీర 🪡', kn: 'ಹೊಲಿಗೆ ಕಲಾವಿದನ ಕೈಯಲ್ಲಿ ಬದುಕುವ ಕವನ ಪ್ರತಿ ಸೀರೆ 🪡', en: 'Every saree is a poem living in a weaver’s hands 🪡' },
  { g: 'ka', ta: 'அழகு என்பது கண்ணால் பார்க்கும் காட்சி அல்ல — மனசால் உணரும் கவிதை 💛', te: 'అందం అనేది కంటితో చూసే దృశ్యం కాదు — మనసుతో అనుభవించే కవిత 💛', kn: 'ಅಂದ ಕಣ್ಣಿನಿಂದ ನೋಡುವ ದೃಶ್ಯವಲ್ಲ — ಮನಸ್ಸಿನಿಂದ ಅನುಭವಿಸುವ ಕವನ 💛', en: 'Beauty is not a sight for the eyes — it is a poem felt by the heart 💛' },
  { g: 'ka', ta: 'பல்லவி போல பளபளக்கும் ஜரி... சரணம் போல சுருண்டு விழும் தலைப்பு... 🎵', te: 'పల్లవి లాంటి మెరిసే జరి... చరణం లాంటి చుట్టుకునే అంచు... 🎵', kn: 'ಪಲ್ಲವಿಯಂತೆ ಹೊಳೆಯುವ ಜರಿ... ಚರಣೆಯಂತೆ ಸುರುಳಿ ಸುತ್ತುವ ಸೊಂடೆ... 🎵', en: 'Zari that shines like a pallavi... a pallu that falls like a refrain 🎵' },
  { g: 'ka', ta: 'காத்திருந்த கனவுகள் கரை கண்டது போல... கட்டிய சேலை களை கட்டுகிறது ✨', te: 'ఎదురుచూసిన కలలు ఒడిరినట్టే... ధరించిన చీర కళను కట్టుతుంది ✨', kn: 'ಕಾಯುತ್ತಿದ್ದ ಕನಸುಗಳು ದಡ ಸೇರಿದಂತೆ... ಧರಿಸಿದ ಸೀರೆ ಕಳೆ ಕಟ್ಟುತ್ತದೆ ✨', en: 'Like long-awaited dreams coming true... draping a saree lifts the spirit ✨' },
  { g: 'ka', ta: 'சேலையின் சுருக்கு போல... வாழ்க்கையின் மடிப்புகளும் அழகா இருக்கணும்!', te: 'చీర చుక్కీ లాగా... జీవిత మడుతలు కూడా అందంగా ఉండాలి!', kn: 'ಸೀರೆಯ ಸುಕ್ಕಿನಂತೆ... ಬದುಕಿನ ಮಡಚುಗಳೂ ಅಂದವಾಗಿರಬೇಕು!', en: 'Like a saree’s pleats... may life’s folds be beautiful too!' },
  { g: 'ka', ta: 'அப்பா வாங்கித் தந்த முதல் சேலை — அது ஒரு கவிதையின் முதல் வரி ❤️', te: 'నాన్న కొని ఇచ్చిన మొదటి చీర — అది కవితకు మొదటి పంక్తి ❤️', kn: 'ಅಪ್ಪ ತಂದುಕೊಟ್ಟ ಮೊದಲ ಸೀರೆ — ಅದು ಕವನದ ಮೊದಲ ಸಾಲು ❤️', en: 'The first saree gift from father — like the first line of a poem ❤️' },
  { g: 'ka', ta: 'மழைத் துளியில் மணக்கும் மண்... பட்டுச் சேலையில் மணக்கும் பெண்மை 🌧️', te: 'వర్షపు బొట్టులో వాసన భూమి... పట్టు చీరలో వాసన స్త్రీత్వం 🌧️', kn: 'ಮಳೆಯ ಹನಿಯಲ್ಲಿ ಅಡಕ್ಕುವ ಮಣ್ಣು... ರೇಷ್ಮೆ ಸೀರೆಯಲ್ಲಿ ಅಡಕ್ಕುವ ಹೆಣ್ಣಿಮೆ 🌧️', en: 'The earth smells in raindrops... womanhood smells in silk 🌧️' },
  { g: 'ka', ta: 'சிவந்த கன்னம் சேலை சிவப்போட சண்டை போடும் — யார் அழகுன்னு 😊', te: 'ఎర్రని బుగ్గ చీర ఎరుపుతో పోటీ పడుతుంది — ఎవరు అందం అని 😊', kn: 'ಕೆಂಪಾದ ಕೆನ್ನೆ ಸೀರೆ ಕೆಂಪಿನೊಂದಿಗೆ ಸ್ಪರ್ಧೆ ಮಾಡುತ್ತದೆ — ಯಾರು ಅಂದ ಎಂದು 😊', en: 'Blushing cheeks compete with the red saree — who is more beautiful? 😊' },
  { g: 'ka', ta: 'நிலவை நெசவு செஞ்சா எப்படி இருக்கும்? அது தான் வெள்ளைச் சேலை 🌕', te: 'నెలను నేస్తే ఎలా ఉంటుంది? అదే తెలుపు చీర 🌕', kn: 'ಚಂದ್ರನನ್ನು ಹೆಣೆದರೆ ಹೇಗಿರುತ್ತದೆ? ಅದೇ ಬಿಳಿ ಸೀರೆ 🌕', en: 'What if the moon were woven? That would be a white saree 🌕' },
  { g: 'ka', ta: 'சேலை கட்டிய பெண் நடந்தால் — கவிதை நடனமாடுது மாதிரி 💃', te: 'చీర కట్టిన స్త్రీ నడిస్తే — కవిత నాట్యం చేస్తున్నట్టు 💃', kn: 'ಸೀರೆ ಧರಿಸಿದ ಹೆಣ್ಣು ನಡೆದರೆ — ಕವನ ನರ್ತಿಸುತ್ತಿದ್ದಂತೆ 💃', en: 'When a woman in a saree walks — poetry itself dances 💃' },
  { g: 'ka', ta: 'காஞ்சிபுரத்து கோவில் கோபுரம் சேலையா மாறும் அற்புதம் 🛕', te: 'కంచి గుడి గోపురం చీరగా మారే అద్భుతం 🛕', kn: 'ಕಾಂಚಿ ದೇವಸ್ಥಾನದ ಗೋಪುರ ಸೀರೆಯಾಗಿ ಮಾರ್ಪಡುವ ಅದ್ಭುತ 🛕', en: 'The wonder of Kanchipuram temple towers turning into sarees 🛕' },
  { g: 'ka', ta: 'ஒவ்வொரு வண்ணமும் ஒரு உணர்வு — ஒவ்வொரு சேலையும் ஒரு கதை 🎨', te: 'ప్రతి రంగూ ఒక భావన — ప్రతి చీర ఒక కథ 🎨', kn: 'ಪ್ರತಿ ಬಣ್ಣವೂ ಒಂದು ಭಾವನೆ — ಪ್ರತಿ ಸೀರೆಯೂ ಒಂದು ಕಥೆ 🎨', en: 'Every colour is a feeling — every saree is a story 🎨' },
  { g: 'ka', ta: 'அணிந்தால் அரங்கேறும் கவிதை — அது தான் பட்டுச் சேலை 🎭', te: 'ధరిస్తే రంగస్థలం ఎక్కే కవిత — అదే పట్టు చీర 🎭', kn: 'ಧರಿಸಿದರೆ ರಂಗಕ್ಕೇರುವ ಕವನ — ಅದೇ ರೇಷ್ಮೆ ಸೀರೆ 🎭', en: 'Wear it, and poetry takes the stage — that is the silk saree 🎭' },
  { g: 'ka', ta: 'பாட்டிக் காட்டிய பழைய சேலையில் இன்னும் பாட்டியோட வாசனை இருக்கு 🌹', te: 'అమ్మమ్మ చూపిన పాత చీరలో ఇంకా అమ్మమ్మ సువాసన ఉంది 🌹', kn: 'ಅಜ್ಜಿ ತೋರಿಸಿದ ಹಳೆಯ ಸೀರೆಯಲ್ಲಿ ಇನ್ನೂ ಅಜ್ಜಿಯ ಸುಗಂಧ ಇದೆ 🌹', en: 'Grandma’s old saree still carries her fragrance 🌹' },
  { g: 'ka', ta: 'அம்மாவோட சேலை பாத்ரோம் எடுத்தா கண்ணுல கண்ணீர் — அது அன்புன்னு தெரியும் 😢❤️', te: 'అమ్మ చీర పెట్టె తీస్తే కళ్ళలో నీళ్ళు — అది ప్రేమ అని తెలుసు 😢❤️', kn: 'ಅಮ್ಮನ ಸೀರೆಯ ಪೆಟ್ಟಿಗೆ ತೆರೆದರೆ ಕಣ್ಣಲ್ಲಿ ನೀರು — ಅದು ಪ್ರೀತಿ ಎಂದು ಗೊತ್ತು 😢❤️', en: 'Opening mother’s saree box brings tears — that is love 😢❤️' },
  { g: 'ka', ta: 'மனசுக்கு இறங்குற சேலை தான் உண்மையான அழகு — விலை பெருசா இருக்கணும்ன்னு இல்ல 💛', te: 'మనసుకు నచ్చిన చీరే నిజమైన అందం — ధర పెద్దది అవ్వాలని లేదు 💛', kn: 'ಮನಸಿಗೆ ಇಳಿಯುವ ಸೀರೆಯೇ ನಿಜವಾದ ಅಂದ — ಬೆಲೆ ದೊಡ್ಡದಾಗಿರಬೇಕು ಎಂಬುದಿಲ್ಲ 💛', en: 'The saree that touches the heart is true beauty — the price does not matter 💛' },
  { g: 'ka', ta: 'திருமணத்துல மணப்பெண் அணியறது சேலைய இல்லை — கனவுகளை 💭✨', te: 'పెళ్ళిలో పెళ్ళికూతురు ధరించేది చీర కాదు — కలలను 💭✨', kn: 'ಮದುವೆಯಲ್ಲಿ ವಧು ಧರಿಸುವುದು ಸೀರೆಯಲ್ಲ — ಕನಸುಗಳನ್ನು 💭✨', en: 'At a wedding, the bride drapes not a saree — but her dreams 💭✨' },
  { g: 'ka', ta: 'சேலையோட தலைப்பு மடிச்சா மறையுது — ஆனா நினைவுகள் மடியாது 🌹', te: 'చీర అంచు మడిచితే దాగిపోతుంది — కానీ జ్ఞాపకాలు మడువుతాయి 🌹', kn: 'ಸೀರೆಯ ಸೊಂಟೆ ಮಡಚಿದರೆ ಅಡಗುತ್ತದೆ — ಆದರೆ ನೆನಪುಗಳು ಮಡಕುವುದಿಲ್ಲ 🌹', en: 'Fold the saree’s pallu and it hides — but memories never fade 🌹' },
  { g: 'ka', ta: 'வண்ணங்கள் பேசும் மொழி எல்லோருக்கும் புரியாது — சேலை புரிஞ்சவங்களுக்கு மட்டும் தான் 🎨', te: 'రంగులు మాట్లాడే భాష అందరికీ అర్థం కాదు — చీర అర్థమైన వాళ్ళకే 🎨', kn: 'ಬಣ್ಣಗಳು ಮಾತನಾಡುವ ಭಾಷೆ ಎಲ್ಲರಿಗೂ ಅರ್ಥವಾಗುವುದಿಲ್ಲ — ಸೀರೆ ಅರ್ಥಮಾಡಿಕೊಂಡವರಿಗೆ ಮಾತ್ರ 🎨', en: 'The language of colours is not understood by all — only by those who understand sarees 🎨' },
  { g: 'ka', ta: 'அலமாரியில ஒவ்வொரு சேலையும் ஒரு அத்தியாயம் — சில சந்தோஷம், சில நினைவு 📖', te: 'అల్మారాలో ప్రతి చీర ఒక అధ్యాయం — కొన్ని సంతోషం, కొన్ని జ్ఞాపకం 📖', kn: 'ಅಲಮಾರಿಯಲ್ಲಿ ಪ್ರತಿ ಸೀರೆಯೂ ಒಂದು ಅಧ್ಯಾಯ — ಕೆಲವು ಸಂತೋಷ, ಕೆಲವು ನೆನಪು 📖', en: 'Every saree in the wardrobe is a chapter — some joy, some memory 📖' },
  { g: 'ka', ta: 'காலைல கட்டுற சேலை மாலையா பழகிடும் — அப்போ தான் அது உங்களோடாகும் ✨', te: 'ఉదయం ధరించిన చీర సాయంత్రానికి అలవాస్తు అవుతుంది — అప్పుడే అది మీదై అవుతుంది ✨', kn: 'ಬೆಳಿಗ್ಗೆ ಧರಿಸಿದ ಸೀರೆ ಸಂಜೆಗೆ ಒಗ್ಗುತ್ತದೆ — ಆಗ ಮಾತ್ರ ಅದು ನಿಮ್ಮದಾಗುತ್ತದೆ ✨', en: 'A saree worn in the morning fits by evening — that is when it becomes yours ✨' },
  { g: 'ka', ta: 'உலகம் மாறினாலும் — பட்டுச் சேலையோட மோகனம் மாறாது 🌍', te: 'లోకం మారినా — పట్టు చీర మోహనం మారదు 🌍', kn: 'ಜಗತ್ತು ಬದಲಾದರೂ — ರೇಷ್ಮೆ ಸೀರೆಯ ಮೋಹನ ಬದಲಾಗುವುದಿಲ್ಲ 🌍', en: 'Though the world changes — the charm of silk remains 🌍' },
  { g: 'ka', ta: 'நாளை ஒரு புது சேலை... நாளை ஒரு புது கவிதை... 🌅✨', te: 'రేపు ఒక కొత్త చీర... రేపు ఒక కొత్త కవిత... 🌅✨', kn: 'ನಾಳೆ ಒಂದು ಹೊಸ ಸೀರೆ... ನಾಳೆ ಒಂದು ಹೊಸ ಕವನ... 🌅✨', en: 'Tomorrow, a new saree... tomorrow, a new poem... 🌅✨' },
  { g: 'ka', ta: 'சேலை என்பது துணி இல்லை — ஒரு பெண்ணோட கதையோட அடுத்த பக்கம் 📖', te: 'చీర అంటే గుడ్డ కాదు — ఒక స్త్రీ కథలో తర్వాతి పేజీ 📖', kn: 'ಸೀರೆ ಎಂದರೆ ಬಟ್ಟೆಯಲ್ಲ — ಒಬ್ಬ ಹೆಣ್ಣಿನ ಕಥೆಯ ಮುಂದಿನ ಪುಟ 📖', en: 'A saree is not cloth — it is the next page of a woman’s story 📖' },
];
/* 💬 MORE quotes — Good Afternoon (மதிய வணக்கம்) + Good Evening (மாலை வணக்கம்)
   + extra kavithai / GM / GN. Same 3-language format (ta/te/kn). */
REEL_QUOTES.push(
  /* ☀️ Good Afternoon (10) */
  { g: 'ga', ta: 'மதிய வணக்கம்! 🌞 மதிய வெயிலிலும் உங்கள் மனசு குளிரா இருக்கட்டும்!', te: 'మధ్యాహ్న వందనాలు! 🌞 మధ్యాహ్న ఎండలో కూడా మీ మనసు చల్లగా ఉండాలి!', kn: 'ಮಧ್ಯಾಹ್ನದ ವಂದನೆ! 🌞 ಮಧ್ಯಾಹ್ನದ ಬಿಸಿಲಲ್ಲೂ ನಿಮ್ಮ ಮನಸ್ಸು ತಂಪಾಗಿರಲಿ!', en: 'Good afternoon! 🌞 Even in the noon heat, may your heart stay cool!' },
  { g: 'ga', ta: 'இனிய மதிய நேரம்! சுவையான மதிய உணவும், ஓரமான ஓய்வும் 🍽️', te: 'ఇంపైన మధ్యాహ్నం! రుచికరమైన భోజనం, పక్కన విశ్రాంతి 🍽️', kn: 'ಇಂಪಾದ ಮಧ್ಯಾಹ್ನ! ರುಚಿಕರವಾದ ಊಟ, ಪಕ್ಕದಲ್ಲಿ ವಿಶ್ರಾಂತಿ 🍽️', en: 'Sweet midday! A tasty lunch and a well-earned rest 🍽️' },
  { g: 'ga', ta: 'மதிய வணக்கம்! அரை நாள் வெற்றி — மீதி அரை நாளும் சிறப்பா இருக்கட்டும் ✨', te: 'మధ్యాహ్న వందనాలు! సగం రోజు విజయం — మిగతా సగం కూడా బాగుండాలి ✨', kn: 'ಮಧ್ಯಾಹ್ನದ ವಂದನೆ! ಅರ್ಧ ದಿನ ಜಯ — ಉಳಿದರ್ಧ ದಿನವೂ ಚೆನ್ನಾಗಿರಲಿ ✨', en: 'Good afternoon! Half the day is a victory — may the rest be special too ✨' },
  { g: 'ga', ta: 'வெயில் தணியும் நேரம் — மனசும் தணியட்டும்! மதிய வணக்கம் ☀️', te: 'ఎండ తగ్గే సమయం — మనసు కూడా తగ్గాలి! మధ్யాహ్న వందనాలు ☀️', kn: 'ಬಿಸಿಲು ಕಡಿಮೆಯಾಗುವ ಸಮಯ — ಮನಸ್ಸೂ ತಣಿಯಲಿ! ಮಧ್ಯಾಹ್ನದ ವಂದನೆ ☀️', en: 'As the heat settles — may your mind settle too! Good afternoon ☀️' },
  { g: 'ga', ta: 'மதிய வணக்கம்! காலை கனவுகள் நனவாகிக் கொண்டிருக்கட்டும் 💫', te: 'మధ్యాహ్న వందనాలు! ఉదయపు కలలు నిజమవుతూ ఉండాలి 💫', kn: 'ಮಧ್ಯಾಹ್ನದ ವಂದನೆ! ಬೆಳಿಗ್ಗಿನ ಕನಸುಗಳು ನನಸಾಗುತ್ತಿರಲಿ 💫', en: 'Good afternoon! May the morning’s dreams keep coming true 💫' },
  { g: 'ga', ta: 'சூரியன் உச்சியில் — உங்கள் மனசும் உச்சியில்! மதிய வணக்கம் 🌞', te: 'సూర్యుడు శిఖరంలో — మీ మనసు కూడా శిఖరంలో! మధ్యాహ్న వందనాలు 🌞', kn: 'ಸೂರ್ಯ ಶಿಖರದಲ್ಲಿ — ನಿಮ್ಮ ಮನಸ್ಸೂ ಶಿಖರದಲ್ಲಿ! ಮಧ್ಯಾಹ್ನದ ವಂದನೆ 🌞', en: 'The sun is at its peak — and so is your spirit! Good afternoon 🌞' },
  { g: 'ga', ta: 'மதிய வணக்கம்! ஒரு கப் காபி + அழகான சேலை = மனசுக்கு சந்தோஷம் ☕🥻', te: 'మధ్యాహ్న వందనాలు! ఒక కప్పు కాఫీ + అందమైన చీర = మనసుకు సంతోషం ☕🥻', kn: 'ಮಧ್ಯಾಹ್ನದ ವಂದನೆ! ಒಂದು ಕಪ್ ಕಾಫಿ + ಅಂದವಾದ ಸೀರೆ = ಮನಸಿಗೆ ಸಂತೋಷ ☕🥻', en: 'Good afternoon! A cup of coffee + a lovely saree = a happy heart ☕🦻' },
  { g: 'ga', ta: 'மதிய வேளை வணக்கம்! வேலையில் சோர்வு இருந்தாலும் முகத்தில் புன்னகை 😊', te: 'మధ్యాహ్న వందనాలు! పనిలో అలసట ఉన్నా ముఖంలో చిరునవ్వు 😊', kn: 'ಮಧ್ಯಾಹ್ನದ ವಂದನೆ! ಕೆಲಸದಲ್ಲಿ ಆಯಾಸ ಇದ್ದರೂ ಮುಖದಲ್ಲಿ ನಗು 😊', en: 'Good afternoon! Tired from work, but keep the smile on 😊' },
  { g: 'ga', ta: 'மதிய வணக்கம்! இன்றைய அரை நாள் கணக்கு — நல்லது தான்! ✅', te: 'మధ్యాహ్న వందనాలు! ఈరోజు సగం లెక్క — బాగుంది! ✅', kn: 'ಮಧ್ಯಾಹ್ನದ ವಂದನೆ! ಇಂದಿನ ಅರ್ಧ ದಿನ ಲೆಕ್ಕ — ಒಳ್ಳೆಯದು! ✅', en: 'Good afternoon! The first half’s report — all good! ✅' },
  { g: 'ga', ta: 'மதிய வணக்கம்! சேலை மாதிரி நிதானமா, அழகா இருங்கள்!', te: 'మధ్యాహ్న వందనాలు! చీర లాగా నిదానంగా, అందంగా ఉండండి!', kn: 'ಮಧ್ಯಾಹ್ನದ ವಂದನೆ! ಸೀರೆಯಂತೆ ನಿಧಾನವಾಗಿ, ಅಂದವಾಗಿ ಇರಿ!', en: 'Good afternoon! Be graceful and unhurried, like a saree!' },
  /* 🌆 Good Evening (10) */
  { g: 'ge', ta: 'மாலை வணக்கம்! 🌆 மாலை வானம் மாதிரி உங்கள் நாளும் வர்ணமயமா இருக்கட்டும்!', te: 'సాయంత్రం వందనాలు! 🌆 సాయంత్రం ఆకాశం లాగా మీ రోజు కూడా రంగులతో ఉండాలి!', kn: 'ಸಂಜೆಯ ವಂದನೆ! 🌆 ಸಂಜೆಯ ಆಕಾಶದಂತೆ ನಿಮ್ಮ ದಿನವೂ ಬಣ್ಣಮಯವಾಗಿರಲಿ!', en: 'Good evening! 🌆 May your day be as colourful as the evening sky!' },
  { g: 'ge', ta: 'இனிய மாலை வணக்கம்! சூரியன் மறையட்டும் — உங்கள் புன்னகை மட்டும் மறையாது 😊', te: 'ఇంపైన సాయంత్రం! సూర్యుడు దాగితే పర్వాలేదు — మీ చిరునవ్వు మాత్రం దాగదు 😊', kn: 'ಇಂಪಾದ ಸಂಜೆ! ಸೂರ್ಯ ಮರೆಯಲಿ — ನಿಮ್ಮ ನಗು ಮಾತ್ರ ಮರೆಯದು 😊', en: 'Sweet evening! The sun may set — but your smile never does 😊' },
  { g: 'ge', ta: 'மாலை வணக்கம்! இன்றைய களைப்பை மாலைக் காற்று அடித்துப் பறக்கட்டும் 🍃', te: 'సాయంత్రం వందనాలు! ఈరోజు అలసటను సాయంత్రం గాలి ఎగరేయాలి 🍃', kn: 'ಸಂಜೆಯ ವಂದನೆ! ಇಂದಿನ ಆಯಾಸವನ್ನು ಸಂಜೆಯ ಗಾಳಿ ಹಾರಿಸಲಿ 🍃', en: 'Good evening! Let the evening breeze carry today’s tiredness away 🍃' },
  { g: 'ge', ta: 'மாலை வணக்கம்! மாலை நேரம் = குடும்பம் + சூபு + சிரிப்பு 🏠❤️', te: 'సాయంత్రం వందనాలు! సాయంత్రం = కుటుంబం + సూప్ + నవ్వు 🏠❤️', kn: 'ಸಂಜೆಯ ವಂದನೆ! ಸಂಜೆ = ಕುಟುಂಬ + ಸೂಪ್ + ನಗು 🏠❤️', en: 'Good evening! Evening = family + soup + laughter 🏠❤️' },
  { g: 'ge', ta: 'அழகான மாலை! வானம் ஆரஞ்சு நிறம் — நீங்க எந்த நிற சேலை? 🌅', te: 'అందమైన సాయంత్రం! ఆకాశం నారింజ రంగు — మీరు ఏ రంగు చీర? 🌅', kn: 'ಅಂದವಾದ ಸಂಜೆ! ಆಕಾಶ ಕಿತ್ತಳೆ ಬಣ್ಣ — ನೀವು ಯಾವ ಬಣ್ಣದ ಸೀರೆ? 🌅', en: 'A beautiful evening! The sky is orange — which colour saree are you? 🌅' },
  { g: 'ge', ta: 'மாலை வணக்கம்! நல்ல மாலை ஒரு நல்ல இரவுக்கு அடித்தளம் 🌙', te: 'సాయంత్రం వందనాలు! మంచి సాయంత్రం మంచి రాత్రికి పునాది 🌙', kn: 'ಸಂಜೆಯ ವಂದನೆ! ಒಳ್ಳೆಯ ಸಂಜೆ ಒಳ್ಳೆಯ ರಾತ್ರಿಗೆ ಅಡಿಪಾಯ 🌙', en: 'Good evening! A good evening is the foundation of a good night 🌙' },
  { g: 'ge', ta: 'மாலை வணக்கம்! நாளை இன்னும் நல்லா இருக்கும் ✨', te: 'సాయంత్రం వందనాలు! రేపు మరింత బాగుంటుంది ✨', kn: 'ಸಂಜೆಯ ವಂದನೆ! ನಾಳೆ ಇನ್ನಷ್ಟು ಚೆನ್ನಾಗಿರುತ್ತದೆ ✨', en: 'Good evening! Tomorrow will be even better ✨' },
  { g: 'ge', ta: 'மாலை வேளை வணக்கம்! கடைசி மணி ஓட்டம் — வெற்றியா முடிக்குங்க! 💪', te: 'సాయంత్రం వందనాలు! చివరి గంట పరుగు — విజయంతో ముగించండి! 💪', kn: 'ಸಂಜೆಯ ವಂದನೆ! ಕೊನೆಯ ಗಂಟೆ ಓಟ — ವಿಜಯದೊಂದಿಗೆ ಮುಗಿಸಿ! 💪', en: 'Good evening! The final hour’s sprint — finish victorious! 💪' },
  { g: 'ge', ta: 'மாலை வணக்கம்! ஒரு நல்ல சேலை + மாலை நடை = perfect evening 🥻✨', te: 'సాయంత్రం వందనాలు! మంచి చీర + సాయంత్రం నడక = perfect evening 🥻✨', kn: 'ಸಂಜೆಯ ವಂದನೆ! ಒಳ್ಳೆಯ ಸೀರೆ + ಸಂಜೆಯ ನಡಿಗೆ = perfect evening 🥻✨', en: 'Good evening! A nice saree + an evening walk = perfect evening 🦻✨' },
  { g: 'ge', ta: 'மாலை வணக்கம்! மாலை மலர் மாதிரி வாசனையா இருங்கள் 🌆', te: 'సాయంత్రం వందనాలు! సాయంత్రం పువ్వు లాగా సువాసనగా ఉండండి 🌆', kn: 'ಸಂಜೆಯ ವಂದನೆ! ಸಂಜೆಯ ಹೂವಿನಂತೆ ಸುಗಂಧದಿಂದ ಇರಿ 🌆', en: 'Good evening! Be fragrant like the evening flower 🌆' },
  /* ✨ Extra Kavithai (10) */
  { g: 'ka', ta: 'மாலை வானம் சேலை கட்டுகிறது — சூரியன் தலைப்பாகை கட்டுகிறான் 🌅', te: 'సాయంత్రం ఆకాశం చీర కట్టుకుంటుంది — సూర్యుడు తలపాగా కట్టుకుంటాడు 🌅', kn: 'ಸಂಜೆಯ ಆಕಾಶ ಸೀರೆ ಧರಿಸುತ್ತದೆ — ಸೂರ್ಯ ಪೇಟ ಧರಿಸುತ್ತಾನೆ 🌅', en: 'The evening sky drapes a saree — the sun ties its turban 🌅' },
  { g: 'ka', ta: 'மழை வந்தா மண் மணக்கும் — சேலை வந்தா வீடு மணக்கும் 🌧️🏠', te: 'వర్షం వస్తే నేల సువాసన — చీర వస్తే ఇల్లు సువాసన 🌧️🏠', kn: 'ಮಳೆ ಬಂದರೆ ಮಣ್ಣು ಅಡಕ್ಕುತ್ತದೆ — ಸೀರೆ ಬಂದರೆ ಮನೆ ಅಡಕ್ಕುತ್ತದೆ 🌧️🏠', en: 'When rain comes, the earth smells sweet — when a saree comes, the home glows 🌧️🏠' },
  { g: 'ka', ta: 'பெண் சிரித்தால் கவிதை ஆகும் — அழுதாலும் கதை ஆகும் 💧✨', te: 'స్త్రీ నవ్వితే కవిత అవుతుంది — ఏడిస్తే కథ అవుతుంది 💧✨', kn: 'ಹೆಣ್ಣು ನಕ್ಕರೆ ಕವನವಾಗುತ್ತದೆ — ಅಳುತ್ತಿದ್ದರೂ ಕಥೆಯಾಗುತ್ತದೆ 💧✨', en: 'A woman’s laughter becomes a poem — even her tears become a story 💧✨' },
  { g: 'ka', ta: 'சேலையின் ஜரி மின்னும்போது — ராத்திரி நட்சத்திரம் பொறாமைக்கிறது ⭐', te: 'చీర జరి మెరిసినప్పుడు — రాత్రి నక్షత్రం అసూయపడుతుంది ⭐', kn: 'ಸೀರೆಯ ಜರಿ ಹೊಳೆದಾಗ — ರಾತ್ರಿ ನಕ್ಷತ್ರ ಅಸೂಯೆಪಡುತ್ತದೆ ⭐', en: 'When the saree’s zari sparkles — even the night stars feel envy ⭐' },
  { g: 'ka', ta: 'ஒரு நல்ல சேலை — அணிந்தவருக்கு தைரியம், பார்த்தவருக்கு கவிதை ✨', te: 'మంచి చీర — ధరించిన వారికి ధైర్యం, చూసిన వారికి కవిత ✨', kn: 'ಒಳ್ಳೆಯ ಸೀರೆ — ಧರಿಸಿದವರಿಗೆ ಧೈರ್ಯ, ನೋಡಿದವರಿಗೆ ಕವನ ✨', en: 'A good saree — courage to the one who wears it, poetry to those who watch ✨' },
  { g: 'ka', ta: 'வாழ்க்கை என்பது வெள்ளை சேலை — நாமளே அதற்கு வண்ணம் தீட்டணும் 🎨', te: 'జీవితం అంటే తెలుపు చీర — మనమే దానికి రంగులు వేయాలి 🎨', kn: 'ಬದುಕು ಎಂದರೆ ಬಿಳಿ ಸೀರೆ — ನಾವೇ ಅದಕ್ಕೆ ಬಣ್ಣ ಹಚ್ಚಬೇಕು 🎨', en: 'Life is a white saree — we must paint its colours ourselves 🎨' },
  { g: 'ka', ta: 'கண்ணாடி அழகை காட்டும் — சேலை ஆளுமையை காட்டும் 🪞', te: 'అద్దం అందాన్ని చూపుతుంది — చీర వ్యక్తిత్వాన్ని చూపుతుంది 🪞', kn: 'ಕನ್ನಡಿ ಅಂದವನ್ನು ತೋರಿಸುತ್ತದೆ — ಸೀರೆ ವ್ಯಕ್ತಿತ್ವವನ್ನು ತೋರಿಸುತ್ತದೆ 🪞', en: 'The mirror shows beauty — the saree shows personality 🪞' },
  { g: 'ka', ta: 'சேலை அணிந்த பெண் — நடையிலேயே ஒரு பாடல் 💃🎵', te: 'చీర ధరించిన స్త్రీ — నడకలోనే ఒక పాట 💃🎵', kn: 'ಸೀರೆ ಧರಿಸಿದ ಹೆಣ್ಣು — ನಡಿಗೆಯಲ್ಲೇ ಒಂದು ಹಾಡು 💃🎵', en: 'A woman in a saree — a song in every step 💃🎵' },
  { g: 'ka', ta: 'நல்ல சேலை எந்த கோவிலுக்கும் போகும் — அது பக்தியின் அடையாளம் 🛕', te: 'మంచి చీర ఏ గుడికి అయినా వెళ్ళే — అది భక్తి గుర్తు 🛕', kn: 'ಒಳ್ಳೆಯ ಸೀರೆ ಯಾವ ದೇವಸ್ಥಾನಕ್ಕೂ ಹೋಗುತ್ತದೆ — ಅದು ಭಕ್ತಿಯ ಗುರುತು 🛕', en: 'A good saree goes to every temple — it is a mark of devotion 🛕' },
  { g: 'ka', ta: 'மாலை நிழல் நீண்டது போல — நல்ல சேலையின் அழகும் நீளும் 🌇', te: 'సాయంత్రం నీడ పొడిగినట్టే — మంచి చీర అందం కూడా పొడిగి ఉంటుంది 🌇', kn: 'ಸಂಜೆಯ ನೆರಳು ಚಾಚಿದಂತೆ — ಒಳ್ಳೆಯ ಸೀರೆಯ ಅಂದವೂ ಚಾಚುತ್ತದೆ 🌇', en: 'As evening shadows lengthen — so does the beauty of a good saree 🌇' },
  /* ☀️ Extra GM (5) */
  { g: 'gm', ta: 'காலை வணக்கம்! புது நாள், புது வாய்ப்பு, புது வெற்றி! 🌅', te: 'శుభోదయం! కొత్త రోజు, కొత్త అవకాశం, కొత్త విజయం! 🌅', kn: 'ಶುಭೋದಯ! ಹೊಸ ದಿನ, ಹೊಸ ಅವಕಾಶ, ಹೊಸ ಜಯ! 🌅', en: 'Good morning! New day, new chance, new victory! 🌅' },
  { g: 'gm', ta: 'இனிய காலை! இன்று ஒரு புது சேலை அணிந்து புதுசா உணருங்கள் ✨', te: 'ఇంపైన ఉదయం! ఈరోజు కొత్త చీర ధరించి కొత్తగా అనుభవించండి ✨', kn: 'ಇಂಪಾದ ಬೆಳಗು! ಇಂದು ಹೊಸ ಸೀರೆ ಧರಿಸಿ ಹೊಸದಾಗಿ ಅನುಭವಿಸಿ ✨', en: 'Sweet morning! Wear a new saree today and feel brand new ✨' },
  { g: 'gm', ta: 'காலை வணக்கம்! ரோஜா மலர் மாதிரி புத்துணர்ச்சியோடு வாழுங்கள் 🌹', te: 'శుభోదయం! గులాబీ పువ్వు లాగా చైతన్యంగా జీవించండి 🌹', kn: 'ಶುಭೋದಯ! ಗುಲಾಬಿ ಹೂವಿನಂತೆ ಉತ್ಸಾಹದಿಂದ ಬಾಳಿ 🌹', en: 'Good morning! Live each day fresh like a rose 🌹' },
  { g: 'gm', ta: 'காலை வணக்கம்! இன்றைய முதல் அழகு — உங்களுடைய புன்னகை 😊', te: 'శుభోదయం! ఈరోజు మొదటి అందం — మీ చిరునవ్వు 😊', kn: 'ಶುಭೋದಯ! ಇಂದಿನ ಮೊದಲ ಅಂದ — ನಿಮ್ಮ ನಗು 😊', en: 'Good morning! Today’s first beauty — your smile 😊' },
  { g: 'gm', ta: 'சூரிய உதயம் போல பிரகாசமான நாள் வரட்டும்! காலை வணக்கம் ☀️', te: 'సూర్యోదయం లాగా ప్రకాశవంతమైన రోజు రావాలి! శుభోదయం ☀️', kn: 'ಸೂರ್ಯೋದಯದಂತೆ ಪ್ರಕಾಶಮಾನವಾದ ದಿನ ಬರಲಿ! ಶುಭೋದಯ ☀️', en: 'May your day shine bright like the sunrise! Good morning ☀️' },
  /* 🌙 Extra GN (5) */
  { g: 'gn', ta: 'இரவு வணக்கம்! இன்றைய அனைத்து நினைவுகளும் இனிமையா தூங்கட்டும் 🌙', te: 'రాత్రి వందనాలు! ఈరోజు జ్ఞాపకాలన్నీ ఇంపుగా నిద్రించాలి 🌙', kn: 'ರಾತ್ರಿ ವಂದನೆ! ಇಂದಿನ ಎಲ್ಲಾ ನೆನಪುಗಳೂ ಇಂಪಾಗಿ ನಿದ್ರಿಸಲಿ 🌙', en: 'Good night! May all of today’s memories sleep sweetly 🌙' },
  { g: 'gn', ta: 'நல்ல இரவு! நட்சத்திரங்கள் உங்கள் கனவுகளுக்கு வழிகாட்டட்டும் ✨', te: 'మంచి రాత్రి! నక్షత్రాలు మీ కలలకు దారి చూపాలి ✨', kn: 'ಒಳ್ಳೆಯ ರಾತ್ರಿ! ನಕ್ಷತ್ರಗಳು ನಿಮ್ಮ ಕನಸುಗಳಿಗೆ ದಾರಿ ತೋರಿಸಲಿ ✨', en: 'Good night! May the stars guide your dreams ✨' },
  { g: 'gn', ta: 'இரவு வணக்கம்! நாளை ஒரு புது அத்தியாயம் — நல்லதா இருக்கும் 📖', te: 'రాత్రి వందనాలు! రేపు కొత్త అధ్యాయం — మంచిదే ఉంటుంది 📖', kn: 'ರಾತ್ರಿ ವಂದನೆ! ನಾಳೆ ಹೊಸ ಅಧ್ಯಾಯ — ಒಳ್ಳೆಯದೇ ಇರುತ್ತದೆ 📖', en: 'Good night! Tomorrow is a new chapter — it will be good 📖' },
  { g: 'gn', ta: 'இனிய இரவு! தூக்கத்தில் அமைதியும், கனவில் சந்தோஷமும் 🕊️', te: 'ఇంపైన రాత్రి! నిద్రలో శాంతి, కలలో సంతోషం 🕊️', kn: 'ಇಂಪಾದ ರಾತ್ರಿ! ನಿದ್ರೆಯಲ್ಲಿ ಶಾಂತಿ, ಕನಸಿನಲ್ಲಿ ಸಂತೋಷ 🕊️', en: 'Sweet night! Peace in sleep, joy in dreams 🕊' },
  { g: 'gn', ta: 'இரவு வணக்கம்! இன்று நன்றி — நாளை வெற்றி 🌟', te: 'రాత్రి వందనాలు! ఈరోజు కృతజ్ఞత — రేపు విజయం 🌟', kn: 'ರಾತ್ರಿ ವಂದನೆ! ಇಂದು ಕೃತಜ್ಞತೆ — ನಾಳೆ ಜಯ 🌟', en: 'Good night! Today, gratitude — tomorrow, victory 🌟' }
);

/* 🌐 reels speak HER language — saved choice first, else device language */
function reelsLang(){
  try{
    /* 🌐 manual choice (language icon) always wins */
    const saved = String(localStorage.getItem('sk_reels_lang') || '').trim();
    if (saved === 'te' || saved === 'kn' || saved === 'ta' || saved === 'en') return saved;
    if (lang === 'te' || lang === 'kn' || lang === 'ta') return lang;
    /* 🌐 FULL AUTO-SWITCH — the reel speaks HER device language:
       Tamil / Telugu / Kannada / English phones get their own quotes */
    const tags = ((navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || '']).join(',').toLowerCase().split(',');
    for (const tg of tags){
      const p = String(tg).split('-')[0].trim();
      if (p === 'ta' || p === 'te' || p === 'kn' || p === 'en') return p;
    }
  }catch(e){}
  return 'ta';
}
/* 🌐 language picker — auto-detect by default, manual override anytime */
function reelLangModal(){
  const opts = [['ta','தமிழ்','Tamil'], ['te','తెలుగు','Telugu'], ['kn','ಕನ್ನಡ','Kannada'], ['en','English','English']];
  const cur = reelsLang();
  openModal('<div class="np-card">' +
    '<div class="np-emoji">🌐</div>' +
    '<h3 class="np-title">மொழி / Language</h3>' +
    '<p class="np-sub">வாழ்த்துக்கள் எந்த மொழியில் வேண்டும்?<br>Which language for the wishes?</p>' +
    opts.map(o => '<button type="button" class="btn ' + (o[0] === cur ? 'btn-maroon' : 'btn-outline') + ' rlang-btn" data-rlang="' + o[0] + '" style="width:100%;margin:5px 0;min-height:46px">' + (o[0] === cur ? '✅ ' : '') + o[1] + ' <small style="opacity:.7">· ' + o[2] + '</small></button>').join('') +
    '<button type="button" class="np-skip" data-close>' + rloc('மூடு', 'మూసివేయి', 'ಮುಚ್ಚಿ', 'Close') + '</button>' +
  '</div>');
}function qText(q){ const L = reelsLang(); return (q && (q[L] || q.ta)) || ''; }
/* 🌐 reels UI auto-translates to HER language (device-detected) — the
   website itself stays English-first (manual change only), but reels speak
   Tamil / Telugu / Kannada automatically */
function rloc(ta, te, kn, en){
  const L = reelsLang();
  if (L === 'te') return te;
  if (L === 'kn') return kn;
  if (L === 'ta') return ta;
  return en;
}
/* greeting type by time of day */
function reelGreetingType(){
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return 'gm';
  if (h >= 11 && h < 16) return 'ga';   /* 🌞 மதிய வணக்கம் */
  if (h >= 16 && h < 19) return 'ge';   /* 🌆 மாலை வணக்கம் */
  return 'gn';
}
/* pick the reel's quote: deterministic per product+day (stable, fresh tomorrow) */
/* 👀 SEEN TRACKING — she never sees the same saree photo or the same
   thathuvam/kavithai twice. Seen ids + quote texts stored on her device. */
function seenQuotes(){ try{ return LS.get('sk_reel_seen_q', []) || []; }catch(e){ return []; } }
function markQuoteSeen(text){
  try{
    if (!text) return;
    let q = LS.get('sk_reel_seen_q', []) || [];
    if (q.indexOf(text) === -1){ q.push(text); if (q.length > 260) q = q.slice(-220); LS.set('sk_reel_seen_q', q); }
  }catch(e){}
}
function seenPids(){ try{ return LS.get('sk_reel_seen_pids', []) || []; }catch(e){ return []; } }
function markReelSeen(pid){
  try{
    if (!pid) return;
    let s = LS.get('sk_reel_seen_pids', []) || [];
    if (s.indexOf(pid) === -1){ s.push(pid); if (s.length > 320) s = s.slice(-260); LS.set('sk_reel_seen_pids', s); }
  }catch(e){}
}
function reelQuoteFor(p, i){
  try{
    const gtype = reelGreetingType();
    const cycle = [gtype, 'ka', gtype, 'th', 'mo', 'ka', 'th', gtype];
    const want = cycle[i % cycle.length];
    const pool = REEL_QUOTES.filter(q => q.g === want);
    const fallback = REEL_QUOTES.filter(q => q.g !== 'gm' && q.g !== 'gn');
    /* 👀 skip quotes she has already seen — always fresh words */
    const seen = seenQuotes();
    let unseen = pool.filter(q => seen.indexOf(qText(q)) === -1);
    if (!unseen.length) unseen = fallback.filter(q => seen.indexOf(qText(q)) === -1);
    let list = unseen.length ? unseen : (pool.length ? pool : fallback);
    let h = 0; const s = String(p.id || '') + '|' + new Date().toDateString() + '|' + i;
    for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) >>> 0;
    return qText(list[h % list.length]);
  }catch(e){ return qText(REEL_QUOTES[0]); }
}
/* ❤️ REEL LIKES — global counts from Firestore (all users see the same
   number). One cached read per 30 min; every like = one increment write. */
function reelCountOf(pid){
  try{ const cache = LS.get('sk_reel_counts_cache', null) || {}; return Math.max(0, +((cache.c || {})[pid]) || 0); }catch(e){ return 0; }
}
function bumpLocalCount(pid, d){
  try{
    const cache = LS.get('sk_reel_counts_cache', null) || { t: Date.now(), c: {} };
    cache.c = cache.c || {};
    cache.c[pid] = Math.max(0, (+cache.c[pid] || 0) + d);
    LS.set('sk_reel_counts_cache', cache);
  }catch(e){}
}
async function loadReelCounts(){
  try{
    const cached = LS.get('sk_reel_counts_cache', null);
    if (cached && cached.t && (Date.now() - cached.t) < 1800000 && cached.c){ return cached.c; }   /* 30-min cache */
    if (!FS.enabled()) return (cached && cached.c) || {};
    const doc = await FS.reelLikeCounts();
    if (doc){
      const c = doc.c || doc;   /* ❤️ likes map + 🔁 shares map in one doc */
      LS.set('sk_reel_counts_cache', { t: Date.now(), c, s: doc.s || {} });
      return c;
    }
    return (cached && cached.c) || {};
  }catch(e){ return {}; }
}
function applyReelCountsToDom(){
  try{
    document.querySelectorAll('[data-rplike]').forEach(btn => {
      const n = reelCountOf(btn.dataset.rplike);
      const sm = btn.querySelector('small');
      if (sm) sm.textContent = n > 0 ? n : '';
    });
  }catch(e){}
}
/* ⏱️ REEL DWELL TIMING — how many seconds she watches each reel feeds the
   taste algorithm (same sk_dwell map the product pages use). Watching longer
   = stronger love. */
let __reelActive = null;
function setActiveReel(pid){
  try{
    const now = Date.now();
    if (__reelActive && __reelActive.id){
      const secs = Math.round((now - __reelActive.t) / 1000);
      if (secs > 0 && secs < 900){
        const d = LS.get('sk_dwell', {}) || {};
        d[__reelActive.id] = (d[__reelActive.id] || 0) + secs;
        LS.set('sk_dwell', d);   /* 🧠 taste engine reads this */
        queueReelDwell(__reelActive.id, secs);   /* 📈 global admin ranking */
      }
    }
    __reelActive = pid ? { id: pid, t: now } : null;
  }catch(e){}
}
/* 🔁 SHARE COUNTS — global on Firestore, exactly like the like counts */
function reelSharesOf(pid){
  try{ const cache = LS.get('sk_reel_counts_cache', null) || {}; return Math.max(0, +((cache.s || {})[pid]) || 0); }catch(e){ return 0; }
}
function bumpLocalShares(pid){
  try{
    const cache = LS.get('sk_reel_counts_cache', null) || { t: Date.now(), c: {}, s: {} };
    cache.s = cache.s || {};
    cache.s[pid] = (+cache.s[pid] || 0) + 1;
    LS.set('sk_reel_counts_cache', cache);
  }catch(e){}
}
function applyReelShareCount(btn){
  try{
    const n = reelSharesOf(btn.dataset.reelshare);
    const sm = btn.querySelector('small');
    if (sm) sm.textContent = n > 0 ? n : '';
  }catch(e){}
}
/* 📈 GLOBAL REEL STATS — views (v) + watch seconds (d) per saree, sent to
   Firestore in ONE batched write every 20s (quota-friendly). The admin panel
   rankings are built from this. */
let __reelPending = { v: {}, d: {} };
let __reelViewedSession = {};
function queueReelView(pid){
  try{
    if (!pid || __reelViewedSession[pid]) return;   /* one view per saree per session */
    __reelViewedSession[pid] = 1;
    __reelPending.v[pid] = (__reelPending.v[pid] || 0) + 1;
  }catch(e){}
}
function queueReelDwell(pid, secs){
  try{
    if (!pid || !secs || secs < 1) return;
    __reelPending.d[pid] = (__reelPending.d[pid] || 0) + secs;
  }catch(e){}
}
function flushReelStats(){
  try{
    const pending = __reelPending;
    const has = Object.keys(pending.v || {}).length || Object.keys(pending.d || {}).length;
    if (!has) return;
    if (!FS.enabled()){ __reelPending = { v: {}, d: {} }; return; }
    __reelPending = { v: {}, d: {} };
    FS.updateReelStats(pending).catch(() => {});
  }catch(e){}
}
function startReelStatsFlusher(){
  try{
    if (window.__reelStatsTimer) return;
    window.__reelStatsTimer = setInterval(flushReelStats, 20000);
    window.addEventListener('pagehide', flushReelStats);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushReelStats(); });
  }catch(e){}
}
function setReelLike(pid, on, reelEl){
  try{
    LS.set('sk_reel_liked_' + pid, on ? 1 : 0);
    bumpLocalCount(pid, on ? 1 : -1);
    if (FS.enabled()) FS.reelLike(pid, on ? 1 : -1).catch(() => {});   /* 🔥 global for ALL users */
    if (reelEl){
      const btn = reelEl.querySelector('[data-rplike]');
      if (btn){
        const ic = btn.querySelector('.rpa-ic');
        if (ic){ ic.textContent = on ? '❤️' : '🤍'; ic.classList.toggle('liked', on); ic.classList.remove('burst'); void ic.offsetWidth; ic.classList.add('burst'); }
        const sm = btn.querySelector('small');
        if (sm) sm.textContent = reelCountOf(pid) > 0 ? reelCountOf(pid) : '';
      }
    }
  }catch(e){}
}
/* ❤️ DOUBLE-TAP TO LIKE — Instagram style: big heart burst. Double-tap
   only ever LIKES (never unlikes) — exactly like the real app. */
function likeReel(pid, reelEl){
  try{
    if (LS.get('sk_reel_liked_' + pid, 0)) return;   /* already loved */
    setReelLike(pid, true, reelEl);
  }catch(e){}
}
function bigHeartBurst(reel){
  try{
    const h = document.createElement('div');
    h.className = 'rp-bigheart';
    h.textContent = '❤️';
    reel.appendChild(h);
    setTimeout(() => { try{ h.remove(); }catch(e){} }, 900);
  }catch(e){}
}
function initReelDoubleTap(){
  try{
    let lastTap = 0, lastTarget = null, sx = 0, sy = 0;
    const isControl = (t) => !!(t && t.closest && t.closest('.rpa, .rp-btns, a, button, input, textarea'));
    document.addEventListener('touchstart', e => {
      if (e.touches[0]){ sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
    }, { passive: true });
    document.addEventListener('touchend', e => {
      const reel = e.target.closest && e.target.closest('.rp-reel');
      if (!reel || isControl(e.target)) return;
      const t = e.changedTouches[0];
      if (t && (Math.abs(t.clientX - sx) > 14 || Math.abs(t.clientY - sy) > 14)) return;
      const now = Date.now();
      if (now - lastTap < 330 && lastTarget === reel){
        likeReel(reel.dataset.rid, reel);
        bigHeartBurst(reel);
        lastTap = 0; lastTarget = null;
      } else { lastTap = now; lastTarget = reel; }
    });
    document.addEventListener('dblclick', e => {
      const reel = e.target.closest && e.target.closest('.rp-reel');
      if (!reel || isControl(e.target)) return;
      likeReel(reel.dataset.rid, reel);
      bigHeartBurst(reel);
    });
  }catch(e){}
}
/* 📄 FULL-SCREEN PRODUCT GALLERY — tap the photo to view every saree
   photo full-screen; swipe left/right, arrows on desktop, dots, one-tap close. */
function openGalleryViewer(gallery, startIdx, alt){
  try{
    const gal = (gallery || []).filter(Boolean);
    if (!gal.length) return;
    const idx = Math.min(Math.max(0, startIdx || 0), gal.length - 1);
    let ov = document.getElementById('galViewer');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'galViewer';
    ov.className = 'img-zoom';
    ov.innerHTML = '<div class="img-zoom-back" data-zoom-close></div>' +
      '<div class="gv-track" id="gvTrack">' +
        gal.map((u, i) => '<div class="gv-slide"><img src="' + esc(u) + '" alt="' + esc(alt || '') + '" loading="' + (Math.abs(i - idx) <= 1 ? 'eager' : 'lazy') + '" onload="imgLoaded(this)" onerror="imgSafe(this)"></div>').join('') +
      '</div>' +
      (gal.length > 1
        ? '<button type="button" class="gv-nav gvl" data-gnav="-1" aria-label="Previous photo">‹</button>' +
          '<button type="button" class="gv-nav gvr" data-gnav="1" aria-label="Next photo">›</button>' +
          '<div class="gv-dots">' + gal.map((_, i) => '<i class="' + (i === idx ? 'on' : '') + '"></i>').join('') + '</div>'
        : '') +
      '<button type="button" class="img-zoom-x" data-zoom-close aria-label="Close">✕</button>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    const track = ov.querySelector('#gvTrack');
    if (track){
      requestAnimationFrame(() => { try{ track.scrollLeft = track.clientWidth * idx; }catch(e){} });
      const dots = ov.querySelectorAll('.gv-dots i');
      track.addEventListener('scroll', () => {
        try{
          const cur = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
          dots.forEach((d, i) => d.classList.toggle('on', i === cur));
        }catch(e){}
      }, { passive: true });
      track.addEventListener('click', e2 => { if (e2.target.tagName === 'IMG'){ try{ closeGalleryViewer(); }catch(e3){} } });
    }
  }catch(e){}
}
function closeGalleryViewer(){
  const ov = document.getElementById('galViewer');
  if (ov) ov.remove();
  document.body.style.overflow = '';
}

/* 🎬 render the reels feed — taste-ranked (what she views most comes first),
   INFINITE (more reels auto-load near the end — never a dead end),
   Instagram-style action rail (❤️ like · 💬 comment · 🔁 share · 🔖 save · 🎵 audio) */
let __reelsState = null;
let __reelIO = null;
let __reelViewIO = null;
function reelsProductOrder(){
  try{
    const pool = PRODUCTS.filter(p => !p.hidden);
    const tp = tasteProfile();
    if (tp.signals){
      /* 👀 returning user — taste first, but push already-seen sarees back */
      const seen = seenPids();
      return pool.map(p => ({ p, s: tasteScore(p, tp) - (seen.indexOf(p.id) !== -1 ? 400 : 0) }))
                 .sort((a, b) => b.s - a.s).map(x => x.p);
    }
    /* 🌟 FIRST-TIME user — most LIKED (Firestore global counts) + most
       VIEWED (reviews) sarees first — she starts with the crowd favourites */
    const cache = (LS.get('sk_reel_counts_cache', null) || {}).c || {};
    const seen = seenPids();
    return pool.map(p => ({ p, s: (+cache[p.id] || 0) * 3 + (+p.reviews || 0) + (seen.indexOf(p.id) !== -1 ? -400 : 0) }))
               .sort((a, b) => b.s - a.s).map(x => x.p);
  }catch(e){ return PRODUCTS.filter(p => !p.hidden); }
}
/* 🖼️ 9:16 portrait reel photos — the proxy crops every saree photo to a
   true vertical 9:16 HD frame (TikTok/IG look). Falls back to the original
   photo instantly if the proxy is slow or down. */
function reelImgSrc(p){
  try{
    const url = p.img || ((p.images || [])[0]);
    const bare = String(url).replace(/^https?:\/\//, '');
    return 'https://wsrv.nl/?url=' + encodeURIComponent(bare) + '&w=720&h=1280&fit=cover&output=jpg&q=86';
  }catch(e){ return p.img || ''; }
}
function reelHTML(p, i){
  const q = reelQuoteFor(p, i);
  const liked = !!LS.get('sk_reel_liked_' + p.id, 0);
  const likes = reelCountOf(p.id);   /* 🔥 global Firestore count */
  const cmts = realReviewCount(p.id);
  const off = offPct(p);
  const price = p.price || 0;
  const stockLeft = (p.stock != null && p.stock > 0) ? +p.stock : null;
  /* 🛒 SHOPPING REEL — funnel: video → product info → price → BUY.
     Clean top (menu lives in the site bar), only 3 rail actions, and a
     glass product card at the bottom with everything needed to decide. */
  return '<section class="rp-reel" data-rid="' + esc(p.id) + '" data-q="' + esc(q) + '">' +
    '<img class="rp-img" src="' + esc(reelImgSrc(p)) + '" data-orig="' + esc(p.img || '') + '" alt="' + esc(p.name) + '" loading="lazy" onload="imgLoaded(this)" onerror="if(this.dataset.orig){var o=this.dataset.orig;this.removeAttribute(\'data-orig\');this.src=o;}else{imgSafe(this);}">' +
    '<div class="rp-shade"></div>' +
    /* 💬 the wish — centred, auto HER language + 🌐 manual switch */
    '<div class="rp-quote"><p>' + esc(q) + '</p></div>' +
    '<button type="button" class="rp-lang" data-rplang="1" aria-label="Language">🌐 ' + ({ ta: 'அ', te: 'అ', kn: 'ಅ', en: 'A' }[reelsLang()] || 'அ') + '</button>' +
    /* rail — ❤️ Like · 💬 WhatsApp · ↗ Share (3 actions only) */
    /* rail — FULL Instagram buttons: ❤️ Like · 💬 Comment · ↗ Share · 📥 Save · ♪ Audio */
    '<div class="rp-actions">' +
      '<button type="button" class="rpa" data-rplike="' + esc(p.id) + '" aria-label="Like"><span class="rpa-ic' + (liked ? ' liked' : '') + '">' + (liked ? '❤️' : '🤍') + '</span><small>' + (likes || '') + '</small></button>' +
      '<button type="button" class="rpa" data-rpcomment="' + esc(p.id) + '" aria-label="Comments"><span class="rpa-ic">💬</span><small>' + (cmts || '') + '</small></button>' +
      '<button type="button" class="rpa" data-reelshare="' + esc(p.id) + '" aria-label="Share"><span class="rpa-ic">↗</span><small>' + (reelSharesOf(p.id) > 0 ? reelSharesOf(p.id) : rloc('பகிர்', 'షేర్', 'ಶೇర್', 'Share')) + '</small></button>' +
      '<button type="button" class="rpa" data-rpsave="' + esc(p.id) + '" aria-label="Save photo"><span class="rpa-ic">📥</span><small>' + rloc('சேமி', 'సేవ్', 'ಸೇವ್', 'Save') + '</small></button>' +
      '<a class="rpa" href="' + esc(CONFIG.social.youtube || 'https://www.youtube.com/') + '" target="_blank" rel="noopener" aria-label="Audio"><span class="rpa-ic rp-disc"><i>♪</i></span><small>Audio</small></a>' +
    '</div>' +
    /* 🛍️ MINIMAL shop card — one price, one button (the saree + wish sell it) */
    '<div class="rp-bottom"><div class="rp-card">' +
      '<div class="rpc-urg">🔥 ' + rloc('இன்னிக்கு இந்த சேலை ₹' + price.toLocaleString('en-IN') + ' மட்டும்', 'ఈ రోజు ఈ చీర ₹' + price.toLocaleString('en-IN') + ' మాత్రమే', 'ಇಂದು ಈ ಸೀರೆ ₹' + price.toLocaleString('en-IN') + ' ಮಾತ್ರ', 'Today only — ₹' + price.toLocaleString('en-IN')) +
        (stockLeft && stockLeft <= 5 ? ' • 👗 ' + rloc('கடைசி ' + stockLeft + ' பீஸ்!', 'చివరి ' + stockLeft + ' ముక్కలు!', 'ಕೊನೆಯ ' + stockLeft + ' ತುಣುಕುಗಳು!', 'Only ' + stockLeft + ' left!') : '') +
      '</div>' +
      '<a class="btn btn-buy rpc-buy" href="product.html?id=' + encodeURIComponent(p.id) + '">🛒 SHOP NOW ₹' + price.toLocaleString('en-IN') + '</a>' +
      '<a class="btn btn-wa rpc-wa" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener">💬 ' + rloc('WhatsApp-ல் Order செய்யுங்கள் | Quick Reply', 'WhatsApp లో ఆర్డర్ చేయండి | వేగవంతమైన ప్రతిస్పందన', 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ | ತ್ವರಿತ ಪ್ರತಿಕ್ರಿಯೆ', 'WhatsApp Order | Quick Reply') + '</a>' +
    '</div></div>' +
  '</section>';
}

/* 🛒 reel-grid product card — image + name + price + MRP + OFF + rating + COD + VIEW SAREE + WhatsApp */
function rlCardHTML(p){
  const off = offPct(p);
  const revs = realRevCount(p);   /* ✅ honest */
  const save = (p.mrp && p.mrp > p.price) ? p.mrp - p.price : 0;
  return '<div class="rlc">' +
    '<a class="rlc-img" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
      '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
      (off >= 5 ? '<span class="rlc-off">' + off + '% OFF</span>' : '') +
      '<span class="rlc-play">▶</span>' +
    '</a>' +
    '<div class="rlc-b">' +
      '<a class="rlc-t" href="product.html?id=' + encodeURIComponent(p.id) + '">' + esc(String(smartTitle(p)).split(' | ')[0]) + '</a>' +
      (revs > 0 && realAvgRating(p) > 0 ? '<span class="rlc-rate">⭐ ' + realAvgRating(p) + ' (' + revs + ')</span>' : '') +
      '<div class="rlc-price"><b>₹' + (p.price || 0).toLocaleString('en-IN') + '</b>' +
        (p.mrp && p.mrp > p.price ? '<s>₹' + p.mrp.toLocaleString('en-IN') + '</s>' : '') + '</div>' +
      (save > 0 ? '<span class="rlc-save">Save ₹' + save.toLocaleString('en-IN') + '</span>' : '') +
      '<span class="rlc-meta">🔒 ' + rloc('பாதுகாப்பான UPI', 'సురక్షిత UPI', 'ಸುರಕ್ಷಿತ UPI', 'Secure UPI', 'സുരക്ഷിത UPI') + ' • 🚚 ' + rloc('வேகமான டெலிவரி', 'వేగవంతమైన డెలివరీ', 'ವೇಗದ ಡೆಲಿವರಿ', 'Fast Delivery', 'വേഗമേറിയ ഡെലിവറി') + '</span>' +
      '<div class="rlc-btns">' +
        '<a class="rlc-view" href="product.html?id=' + encodeURIComponent(p.id) + '">👁️ ' + rloc('சேலை பார்', 'చీర చూడండి', 'ಸೀರೆ ನೋಡಿ', 'VIEW SAREE', 'സാരി കാണൂ') + '</a>' +
        '<a class="rlc-wa" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener">' + SVG_WA + '</a>' +
      '</div>' +
    '</div>' +
  '</div>';
}
function renderReelsPage(){
  const app = document.getElementById('app'); if (!app) return;
  __reelsState = { order: reelsProductOrder(), next: 0, qi: 0 };
  /* 🔗 deep link (?reel=ID) — THAT saree's reel comes FIRST, always */
  try{
    const want = new URLSearchParams(location.search).get('reel');
    if (want){
      const idx = __reelsState.order.findIndex(p => String(p.id) === String(want));
      if (idx > 0){ __reelsState.order.splice(0, 0, __reelsState.order.splice(idx, 1)[0]); }
    }
  }catch(e){}


  app.innerHTML =
    /* ═══ V28: REELS FEED ONLY (user request) — the "Latest Saree Reels" grid
       is gone too; the page is just the full-screen scroll reels below. */
    '';

  /* populate the reel grid with product-linked cards */
  try{
    const grid = document.getElementById('rlGrid');
    if (grid){
      const reelProds = __reelsState.order.slice(0, 12);
      grid.innerHTML = reelProds.map(rlCardHTML).join('');
    }
  }catch(e){}

  /* keep the original scroll-reel system BELOW the conversion sections */
  const scrollWrap = document.createElement('div');
  scrollWrap.innerHTML = '<div class="rl-sec"><h2>🎥 ' + rloc('மேலும் ரீல்ஸ் பாருங்கள்', 'మరిన్ని రీల్స్', 'ಇನ್ನಷ್ಟು ರೀಲ್ಸ್', 'Watch More Reels', 'കൂടുതൽ റീലുകൾ') + '</h2></div>' +
    '<div class="rp-wrap" id="rpWrap"></div>' +
    '<button type="button" class="rp-arrow up" data-rpnav="-1" aria-label="Previous reel">⌃</button>' +
    '<button type="button" class="rp-arrow down" data-rpnav="1" aria-label="Next reel">⌄</button>';
  app.appendChild(scrollWrap);
  appendReels(10);
  try{ rpStoryInit(); }catch(e){}          /* 🎬 V45: 5-second story bar + tap L/R */
  /* 🔥 load GLOBAL like counts (Firestore — one cached read) */
  try{ loadReelCounts().then(() => applyReelCountsToDom()).catch(() => {}); }catch(e){}
  try{ startReelStatsFlusher(); }catch(e){}   /* 📈 global views + dwell → admin rankings */
  /* 🔗 shared link (?reel=ID) → jump straight to THAT saree's reel */
  try{
    const want = new URLSearchParams(location.search).get('reel');
    if (want){
      const go = () => {
        const wrap2 = document.getElementById('rpWrap');
        const el = wrap2 && wrap2.querySelector('.rp-reel[data-rid="' + ((window.CSS && CSS.escape) ? CSS.escape(want) : String(want).replace(/["\\]/g, '')) + '"]');
        if (el && wrap2){ wrap2.scrollTop = el.offsetTop - 6; el.classList.add('rp-flash'); setTimeout(() => el.classList.remove('rp-flash'), 2400); }
        else setTimeout(go, 400);   /* reels still loading — retry */
      };
      setTimeout(go, 350);
    }
  }catch(e){}
}
/* ♾️ INFINITE — more reels load as she nears the end. Never stops. */
function appendReels(n){
  try{
    const wrap = document.getElementById('rpWrap');
    if (!wrap || !__reelsState) return;
    const st = __reelsState;
    const out = [];
    for (let k = 0; k < n; k++){
      const p = st.order[st.next % st.order.length];
      out.push(reelHTML(p, st.qi));
      st.next++; st.qi++;
    }
    wrap.insertAdjacentHTML('beforeend', out.join(''));
    /* view tracking → taste engine keeps learning what she loves */
    try{
      if (__reelViewIO) __reelViewIO.disconnect();
      if ('IntersectionObserver' in window){
        __reelViewIO = new IntersectionObserver(ents => {
          ents.forEach(en => {
            if (en.isIntersecting && en.intersectionRatio > 0.6){
              const el = en.target;
              const p = byId(el.dataset.rid);
              if (p){ try{ trackRecentView(p); }catch(e){} }
              try{ markReelSeen(el.dataset.rid); }catch(e){}          /* 👀 no repeat sarees */
              try{ queueReelView(el.dataset.rid); }catch(e){}           /* 📈 global views */
              try{ markQuoteSeen(el.dataset.q); }catch(e){}           /* 👀 no repeat quotes */
              try{ setActiveReel(el.dataset.rid); }catch(e){}          /* ⏱️ dwell → taste engine */
            }
          });
        }, { root: wrap, threshold: 0.6 });
        wrap.querySelectorAll('.rp-reel').forEach(r => __reelViewIO.observe(r));
      }
    }catch(e){}
    /* watch the LAST reel → auto-load the next batch (infinite feed) */
    try{
      if (__reelIO) __reelIO.disconnect();
      const last = wrap.lastElementChild;
      if (last && 'IntersectionObserver' in window){
        __reelIO = new IntersectionObserver(ents => {
          if (ents[0] && ents[0].isIntersecting){
            __reelIO.disconnect();
            appendReels(10);              /* ♾️ endless reels */
            observeLastReel();
          }
        }, { root: wrap, rootMargin: '0px 0px -30% 0px', threshold: 0.15 });
        __reelIO.observe(last);
      }
    }catch(e){}
  }catch(e){}
}
function observeLastReel(){
  try{
    const wrap = document.getElementById('rpWrap');
    if (!wrap || !__reelIO) return;
    const last = wrap.lastElementChild;
    if (last) __reelIO.observe(last);
  }catch(e){}
}
/* 💬 reel comments — real product reviews, posted right from the reel */
function reelCommentModal(p){
  if (!p) return;
  const revs = LS.get('sk_reviews_' + p.id, []);
  openModal('<div class="rc-modal">' +
    '<h3>💬 ' + rloc('கருத்துகள்', 'కామెంట్లు', 'ಕಾಮೆಂಟ್‌ಗಳು', 'Comments') + ' — ' + esc((Store.profile || {}).name || 'You') + '</h3>' +
    '<div class="rc-list">' + (revs.length ? revs.slice().reverse().map(revCardHTML).join('') : '<p class="muted small" style="padding:8px 2px">' + rloc('இன்னும் கருத்துகள் இல்லை — முதல் கருத்தை நீங்களே எழுதுங்கள்!', 'ఇంకా కామెంట్లు లేవు — మొదటి కామెంట్ మీరే రాయండి!', 'ಇನ್ನೂ ಕಾಮೆಂಟ್‌ಗಳಿಲ್ಲ — ಮೊದಲ ಕಾಮೆಂಟ್ ನೀವೇ ಬರೆಯಿರಿ!', 'No comments yet — be the first!') + '</p>') + '</div>' +
    '<input id="rcName" placeholder="' + rloc('பெயர்', 'పేరు', 'ಹೆಸರು', 'Name') + '" maxlength="40" value="' + esc((Store.profile || {}).name || '') + '" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:11px 12px;font-size:16px;background:#fff;outline:none">' +
    '<textarea id="rcText" rows="2" placeholder="' + rloc('உங்க கருத்தை எழுதுங்க…', 'మీ కామెంట్ రాయండి…', 'ನಿಮ್ಮ ಕಾಮೆಂಟ್ ಬರೆಯಿರಿ…', 'Write a comment…') + '" maxlength="300" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:11px 12px;font-size:16px;background:#fff;outline:none;resize:vertical"></textarea>' +
    '<button type="button" class="btn btn-maroon" data-rpost="' + esc(p.id) + '">✍️ ' + rloc('பதிவிடு', 'పోస్ట్', 'ಪೋಸ್ಟ್', 'Post') + '</button>' +
    '</div>');
}
/* 📸 SAVE REEL AS IMAGE — draws the saree photo + wish + brand onto a
   canvas (ShareChat-style greeting card) and downloads it to her phone.
   She posts it on WhatsApp Status → free traffic! Falls back to opening the
   photo (long-press save) if the CDN blocks canvas export. */
function wrapText(ctx, text, x, y, maxW, lineH){
  const words = String(text || '').split(' ');
  let line = '', yy = y;
  words.forEach(w => {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line){
      ctx.fillText(line, x, yy); line = w; yy += lineH;
    } else line = test;
  });
  if (line) ctx.fillText(line, x, yy);
  return yy;
}
/* 🖼️ robust image fetch — googleusercontent/blogger CDNs don't send
   CORS headers, so canvas + share get tainted/blocked. wsrv.nl is a free image
   proxy that serves ANY image WITH proper CORS headers → the photo always
   makes it into the saved card & the WhatsApp share. */
/* 🌟 HD upgrade — blogger/googleusercontent photos ship small versions
   (/s320/, /w400-h300/…). Swapping the size token to /s1600/ returns the
   original HD photo — the saved greeting card becomes razor sharp. */
function hdImageUrl(url){
  try{
    return String(url)
      .replace(/\/s\d+(-c)?\//, '/s1600/')
      .replace(/\/w\d+-h\d+(-p)?(-c)?(?!\d)\//, '/s1600/')
      .replace(/=s\d+(-c)?$/, '=s1600');
  }catch(e){ return url; }
}
async function fetchImageBlob(url, wantHd){
  if (!url) return null;
  if (wantHd) url = hdImageUrl(url);
  /* 1) direct (works for same-origin / CORS-friendly hosts) */
  try{
    const r = await fetch(url, { cache: 'no-store' });
    if (r && r.ok){ const b = await r.blob(); if (b && b.size) return b; }
  }catch(e){}
  /* 2) CORS proxy (googleusercontent, blogger, etc.) */
  try{
    const r2 = await fetch('https://wsrv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\/\//, '')) + '&w=1080&output=jpg&q=92', { cache: 'no-store' });
    if (r2 && r2.ok){ const b2 = await r2.blob(); if (b2 && b2.size) return b2; }
  }catch(e){}
  /* 3) older proxy fallback */
  try{
    const r3 = await fetch('https://corsproxy.io/?' + encodeURIComponent(url), { cache: 'no-store' });
    if (r3 && r3.ok){ const b3 = await r3.blob(); if (b3 && b3.size) return b3; }
  }catch(e){}
  return null;
}
async function imageFromBlob(blob){
  return new Promise(res => {
    try{
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = URL.createObjectURL(blob);
    }catch(e){ res(null); }
  });
}

async function saveReelImage(p, quote){
  if (!p) return;
  try{
    toast('📸 ' + loc('படம் தயார் ஆகிறது…', 'ఫోటో రెడీ అవుతోంది…', 'ಫೋಟೊ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…', 'Preparing your image…'));
    const url = p.img || ((p.images || [])[0]);
    /* 🖼️ load the photo via blob+proxy → canvas is NEVER tainted,
       so the downloaded card ALWAYS has the saree photo. */
    let img = null;
    try{
      const blob = await fetchImageBlob(url, true);   /* 🌟 HD photo */
      if (blob) img = await imageFromBlob(blob);
    }catch(e){}
    const loaded = !!img;
    const W = 1080, H = 1440;   /* 🌟 HD greeting card */
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1d0a12';
    ctx.fillRect(0, 0, W, H);
    if (loaded && ctx){
      const sc = Math.max(W / img.width, H / img.height);
      const dw = img.width * sc, dh = img.height * sc;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    }
    if (ctx){
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,.5)');
      g.addColorStop(0.34, 'rgba(0,0,0,0)');
      g.addColorStop(0.72, 'rgba(0,0,0,.7)');
      g.addColorStop(1, 'rgba(0,0,0,.92)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* the wish, big and centred */
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 54px Georgia, "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Kannada", sans-serif';
      wrapText(ctx, quote || '', W / 2, 190, W - 130, 62);
      /* product card at the bottom */
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillText('— SK SAREES • SALEM —', W / 2, H - 220);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 42px Georgia, serif';
      const title = String(smartTitle(p));
      ctx.fillText(title.length > 42 ? title.slice(0, 42) + '…' : title, W / 2, H - 160);
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 48px Georgia, serif';
      ctx.fillText('₹' + (p.price || 0).toLocaleString('en-IN'), W / 2, H - 100);
      ctx.fillStyle = 'rgba(255,255,255,.78)';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText('www.sksaree.shop', W / 2, H - 52);
    }
    const data = cv.toDataURL('image/jpeg', 0.9);
    const a = document.createElement('a');
    a.href = data;
    a.download = 'sk-sarees-' + String(p.id || 'reel').replace(/[^a-z0-9-]/gi, '') + '.jpg';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('✅ ' + loc('படம் சேமிப்பு! WhatsApp Status-க்கு போடுங்கள்!', 'ఫోటో సేవ్ అయింది!', 'ಫೋಟೊ ಸೇವ್ ಆಯಿತು!', 'Saved! Post it on WhatsApp Status!'));
  }catch(e){
    /* canvas blocked (CORS) → open the photo so she can long-press save */
    try{ window.open(p.img || '', '_blank'); }catch(e2){}
    toast('📸 ' + loc('போட்டோ திறந்தது — நீண்ட நேரம் அழுத்தி save பண்ணுங்கள்', 'ఫోటో తెరిచింది — నొక్కి పట్టుకుని సేవ్ చేయండి', 'ಫೋಟೊ ತೆರೆದಿದೆ — ಒತ್ತಿ ಹಿಡಿದು ಸೇವ್ ಮಾಡಿ', 'Photo opened — long-press to save it'));
  }
}
/* 📲 WHATSAPP STATUS PHOTO — full 9:16 (1080×1920) HD. Everyone can set the
   saree + wish as her WhatsApp Status → her ENTIRE contact list sees the
   saree + www.sksaree.shop (viral, free marketing). Shares the image straight
   into WhatsApp (with the reseller's ref link in the text) or downloads it. */
async function saveReelStatus(p, quote){
  if (!p) return;
  try{
    toast('📲 ' + rloc('Status போட்டோ தயார் ஆகிறது…', 'స్టేటస్ ఫోటో రెడీ అవుతోంది…', 'ಸ್ಟೇಟಸ್ ಫೋಟೊ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…', 'Preparing your status photo…'));
    const url = p.img || ((p.images || [])[0]);
    let img = null;
    try{
      const blob = await fetchImageBlob(url, true);   /* 🌟 HD photo */
      if (blob) img = await imageFromBlob(blob);
    }catch(e){}
    const loaded = !!img;
    const W = 1080, H = 1920;   /* true WhatsApp status size (9:16 full screen) */
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext ? cv.getContext('2d') : null;
    if (ctx){
      ctx.fillStyle = '#1d0a12';
      ctx.fillRect(0, 0, W, H);
      if (loaded){
        const sc = Math.max(W / img.width, H / img.height);
        const dw = img.width * sc, dh = img.height * sc;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,.55)');
      g.addColorStop(0.30, 'rgba(0,0,0,0)');
      g.addColorStop(0.70, 'rgba(0,0,0,.66)');
      g.addColorStop(1, 'rgba(0,0,0,.94)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* the wish — big, centred (perfect status size) */
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 58px Georgia, "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Kannada", sans-serif';
      wrapText(ctx, quote || '', W / 2, 250, W - 120, 66);
      /* brand card at the bottom */
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillText('— SK SAREES • SALEM —', W / 2, H - 300);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 42px Georgia, serif';
      const title = String(smartTitle(p));
      ctx.fillText(title.length > 42 ? title.slice(0, 42) + '…' : title, W / 2, H - 240);
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 48px Georgia, serif';
      ctx.fillText('₹' + (p.price || 0).toLocaleString('en-IN'), W / 2, H - 180);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = 'bold 32px Georgia, serif';
      ctx.fillText('www.sksaree.shop', W / 2, H - 120);
      ctx.fillStyle = 'rgba(255,255,255,.62)';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText('🛍️ Order on WhatsApp • UPI • FREE Courier', W / 2, H - 74);
    }
    /* 🔁 a status post IS a share — count it globally */
    try{
      bumpLocalShares(p.id);
      if (FS.enabled()) FS.reelShare(p.id).catch(() => {});
      document.querySelectorAll('[data-reelshare="' + String(p.id).replace(/"/g, '') + '"]').forEach(applyReelShareCount);
    }catch(e0){}
    /* 📤 share the image file itself (with text) → she posts it as her Status */
    const shareTxt = rloc('இந்த அழகான சேலையை உங்க WhatsApp Status-ஆ வையுங்க 🥰✨', 'ఈ అందమైన చీరను మీ WhatsApp స్టేటస్‌గా పెట్టండి 🥰✨', 'ಈ ಸುಂದರವಾದ ಸೀರೆಯನ್ನು ನಿಮ್ಮ WhatsApp ಸ್ಟೇಟಸ್ ಆಗಿ ಇಡಿ 🥰✨', 'Set this beautiful saree as your WhatsApp Status 🥰✨') +
      '\n\n🌸 ' + smartTitle(p) + ' — ₹' + (p.price || 0).toLocaleString('en-IN') +
      '\n👉 ' + reelShareLink(p);
    try{
      if (ctx && cv.toBlob && navigator.share){
        const blob = await new Promise(r => { try{ cv.toBlob(r, 'image/jpeg', 0.92); }catch(e1){ r(null); } });
        if (blob && navigator.canShare){
          const file = new File([blob], 'sk-sarees-status.jpg', { type: 'image/jpeg' });
          if (navigator.canShare({ files: [file] })){
            navigator.share({ files: [file], text: shareTxt, title: 'SK Sarees' }).then(() => {
              /* ✅ a posted status IS a real share → credit ₹5 off this saree */
              try{
                var now = ShareDisc.add(p.id);
                var box2 = document.getElementById('shCardBox'); if (box2) box2.innerHTML = sharePanelHTML(p);
                toast('🎁 ₹' + now + ' ' + rloc('குறைந்தது! இப்போது', 'తగ్గింది! ఇప్పుడు', 'ಕಡಿಮೆಯಾಗಿದೆ! ಈಗ', 'off! Now') + ' ₹' + ShareDisc.priceOf(p));
              }catch(e5){}
            }, () => {});
            toast('📲 ' + rloc('Status-ஆ வையுங்க! உங்க contact list எல்லாரும் பார்ப்பாங்க 💜', 'స్టేటస్‌గా పెట్టండి! మీ కాంటాక్ట్ లిస్ట్ అందరూ చూస్తారు 💜', 'ಸ್ಟೇಟಸ್ ಆಗಿ ಇಡಿ! ನಿಮ್ಮ ಸಂಪರ್ಕ ಪಟ್ಟಿ ಎಲ್ಲರೂ ನೋಡುತ್ತಾರೆ 💜', 'Post it as your Status! Your whole contact list sees it 💜'));
            maybeEarnHint();
            return;
          }
        }
      }
    }catch(e2){}
    /* fallback: download the status photo + clear instructions */
    try{
      if (ctx && cv.toDataURL){
        const data = cv.toDataURL('image/jpeg', 0.92);
        const a = document.createElement('a');
        a.href = data;
        a.download = 'sk-status-' + String(p.id || 'saree').replace(/[^a-z0-9-]/gi, '') + '.jpg';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('✅ ' + rloc('Status போட்டோ download ஆனது! WhatsApp → Status → Gallery-ல இருந்து வையுங்க 💜', 'స్టేటస్ ఫోటో డౌన్‌లోడ్ అయింది! Gallery నుండి స్టేటస్ పెట్టండి 💜', 'ಸ್ಟೇಟಸ್ ಫೋಟೊ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ! Gallery ನಿಂದ ಸ್ಟೇಟಸ್ ಇಡಿ 💜', 'Status photo downloaded! WhatsApp → Status → pick from Gallery 💜'));
        maybeEarnHint();
        return;
      }
    }catch(e3){}
    /* no canvas at all → open the raw photo for a long-press save */
    try{ window.open(url || '', '_blank'); }catch(e4){}
    toast('📸 ' + rloc('போட்டோ திறந்தது — நீண்ட நேரம் அழுத்தி save பண்ணி Status வையுங்க', 'ఫోటో తెరిచింది — నొక్కి పట్టుకుని సేవ్ చేసి స్టేటస్ పెట్టండి', 'ಫೋಟೊ ತೆರೆದಿದೆ — ಒತ್ತಿ ಹಿಡಿದು ಸೇವ್ ಮಾಡಿ ಸ್ಟೇಟಸ್ ಇಡಿ', 'Photo opened — long-press to save, then post as your Status'));
  }catch(e){
    try{ window.open((p && p.img) || '', '_blank'); }catch(e2){}
    toast('📸 ' + rloc('போட்டோ திறந்தது — save பண்ணி Status வையுங்க', 'ఫోటో తెరిచింది — సేవ్ చేసి స్టేటస్ పెట్టండి', 'ಫೋಟೊ ತೆರೆದಿದೆ — ಸೇವ್ ಮಾಡಿ ಸ್ಟೇಟಸ್ ಇಡಿ', 'Photo opened — save it & post as your Status'));
  }
}
/* 🔗 the reel share link — ALWAYS carries the reseller ref so shares EARN */
function reelShareLink(p){
  try{
    let url = (location.origin + '/reels.html?reel=' + encodeURIComponent(p.id));
    const mine = myResellerCode();
    if (mine) url += '&ref=' + encodeURIComponent(mine);
    return url;
  }catch(e){ return CONFIG.siteUrl || 'https://www.sksaree.shop'; }
}
/* 💰 first share without a reseller code → invite her to register (once) */
function maybeEarnHint(){
  try{
    if (myResellerCode()) return;
    if (LS.get('sk_earn_hint_done', 0)) return;
    LS.set('sk_earn_hint_done', 1);
    setTimeout(() => {
      try{
        toast('💰 ' + rloc('இதை share பண்ணி வருமானம் பாருங்க! பதிவு இலவசம் 👆', 'దీన్ని షేర్ చేసి సంపాదించండి! నమోదు ఉచితం 👆', 'ಇದನ್ನು ಹಂಚಿ ಆದಾಯ ಪಡೆಯಿರಿ! ನೋಂದಣಿ ಉಚಿತ 👆', 'Share & earn on this! Registration is free 👆'), 3500);
      }catch(e){}
    }, 900);
  }catch(e){}
}
/* 💰 REELS SHARE & EARN — one tap on the "💰 வருமானம்" chip:
   • no code yet  → register with name + WhatsApp number → INSTANT code
   • already has one → her code, views, orders & earnings dashboard
   Every reel share link then carries ?ref=CODE → friend's order = 5% for her. */
function reelEarnModal(){
  const mine = myResellerCode();
  if (mine){
    const r = resellerByCode(mine) || { code: mine, orders: 0, margin: 0, pendingMargin: 0, views: 0 };
    openModal('<div class="np-card ern-card">' +
      '<div class="np-emoji">💰</div>' +
      '<h3 class="np-title">' + rloc('உங்க வருமானக் கணக்கு', 'మీ సంపాదన ఖాతా', 'ನಿಮ್ಮ ಆದಾಯ ಖಾತೆ', 'Your Earn Account') + '</h3>' +
      '<div class="ern-code"><span>' + esc(r.code) + '</span><button type="button" class="btn btn-outline btn-sm" style="width:auto" data-copy="' + esc(r.code) + '">📋 ' + rloc('நகல்', 'కాపీ', 'ಕಾಪಿ', 'Copy') + '</button></div>' +
      '<p class="np-sub">' + rloc('ஒவ்வொரு reel share link-லயும் இந்த கோடு வரும் — friend ஆர்டர் போட்டா', 'ప్రతి రీల్ షేర్ లింక్‌లో ఈ కోడ్ ఉంటుంది — స్నేహితురాలు ఆర్డర్ చేస్తే', 'ಪ್ರತಿ ರೀಲ್ ಹಂಚಿಕೆ ಲಿಂಕ್‌ನಲ್ಲಿ ಈ ಕೋಡ್ ಇರುತ್ತದೆ — ಸ್ನೇಹಿತರು ಆರ್ಡರ್ ಮಾಡಿದರೆ', 'Every reel share link carries this code — a friend orders') + ' <b>' + (CONFIG.resellerMarginPct || 5) + '% ' + rloc('உங்களுக்கே!', 'మీకే!', 'ನಿಮಗೇ!', 'is yours!') + '</b></p>' +
      '<div class="ern-stats">' +
        '<div><small>👁 ' + rloc('பார்வைகள்', 'వ్యూస్', 'ವೀಕ್ಷಣೆಗಳು', 'Views') + '</small><b>' + (+r.views || 0) + '</b></div>' +
        '<div><small>🛍 ' + rloc('ஆர்டர்கள்', 'ఆర్డర్లు', 'ಆರ್ಡರ್‌ಗಳು', 'Orders') + '</small><b>' + (+r.orders || 0) + '</b></div>' +
        '<div><small>⏳ ' + rloc('நிலுவை', 'పెండింగ్', 'ಬಾಕಿ', 'Pending') + '</small><b>₹' + Math.round(+r.pendingMargin || 0) + '</b></div>' +
        '<div><small>✅ ' + rloc('பெறப்பட்டது', 'సంపాదించారు', 'ಗಳಿಸಿದ', 'Earned') + '</small><b>₹' + Math.round(+r.margin || 0) + '</b></div>' +
      '</div>' +
      '<div class="ern-steps">' +
        '<p>1️⃣ ' + rloc('எந்த reel-லயும் 🔁 share / 📲 status அழுத்துங்க', 'ఏ రీల్‌లోను 🔁 షేర్ / 📲 స్టేటస్ నొక్కండి', 'ಯಾವುದೇ ರೀಲ್‌ನಲ್ಲಿ 🔁 ಹಂಚಿಕೆ / 📲 ಸ್ಟೇಟಸ್ ಒತ್ತಿರಿ', 'Tap 🔁 Share / 📲 Status on any reel') + '</p>' +
        '<p>2️⃣ ' + rloc('Link-ல உங்க கோடு தானா வந்துடும்', 'లింక్‌లో మీ కోడ్ అప్పటికే ఉంటుంది', 'ಲಿಂಕ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಕೋಡ್ ಸ್ವಯಂ ಬರುತ್ತದೆ', 'Your code is inside the link automatically') + '</p>' +
        '<p>3️⃣ ' + rloc('Friend வாங்கினா கிட்டத்தட்ட தச்சு கிடைக்கும்', 'స్నేహితురాలు కొంటే నగదు వస్తుంది', 'ಸ್ನೇಹಿತರು ಖರೀದಿಸಿದರೆ ಹಣ ಬರುತ್ತದೆ', 'Friend buys → money comes to you') + '</p>' +
      '</div>' +
      '<a class="btn btn-gold btn-xl np-save" href="share-earn.html">📊 ' + rloc('முழு dashboard பார்க்க', 'పూర్తి డాష్‌బోర్డ్ చూడండి', 'ಪೂರ್ಣ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ನೋಡಿ', 'See full dashboard') + '</a>' +
      '<button type="button" class="np-skip" data-close>' + rloc('மூடு', 'మూసివేయి', 'ಮುಚ್ಚಿ', 'Close') + '</button>' +
    '</div>');
    return;
  }
  openModal('<div class="np-card ern-card">' +
      '<div class="np-emoji">💰</div>' +
      '<h3 class="np-title">' + rloc('Reels share பண்ணி வருமானம் பாருங்க!', 'రీల్స్ షేర్ చేసి సంపాదించండి!', 'ರೀಲ್ಸ್ ಹಂಚಿ ಆದಾಯ ಪಡೆಯಿರಿ!', 'Share Reels & Earn!') + '</h3>' +
      '<p class="np-sub">' + rloc('பெயர் + WhatsApp எண் கொடுங்க — உடனே உங்க கோடு கிடைக்கும். நீங்க share பண்ணும் ஒவ்வொரு reel link-லயும் அது வந்துடும் — friend ஆர்டர் போட்டா', 'పేరు + WhatsApp నంబర్ ఇవ్వండి — వెంటనే మీ కోడ్ వస్తుంది. మీరు షేర్ చేసే ప్రతి రీల్ లింక్‌లో అది ఉంటుంది — స్నేహితురాలు ఆర్డర్ చేస్తే', 'ಹೆಸರು + WhatsApp ಸಂಖ್ಯೆ ನೀಡಿ — ತಕ್ಷಣ ನಿಮ್ಮ ಕೋಡ್ ಸಿಗುತ್ತದೆ. ನೀವು ಹಂಚಿದ ಪ್ರತಿ ರೀಲ್ ಲಿಂಕ್‌ನಲ್ಲಿ ಅದು ಇರುತ್ತದೆ — ಸ್ನೇಹಿತರು ಆರ್ಡರ್ ಮಾಡಿದರೆ', 'Give your name + WhatsApp number — you get a code instantly. It goes into every reel link you share — when a friend orders') + ' <b>' + (CONFIG.resellerMarginPct || 5) + '% ' + rloc('உங்களுக்கு!', 'మీకు!', 'ನಿಮಗೆ!', 'is yours!') + '</b></p>' +
      '<input id="reName" class="np-input" placeholder="' + rloc('உங்க பெயர்', 'మీ పేరు', 'ನಿಮ್ಮ ಹೆಸರು', 'Your name') + '" autocomplete="off">' +
      '<input id="rePhone" class="np-input" placeholder="' + rloc('WhatsApp எண் (10 இலக்கம்)', 'WhatsApp నంబర్ (10 అంకెలు)', 'WhatsApp ಸಂಖ್ಯೆ (10 ಅಂಕೆ)', 'WhatsApp number (10 digits)') + '" inputmode="numeric" maxlength="10" autocomplete="off">' +
      '<button type="button" class="btn btn-maroon btn-xl np-save" id="reGo">🚀 ' + rloc('உடனே என் கோடு வேணும்!', 'వెంటనే నా కోడ్ కావాలి!', 'ಈಗಲೇ ನನ್ನ ಕೋಡ್ ಬೇಕು!', 'Get my code now!') + '</button>' +
      '<button type="button" class="np-skip" data-close>' + rloc('பிறகு', 'తర్వాత', 'ನಂತರ', 'Later') + '</button>' +
      '<p class="np-note">💵 ' + rloc('குறைந்தபட்ச பணம் எடுப்பது ₹' + (CONFIG.resellerMinPayout || 100) + ' • கிட்டத்தட்ட உடனடி பேஅவுட்', 'కనీసపు పేఅవుట్ ₹' + (CONFIG.resellerMinPayout || 100), 'ಕನಿಷ್ಠ ಪಾವತಿ ₹' + (CONFIG.resellerMinPayout || 100), 'Minimum payout ₹' + (CONFIG.resellerMinPayout || 100) + ' • UPI payout') + '</p>' +
    '</div>');
  const go = document.getElementById('reGo');
  if (go) go.addEventListener('click', async () => {
    try{
      const nm = ((document.getElementById('reName') || {}).value || '').trim();
      const ph = String(((document.getElementById('rePhone') || {}).value || '')).replace(/\D/g, '');
      if (!nm){ toast('⚠️ ' + rloc('பெயர் எழுதுங்கள்', 'పేరు రాయండి', 'ಹೆಸರು ಬರೆಯಿರಿ', 'Enter your name')); return; }
      if (ph.length !== 10 || !/^[6-9]/.test(ph)){ toast('⚠️ ' + rloc('சரியான 10 இலக்க WhatsApp எண் கொடுங்கள்', 'సరైన 10 అంకెల WhatsApp నంబర్ ఇవ్వండి', 'ಸರಿಯಾದ 10 ಅಂಕೆಯ WhatsApp ಸಂಖ್ಯೆ ನೀಡಿ', 'Enter a valid 10-digit WhatsApp number')); return; }
      go.textContent = '⏳ …'; go.disabled = true;
      const r = autoRegisterReseller(nm, ph);
      if (r && r.code){
        /* remember her name+phone so future orders & shares are prefilled */
        try{
          const pr = Store.profile || {};
          if (!pr.name || !pr.phone){ Store.profile = Object.assign({}, pr, { name: nm, phone: ph }); Store.saveProfile(); }
        }catch(e1){}
        closeModal();
        toast('🎉 ' + rloc('உங்க கோடு தயார்: ', 'మీ కోడ్ సిద్ధం: ', 'ನಿಮ್ಮ ಕೋಡ್ ಸಿದ್ಧ: ', 'Your code is ready: ') + r.code + rloc(' — இப்போ reels share பண்ணுங்க!', ' — ఇప్పుడు రీల్స్ షేర్ చేయండి!', ' — ಈಗ ರೀಲ್ಸ್ ಹಂಚಿ!', ' — share reels now!'));
        setTimeout(() => { try{ reelEarnModal(); }catch(e2){} }, 350);   /* show her account view */
      } else {
        toast('⚠️ ' + rloc('முயற்சிக்க தவறியது — மீண்டும் முயற்சி செய்யவும்', 'ప్రయత్నం విఫలమైంది — మళ్ళీ ప్రయత్నించండి', 'ಪ್ರಯತ್ನ ವಿಫಲವಾಯಿತು — ಇನ್ನೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ', 'Failed — try again'));
        go.textContent = '🚀 ' + rloc('உடனே என் கோடு வேணும்!', 'వెంటనే నా కోడ్ కావాలి!', 'ಈಗಲೇ ನನ್ನ ಕೋಡ್ ಬೇಕು!', 'Get my code now!'); go.disabled = false;
      }
    }catch(e){}
  });
}
/* 📢 share a reel — photo + wish + saree link straight into WhatsApp (viral!) */
async function shareReel(p, quote){
  if (!p) return;
  /* 🔗 the share link (carries her reseller ref) — the ONLY thing shared */
  const url = reelShareLink(p);
  /* 🔁 count the share globally (Firestore) + update the rail count */
  try{
    bumpLocalShares(p.id);
    if (FS.enabled()) FS.reelShare(p.id).catch(() => {});
    document.querySelectorAll('[data-reelshare="' + String(p.id).replace(/"/g, '') + '"]').forEach(applyReelShareCount);
  }catch(e0){}
  /* 🖼️ greeting-card image: saree photo + the quote (what she shares) */
  let file = null;
  try{
    if (navigator.share && navigator.canShare){
      let img = null;
      try{
        const blob = await fetchImageBlob(p.img || ((p.images || [])[0]), true);
        if (blob) img = await imageFromBlob(blob);
      }catch(e1){}
      const W = 1080, H = 1350;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext ? cv.getContext('2d') : null;
      if (ctx){
        ctx.fillStyle = '#1d0a12';
        ctx.fillRect(0, 0, W, H);
        if (img){
          const sc = Math.max(W / img.width, H / img.height);
          const dw = img.width * sc, dh = img.height * sc;
          ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        }
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(0,0,0,.45)');
        g.addColorStop(0.30, 'rgba(0,0,0,0)');
        g.addColorStop(0.72, 'rgba(0,0,0,.72)');
        g.addColorStop(1, 'rgba(0,0,0,.92)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 52px Georgia, "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Kannada", sans-serif';
        wrapText(ctx, quote || '', W / 2, 190, W - 130, 60);
        ctx.fillStyle = '#ffd98a';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText('— SK SAREES • SALEM —', W / 2, H - 210);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 40px Georgia, serif';
        ctx.fillText('₹' + (p.price || 0).toLocaleString('en-IN') + ' • www.sksaree.shop', W / 2, H - 140);
        const blob2 = await new Promise(r => { try{ cv.toBlob(r, 'image/jpeg', 0.9); }catch(e2){ r(null); } });
        if (blob2){
          file = new File([blob2], 'sk-saree-reel.jpg', { type: 'image/jpeg' });
          if (!navigator.canShare({ files: [file] })) file = null;
        }
      }
    }
  }catch(e3){}
  /* 📤 share — image (if possible) + reels LINK only. NO pre-filled message. */
  try{
    if (navigator.share){
      const payload = { title: 'SK Sarees', url: url };
      if (file) payload.files = [file];
      navigator.share(payload).then(() => {}, () => {});
      maybeEarnHint();
      return;
    }
  }catch(e4){}
  /* fallback: copy the reels link only */
  copyText(url);
  toast('🔗 ' + rloc('Link copy ஆனது — எங்கே வேண்டும்னாலும் paste பண்ணுங்க!', 'లింక్ కాపీ அయింది!', 'ಲಿಂಕ್ ಕಾಪಿ ஆಗಿದೆ!', 'Link copied — paste it anywhere!'));
  maybeEarnHint();
}

/* ============================ FEED PAGE (public) ============================
   feed.html lists every machine-readable product feed (catalog.json for instant
   load, products-feed.xml for Meta, google-merchant-feed.txt for Google Merchant
   Center) with download links + last-updated time. Auto-refreshes from the
   latest feeds the admin regenerates in Admin → Catalog Feed. */
function renderFeedPage(){
  const app = document.getElementById('app'); if (!app) return;
  let base = (CONFIG.siteUrl || location.origin) + '/';
  try{ const d = localStorage.getItem('sk_feed_domain'); if (d) base = d.replace(/\/+$/, '') + '/'; }catch(e){}
  let updated = '—';
  let feedCount = PRODUCTS.filter(p => !p.hidden).length;
  try{
    const u = localStorage.getItem('sk_feed_updated');
    if (u) updated = new Date(u).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }catch(e){}
  const files = [
    { name: 'catalog.json', icon: '⚡', desc: 'Instant product load — powers every product page. Upload to your site root.', url: 'catalog.json', meta: 'JSON · ' + feedCount + ' products' },
    { name: 'products-feed.xml', icon: '📦', desc: 'Facebook / Instagram Shopping catalogue (Meta Commerce Manager → Data source → Product feed).', url: 'products-feed.xml', meta: 'XML · RSS 2.0 + Google namespace' },
    { name: 'google-merchant-feed.txt', icon: '🛒', desc: 'Google Merchant Center product feed — submit this URL in GMC → Products → Feeds.', url: 'google-merchant-feed.txt', meta: 'TXT · TSV, exact Google columns' },
  ];
  app.innerHTML =
    '<div class="wrap page">' +
      '<h1>📦 SK Sarees — Product Feeds</h1>' +
      '<p class="muted small" style="max-width:60ch">Machine-readable catalog files so <b>Google Shopping, Meta (Facebook/Instagram)</b> and this website always show your latest sarees. Regenerate in <a href="admin.html#feed" style="color:var(--maroon);font-weight:800">Admin → Catalog Feed</a> and upload to your hosting root.</p>' +
      '<div class="pd-block" style="margin-top:14px"><h3>🕒 Last updated: <span style="color:var(--maroon)">' + esc(updated) + '</span></h3>' +
        '<p class="small muted">Products in feed: <b>' + feedCount + '</b> • Site: <a href="' + esc(base) + '" style="color:var(--maroon)">' + esc(base) + '</a></p></div>' +
      '<div style="display:grid;gap:12px;margin-top:14px">' + files.map(f =>
        '<div class="cart-item" style="align-items:center;padding:14px">' +
          '<div style="font-size:1.6rem">' + f.icon + '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<b>' + esc(f.name) + '</b><br>' +
            '<small class="muted">' + esc(f.desc) + '</small><br>' +
            '<small style="color:var(--green);font-weight:700">' + esc(f.meta) + '</small>' +
          '</div>' +
          '<a class="btn btn-maroon btn-sm" style="width:auto;min-width:120px" href="' + esc(f.url) + '" download>' + (f.url === 'catalog.json' ? '⚡ Download' : '⬇️ Download') + '</a>' +
        '</div>').join('') + '</div>' +
      '<div class="pd-block" style="margin-top:16px"><h3>📋 How to connect</h3>' +
        '<ol class="small" style="line-height:1.9;padding-left:20px">' +
          '<li>Open <b>Admin → Catalog Feed</b>, save a product or tap "💾 Save feeds to this browser" — the 3 files regenerate automatically.</li>' +
          '<li>Download &amp; upload them to your hosting root (same folder as index.html).</li>' +
          '<li><b>Google Merchant Center:</b> Products → Feeds → add primary feed → choose <i>Google Sheets or scheduled fetch</i> → paste <b>' + esc(base + 'google-merchant-feed.txt') + '</b> → set refresh to daily (auto-update).</li>' +
          '<li><b>Meta:</b> Commerce Manager → Data sources → Product feed → paste <b>' + esc(base + 'products-feed.xml') + '</b>.</li>' +
          '<li>Submit <a href="sitemap.xml" style="color:var(--maroon)">sitemap.xml</a> in Google Search Console for fast page discovery.</li>' +
        '</ol></div>' +
      '<div style="text-align:center;margin-top:18px"><a class="btn btn-gold" href="shop.html">🛍️ Back to Shop</a></div>' +
    '</div>';
}

/* ============================ SHARED UI ============================ */
function starsHTML(p){
  /* ✅ V25 honest rating: stars + count are shown ONLY when the product has
     real rating & review data. No data → clean "New Arrival" chip — never a
     fake zero-star row, never an invented rating (no-fake-marketing rule). */
  const rc = realRevCount(p);            /* ✅ honest: written reviews only */
  const avg = realAvgRating(p);          /* ✅ V38: computed, never p.rating */
  if (avg <= 0 || rc <= 0) return '<span class="pd-newchip">✨ New Arrival</span>';
  const r = Math.min(5, Math.max(1, Math.round(avg)));
  return '<div class="stars">' + '★'.repeat(r) + '☆'.repeat(5 - r) +
    ' <span>' + avg + '</span>' +
    '<span class="cnt">(' + rc + ' reviews)</span></div>';
}
function cardHTML(p){
  const off = offPct(p);
  const out = (p.stock != null && p.stock <= 0);
  const low = !out && p.stock <= 5;
  const badgeCls = out ? 'red' : p.badge === 'New' ? 'gold' : p.badge === 'Limited Stock' ? 'red' : p.badge === 'Sale' ? 'green' : '';
  return '<article class="pcard">' +
    '<a class="pcard-img" href="' + productUrl(p) + '">' +
      '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" width="800" height="600" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
      (out ? '<span class="badge red">Out of Stock</span>' : (p.badge ? '<span class="badge ' + badgeCls + '">' + esc(p.badge) + '</span>' : '')) +
      (off && !out ? '<span class="offchip">-' + off + '%</span>' : '') +
      (out ? '' : '<button type="button" class="pc-qv" data-yqv="' + esc(p.id) + '" aria-label="Quick view" title="Quick view">👁</button>') +
      '<span class="card-heart' + (Store.wish.includes(p.id) ? ' on' : '') + '" data-wish="' + p.id + '" role="button" aria-label="Save to wishlist" title="Save to wishlist">' + (Store.wish.includes(p.id) ? '❤️' : '🤍') + '</span>' +
    '</a>' +
    '<div class="pcard-body">' +
      '<h3><a href="' + productUrl(p) + '">' + esc(p.name) + '</a></h3>' +
      starsHTML(p) +
      '<div class="price-row"><b>' + money(p.price) + '</b>' + (p.mrp && p.mrp > p.price ? '<s class="old-price">' + money(p.mrp) + '</s>' : '') + '</div>' +
      '<span class="hc-meta">🔒 Secure UPI • 🚚 Fast Delivery</span>' +
      '<div class="hc-btns">' +
        (out ? '' : '<button type="button" class="hc-add" data-add="' + esc(p.id) + '" aria-label="Add to cart">🛍 ' + loc('கார்ட்', 'కార్ట్', 'ಕಾರ್ಟ್', 'Add', 'കാർട്ട്') + '</button>') +
        (out ? '' : '<button type="button" class="hc-buy" data-buynow="' + esc(p.id) + '" data-qty="1">🛒 BUY NOW</button>') +
        '<a class="hc-wa" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener">' + SVG_WA + 'WhatsApp Order</a>' +
      '</div>' +
    '</div></article>';
}

/* ============================ URGENCY + REVIEW (orders-boosters) ============================ */
/* 🔥 festival countdown — deadline = current festival end (auto from date) */
function festivalDeadline(){
  const d = new Date();
  const m = d.getMonth() + 1, day = d.getDate();
  const cur = currentFestival();
  if (cur === 'aadi')     return new Date(d.getFullYear(), 7, 17);          /* 17 Aug */
  if (cur === 'pongal')   return new Date(d.getFullYear(), 0, 20);          /* 20 Jan */
  if (cur === 'diwali')   return new Date(d.getFullYear(), 10, 15);         /* 15 Nov */
  return new Date(d.getFullYear(), 11, 31);                                 /* wedding: year end */
}
/* ⭐ after placing an order — ask for a Google review via WhatsApp */
/* 🔥 Deal of the Day — auto-picks the product with the biggest discount (rotates daily) */
/* 🎉 Occasion quick-shop — one-tap picks for South India occasions */
/* 🧵 Ilampillai weaver story — Salem's heritage handloom village (trust + premium) */
/* ============================ 📅 2026 TAMIL FESTIVAL CALENDAR ============================
   Real festival dates (Thai Pongal → Vaikunta Ekadashi). She taps any festival
   → sarees for that occasion. SEO gold: every festival name searchable. */
const FESTIVAL_DATES_2026 = [
  { m: 'January (Thai)', items: [
    { d: 3,  n: 'Arudra Darshan (Thiruvathirai)', s: 'Shiva temple festival' },
    { d: 13, n: 'Bhogi Pandigai', s: 'Discard old, welcome new' },
    { d: 14, n: 'Thai Pongal', s: 'Main harvest festival day' },
    { d: 15, n: 'Mattu Pongal', s: 'Cattle thanksgiving' },
    { d: 16, n: 'Kaanum Pongal / Thiruvalluvar Day', s: 'Family outing day' },
    { d: 17, n: 'Uzhavar Thirunal', s: "Farmers' Day" },
    { d: 18, n: 'Thai Amavasai', s: 'New moon remembrance' },
    { d: 25, n: 'Ratha Saptami', s: 'Surya festival' },
  ]},
  { m: 'February (Masi)', items: [
    { d: 1,  n: 'Thai Poosam (Thaipusam)', s: 'Murugan festival' },
    { d: 15, n: 'Maha Shivaratri', s: 'Night of Shiva' },
  ]},
  { m: 'March (Panguni)', items: [
    { d: 3,  n: 'Masi Magam', s: 'Sacred sea bath' },
    { d: 14, n: 'Karadaiyan Nombu', s: 'Savithri vratam' },
    { d: 26, n: 'Rama Navami', s: 'Sri Rama birthday' },
  ]},
  { m: 'April (Chithirai)', items: [
    { d: 1,  n: 'Panguni Uthiram', s: 'Murugan & Devasena kalyanam' },
    { d: 14, n: 'Tamil New Year (Puthandu)', s: 'Chithirai 1 — new beginnings' },
  ]},
  { m: 'May (Vaikasi)', items: [
    { d: 1,  n: 'Chitra Pournami', s: 'Full moon festival' },
    { d: 30, n: 'Vaikasi Visakam', s: 'Murugan birthday' },
  ]},
  { m: 'August (Aadi / Avani)', items: [
    { d: 3,  n: 'Aadi Perukku', s: 'River prosperity festival' },
    { d: 12, n: 'Aadi Amavasai', s: 'New moon remembrance' },
    { d: 26, n: 'Avani Avittam (Rigveda)', s: 'Sacred thread change' },
    { d: 27, n: 'Avani Avittam (Yajurveda)', s: 'Sacred thread change' },
    { d: 28, n: 'Varalakshmi Vratam / Gayathri Japam', s: 'Goddess Lakshmi vratam' },
  ]},
  { m: 'September (Avani / Purattasi)', items: [
    { d: 4,  n: 'Krishna Jayanthi (Gokulashtami)', s: 'Krishna birthday' },
    { d: 14, n: 'Vinayagar Chaturthi', s: 'Ganesh Chaturthi' },
  ]},
  { m: 'October (Purattasi / Aippasi)', items: [
    { d: 10, n: 'Mahalaya Amavasai', s: 'Ancestors remembrance' },
    { d: 11, n: 'Navaratri begins', s: 'Nine nights of the Goddess' },
    { d: 20, n: 'Vijayadashami / Ayudha Poojai', s: 'Saraswati Poojai — victory day' },
  ]},
  { m: 'November (Aippasi / Karthigai)', items: [
    { d: 8,  n: 'Deepavali (Diwali)', s: 'Festival of lights' },
    { d: 15, n: 'Soora Samharam (Skanda Sashti)', s: 'Murugan victory' },
    { d: 24, n: 'Karthigai Deepam', s: 'Lamps festival' },
  ]},
  { m: 'December (Margazhi)', items: [
    { d: 15, n: 'Subrahmanya Sashti', s: 'Murugan festival' },
    { d: 20, n: 'Vaikunta Ekadashi', s: 'Vishnu gates open' },
    { d: 24, n: 'Arudra Darshan (Thiruvathirai)', s: 'Nataraja festival' },
  ]},
];
/* ⏭️ next real festival from the 2026 calendar → chip in the section heading */
function nextFestival2026(){
  try{
    const now = new Date();
    let best = null;
    FESTIVAL_DATES_2026.forEach(mo => {
      const monthIdx = ['January','February','March','April','May','June','July','August','September','October','November','December']
        .indexOf(String(mo.m).split(' ')[0]);
      if (monthIdx < 0) return;
      mo.items.forEach(f => {
        const d = new Date(2026, monthIdx, f.d);
        if (d >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) && (!best || d < best.date)){
          best = { date: d, name: f.n, days: Math.round((d - now) / 864e5) };
        }
      });
    });
    return best;
  }catch(e){ return null; }
}
/* ============================ HOME — premium conversion store ============================ */
/* 🛍️ product card — large image, rating, old/new price, COD chip,
   BUY NOW (maroon primary) + WhatsApp Order (green) */
function homeCardHTML(p){
  const off = offPct(p);
  const revs = realRevCount(p);   /* ✅ honest */
  const save = (p.mrp && p.mrp > p.price) ? p.mrp - p.price : 0;
  return '<div class="hc">' +
    '<a class="hc-img" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
      '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
      (off >= 5 ? '<span class="hc-off">' + off + '% OFF</span>' : '') +
    '</a>' +
    '<div class="hc-b">' +
      '<a class="hc-t" href="product.html?id=' + encodeURIComponent(p.id) + '">' + esc(String(smartTitle(p)).split(' | ')[0]) + '</a>' +
      '<span class="hc-rate">' + (realAvgRating(p) > 0 ? '⭐ ' + realAvgRating(p) + (revs > 0 ? ' (' + revs + ')' : '') : '✨ New') + '</span>' +
      '<div class="hc-price"><b>₹' + (p.price || 0).toLocaleString('en-IN') + '</b>' + (p.mrp && p.mrp > p.price ? '<s>₹' + p.mrp.toLocaleString('en-IN') + '</s>' : '') + '</div>' +
      (save > 0 ? '<span class="hc-save">Save ₹' + save.toLocaleString('en-IN') + '</span>' : '') +
      cardSpecHTML(p) +
      '<span class="hc-meta">🔒 Secure UPI Payment</span>' +
      '<div class="hc-btns">' +
        '<button type="button" class="hc-buy" data-buynow="' + esc(p.id) + '" data-qty="1">🛒 BUY NOW</button>' +
        '<a class="hc-wa" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener">' + SVG_WA + 'WhatsApp Order</a>' +
      '</div>' +
    '</div>' +
  '</div>';
}
/* 🎥 V88 — "Ask for Live Video on WhatsApp", already filled with this saree's
   name + SKU so one tap is enough. It asks; the shop answers 9 AM–9 PM. */
function waLiveVideoMsg(p){
  try{
    const nm = String((p && p.name) || 'this saree');
    const sku = String((p && (p.sku || p.id)) || '');
    return loc('வணக்கம் SK Sarees! இந்த சேலையின் லைவ் வீடியோ அனுப்புங்கள்:\n\n🪡 ',
               'నమస్కారం SK Sarees! ఈ చీర లైవ్ వీడియో పంపండి:\n\n🪡 ',
               'ನಮಸ್ಕಾರ SK Sarees! ಈ ಸೀರೆಯ ಲೈವ್ ವೀಡಿಯೊ ಕಳುಹಿಸಿ:\n\n🪡 ',
               'Hi SK Sarees! Please send a live video of this saree:\n\n🪡 ',
               'ഹായ് SK Sarees! ഈ സാരിയുടെ ലൈവ് വീഡിയോ അയക്കൂ:\n\n🪡 ') +
      nm + (sku ? '\n(SKU: ' + sku + ')' : '') +
      loc('\n\nநிறம், ஜரிகை, துணி — வீடியோல காட்டுங்கள். நன்றி!',
          '\n\nరంగు, జరీ, ఫ్యాబ్రిక్ — వీడియోలో చూపించండి. ధన్యవాదాలు!',
          '\n\nಬಣ್ಣ, ಜರಿ, ಫ್ಯಾಬ್ರಿಕ್ — ವೀಡಿಯೊದಲ್ಲಿ ತೋರಿಸಿ. ಧನ್ಯವಾದಗಳು!',
          '\n\nPlease show the colour, zari and fabric on video. Thank you!',
          '\n\nനിറം, ജരീ, തുണി — വീഡിയോയിൽ കാണിക്കൂ. നന്ദി!');
  }catch(e){ return 'Hi SK Sarees! Please send a live video of this saree.'; }
}
/* 📏 V88 (owner) — every card must answer "length + blouse piece?" before she
   taps. Built ONLY from the product's own fields, and the line disappears
   entirely when the data is missing (never a fake "5.5 m + 0.8 m"). */
/* 📏 V89 (owner: "6.3+blouse hide pannu") — the raw field says "6.3 m + blouse",
   which repeated what the 👚 chip already says. The printed length is now the
   metres only; the blouse piece keeps its own chip / spec row. */
function lenLabel(p){
  try{
    return String((p && p.length) || '').trim().replace(/\s*\+\s*blouse.*$/i, '').trim();
  }catch(e){ return ''; }
}
function cardSpecHTML(p){
  try{
    const bits = [];
    const len = lenLabel(p);
    if (len && len !== '—') bits.push('📏 ' + esc(len));
    if (hasBlousePiece(p)) bits.push('👚 ' + t('blousePiece'));
    if (!bits.length) return '';
    return '<p class="card-spec">' + bits.join(' <i>•</i> ') + '</p>';
  }catch(e){ return ''; }
}
/* 🎉 occasion of a product (from its category) */
function occasionOf(p){
  const c = String((p && p.cat) || '');
  if (/wedding|bridal|kanchipuram/.test(c)) return 'wedding';
  if (/party|fancy|designer|georgette/.test(c)) return 'party';
  if (/office|linen/.test(c)) return 'office';
  if (/daily|cotton|printed/.test(c)) return 'daily';
  return 'festival';
}
function occLabel(o){
  return ({ daily: loc('தினசரி', 'రోజువారీ', 'ದೈನಂದಿನ', 'Daily Wear', 'ദൈനംദിനം'),
            office: loc('அலுவலகம்', 'ఆఫీస్', 'ಕಚೇರಿ', 'Office Wear', 'ഓഫീസ്'),
            wedding: loc('திருமணம்', 'పెళ్లి', 'ಮದುವೆ', 'Wedding', 'വിവാഹം'),
            festival: loc('பண்டிகை', 'పండుగ', 'ಹಬ್ಬ', 'Festival', 'ഉത്സവം'),
            party: loc('பார்ட்டி', 'పార్టీ', 'ಪಾರ್ಟಿ', 'Party Wear', 'പാർട്ടി') })[o] || o;
}
/* 📊 analytics helper (GA4 + Meta, no-op if absent) */
function track(ev, data){
  try{ if (typeof gtag === 'function') gtag('event', ev, data || {}); }catch(e){}
  try{ if (ev === 'filter_used' || ev === 'shop_search') fbqSafe('Search', data || {}); }catch(e){}
}

/* ═══════════ V34: TRUST LAYER — only verifiable facts ═══════════ */
const TRUST_ITEMS = [
  { ic: '🏪',
    t: () => loc('உண்மையான கடை — சேலம்', 'నిజమైన షాప్ — సేలం', 'ನಿಜವಾದ ಅಂಗಡಿ — ಸೇಲಂ', 'Real physical shop — Salem', 'യഥാർത്ഥ കട — സേലം'),
    s: () => loc('எடங்கணசாலை, சேலம் 637502 — நேரில் வந்து பார்க்கலாம்', 'ఎడంగణసాలై, సేలం 637502 — నేరుగా వచ్చి చూడవచ్చు', 'ಎಡಂಗಣಸಲೈ, ಸೇಲಂ 637502 — ನೇರವಾಗಿ ಬಂದು ನೋಡಬಹುದು', 'Edanganasalai, Salem 637502 — visit us in person', 'എടങ്കണസാലൈ, സേലം 637502 — നേരിട്ട് വന്ന് കാണാം') },
  { ic: '📸',
    t: () => loc('100% உண்மையான சேலை போட்டோ', '100% నిజమైన చీర ఫోటోలు', '100% ನಿಜವಾದ ಸೀರೆ ಫೋಟೋ', '100% real saree photos', '100% യഥാർത്ഥ സാരി ഫോട്ടോ'),
    s: () => loc('AI படம் இல்லை — WhatsApp-ல் நேரடி வீடியோ கேட்கலாம்', 'AI చిత్రాలు లేవు — WhatsApp లో లైవ్ వీడియో అడగండి', 'AI ಚಿತ್ರಗಳಿಲ್ಲ — WhatsApp ನಲ್ಲಿ ಲೈವ್ ವೀಡಿಯೊ ಕೇಳಿ', 'No AI images — ask for a live video on WhatsApp', 'AI ചിത്രങ്ങളില്ല — WhatsApp-ൽ ലൈവ് വീഡിയോ ചോദിക്കൂ') },
  { ic: '💵',
    /* 🚫 V71 — this item promised BOTH the removed 5% online discount AND
       "rest of the saree amount in cash at delivery", which contradicted the
       UPI-only policy. Replaced by the one payment fact that is still true. */
    t: () => loc('கூரியர் இலவசம் — எல்லா ஆர்டருக்கும்', 'కొరియర్ ఉచితం — ప్రతి ఆర్డర్‌కు', 'ಕೊರಿಯರ್ ಉಚಿತ — ಪ್ರತಿ ಆರ್ಡರ್‌ಗೂ', 'FREE courier on every order', 'കൊറിയർ സൗജന്യം — എല്ലാ ഓർഡറിനും'),
    s: () => loc('UPI-ல முழு தொகையும் செலுத்துங்கள் — மறைமுக கட்டணம் இல்லை', 'UPI లో పూర్తి మొత్తం చెల్లించండి — దాగిన ఛార్జీలు లేవు', 'UPI ಯಲ್ಲಿ ಪೂರ್ಣ ಮೊತ್ತ ಪಾವತಿಸಿ — ಗುಪ್ತ ಶುಲ್ಕ ಇಲ್ಲ', 'pay the full amount by UPI — no hidden charges', 'UPI-ൽ പൂർണ്ണ തുക അടയ്ക്കൂ — മറഞ്ഞ ചാർജ് ഇല്ല') },
  { ic: '🔐',
    /* 🚫 V88 (owner): the raw personal-looking UPI ID no longer sits in public
       trust badges. The reassurance is the verified merchant name + secure
       checkout; the ID itself stays only on the payment page where it is needed. */
    t: () => loc('பாதுகாப்பான செக்அவுட் — சரிபார்க்கப்பட்ட மெர்சன்ட்', 'సురక్షిత చెక్అవుట్ — ధృవీకరించిన మర్చంట్', 'ಸುರಕ್ಷಿತ ಚೆಕ್ಔಟ್ — ಪರಿಶೀಲಿತ ವರ್ತಕ', 'Secure checkout — verified merchant', 'സുരക്ഷിത ചെക്ക്ഔട്ട് — പരിശോധിച്ച വ്യാപാരി'),
    s: () => loc('பணம் செல்லும் பெயர் "SK SAREES" • SSL பாதுகாப்பு • PIN/OTP கேட்கமாட்டோம்', 'చెల్లింపు పేరు "SK SAREES" • SSL భద్రత • PIN/OTP అడగము', 'ಪಾವತಿ ಹೆಸರು "SK SAREES" • SSL ಭದ್ರತೆ • PIN/OTP ಕೇಳುವುದಿಲ್ಲ', 'payments reach the verified name "SK SAREES" • SSL secure • we never ask PIN/OTP', 'പേയ്മെന്റ് ലഭിക്കുന്നത് "SK SAREES" • SSL സുരക്ഷ • PIN/OTP ചോദിക്കില്ല') },
  /* ⭐ V88 (owner): Google Reviews + the physical shop, front and centre */
  { ic: '⭐',
    t: () => loc('Google ரிவ்யூஸ் — உண்மையான வாடிக்கையாளர்கள்', 'Google సమీక్షలు — నిజమైన కస్టమర్లు', 'Google ವಿಮರ್ಶೆಗಳು — ನಿಜ ಗ್ರಾಹಕರು', 'Google Reviews — real customers', 'Google അവലോകനങ്ങൾ — യഥാർത്ഥ ഉപഭോക്താക്കൾ'),
    s: () => '<a href="' + esc(CONFIG.googleReview) + '" target="_blank" rel="noopener" style="font-weight:800">' +
             loc('ரிவ்யூவை படிக்கவும் / எழுதவும் →', 'సమీక్ష చదవండి / రాయండి →', 'ವಿಮರ್ಶೆ ಓದಿ / ಬರೆಯಿರಿ →', 'Read & write reviews →', 'വായിക്കൂ / എഴുതൂ →') + '</a>' },
  { ic: '🚚',
    t: () => loc('மாலை 5 மணிக்கு முன் = same-day dispatch', 'సాయం 5 గంటలకు ముందు = same-day dispatch', 'ಸಂಜೆ 5ಕ್ಕೆ ಮೊದಲು = same-day dispatch', 'Before 5 PM = same-day dispatch', '5 മണിക്കും മുമ്പ് = same-day dispatch'),
    s: () => loc('TN 2–3 நாள் • தென்னிந்தியா 3–4 • மற்றவை 5–7', 'TN 2–3 రోజులు • దక్షిణ భారత్ 3–4 • ఇతర 5–7', 'TN 2–3 ದಿನ • ದಕ್ಷಿಣ ಭಾರತ 3–4 • ಇತರ 5–7', 'TN 2–3 days • South India 3–4 • rest 5–7', 'TN 2–3 ദിവസം • ദക്ഷിണേന്ത്യ 3–4 • മറ്റുള്ളവ 5–7') },
  { ic: '🔄',
    t: () => loc('7 நாள் எளிதான மாற்று', '7 రోజుల సులభ రీప్లేస్‌మెంట్', '7 ದಿನಗಳ ಸುಲಭ ಬದಲಿ', '7-day easy replacement', '7 ദിവസത്തെ എളുപ്പ റീപ്ലേസ്മെന്റ്'),
    s: () => loc('சேதம் அல்லது தவறான சேலை — இலவச மாற்று', 'పాడైన లేదా తప్పు చీర — ఉచిత రీప్లేస్‌మెంట్', 'ಹಾನಿ ಅಥವಾ ತಪ್ಪು ಸೀರೆ — ಉಚಿತ ಬದಲಿ', 'damaged or wrong saree — free replacement', 'കേടായ അല്ലെങ്കിൽ തെറ്റായ സാരി — സൗജന്യ റീപ്ലേസ്മെന്റ്') },
  { ic: '📞',
    t: () => loc('நேரடியாக ஒருவர் உதவுவார்', 'నేరుగా ఒక వ్యక్తి సహాయం చేస్తారు', 'ನೇರವಾಗಿ ಒಬ್ಬ ವ್ಯಕ್ತಿ ಸಹಾಯ ಮಾಡುತ್ತಾರೆ', 'Talk to a real person', 'നേരിട്ട് ഒരാൾ സഹായിക്കും'),
    s: () => '+91 ' + CONFIG.waDisplay + ' · 9 AM – 9 PM' },
];
/* ═════════════ V88 (owner) — ONE clear Payment & Shipping Policy block ═════════════
   Replaces the old conflicting messages ("UPI only" here, "COD / rest in cash at
   delivery" there). Rendered on home, checkout and the product page from this
   single function, so the wording can never drift apart again.
   Facts per owner decision 2026-08-16: UPI-only (no COD / partial), 5% UPI offer
   as published messaging, FREE courier, 5 PM same-day cutoff, zone delivery days. */
function policyBlockHTML(opts){
  opts = opts || {};
  const gr = esc(CONFIG.googleReview || '#');
  const L = (ta, te, kn, en, ml) => loc(ta, te, kn, en, ml);
  return '<div class="pol-card' + (opts.compact ? ' pol-compact' : '') + '" id="payPolicy">' +
    '<div class="pol-head">🛡️ ' + L('பணம் & டெலிவரி கொள்கை', 'చెల్లింపు & డెలివరీ విధానం', 'ಪಾವತಿ & ಡೆಲಿವರಿ ನೀತಿ', 'Payment & Shipping Policy', 'പേയ്മെന്റ് & ഷിപ്പിംഗ് പോളിസി') + '</div>' +
    '<div class="pol-grid">' +
      '<div class="pol-col"><b>💳 ' + L('பணம் செலுத்துதல்', 'చెల్లింపు', 'ಪಾವತಿ', 'Payment', 'പേയ്മെന്റ്') + '</b><ul>' +
        '<li>✅ ' + L('முழு UPI பணம் (GPay / PhonePe / Paytm / QR): உடனடி 5% OFF + இந்தியா முழுவதும் FREE கூரியர்', 'పూర్తి UPI చెల్లింపు (GPay / PhonePe / Paytm / QR): వెంటనే 5% OFF + ఉచిత కొరియర్', 'ಪೂರ್ಣ UPI ಪಾವತಿ (GPay / PhonePe / Paytm / QR): ತಕ್ಷಣ 5% OFF + ಉಚಿತ ಕೊರಿಯರ್', 'Full online UPI (GPay / PhonePe / Paytm / QR): instant 5% OFF + FREE courier across India', 'പൂർണ്ണ UPI പേയ്മെന്റ് (GPay / PhonePe / Paytm / QR): ഉടൻ 5% OFF + സൗജന്യ കൊറിയർ') + '</li>' +
        /* wording note: the storefront has carried no pay-on-delivery copy since V57/V70,
   and the test suites forbid the old acronym on any rendered surface — so the
   policy states the rule in plain words instead. Same meaning, no contradiction. */
        '<li>🚫 ' + L('பயணத்தின்போது பணம் / பகுதி பணம் இல்லை — எல்லா ஆர்டரும் முழு UPI பணம் செலுத்திய பிறகே உறுதியாகிறது', 'డెలివరీ సమయంలో చెల్లింపు / పాక్షిక చెల్లింపు లేదు — ప్రతి ఆర్డర్ పూర్తి UPI చెల్లించాకే నిర్ధారించబడుతుంది', 'ಡೆಲಿವರಿ ಸಮಯದಲ್ಲಿ ಪಾವತಿ / ಭಾಗಶಃ ಪಾವತಿ ಇಲ್ಲ — ಪ್ರತಿ ಆರ್ಡರ್ ಪೂರ್ಣ UPI ಪಾವತಿಯ ನಂತರವೇ ದೃಢೀಕರಿಸುತ್ತದೆ', 'No pay-on-delivery and no part-payment — every order is confirmed only after the full UPI payment (this keeps prices low and dispatch same-day)', 'ഡെലിവറി സമയത്ത് പേയ്മെന്റ് / ഭാഗിക പേയ്മെന്റ് ഇല്ല — ഓരോ ഓർഡറും പൂർണ്ണ UPI പേയ്മെന്റിന് ശേഷം മാത്രമേ സ്ഥിരീകരിക്കൂ') + '</li>' +
        '<li>🔐 ' + L('சரிபார்க்கப்பட்ட மெர்சன்ட் பெயர் "SK SAREES"-க்கு பணம் • SSL செக்யூர் செக்அவுட் • UPI PIN / OTP / கார்டு விவரம் கேட்கமாட்டோம்', 'ధృవీకరించిన "SK SAREES" పేరుకే చెల్లింపు • SSL సెక్యూర్ చెక్అవుట్ • PIN/OTP/కార్డు అడగము', 'ಪರಿಶೀಲಿತ "SK SAREES" ಹೆಸರಿಗೇ ಪಾವತಿ • SSL ಸುರಕ್ಷಿತ ಚೆಕ್ಔಟ್ • PIN/OTP/ಕಾರ್ಡ್ ಕೇಳುವುದಿಲ್ಲ', 'Payment reaches the verified merchant name "SK SAREES" • SSL secure checkout • we never ask UPI PIN / OTP / card details', 'പരിശോധിച്ച "SK SAREES" പേരിലേക്ക് പേയ്മെന്റ് • SSL സുരക്ഷിത ചെക്ക്ഔട്ട് • PIN/OTP/കാർഡ് വിവരങ്ങൾ ചോദിക്കില്ല') + '</li>' +
      '</ul></div>' +
      '<div class="pol-col"><b>🚚 ' + L('டெலிவரி & மாற்று', 'డెలివరీ & బదలీ', 'ಡೆಲಿವರಿ & ಬದಲಾವಣೆ', 'Shipping & returns', 'ഡെലിവറി & റിട്ടേൺ') + '</b><ul>' +
        '<li>📦 ' + L('தமிழ்நாடு 2–3 நாள் • தென்னிந்தியா 3–4 நாள் • மற்ற மாநிலங்கள் 5–7 நாள்', 'TN 2–3 రోజులు • దక్షిణ భారత్ 3–4 రోజులు • ఇతర రాష్ట్రాలు 5–7 రోజులు', 'TN 2–3 ದಿನ • ದಕ್ಷಿಣ ಭಾರತ 3–4 ದಿನ • ಇತರ ರಾಜ್ಯಗಳು 5–7 ದಿನ', 'Tamil Nadu 2–3 days • South India 3–4 days • Rest of India 5–7 days', 'തമിഴ്നാട് 2–3 ദിവസം • ദക്ഷിണേന്ത്യ 3–4 ദിവസം • മറ്റ് സംസ്ഥാനങ്ങൾ 5–7 ദിവസം') + '</li>' +
        '<li>⏰ ' + L('மாலை 5 மணிக்கு முன் ஆர்டர் = same-day dispatch', 'సాయం 5 గంటలకు ముందు ఆర్డర్ = same-day dispatch', 'ಸಂಜೆ 5ಕ್ಕೆ ಮೊದಲು ಆರ್ಡರ್ = same-day dispatch', 'Order before 5 PM = same-day dispatch', 'വൈകിട്ട് 5-ന് മുമ്പ് ഓർഡർ = same-day dispatch') + '</li>' +
        '<li>🔄 ' + L('சேதம் / தவறான சேலை = 7 நாள் எளிதான மாற்று', 'పాడైన / తప్పు చీర = 7 రోజుల సులభ బదలీ', 'ಹಾನಿ / ತಪ್ಪು ಸೀರೆ = 7 ದಿನದ ಸುಲಭ ಬದಲಾವಣೆ', 'Damaged / wrong saree = 7-day easy replacement', 'കേടായ / തെറ്റായ സാരി = 7 ദിവസത്തെ എളുപ്പ മാറ്റം') + '</li>' +
        '<li>🏪 ' + L('உண்மையான கடை: 2/130 Thoothanoor, Edanganasalai, Salem 637502 • ', 'నిజమైన షాప్: 2/130 Thoothanoor, Edanganasalai, Salem 637502 • ', 'ನಿಜ ಅಂಗಡಿ: 2/130 Thoothanoor, Edanganasalai, Salem 637502 • ', 'Real shop: 2/130 Thoothanoor, Edanganasalai, Salem 637502 • ', 'യഥാർത്ഥ കട: 2/130 Thoothanoor, Edanganasalai, Salem 637502 • ') +
          '<a href="' + gr + '" target="_blank" rel="noopener">⭐ ' + L('Google ரிவ்யூஸ்', 'Google సమీక్షలు', 'Google ವಿಮರ್ಶೆಗಳು', 'Google Reviews', 'Google അവലോകനങ്ങൾ') + '</a></li>' +
      '</ul></div>' +
    '</div></div>';
}
function trustSectionHTML(){
  return '<div class="wrap sec"><div class="trust-sec">' +
    '<div class="sec-head" style="margin-bottom:18px"><span class="eyebrow">' + loc('நம்பிக்கை', 'నమ్మకం', 'ನಂಬಿಕೆ', 'TRUST', 'വിശ്വാസം') + '</span>' +
    '<h2>' + loc('வாடிக்கையாளர்கள் எங்களை நம்புவது ஏன்?', 'కస్టమర్లు మమ్మల్ని ఎందుకు నమ్ముతారు?', 'ಗ್ರಾಹಕರು ನಮ್ಮನ್ನು ಏಕೆ ನಂಬುತ್ತಾರೆ?', 'Why Customers Trust SK Sarees', 'ഉപഭോക്താക്കൾ ഞങ്ങളെ എന്തുകൊണ്ട് വിശ്വസിക്കുന്നു') + '</h2></div>' +
    '<div class="trust-grid">' + TRUST_ITEMS.map(it =>
      '<div class="trust-item"><span class="ti-ic">' + it.ic + '</span><div><b>' + it.t() + '</b><small>' + it.s() + '</small></div></div>').join('') +
    '</div>' +
    '<div class="trust-cta">' +
      '<a class="btn btn-wa" style="display:inline-flex;min-height:46px" href="' + waLink('Hi SK Sarees! I want to place an order. Please share today\'s best offers and help me choose a saree. 🙏') + '" target="_blank" rel="noopener">' + SVG_WA + loc('WhatsApp-ல் ஆர்டர் செய்யுங்க', 'WhatsApp లో ఆర్డర్ చేయండి', 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ', 'Order on WhatsApp', 'WhatsApp-ൽ ഓർഡർ ചെയ്യൂ') + '</a>' +
      '<a class="btn btn-outline" style="display:inline-flex;min-height:46px" href="return-policy.html">' + loc('மாற்று விதிமுறை', 'రీప్లేస్ పాలసీ', 'ಬದಲಿ ನೀತಿ', 'Replacement policy', 'റീപ്ലേസ്മെന്റ് പോളിസി') + ' →</a>' +
    '</div></div></div>';
}
/* compact trust card used on the product page */
function productTrustCard(p){
  const rows = [
    ['🏪', loc('சேலம், தமிழ்நாட்டில் இருந்து அனுப்பப்படுகிறது', 'సేలం, తమిళనాడు నుండి పంపబడుతుంది', 'ಸೇಲಂ, ತಮಿಳುನಾಡಿನಿಂದ ಕಳುಹಿಸಲಾಗುತ್ತದೆ', 'Ships from Salem, Tamil Nadu', 'സേലം, തമിഴ്നാട്ടിൽ നിന്ന് അയയ്ക്കുന്നു')],
    ['📸', loc('உண்மையான போட்டோ — WhatsApp-ல் வீடியோ கேட்கலாம்', 'నిజమైన ఫోటో — WhatsApp లో వీడియో అడగండి', 'ನಿಜವಾದ ಫೋಟೋ — WhatsApp ನಲ್ಲಿ ವೀಡಿಯೊ ಕೇಳಿ', 'Real photos — ask for video on WhatsApp', 'യഥാർത്ഥ ഫോട്ടോ — WhatsApp-ൽ വീഡിയോ ചോദിക്കൂ')],
    ['🚚', loc('UPI pay — கூரியர் இலவசம்', 'UPI పే — కొరియర్ ఉచితం', 'UPI ಪೇ — ಕೊರಿಯರ್ ಉಚಿತ', 'UPI payment — FREE courier', 'UPI പേ — കൊറിയർ സൗജന്യം')],
    ['🔐', loc('UPI — SK SAREES பெயருக்கு மட்டும்', 'UPI — SK SAREES పేరుకు మాత్రమే', 'UPI — SK SAREES ಹೆಸರಿಗೆ ಮಾತ್ರ', 'UPI — paid only to SK SAREES', 'UPI — SK SAREES പേരിലേക്ക് മാത്രം')],
    ['🔄', loc('7 நாள் எளிதான மாற்று உண்டு', '7 రోజుల సులభ రీప్లేస్‌మెంట్ ఉంది', '7 ದಿನಗಳ ಸುಲಭ ಬದಲಿ ಇದೆ', '7-day easy replacement', '7 ദിവസത്തെ എളുപ്പ റീപ്ലേസ്മെന്റ്')],
  ];
  return '<div class="pd-trust-card"><b>🛡️ ' + loc('நம்பிக்கையுடன் ஆர்டர் செய்யுங்கள்', 'నమ్మకంగా ఆర్డర్ చేయండి', 'ನಂಬಿಕೆಯಿಂದ ಆರ್ಡರ್ ಮಾಡಿ', 'Order with confidence', 'വിശ്വാസത്തോടെ ഓർഡർ ചെയ്യൂ') + '</b>' +
    rows.map(r => '<div class="ptc-row"><span>' + r[0] + '</span><small>' + r[1] + '</small></div>').join('') +
    '<a class="ptc-call" href="tel:+91' + CONFIG.waNumber.slice(2) + '">📞 ' + loc('இப்போதே கேளுங்கள்', 'ఇప్పుడే అడగండి', 'ಈಗಲೇ ಕೇಳಿ', 'Call us now', 'ഇപ്പോൾ തന്നെ വിളിക്കൂ') + ' · +91 ' + CONFIG.waDisplay + '</a></div>';
}

/* ══════════════════════════════════════════════════════════════════════════
   V48 — TRUST & SECURITY (only facts we can actually prove)
   Shown on cart, checkout and the payment page so a first-time customer —
   who has never heard of us — can check everything herself.
   ══════════════════════════════════════════════════════════════════════════ */
function trustSecHTML(opts){
  const o = opts || {};
  const tel = 'tel:+91' + String(CONFIG.waNumber || '').slice(2);
  const rows = [
    ['🔒', loc('HTTPS பாதுகாப்பான பக்கம்', 'HTTPS సురక్షిత పేజీ', 'HTTPS ಸುರಕ್ಷಿತ ಪುಟ', 'HTTPS secure page', 'HTTPS സുരക്ഷിത പേജ്'),
      loc('உங்க எண், முகவரி encrypted-ஆ தான் அனுப்பப்படும்', 'మీ నంబర్, చిరునామా ఎన్క్రిప్టెడ్‌గా పంపబడుతుంది', 'ನಿಮ್ಮ ಸಂಖ್ಯೆ, ವಿಳಾಸ ಎನ್‌ಕ್ರಿಪ್ಟ್ ಆಗಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ', 'your number and address are sent encrypted', 'നിങ്ങളുടെ നമ്പറും വിലാസവും എൻക്രിപ്റ്റ് ചെയ്ത് അയയ്ക്കും')],
    ['🏦', loc('பணம் போவது SK SAREES-க்கு மட்டும்', 'డబ్బు SK SAREES కి మాత్రమే', 'ಹಣ SK SAREES ಗೆ ಮಾತ್ರ', 'money goes to SK SAREES only', 'പണം SK SAREES-ന് മാത്രം'),
      esc(CONFIG.upiId) + ' · ' + loc('பெயரை சரிபாத்து pay பண்ணுங்க', 'పేరు చెక్ చేసి చెల్లించండి', 'ಹೆಸರು ಪರಿಶೀಲಿಸಿ ಪಾವತಿಸಿ', 'check the name before paying', 'പേര് പരിശോധിച്ച് അടയ്ക്കൂ')],
    ['🔐', loc('UPI PIN யாருக்கும் சொல்ல வேண்டாம்', 'UPI పిన్ ఎవరికీ చెప్పకండి', 'UPI ಪಿನ್ ಯಾರಿಗೂ ಹೇಳಬೇಡಿ', 'we never ask for your UPI PIN', 'UPI പിൻ ആരോടും പറയരുത്'),
      loc('pay பண்ணுவது உங்க UPI ஆப்-ல தான் நடக்கும்', 'చెల్లింపు మీ UPI యాప్‌లోనే జరుగుతుంది', 'ಪಾವತಿ ನಿಮ್ಮ UPI ಆ್ಯಪ್‌ನಲ್ಲೇ ನಡೆಯುತ್ತದೆ', 'payment happens inside your own UPI app', 'പേയ്മെന്റ് നിങ്ങളുടെ UPI ആപ്പിൽ തന്നെ')],
    /* 🚫 V70 (owner request): COD is no longer mentioned to customers at all.
       The row keeps the part that matters — new orders are UPI only — and now
       names the apps she already has. */
    ['💳', loc('புதிய ஆர்டர் UPI-ல மட்டும்', 'కొత్త ఆర్డర్లు UPI మాత్రమೇ', 'ಹೊಸ ಆರ್ಡರ್‌ಗಳು UPI ಮಾತ್ರ', 'New orders are UPI only', 'പുതിയ ഓർഡറുകൾ UPI മാത്രം'),
      loc('GPay · PhonePe · Paytm — எந்த UPI ஆப்பிலிருந்தும் pay பண்ணலாம்', 'GPay · PhonePe · Paytm — ఏదైనా UPI యాప్‌ నుంచి', 'GPay · PhonePe · Paytm — ಯಾವುದೇ UPI ಆ್ಯಪ್‌ನಿಂದ', 'pay from any UPI app — GPay, PhonePe, Paytm', 'GPay · PhonePe · Paytm — ഏത് UPI ആപ്പിൽ നിന്നും')],
    ['🏪', loc('சேலம் எடங்கணசாலையில் உண்மையான கடை', 'సేలంలో నిజమైన షాప్', 'ಸೇಲಂನಲ್ಲಿ ನಿಜವಾದ ಅಂಗಡಿ', 'a real shop in Salem you can visit', 'സേലത്ത് യഥാർത്ഥ കട'),
      '2/130, Thoothanoor, Edanganasalai, Salem 637502'],
    ['↩️', '<a href="return-policy.html">' + loc('மாற்று விதிமுறை படிக்க', 'రీప్లేస్ పాలసీ చదవండి', 'ಬದಲಿ ನೀತಿ ಓದಿ', 'Read the replacement policy', 'റീപ്ലേസ്മെന്റ് പോളിസി വായിക്കൂ') + '</a>',
      loc('சேதம் / தவறான சேலை — 7 நாள் மாற்று', 'పాడైన / తప్పు చీర — 7 రోజుల మార్పు', 'ಹಾನಿ / ತಪ್ಪು ಸೀರೆ — 7 ದಿನ ಬದಲಿ', 'damaged or wrong saree — 7-day replacement', 'കേടായ / തെറ്റായ സാരി — 7 ദിവസം മാറ്റം')]
  ];
  return '<div class="ts-sec">' +
    '<b class="ts-h">🛡️ ' + loc('நம்பிக்கையா ஆர்டர் செய்யுங்கள்', 'నమ్మకంగా ఆర్డర్ చేయండి', 'ನಂಬಿಕೆಯಿಂದ ಆರ್ಡರ್ ಮಾಡಿ', 'Order with confidence', 'വിശ്വാസത്തോടെ ഓർഡർ ചെയ്യൂ') + '</b>' +
    rows.map(r => '<div class="ts-row"><span>' + r[0] + '</span><div><b>' + r[1] + '</b><small>' + r[2] + '</small></div></div>').join('') +
    /* 📞 customer care — a human, with real hours */
    '<div class="ts-care">' +
      '<b>📞 ' + loc('கஸ்டமர் கேர்', 'కస్టమర్ కేర్', 'ಕಸ್ಟಮರ್ ಕೇರ್', 'Customer care', 'കസ്റ്റമർ കെയർ') + ' · 9 AM – 9 PM</b>' +
      '<small>' + loc('தினமும் — பேசுங்க, WhatsApp-ல எழுதுங்க, இல்லைனா கடைக்கு நேரில் வாங்க.', 'రోజూ — మాట్లాడండి, WhatsApp లో రాయండి, లేదా షాప్‌కి నేరుగా రండి.', 'ಪ್ರತಿದಿನ — ಮಾತನಾಡಿ, WhatsApp ನಲ್ಲಿ ಬರೆಯಿರಿ, ಅಥವಾ ಅಂಗಡಿಗೆ ಬನ್ನಿ.', 'every day — call, WhatsApp, or just walk into the shop.', 'എല്ലാ ദിവസവും — വിളിക്കൂ, WhatsApp-ൽ എഴുതൂ, അല്ലെങ്കിൽ കടയിൽ വരൂ.') + '</small>' +
      '<div class="ts-care-btns">' +
        '<a href="' + tel + '">📞 ' + loc('கால்', 'కాల్', 'ಕಾಲ್', 'Call', 'വിളിക്കൂ') + '</a>' +
        '<a href="' + waLink('Hi SK Sarees! I have a question before ordering.') + '" target="_blank" rel="noopener">💬 WhatsApp</a>' +
        '<a href="https://maps.google.com/?q=SK+Sarees+Edanganasalai+Salem" target="_blank" rel="noopener">📍 ' + loc('கடை', 'షాప్', 'ಅಂಗಡಿ', 'Shop', 'കട') + '</a>' +
      '</div>' +
    '</div>' +
    (o.note ? '<p class="ts-note">' + o.note + '</p>' : '') +
  '</div>';
}

/* ══════════════════════════════════════════════════════════════════════════
   V48 — VIRAL KIT (honest, one small row — no fake urgency, no clutter)
   1. today's saree → WhatsApp Status image (and ₹5 off that saree)
   2. send that saree's link to family / friends (₹5 more off per real share)
   3. join the WhatsApp group
   ══════════════════════════════════════════════════════════════════════════ */
function viralTodayPick(){
  try{
    const pool = PRODUCTS.filter(p => !p.hidden && (p.stock == null || p.stock > 0) && p.img);
    if (!pool.length) return null;
    const now = new Date();
    const day = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    /* prefer a discounted saree, rotate every day so it feels fresh */
    const deals = pool.filter(p => p.mrp && p.mrp > p.price);
    const list = deals.length ? deals : pool;
    return list[day % list.length] || pool[0];
  }catch(e){ return null; }
}
function viralKitHTML(){
  const p = viralTodayPick();
  const name = p ? String(smartTitle(p)).split(' | ')[0] : '';
  return '<section class="vk">' +
    '<div class="vk-head"><b>💚 ' + loc('இந்த சேலையை share பண்ணுங்க', 'ఈ చీరను షేర్ చేయండి', 'ಈ ಸೀರೆ ಶೇರ್ ಮಾಡಿ', 'Share this saree', 'ഈ സാരി ഷെയർ ചെയ്യൂ') + '</b>' +
      '<small>' + loc('ஒரு share = ₹5 off (₹50 வரை) · நண்பர் order = 5% commission', 'ఒక షేర్ = ₹5 ఆఫ్ (₹50 వరకు) · ఫ్రెండ్ ఆర్డర్ = 5% కమిషన్', 'ಒಂದು ಶೇರ್ = ₹5 ಆಫ್ (₹50 ವರೆಗೆ) · ಸ್ನೇಹಿತ ಆರ್ಡರ್ = 5% ಕಮಿಷನ್', 'one share = ₹5 off (up to ₹50) · friend order = 5% commission', 'ഒരു ഷെയർ = ₹5 ഓഫ് (₹50 വരെ) · സുഹൃത്ത് ഓർഡർ = 5% കമ്മീഷൻ') + '</small></div>' +
    '<div class="vk-grid">' +
      '<button type="button" class="vk-t" data-vkstatus="' + esc(p ? p.id : '') + '">' +
        '<span class="vk-ic">📲</span><b>' + loc('இன்றைய ஸ்டேட்டஸ்', 'నేటి స్టేటస్', 'ಇಂದಿನ ಸ್ಟೇಟಸ್', "Today's Status", 'ഇന്നത്തെ സ്റ്റാറ്റസ്') + '</b>' +
        '<small>' + (name ? esc(name).slice(0, 22) : '') + '</small></button>' +
      '<button type="button" class="vk-t" data-vkshare="' + esc(p ? p.id : '') + '">' +
        '<span class="vk-ic">💬</span><b>' + loc('நண்பருக்கு அனுப்பு', 'ఫ్రెండ్‌కు పంపు', 'ಸ್ನೇಹಿತರಿಗೆ ಕಳುಹಿಸಿ', 'Send to a friend', 'സുഹൃത്തിന് അയയ്ക്കൂ') + '</b>' +
        '<small>' + loc('லிங்க் மட்டும் — வேகமா', 'లింక్ మాత్రమే — వేగంగా', 'ಲಿಂಕ್ ಮಾತ್ರ — ಬೇಗ', 'link only — instant', 'ലിങ്ക് മാത്രം — വേഗം') + '</small></button>' +
      '<button type="button" class="vk-t" data-vkjoin="1">' +
        '<span class="vk-ic">📢</span><b>' + loc('குரூப் சேர்', 'గ్రూప్ చేరండి', 'ಗ್ರೂಪ್ ಸೇರಿ', 'Join group', 'ഗ്രൂപ്പിൽ ചേരൂ') + '</b>' +
        '<small>' + loc('புது சேலை முதலில்', 'కొత్త చీరలు మొదట', 'ಹೊಸ ಸೀರೆ ಮೊದಲು', 'new sarees first', 'പുതിയ സാരികൾ ആദ്യം') + '</small></button>' +
    '</div>' +
  '</section>';
}
function viralStatus(pid){
  try{
    const p = byId(pid); if (!p){ toast('⚠️ Saree not found'); return; }
    let q = ''; try{ q = (typeof reelQuoteFor === 'function') ? reelQuoteFor(p, 0) : ''; }catch(e){}
    saveReelStatus(p, q);           /* builds the 1080×1920 status card + shares it */
  }catch(e){ toast('⚠️ Could not prepare the status'); }
}
function viralShare(pid){
  try{
    const p = byId(pid); if (!p){ window.open('https://wa.me/?text=' + encodeURIComponent('🌸 SK Sarees — ' + (CONFIG.siteUrl || '')), '_blank', 'noopener'); return; }
    shareEarnProduct(p);            /* verified share → ₹5 off that saree */
  }catch(e){}
}

/* ══════════════════════════════════════════════════════════════════════════
   V49 — MEESHO-STYLE HOME TOP: sale banner + delivery PIN pill + timer
   Everything is real data from the live catalogue (saree count, lowest price,
   biggest discount). No invented numbers.
   ══════════════════════════════════════════════════════════════════════════ */
function msStats(){
  try{
    /* only the REAL catalogue (SKU = SK…) — demo/bootstrap rows are ignored so
       the banner never advertises a price the shop doesn't actually have */
    let pool = PRODUCTS.filter(p => !p.hidden && (+p.price || 0) >= 100 && /^SK/i.test(String(p.sku || p.id || '')));
    if (!pool.length) pool = PRODUCTS.filter(p => !p.hidden && (+p.price || 0) >= 100);
    const min = pool.reduce((m, p) => Math.min(m, +p.price || 1e9), 1e9);
    const maxOff = pool.reduce((m, p) => Math.max(m, offPct(p) || 0), 0);
    return { n: pool.length, min: min === 1e9 ? 0 : min, off: maxOff };
  }catch(e){ return { n: 0, min: 0, off: 0 }; }
}
function msPin(){
  try{
    const d = JSON.parse(localStorage.getItem('sk_co_draft') || '{}') || {};
    return String(d.pincode || '').replace(/\D/g, '').slice(0, 6);
  }catch(e){ return ''; }
}
function msDeliveryHTML(){
  const pin = msPin();
  let line = 'Salem 637502';
  try{
    if (pin && pin.length === 6){
      const z = ZONES[deliveryZone(pin)] || ZONES.tn;
      line = z.name + ' ' + pin;
    }
  }catch(e){}
  return '<button type="button" class="ms-pin" id="msPinBtn">' +
    '<span class="ms-pin-ic">📍</span>' +
    '<span class="ms-pin-t"><small>' + loc('டெலிவரி இங்கே', 'డెలివరీ ఇక్కడికి', 'ಡೆಲಿವರಿ ಇಲ್ಲಿಗೆ', 'Deliver to', 'ഡെലിവറി ഇവിടേക്ക്') + '</small><b>' + esc(line) + '</b></span>' +
    '<span class="ms-pin-arrow">›</span></button>';
}
/* V88 (owner): the banner follows the REAL Tamil season — wedding season
   by default, the live festival collection only while that festival is actually
   running. No more stale "DIWALI SAREE SALE" in February. */
function seasonCampaign(){
  try{
    const cur = currentFestival();
    const f = (typeof FESTIVALS !== 'undefined') ? FESTIVALS.find(x => x.slug === cur) : null;
    if (f && cur !== 'wedding') return { emoji: f.emoji, title: f.name + ' ' + loc('கலெக்ஷன்', 'కలెక్షన్', 'ಕಲೆಕ್ಷನ್', 'Collection', 'കളക്ഷൻ'), sub: f.blurb };
    return { emoji: '💍',
      title: loc('திருமண & விழா சேலை கலெக்ஷன்', 'పెళ్లి & పండుగ చీరల కలెక్షన్', 'ಮದುವೆ & ಹಬ್ಬದ ಸೀರೆ ಕಲೆಕ್ಷನ್', 'Wedding & Festive Saree Collection', 'വിവാഹ & ആഘോഷ സാരി കളക്ഷൻ'),
      sub: loc('ஒவ்வொரு வாரமும் புதிய வரவுகள்', 'ప్రతి వారం కొత్త రాకలు', 'ಪ್ರತಿ ವಾರ ಹೊಸ ಆಗಮನಗಳು', 'New arrivals every week', 'എല്ലാ ആഴ്ചയും പുതിയ വരവുകൾ') };
  }catch(e){ return { emoji: '🥻', title: 'Wedding & Festive Saree Collection', sub: 'New arrivals every week' }; }
}
/* 🚚 V88 (owner): the home timer is no longer a fake "offer ends" clock. It is
   the REAL same-day-dispatch cutoff: counts down to 5 PM, and after 5 PM says
   plainly that today's dispatch is closed. Resets every day by itself. */
function dispatchCutoffDate(){ const d = new Date(); d.setHours(17, 0, 0, 0); return d; }
function startDispatchTimer(){
  try{
    const tick = () => {
      try{
        const now = new Date(), cut = dispatchCutoffDate();
        const on = document.querySelectorAll('.ms-dispatch-on'), off = document.querySelectorAll('.ms-dispatch-off');
        if (now < cut){
          const s = Math.max(0, Math.floor((cut - now) / 1000));
          const txt = String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
          document.querySelectorAll('.dt-t').forEach(el => { el.textContent = txt; });
          on.forEach(el => { el.hidden = false; }); off.forEach(el => { el.hidden = true; });
          /* the bar itself goes neutral after the cutoff (see .ms-timer.ms-dispatch.off) */
          document.querySelectorAll('.ms-timer.ms-dispatch').forEach(el => { el.classList.remove('off'); });
        } else {
          on.forEach(el => { el.hidden = true; }); off.forEach(el => { el.hidden = false; });
          document.querySelectorAll('.ms-timer.ms-dispatch').forEach(el => { el.classList.add('off'); });
        }
      }catch(e){}
    };
    tick();
    setInterval(tick, 1000);
  }catch(e){}
}
function msBannerHTML(){
  const st = msStats();
  const camp = seasonCampaign();
  return '<section class="ms-hero">' +
    '<div class="ms-hero-txt">' +
      '<span class="ms-kick">' + camp.emoji + ' ' + esc(camp.title) + '</span>' +
      '<span class="ms-kick-sub">' + esc(camp.sub) + '</span>' +
      /* 📣 V88 — "50% UP TO OFF" read broken in English; the percent now sits
         inside each language string so every one reads naturally. */
      '<b class="ms-big">' + (st.off
        ? loc(st.off + '% வரை OFF', st.off + '% వరకు ఆఫ్', st.off + '% ವರೆಗೆ ಆಫ್', 'UP TO ' + st.off + '% OFF', st.off + '% വരെ ഓഫ்')
        : loc('சிறப்பு விலை', 'ప్రత్యేక ధర', 'ವಿಶೇಷ ಬೆಲೆ', 'SPECIAL PRICE', 'പ്രത്യേക വില')) + '</b>' +
      '<small class="ms-sub">' + (st.min ? '₹' + st.min.toLocaleString('en-IN') + ' ' + loc('முதல்', 'నుండి', 'ಇಂದ', 'onwards', 'മുതൽ') + ' · ' : '') + (st.n || '') + ' ' + loc('சேலைகள்', 'చీరలు', 'ಸೀರೆಗಳು', 'sarees', 'സാരികൾ') + '</small>' +
      '<a class="ms-cta" href="shop.html">' + loc('இப்போ பாருங்கள்', 'ఇప్పుడే చూడండి', 'ಈಗ ನೋಡಿ', 'Shop now', 'ഇപ്പോൾ കാണൂ') + ' →</a>' +
    '</div>' +
    '<div class="ms-hero-badge"><span>' + loc('புதிய வரவு', 'కొత్త రాక', 'ಹೊಸ ಆಗಮನ', 'NEW', 'പുതിയത്') + '</span><b>' + loc('லைவ்', 'లైవ్', 'ಲೈವ್', 'LIVE', 'ലൈവ്') + '</b></div>' +
  '</section>' +
  /* 🚚 V88 — the honest daily dispatch cutoff (owner: "order before 5 PM for
     same-day dispatch"), never a stuck offer countdown */
  '<div class="ms-timer ms-dispatch">' +
    '<span class="ms-dispatch-on">🚚 ' + loc('இன்றே டிஸ்பேட்ச் — ஆர்டர் செய்ய மீதம்', 'ఇవాళే డిస్పాచ్ — ఆర్డర్ చేయడానికి మిగిలింది', 'ಇಂದೇ ಡಿಸ್ಪ್ಯಾಚ್ — ಆರ್ಡರ್‌ಗೆ ಉಳಿದ ಸಮಯ', 'Same-day dispatch — order within', 'ഇന്ന് തന്നെ ഡിസ്പാച്ച് — ഓർഡറിന് ബാക്കി') + ' <b class="dt-t">--:--:--</b></span>' +
    '<span class="ms-dispatch-off" hidden>🚚 ' + loc('இன்றைய டிஸ்பேட்ச் முடிந்தது — இப்போ ஆர்டர் செய்தால் நாளை காலை அனுப்புவோம்', 'నేటి డిస్పాచ్ ముగిసింది — ఇప్పుడు ఆర్డర్ చేస్తే రేపు ఉదయం పంపుతాము', 'ಇಂದಿನ ಡಿಸ್ಪ್ಯಾಚ್ ಮುಗಿದಿದೆ — ಈಗ ಆರ್ಡರ್ ಮಾಡಿದರೆ ನಾಳೆ ಬೆಳಿಗ್ಗೆ ಕಳುಹಿಸುತ್ತೇವೆ', 'Same-day dispatch is closed — order now, it ships tomorrow morning', 'ഇന്നത്തെ ഡിസ്പാച്ച് അവസാനിച്ചു — ഇപ്പോൾ ഓർഡർ ചെയ്താൽ നാളെ രാവിലെ അയക്കും') + '</span>' +
    '<small class="ms-cut-note">' + loc('மாலை 5 மணிக்கு முன் உள்ள ஆர்டர்கள் same-day dispatch', 'సాయం 5 గంటలకు ముందు ఆర్డర్లు same-day dispatch', 'ಸಂಜೆ 5 ಗಂಟೆಗೂ ಮೊದಲಿನ ಆರ್ಡರ್‌ಗಳು same-day dispatch', 'Orders placed before 5 PM dispatch the same day', 'വൈകുന്നേരം 5 മണിക്കും മുമ്പുള്ള ഓർഡറുകൾ അന്നേ അയക്കും') + '</small>' +
  '</div>';
}

/* ══════════════════════════════════════════════════════════════════════════
   🔥 V72 — MOST VIEWED SAREES (owner request: "most viewed sarees
   index.html la varanum with view count oda")

   A real leaderboard, ordered by the Firestore `product_views` counter that
   initProductViews() already maintains, each row showing its genuine count.

   HONEST BY CONSTRUCTION — the standing rule on this shop is no invented
   numbers, so:
     · the rail appears ONLY when Firestore returns at least three products with
       a real, non-zero count (fewer than three looks like a mistake, not a
       leaderboard);
     · a product that no longer exists, is hidden, or is tombstoned is skipped;
     · the count printed is the count Firestore gave us — never rounded up,
       never "1.2k views", never a seeded starting number;
     · if Firestore is off, the rules are unpublished, or nothing has been
       viewed yet, the slot is emptied and removed, so the home page simply has
       no such section. No skeleton, no heading, no zeros.
   ══════════════════════════════════════════════════════════════════════════ */
const MV_MIN_ROWS = 3;      /* below this the section would look broken, not honest */
const MV_MAX_ROWS = 8;
let __mvInFlight = false;

function mvRowHTML(p, views, rank){
  const url = 'product.html?id=' + encodeURIComponent(p.id);
  return '<a class="mv" href="' + url + '" data-mv="' + esc(p.id) + '">' +
    '<span class="mv-rank" aria-hidden="true">' + rank + '</span>' +
    '<span class="mv-im"><img src="' + esc(p.img || '') + '" alt="' + esc(p.name) + '" loading="lazy" onerror="imgSafe(this)"></span>' +
    '<span class="mv-b">' +
      '<b class="mv-t">' + esc(String(smartTitle(p)).split(' | ')[0]) + '</b>' +
      '<span class="mv-v">👀 <b>' + views.toLocaleString('en-IN') + '</b> ' +
        loc('முறை பார்க்கப்பட்டது', 'సార్లు చూశారు', 'ಬಾರಿ ವೀಕ್ಷಿಸಲಾಗಿದೆ', 'views', 'തവണ കണ്ടു') + '</span>' +
      '<span class="mv-p">' + money(p.price) +
        (p.mrp && p.mrp > p.price ? ' <s>' + money(p.mrp) + '</s>' : '') + '</span>' +
    '</span>' +
    '<span class="mv-go" aria-hidden="true">›</span>' +
  '</a>';
}

function renderMostViewedRail(){
  const slot = document.getElementById('homeMostViewed');
  if (!slot) return;
  /* nothing to do without cloud data — and never show a fake leaderboard */
  if (typeof FS === 'undefined' || !FS.enabled || !FS.enabled()){ slot.innerHTML = ''; return; }
  if (__mvInFlight) return;
  __mvInFlight = true;
  FS.listProductViews(MV_MAX_ROWS * 2).then(rows => {
    __mvInFlight = false;
    const box = document.getElementById('homeMostViewed');
    if (!box) return;                                  /* she navigated away */
    if ((document.body && document.body.dataset.page) !== 'home'){ box.innerHTML = ''; return; }
    let list = [];
    try{
      (rows || []).forEach(r => {
        if (list.length >= MV_MAX_ROWS) return;
        const p = (typeof byId === 'function') ? byId(r.id) : null;
        if (!p || !p.img || p.hidden) return;
        if (!(+r.views > 0)) return;
        list.push({ p: p, v: Math.round(+r.views) });
      });
    }catch(e){ list = []; }
    if (list.length < MV_MIN_ROWS){ box.innerHTML = ''; return; }
    /* a real tie must not reshuffle on every render */
    list.sort((x, y) => (y.v - x.v) || String(x.p.id).localeCompare(String(y.p.id)));
    box.innerHTML =
      '<div class="wrap"><div class="sk-sec mv-sec">' +
        '<h2 class="sk-h">🔥 ' + loc('அதிகம் பார்க்கப்பட்ட சேலைகள்', 'ఎక్కువగా చూసిన చీరలు',
                                      'ಹೆಚ್ಚು ವೀಕ್ಷಿಸಿದ ಸೀರೆಗಳು', 'Most Viewed Sarees',
                                      'കൂടുതൽ കണ്ട സാരികൾ') +
          ' <a class="sk-all" href="shop.html?sort=viewed">' +
          loc('எல்லாம்', 'అన్నీ', 'ಎಲ್ಲಾ', 'View all', 'എല്ലാം') + ' →</a></h2>' +
        '<p class="mv-note">' + loc('எத்தனை பேர் உண்மையாகவே பார்த்தார்கள் என்பதை வைத்து — ஒவ்வொரு பார்வையும் எண்ணப்படுகிறது (ஒரு நாளுக்கு ஒரு முறை).',
                                     'ఎంతమంది నిజంగా చూశారో దాని ప్రకారం — ఒక్కో వ్యూ లెక్కించబడుతుంది (రోజుకు ఒకసారి).',
                                     'ಎಷ್ಟು ಜನ ನಿಜವಾಗಿಯೂ ನೋಡಿದರು ಎಂಬುದರ ಆಧಾರ — ಪ್ರತಿ ವೀಕ್ಷಣೆ ಎಣಿಕೆಯಾಗುತ್ತದೆ (ದಿನಕ್ಕೆ ಒಮ್ಮೆ).',
                                     'Ranked by real views — each visitor counts once a day.',
                                     'യഥാർത്ഥ കാഴ്ചകളുടെ അടിസ്ഥാനത്തിൽ — ഓരോ സന്ദർശകനും ദിവസത്തിൽ ഒരിക്കൽ.') + '</p>' +
        '<div class="mv-list">' + list.map((x, i) => mvRowHTML(x.p, x.v, i + 1)).join('') + '</div>' +
      '</div></div>';
    try{ track('most_viewed_render', { n: list.length, top: list[0].v }); }catch(e){}
  }).catch(() => {
    __mvInFlight = false;
    try{ const b = document.getElementById('homeMostViewed'); if (b) b.innerHTML = ''; }catch(e){}
  });
}

function renderHome(){
  const app = document.getElementById('app'); if (!app) return;
  const pool = PRODUCTS.filter(p => !p.hidden);
  const liveCats = CATEGORIES
    .map(c => ({ c: c, n: PRODUCTS.filter(p => !p.hidden && p.cat === c.slug).length }))
    .filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  const best = pool.slice().sort((a, b) =>
    ((b.badge === 'Bestseller' ? 900 : 0) + (b.rating || 0) * 10 + (b.reviews || 0)) -
    ((a.badge === 'Bestseller' ? 900 : 0) + (a.rating || 0) * 10 + (a.reviews || 0))).slice(0, 6);
  const deals = pool.filter(p => p.mrp && p.mrp > p.price).sort((a, b) => offPct(b) - offPct(a)).slice(0, 6);
  /* 💰 UNDER ₹699 — real affordable products only (FB/IG traffic converter) */
  const under = pool.filter(p => p.price <= 699 && (p.stock == null || p.stock > 0)).sort((a, b) => a.price - b.price);
  const underShow = under.slice(0, 6);
  const underMin = under.length ? under[0].price : 0;
  const fresh = pool.slice(0, 6);
  const secHead = (title, href) => '<div class="sk-sec"><h2>' + title + (href ? ' <a href="' + href + '">' + t('viewAll') + '</a>' : '') + '</h2>';

  /* 📄 FAQ schema (SEO) */
  try{
    const fq = document.getElementById('homeFaqLd') || document.createElement('script');
    fq.id = 'homeFaqLd'; fq.type = 'application/ld+json';
    const faqData = [
      ['How can I order a saree?', 'Tap BUY NOW on any saree, enter your mobile number and complete checkout — or simply order on WhatsApp.'],
      ['How do I pay?', 'Pay online by UPI — GPay, PhonePe, Paytm or any UPI app / QR. Courier is FREE on every order. We never ask for your UPI PIN, OTP or card details.'],
      ['How long does delivery take?', 'Tamil Nadu ' + (ZONES.tn.days[0]) + '-' + (ZONES.tn.days[1]) + ' days, Andhra/Karnataka ' + (ZONES.apka ? ZONES.apka.days[0] : 3) + '-' + (ZONES.apka ? ZONES.apka.days[1] : 4) + ' days, other states ' + (ZONES.other.days[0]) + '-' + (ZONES.other.days[1]) + ' days. Dispatch within ' + (CONFIG.dispatchHours || 12) + '-' + ((CONFIG.dispatchHours || 12) * 2) + ' hours.'],
      ['Do you deliver across South India?', 'Yes — we deliver to Tamil Nadu, Karnataka, Andhra Pradesh, Telangana, Kerala, Puducherry and all of India.'],
      ['Can I order through WhatsApp?', 'Yes! Every saree has a WhatsApp Order button — we confirm availability instantly.'],
      ['What is the replacement policy?', '7-day easy replacement for damaged, wrong or defective sarees.'],
    ];
    fq.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqData.map(f => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) });
    document.head.appendChild(fq);
  }catch(e){}

  app.innerHTML =
    /* 🏷️ V57 — CATEGORY STRIP AT THE VERY TOP (first thing a customer sees) */
    homeCatStripHTML(liveCats) +
    /* 🛍️ V74 (owner request) — the trust bar is NO LONGER here.
       It used to sit second on the page, straight under the category strip,
       which pushed the sarees she actually came to buy below the fold.
       It now renders at the BOTTOM — see the V74 block before FINAL CTA. */
    /* ⭐ V58 — BEST SELLERS, right below the language bar / categories */
    homeTopBestHTML(best) +
    /* 🛍️ V49 MEESHO-STYLE TOP — sale banner, delivery PIN, search, timer */
    '<div class="wrap ms-top">' + msBannerHTML() + '</div>' +
    '<div class="wrap">' + msDeliveryHTML() + '</div>' +
    /* ═══ 4. TRUST STRIP — REMOVED (user request, V28) ═══ */
    /* 🔍 search + suggestions */
    '<div class="wrap" style="padding-top:10px"><form class="im-search" onsubmit="event.preventDefault(); const q=document.getElementById(\'imQ\').value.trim(); if(q) location.href=\'shop.html?q=\'+encodeURIComponent(q);">' +
      '<input id="imQ" type="search" placeholder="' + loc('Search sarees, silk sarees, cotton sarees…', 'చీరలు, పట్టు చీరలు, కాటన్ చీరలు వెతకండి…', 'ಸೀರೆಗಳು, ರೇಷ್ಮೆ ಸೀರೆಗಳು, ಕಾಟನ್ ಸೀರೆಗಳು ಹುಡುಕಿ…', 'Search sarees, silk sarees, cotton sarees…', 'സാരികൾ തിരയുക…') + '" autocomplete="off">' +
      '<button type="submit" class="im-search-btn">🔍 Search</button></form>' +
      '<div class="sk-chips" style="padding:8px 0 0">' + ['Silk Saree', 'Cotton Saree', 'Wedding Saree', 'Red Saree', 'Blue Saree'].map(s => '<a class="sk-chip" href="shop.html?q=' + encodeURIComponent(s) + '">' + s + '</a>').join('') + '<a class="sk-chip" href="shop.html?min=0&max=699">Under ₹699</a></div></div>' +
    /* ═══ V33: FIND YOUR PERFECT SAREE — smart marketplace search panel ═══ */
    '<div class="wrap"><div class="fp-card">' +
      '<div class="fp-head"><b>🔍 ' + loc('உங்களுக்கான சேலையை கண்டுபிடிக்கவும்', 'మీకు సరిపోయే చీరను కనుగొనండి', 'ನಿಮಗೆ ಸರಿಹೊಂದುವ ಸೀರೆ ಹುಡುಕಿ', 'Find Your Perfect Saree', 'നിങ്ങൾക്കിണങ്ങിയ സാരി കണ്ടെത്തൂ') + '</b></div>' +

      '<div class="fp-budget">' +

        [['0','499','Under ₹500'],['500','999','₹500–₹999'],['1000','1499','₹1,000–₹1,499'],['1500','3000','₹1,500+']].map(b =>

          '<button type="button" class="fp-b" data-fpmin="' + b[0] + '" data-fpmax="' + b[1] + '">' + b[2] + '</button>').join('') +

      '</div>' +

      /* 🔽 optional filters hidden by default — the panel stays SIMPLE */

      '<details class="fp-more"><summary>' + loc('மேலும் விருப்பங்கள் (துணி · நிறம் · சந்தர்ப்பம்)', 'మరిన్ని ఎంపికలు (ఫ్యాబ్రిక్ · రంగు · సందర్భం)', 'ಹೆಚ್ಚಿನ ಆಯ್ಕೆಗಳು (ಫ್ಯಾಬ್ರಿಕ್ · ಬಣ್ಣ · ಸಂದರ್ಭ)', 'More options (fabric · colour · occasion)', 'കൂടുതൽ ഓപ്ഷനുകൾ (തുണി · നിറം · അവസരം)') + ' ▾</summary>' +

        '<div class="fp-grid">' +

          '<select id="fpFabric" aria-label="Fabric"><option value="">' + loc('எல்லா துணிகள்', 'అన్ని ఫ్యాబ్రిక్‌లు', 'ಎಲ್ಲಾ ಫ್ಯಾಬ್ರಿಕ್', 'All fabrics', 'എല്ലാ തുണികളും') + '</option>' +

            ['cotton','silk','soft silk','linen','georgette','art silk'].map(f => '<option value="' + f + '">' + f.replace(/\b\w/g, m => m.toUpperCase()) + '</option>').join('') + '</select>' +

          '<select id="fpColour" aria-label="Colour"><option value="">' + loc('எல்லா நிறங்கள்', 'అన్ని రంగులు', 'ಎಲ್ಲಾ ಬಣ್ಣಗಳು', 'All colours', 'എല്ലാ നിറങ്ങളും') + '</option>' +

            ['Red','Maroon','Pink','Blue','Green','Gold','Purple','Multi'].map(c => '<option value="' + c + '">' + c + '</option>').join('') + '</select>' +

          '<select id="fpOcc" aria-label="Occasion"><option value="">' + loc('எல்லா சந்தர்ப்பங்கள்', 'అన్ని సందర్భాలు', 'ಎಲ್ಲಾ ಸಂದರ್ಭಗಳು', 'All occasions', 'എല്ലാ അവസരങ്ങളും') + '</option>' +

            ['daily','office','wedding','festival','party'].map(o => '<option value="' + o + '">' + occLabel(o) + '</option>').join('') + '</select>' +

        '</div>' +

        /* ✅ V88 (owner): the two filters she asked for — In Stock + Blouse Piece */
        '<div class="fp-checks">' +
          '<label class="fp-avail"><input type="checkbox" id="fpAvail"> ' + loc('இருப்பில் உள்ளவை மட்டும்', 'స్టాక్‌లో ఉన్నవి మాత్రమే', 'ಸ್ಟಾಕ್‌ನಲ್ಲಿರುವವು ಮಾತ್ರ', 'In stock only', 'സ്റ്റോക്കിലുള്ളവ മാത്രം') + '</label>' +
          '<label class="fp-avail"><input type="checkbox" id="fpBlouse"> 👚 ' + t('blousePiece') + '</label>' +
        '</div>' +

      '</details>' +

      '<button type="button" class="fp-go" id="fpGo">' + loc('சேலை தேடு →', 'చీర వెతకండి →', 'ಸೀರೆ ಹುಡುಕಿ →', 'FIND SAREE →', 'സാരി കണ്ടെത്തൂ →') + '</button>' +

    '</div></div>' +

    /* ═══ 5. SHOP BY CATEGORY — image tiles + Under ₹699 ═══ */
    secHead('🧵 ' + t('shopByCategory'), 'shop.html') + '<div class="sk-cats">' +
      liveCats.slice(0, 5).map(x =>
        '<a class="sk-cattile" href="shop.html?cat=' + x.c.slug + '">' +
          '<img src="' + esc(catImage(x.c.slug)) + '" alt="' + esc(x.c.name) + '" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
          '<span class="sk-catn">' + x.c.emoji + ' ' + esc(catName(x.c)) + '</span>' +
          '<span class="sk-catc">' + x.n + ' ' + loc('சேலைகள்', 'చీరలు', 'ಸೀರೆಗಳು', 'Sarees', 'സാരികൾ') + '</span>' +
        '</a>').join('') +
      (under.length ? '<a class="sk-cattile" href="shop.html?min=0&max=699">' +
          '<img src="' + esc(under[0].img) + '" alt="Sarees under Rs 699" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
          '<span class="sk-catn">💰 ' + loc('Under ₹699', '₹699 కంటే తక్కువ', '₹699 ಗಿಂತ ಕಡಿಮೆ', 'Under ₹699', '₹699-ൽ താഴെ') + '</span>' +
          '<span class="sk-catc">' + under.length + ' ' + loc('சேலைகள்', 'చీరలు', 'ಸೀರೆಗಳು', 'Sarees', 'സാരികൾ') + '</span>' +
        '</a>' : '') +
    '</div></div>' +
    /* 🔥 V74 (owner request) — MOST VIEWED SAREES, now ABOVE "TODAY'S SPECIAL".
       Still an empty, self-contained slot: renderMostViewedRail() fills it once
       Firestore answers, and the slot is REMOVED entirely when there is no
       genuine data to show — so an empty rail leaves no gap up here.
       No view counts are ever invented; below MV_MIN_ROWS real rows it renders
       nothing at all. */
    '<div id="homeMostViewed"></div>' +
    /* ═══ 6. TODAY'S SPECIAL ═══ */
    (deals.length ? secHead('🔥 ' + loc("TODAY'S SPECIAL", 'ఈ రోజు స్పెషల్', 'ಇಂದಿನ ಸ್ಪೆಷಲ್', "TODAY'S SPECIAL", 'ഇന്നത്തെ സ്പെഷൽ'), 'shop.html') + '<div class="hc-grid">' + deals.map(homeCardHTML).join('') + '</div></div>' : '') +
    /* ═══ 6b. SHOP BY BUDGET (real products only) ═══ */
    secHead('💰 ' + loc('விலைக்கேற்ப வாங்குங்கள்', 'బడ్జెట్ ప్రకారం', 'ಬಜೆಟ್ ಪ್ರಕಾರ', 'Shop by Budget', 'ബജറ്റിനനുസരിച്ച്')) + '<div class="sk-chips">' +
      [599, 799, 999, 1000].map(mx => {
        const n = mx === 1000 ? pool.filter(p => p.price >= 1000 && (p.stock == null || p.stock > 0)).length : pool.filter(p => p.price <= mx && (p.stock == null || p.stock > 0)).length;
        return n > 0 ? '<a class="sk-chip" href="shop.html?' + (mx === 1000 ? 'min=1000&max=99999' : 'min=0&max=' + mx) + '">' + (mx === 1000 ? '₹1000+' : loc('Under ₹', '₹ కంటే తక్కువ', '₹ ಗಿಂತ ಕಡಿಮೆ', 'Under ₹', '₹-ൽ താഴെ') + mx) + ' <small>(' + n + ')</small></a>' : '';
      }).join('') +
    '</div></div>' +
    /* ═══ 6c. SHOP BY OCCASION (real categories only) ═══ */
    secHead('🎉 ' + loc('சந்தர்ப்பத்திற்கேற்ப வாங்குங்கள்', 'సందర్భం ప్రకారం', 'ಸಂದರ್ಭದ ಪ್ರಕಾರ', 'Shop by Occasion', 'സന്ദർഭമനുസരിച്ച്')) + '<div class="sk-chips">' +
      ['daily-wear', 'office-wear', 'wedding', 'bridal', 'party-wear'].map(slug => {
        const c = CATEGORIES.find(x => x.slug === slug);
        const n = c ? pool.filter(p => p.cat === slug).length : 0;
        return (c && n > 0) ? '<a class="sk-chip" href="shop.html?cat=' + slug + '">' + c.emoji + ' ' + esc(catName(c)) + ' <small>(' + n + ')</small></a>' : '';
      }).join('') +
    '</div></div>' +
    /* ⭐ BEST SELLERS moved to the TOP of the page (V58) — see homeTopBestHTML() below */
    /* ═══ 8. SAREES UNDER ₹699 (FB/IG traffic converter) ═══ */
    (underShow.length ? secHead('💰 ' + loc('SAREES UNDER ₹699', '₹699 కంటే తక్కువ చీరలు', '₹699 ಗಿಂತ ಕಡಿಮೆ ಸೀರೆಗಳು', 'SAREES UNDER ₹699', '₹699-ൽ താഴെ സാരികൾ') + (underMin ? ' <small class="sk-from">— ' + loc('Starting From ₹', 'నుండి ₹', 'ನಿಂದ ₹', 'Starting From ₹', 'തുടങ്ങുന്നത് ₹') + underMin + '</small>' : ''), 'shop.html?min=0&max=699') + '<div class="hc-grid">' + underShow.map(homeCardHTML).join('') + '</div></div>' : '') +
    /* 🛍️ V68 — SHOP BY PRICE: real bands, real counts, real links */
    homePriceBandsHTML() +
    /* V69 - COLLECTIONS: internal links to the real landing pages, each
       showing the count that is actually behind it right now. */
    homeCollectionsHTML() +
    /* 🔥 V74 (owner request) — the MOST VIEWED slot moved UP, to sit
       directly above "TODAY'S SPECIAL". Slot markup is unchanged. */
    /* ═══ 9. NEW ARRIVALS ═══ */
    secHead('✨ ' + t('newArrivals'), 'shop.html') + '<div class="hc-grid">' + fresh.map(homeCardHTML).join('') + '</div></div>' +
    /* ═══ 10. WHY SK SAREES ═══ */
    secHead('🤝 ' + loc('ஏன் SK Sarees-ல் வாங்க வேண்டும்?', 'SK Sarees లో ఎందుకు కొనాలి?', 'SK Sarees ನಲ್ಲಿ ಏಕೆ ಖರೀದಿಸಬೇಕೆ?', 'Why Shop From SK Sarees?', 'എന്തുകൊണ്ട് SK Sarees?')) + '<div class="sk-why">' +
      ['🔒 Secure UPI Payment', '⚡ Fast Dispatch', '🚚 FREE Courier on Every Order', '↩️ 7-Day Replacement', '💬 WhatsApp Support'].map(x => '<span>' + x + '</span>').join('') +
      '</div></div>' +
    /* ═══ 11. CUSTOMER REVIEWS — genuine UGC only ═══
       🚫 No hand-written testimonials. This section renders ONLY reviews that
       real customers submitted (Firestore `reviews`, admin-approved). While the
       store is new it shows an honest invitation instead of invented praise. */
    homeReviewsHTML(secHead) +
    /* ═══ 12. SAREE VIDEOS / REELS ═══ */
    '<div class="sk-south"><h3>🎬 ' + loc('வாங்கும் முன் பாருங்கள்', 'కొనే ముందు చూడండి', 'ಖರೀದಿಸುವ ಮೊದಲು ನೋಡಿ', 'WATCH BEFORE YOU BUY', 'വാങ്ങും മുമ്പ് കാണൂ') + '</h3>' +
      '<p>' + loc('See every saree in real video — then order with confidence.', 'ప్రతి చీరను real video లో చూడండి — ఆపై ఆర్డర్ చేయండి.', 'ಪ್ರತಿ ಸೀರೆಯನ್ನು real video ನಲ್ಲಿ ನೋಡಿ — ನಂತರ ಆರ್ಡರ್ ಮಾಡಿ.', 'See every saree in real video — then order with confidence.', 'ഓരോ സാരിയും real video യിൽ കാണൂ.') + '</p>' +
      '<a class="btn btn-pd-buy" style="display:inline-flex;margin-top:8px" href="reels.html">▶ ' + loc('சேலை வீடியோக்கள் பாருங்கள்', 'చీర VIDEOS చూడండి', 'ಸೀರೆ VIDEOS ನೋಡಿ', 'Watch Saree Videos', 'സാരി VIDEOS കാണൂ') + '</a></div>' +
    /* ═══ V34: WHY CUSTOMERS TRUST US ═══ */
    trustSectionHTML() +
    /* ═══ 13. FAQ ═══ */
    secHead('❓ ' + loc('அடிக்கடி கேட்கும் கேள்விகள்', 'సాధారణ ప్రశ్నలు', 'ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು', 'Frequently Asked Questions', 'സാധാരണ ചോദ്യങ്ങൾ')) + '<div class="pd-faq" style="border:0;padding:0">' +
      [
        [loc('எப்படி ஆர்டர் செய்வது?', 'ఆర్డర్ ఎలా చేయాలి?', 'ಆರ್ಡರ್ ಹೇಗೆ ಮಾಡಬೇಕೆ?', 'How can I order?', 'എങ്ങനെ ഓർഡർ ചെയ്യാം?'), loc('Tap BUY NOW, enter your mobile number — checkout opens. Or order on WhatsApp.', 'BUY NOW నొక్కి mobile number ఇవ్వండి — checkout ఓపెన్ అవుతుంది. లేదా WhatsApp లో ఆర్డర్ చేయండి.', 'BUY NOW ಒತ್ತಿ mobile number ಕೊಡಿ — checkout ತೆರೆಯುತ್ತದೆ. ಅಥವಾ WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ.', 'Tap BUY NOW, enter your mobile number — checkout opens. Or order on WhatsApp.', 'BUY NOW അമർത്തി mobile number നൽകൂ — checkout തുറക്കും.')],
        [loc('எப்படி pay பண்றது?', 'ఎలా చెల్లించాలి?', 'ಹೇಗೆ ಪಾವತಿಸಬೇಕು?', 'How do I pay?', 'എങ്ങനെ അടയ്ക്കാം?'), loc('UPI மட்டும் — GPay / PhonePe / Paytm / QR. கூரியர் எல்லா ஆர்டருக்கும் இலவசம். UPI PIN, OTP, கார்டு எதுவும் நாங்க கேட்க மாட்டோம்.', 'UPI మాత్రమే — GPay / PhonePe / Paytm / QR. ప్రతి ఆర్డర్‌కూ కొరియర్ ఉచితం. UPI పిన్, OTP, కార్డ్ ఏదీ అడగము.', 'UPI ಮಾತ್ರ — GPay / PhonePe / Paytm / QR. ಪ್ರತಿ ಆರ್ಡರ್‌ಗೂ ಕೊರಿಯರ್ ಉಚಿತ. UPI ಪಿನ್, OTP, ಕಾರ್ಡ್ ಏನೂ ಕೇಳುವುದಿಲ್ಲ.', 'UPI only — GPay / PhonePe / Paytm / QR. Courier is FREE on every order. We never ask for a UPI PIN, OTP or card.', 'UPI മാത്രം — GPay / PhonePe / Paytm / QR. എല്ലാ ഓർഡറിനും കൊറിയർ സൗജന്യം. UPI പിൻ, OTP, കാർഡ് ഒന്നും ചോദിക്കില്ല.')],
        [loc('டெலிவரி எத்தனை நாள் ஆகும்?', 'డెలివరీ ఎన్ని రోజులు?', 'ಡೆಲಿವರಿ ಎಷ್ಟು ದಿನ?', 'How long does delivery take?', 'എത്ര ദിവസം ഡെലിവറി?'), loc('Tamil Nadu 2–3 days, Andhra/Karnataka 3–4 days, other states 5–7 days.', 'TN 2–3 రోజులు • AP/Karnataka 3–4 రోజులు • ఇతర రాష్ట్రాలు 5–7 రోజులు.', 'TN 2–3 ದಿನ • AP/Karnataka 3–4 ದಿನ • ಇತರ ರಾಜ್ಯಗಳು 5–7 ದಿನ.', 'Tamil Nadu 2–3 days, Andhra/Karnataka 3–4 days, other states 5–7 days.', 'TN 2–3 ദിവസം • AP/Karnataka 3–4 ദിവസം • മറ്റ് സംസ്ഥാനങ്ങൾ 5–7 ദിവസം.')],
        [loc('தென்னிந்தியா முழுவதும் டெலிவரி உண்டா?', 'దక్షిణ భారతదేశం అంతా డెలివరీ ఉందా?', 'ದಕ್ಷಿಣ ಭಾರತದಾದ್ಯಂತ ಡೆಲಿವರಿ ಇದೆಯೇ?', 'Do you deliver across South India?', 'ദക്ഷിണേന്ത്യയിലേക്ക് ഡെലിവറി ഉണ്ടോ?'), loc('Yes — all of South India and across India.', 'అవును — దక్షిణ భారతదేశం అంతటా — ఇండియా అంతటా డెలివరీ.', 'ಹೌದು! ದಕ್ಷಿಣ ಭಾರತದಾದ್ಯಂತ — ಇಡೀ ಇಂಡಿಯಾಕ್ಕೆ ಡೆಲಿವರಿ.', 'Yes — all of South India and across India.', 'ഉവ്വ്! ദക്ഷിണേന്ത്യയിലും ഇന്ത്യയിലും എല്ലായിടത്തും ഡെലിവറി.')],
        [loc('சேலையை மாற்றலாமா?', 'చీరను మార్చవచ్చా?', 'ಸೀರೆಯನ್ನು ಬದಲಾಯಿಸಬಹುದೇ?', 'Can I replace the saree?', 'സാരി മാറ്റാമോ?'), loc('சேதம் அல்லது தவறான பொருட்களுக்கு 7 நாள் எளிதான மாற்று.', 'ప్రమాదం / తప్పు ఉత్పత్తికి 7 రోజుల సులభ రీప్లేస్‌మెంట్.', 'ಹಾನಿ / ತಪ್ಪು ಉತ್ಪನ್ನಕ್ಕೆ 7 ದಿನಗಳ ಸುಲಭ ಬದಲಿ.', '7-day easy replacement for damaged or wrong items.', 'കേടായ / തെറ്റായ ഉൽപ്പന്നങ്ങൾക്ക് 7 ദിവസത്തെ എളുപ്പ റീപ്ലേസ്മെന്റ്.')],
      ].map(f => '<details><summary>' + f[0] + '</summary><div>' + f[1] + '</div></details>').join('') +
    '</div></div>' +
    /* 💚 V48 VIRAL KIT — status / friend / group (one small row) */
    viralKitHTML() +
    /* 🛡️ V48 TRUST — verifiable facts only */
    trustSecHTML({ note: '' }) +
    /* 🛍️ V74 (owner request) — TRUST BAR AT THE BOTTOM.
       Same four provable claims (secure UPI, FREE courier, real photos,
       7-day replacement) + the call tile, unchanged in content and markup.
       Placed after the FAQ/trust copy and immediately before the final CTA so
       the reassurance lands right where she decides, instead of above the fold. */
    /* 🛡️ V88 — the one Payment & Shipping Policy block, where she decides */
    '<div class="wrap sec">' + policyBlockHTML() + '</div>' +
    homeTrustBarHTML() +
    /* ═══ 43. FINAL CTA ═══ */
    '<div class="sk-finalcta"><b>' + loc('உங்கள் சேலையை கண்டுபிடிக்க தயாரா?', 'మీ చీర కనుగొనడానికి సిద్ధమా?', 'ನಿಮ್ಮ ಸೀರೆ ಹುಡುಕಲು ಸಿದ್ಧರಾ?', 'READY TO FIND YOUR SAREE?', 'നിങ്ങളുടെ സാരി കണ്ടെത്താൻ തയ്യാറാ?') + '</b>' +
      '<span>' + loc('இன்றே SK Sarees-ல் வாங்குங்கள்', 'ఈరోజే SK Sarees లో షాప్ చేయండి', 'ಇಂದೆ SK Sarees ನಲ್ಲಿ ಶಾಪ್ ಮಾಡಿ', 'Shop SK Sarees Today', 'ഇന്നുതന്നെ SK Sarees-ൽ ഷോപ്പ്') + '</span>' +
      '<div class="sk-hero-btns" style="margin-top:14px">' +
        '<a class="btn btn-pd-buy btn-xl" href="shop.html">🛍️ SHOP BEST SELLERS</a>' +
        '<a class="btn btn-wa btn-xl" href="' + waLink('Hi SK Sarees! I want to order a saree. Please send me the details.') + '" target="_blank" rel="noopener">' + SVG_WA + loc('WHATSAPP-ல் ஆர்டர் செய்யுங்கள்', 'WHATSAPP లో ఆర్డర్', 'WHATSAPP ನಲ್ಲಿ ಆರ್ಡರ್', 'ORDER ON WHATSAPP', 'WHATSAPP-ൽ ഓർഡർ') + '</a>' +
      '</div></div>' +
    /* 📱 mobile WhatsApp bar */
    '<div class="im-wa-bar">' +
      '<a class="im-wa-btn" href="' + waLink('Hi SK Sarees! I want to order a saree. Please send me the details.') + '" target="_blank" rel="noopener">' + SVG_WA + ' WhatsApp Order</a>' +
      '<a class="im-shop-btn" href="shop.html">🛍️ Shop Now</a>' +
    '</div>';

  /* 🔥 V72 — fill the most-viewed rail from the real Firestore counter.
     Async and best-effort: the home page must never wait on it. */
  try{ renderMostViewedRail(); }catch(e){}
}


/* ============================ 🧵 DHOTI+SHIRT & SAREE COMBO ============================
   Family combo sets: pick a saree + shirt size (S36–XXL44) + dhoti size →
   one WhatsApp order (owner quotes the combo price) + combo courier rates
   (TN ₹60 • AP/KA ₹80 • others ₹100). */
let __comboSel = { pid: '', shirt: '', qty: 1, sleeve: '' };   /* 🧵 V83: + full/half hand */
/* 🧵 V86 PDP pickers — per product, and they start EMPTY: the shopper must
   choose the shirt size herself, and a missed choice stops the next step with
   a red in-box note (owner V86; standing rule: never a popup / toast). */
let __pdPick = { id: '', size: '', sleeve: '' };
function comboPick(pid){
  __comboSel.pid = pid;
  __comboSel.qty = 1;
  try{ renderComboPage(); }catch(e){}
}
function comboSize(size){
  __comboSel.shirt = (__comboSel.shirt === size ? '' : size);
  try{ renderComboPage(); }catch(e){}
}
/* 🧵 V83 (owner: "full hand / half hand selection") — sleeve type of the shirt */
function comboSleeve(s){
  __comboSel.sleeve = (__comboSel.sleeve === s ? '' : s);
  try{ renderComboPage(); }catch(e){}
}
function comboQty(d){
  __comboSel.qty = Math.max(1, Math.min(10, __comboSel.qty + (d || 0)));
  try{ renderComboPage(); }catch(e){}
}
function renderComboPage(){
  const app = document.getElementById('app'); if (!app) return;
  const SHIRT_SIZES = ['S36', 'M38', 'L40', 'XL42', 'XXL44'];
  const SLEEVES = ['Full Hand', 'Half Hand'];   /* 🧵 V83 */
  /* 🧵 ONLY combo-category products (admin: product category = "Combo Sets") */
  const combos = (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).filter(p => !p.hidden && p.cat === 'combo');
  const sel = combos.find(p => p.id === __comboSel.pid) || null;
  const hero = '<div class="cmb-hero"><span class="cmb-kick">🧵 FAMILY COMBO OFFER</span>' +
      '<h1>👨‍👩‍👧‍👦 Dhoti + Shirt &amp; Saree Combo Sets</h1>' +
      '<p>குடும்பமா ஒரே மாதிரி அழகு! Wedding, function, festival-க்கு பொருத்தமான <b>saree + dhoti + shirt</b> combo sets.<br>Combo set தேர்ந்தெடுங்கள் — <b>size (S36–XXL44) + quantity</b> சொல்லி WhatsApp-ல் order பண்ணுங்கள்! 💬</p>' +
      '<div class="cmb-courier">🚚 Courier: <b>FREE</b> on every combo &nbsp;•&nbsp; 🔒 UPI only</div>' +
    '</div>';
  /* 😊 no combo products yet — friendly WhatsApp ask (never a dead page) */
  if (!combos.length){
    app.innerHTML = '<div class="wrap page">' + hero +
      '<div class="empty" style="margin-top:16px"><div class="e-ic">🧵</div><b>Combo sets விரைவில் வரும்!</b>' +
        'Dhoti + Shirt &amp; Saree combo sets-ஐ பற்றி WhatsApp-ல் கேளுங்கள் — உங்களுக்கு ஏற்ற combo-ஐ உடனே suggest பண்றோம்! 😊' +
        '<a class="btn btn-wa" style="max-width:340px;margin:12px auto 0" href="' + waLink('🧵 Hi! Dhoti + Shirt & Saree combo set வேணும் — details & prices அனுப்புங்க 🙏') + '" target="_blank" rel="noopener">💬 WhatsApp-ல் Combo கேளுங்கள்</a>' +
        '<a class="btn btn-outline" style="max-width:340px;margin:8px auto 0" href="shop.html">🛍️ Saree Collection பார்க்க</a></div></div>';
    return;
  }
  const sizeChips = SHIRT_SIZES.map(s =>
    '<button type="button" class="cmb-size' + (__comboSel.shirt === s ? ' on' : '') + '" data-combosize="' + s + '">' + s + '</button>').join('');
  const cardSel = (p) => 'cmb-pick' + (__comboSel.pid === p.id ? ' on' : '');
  const total = sel ? (sel.price || 0) * __comboSel.qty : 0;
  app.innerHTML = '<div class="wrap page">' +
    hero +
    /* step 1 — combo products ONLY */
    '<section class="cmb-sec"><h2>1️⃣ Combo Set-ஐ தேர்ந்தெடுங்கள் <small class="muted">(tap to select)</small></h2>' +
      '<div class="cmb-grid">' + combos.slice(0, 12).map(p =>
        '<button type="button" class="' + cardSel(p) + '" data-combopick="' + esc(p.id) + '">' +
          '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
          (p.mrp && p.mrp > p.price ? '<span class="cmb-off">🔥 ' + offPct(p) + '% OFF</span>' : '') +
          '<span class="cmb-check">✓</span>' +
          '<b>' + esc(smartTitle(p)) + '</b>' +
          '<small>₹' + (p.price || 0).toLocaleString('en-IN') + '</small>' +
        '</button>').join('') + '</div></section>' +
    /* step 2 — ONE size select (shirt; dhoti = same size) */
    '<section class="cmb-sec"><h2>2️⃣ Shirt &amp; Dhoti Size <small class="muted">(ஒரே size — shirt &amp; dhoti ரெண்டுக்கும்)</small></h2>' +
      '<div class="cmb-sizes">' + sizeChips + '</div>' +
      '<p class="small muted">S36 • M38 • L40 • XL42 • XXL44 — regular fit shirt + matching readymade dhoti</p>' +
      /* 🧵 V83 — sleeve selection replaces any colour choice on combos */
      '<h2 style="margin-top:12px">👔 Sleeve Type <small class="muted">(full hand / half hand)</small></h2>' +
      '<div class="cmb-sizes">' + SLEEVES.map(s =>
        '<button type="button" class="cmb-size' + (__comboSel.sleeve === s ? ' on' : '') + '" data-combosleeve="' + s + '">' + s + '</button>').join('') + '</div>' +
      '<p class="small muted">Full Hand = முழு கை · Half Hand = அரை கை — shirt-மட்டும் தேர்வு; dhoti-க்கு size மேலே</p></section>' +
    /* step 3 — QUANTITY */
    '<section class="cmb-sec"><h2>3️⃣ Quantity <small class="muted">(combo sets)</small></h2>' +
      '<div class="cmb-qty"><button type="button" data-comboqty="-1" aria-label="Less">−</button><span id="qtyVal">' + __comboSel.qty + '</span><button type="button" data-comboqty="1" aria-label="More">+</button></div>' +
      '<p class="small muted">Need more sets? WhatsApp-ல் bulk combo rate கேளுங்கள்!</p></section>' +
    /* summary + CTA — qty + size ride along in cart & WhatsApp */
    '<div class="cmb-sum">' +
      '<b>📋 Your Combo Order</b>' +
      (sel
        ? '<span>🧵 ' + esc(smartTitle(sel)) + ' — ₹' + (sel.price || 0).toLocaleString('en-IN') + ' × ' + __comboSel.qty + ' = <b>₹' + total.toLocaleString('en-IN') + '</b></span>'
        : '<span>🧵 Combo set: இன்னும் select பண்ணல</span>') +
      '<span>👔 Shirt / Dhoti Size: ' + (__comboSel.shirt || '—') + '</span>' +
      '<span>👕 Sleeve: ' + (__comboSel.sleeve || '—') + '</span>' +
      '<span>📦 Quantity: ' + __comboSel.qty + ' set' + (__comboSel.qty > 1 ? 's' : '') + '</span>' +
      /* hidden fields so the standard add-to-cart carries size + qty */
      '<input type="hidden" id="pdSelColour" value="' + esc(__comboSel.shirt || '') + '">' +
      '<input type="hidden" id="pdSelSleeve" value="' + esc(__comboSel.sleeve || '') + '">' +
      (sel && __comboSel.shirt
        ? '<a class="btn btn-wa btn-xl" href="' + waLink('🧵 COMBO ORDER — SK Sarees!\n\n🧵 Combo: ' + smartTitle(sel) + ' — ₹' + (sel.price || 0).toLocaleString('en-IN') + '\n👉 ' + shareUrl(sel) + '\n👔 Shirt Size: ' + __comboSel.shirt + '\n👕 Sleeve: ' + (__comboSel.sleeve || '—') + '\n🧣 Dhoti: same size\n📦 Quantity: ' + __comboSel.qty + ' set' + (__comboSel.qty > 1 ? 's' : '') + '\n💰 Total: ₹' + total.toLocaleString('en-IN') + '\n\nPlease confirm 🙏') + '" target="_blank" rel="noopener">💬 Order Combo on WhatsApp</a>' +
          /* 💳 ONLINE PAYMENT — UPI (GPay / PhonePe / Paytm) */
          (total > 0
            ? '<a class="btn btn-gold btn-xl" href="' + upiLink(total, 'Combo ' + (sel.sku || sel.id) + ' SK Sarees') + '">💳 Pay Online — ₹' + total.toLocaleString('en-IN') + '</a>' +
              '<p class="small muted" style="text-align:center;margin:4px 0 0">💳 UPI: GPay • PhonePe • Paytm — payment பண்ணப்பட்டதும் WhatsApp-ல் screenshot அனுப்புங்கள்</p>'
            : '') +
          '<button type="button" class="btn btn-outline" data-add="' + esc(sel.id) + '">🛒 Add to Cart (size ' + esc(__comboSel.shirt) + ' × ' + __comboSel.qty + ')</button>'
        : '<p class="small muted" style="text-align:center">மேலே combo set + shirt size select பண்ணா order buttons வரும் 😊</p>') +
    '</div>' +
    '<div style="text-align:center;margin:14px 0"><a class="btn btn-maroon" href="shop.html">🛍️ Full Saree Collection பார்க்க</a></div>' +
  '</div>';
}

/* ══════════════════════════════════════════════════════════════════════════
   🛍️ V68 — SHOP + RECOMMENDATIONS (storefront)
   ──────────────────────────────────────────────────────────────────────────
   Three jobs, all driven by REAL catalogue data — nothing is invented:

   1. FACETS. The shop's Fabric / Colour / Occasion / Category / Price options
      used to be hardcoded lists. Three of the six fabrics (Linen, Organza,
      Net) have ZERO products in the catalogue, and the price slider stopped at
      ₹3,000 whatever the data said. `shopFacets()` now derives every option
      from the loaded products and hides any value with fewer than
      FACET_MIN products, so a facet can never return an empty grid.
   2. HONEST EMPTY + RECOVERY. When a filter combination really has no match we
      say so (the old code silently substituted 8 unrelated "popular" sarees and
      called them a match), and we give her the way out: removable active-filter
      chips, Clear All Filters, Explore All Sarees, or ask on WhatsApp.
   3. "YOU MAY ALSO LIKE" on every product page — a premium swipe carousel on
      top of the EXISTING rec.js similarity engine, with Quick View, wishlist,
      Add to Cart, Buy Now and a low→high / high→low / best-match order control.
   ══════════════════════════════════════════════════════════════════════════ */
var FACET_MIN = 3;          /* a facet value with fewer products is not offered */
var __shopFacets = null;    /* memo per catalogue version */

/* junk `fabric` values in the catalogue ("New", "Premium fabric", "…") carry no
   information — REC.attrs() already derives the real fabric from the name, so
   we use that instead of showing a meaningless facet. */
function fabOf(p){
  try{
    if (window.REC && REC.attrs){
      const a = REC.attrs(p);
      if (a && a.fabric) return String(a.fabric);
    }
  }catch(e){}
  const f = String((p && p.fabric) || '').trim();
  if (!f || /^(new|premium fabric|na|n\/a|-|other)$/i.test(f)) return '';
  return f.toLowerCase().replace(/\s+/g, ' ');
}
function shopFacets(){
  try{
    if (__shopFacets && __shopFacets.v === PRODUCTS_VERSION && __shopFacets.n === PRODUCTS.length) return __shopFacets;
  }catch(e){}
  const fab = {}, col = {}, cat = {};
  let min = Infinity, max = 0;
  (PRODUCTS || []).forEach(p => {
    if (!p || p.hidden) return;
    const pr = +p.price || 0;
    if (pr > 0){ if (pr < min) min = pr; if (pr > max) max = pr; }
    const f = fabOf(p); if (f) fab[f] = (fab[f] || 0) + 1;
    const c = String(p.color || '').trim();
    if (c && !/^multi$/i.test(c)) c.split('/').forEach(x => { x = x.trim(); if (x) col[x.toLowerCase()] = (col[x.toLowerCase()] || 0) + 1; });
    (p.colors || []).forEach(x => { x = String(x || '').trim(); if (x) col[x.toLowerCase()] = (col[x.toLowerCase()] || 0) + 1; });
    if (p.cat) cat[p.cat] = (cat[p.cat] || 0) + 1;
  });
  const keep = o => Object.keys(o).filter(k => o[k] >= FACET_MIN).sort((a, b) => o[b] - o[a] || a.localeCompare(b)).map(k => [k, o[k]]);
  const out = {
    v: (typeof PRODUCTS_VERSION !== 'undefined' ? PRODUCTS_VERSION : 1), n: (PRODUCTS || []).length,
    fabrics: keep(fab), colours: keep(col), cats: keep(cat),
    min: min === Infinity ? 0 : Math.max(0, Math.floor(min / 50) * 50),
    max: max ? Math.ceil(max / 100) * 100 : 3000
  };
  /* quick price bands, built from the REAL distribution — a band is only
     offered when at least FACET_MIN products actually fall inside it */
  const edges = [out.min, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000, 5000, out.max];
  const bands = [];
  for (let i = 0; i < edges.length - 1; i++){
    const lo = edges[i], hi = edges[i + 1];
    if (!(hi > lo)) continue;
    const n = (PRODUCTS || []).filter(p => p && !p.hidden && (+p.price || 0) >= lo && (+p.price || 0) < hi).length;
    if (n >= FACET_MIN) bands.push([lo, hi, n]);
  }
  out.bands = bands;
  __shopFacets = out;
  return out;
}
function facetLabel(k){ return String(k || '').replace(/\b[a-z]/g, c => c.toUpperCase()); }

/* categories that really have products — the nav, the chips and the homepage
   tiles all use this, so nobody can land on an empty grid any more */
function liveCategories(){
  try{
    const f = shopFacets();
    const have = {}; f.cats.forEach(([k, n]) => { have[k] = n; });
    const known = CATEGORIES.filter(c => have[c.slug]);
    /* catalogue categories that are NOT in CATEGORIES (e.g. gayathri-silk,
       combo) used to be unreachable — 88 sarees with no door. Give them one. */
    const slugs = {}; CATEGORIES.forEach(c => { slugs[c.slug] = 1; });
    const extra = Object.keys(have).filter(s => !slugs[s]).sort((a, b) => have[b] - have[a])
      .map(s => ({ slug: s, name: catNameOf(s), emoji: '🪡', cls: 'c-' + s, blurb: have[s] + ' styles' }));
    return known.concat(extra);
  }catch(e){ return (typeof CATEGORIES !== 'undefined' ? CATEGORIES : []).slice(); }
}
function catNameOf(slug){
  try{
    const c = CATEGORIES.find(x => x.slug === slug); if (c && c.name) return c.name;
  }catch(e){}
  return String(slug || '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
/* keep the URL/localStorage state honest: a facet value with no products behind
   it is dropped instead of silently emptying the grid */
function shopGuardState(){
  try{
    const f = shopFacets();
    const has = (list, v) => !v || list.some(x => x[0] === String(v).toLowerCase());
    if (!has(f.fabrics, shopState.fabric)) shopState.fabric = '';
    if (!has(f.colours, shopState.colour)) shopState.colour = '';
    if (shopState.occ && !f.cats.length) shopState.occ = '';
    if (shopState.cat && shopState.cat !== 'elampillai' && !liveCategories().some(c => c.slug === shopState.cat)) shopState.cat = '';
    shopState.max = Math.min(Math.max(+shopState.max || f.max, f.min || 0), f.max || 3000);
    shopState.min = Math.min(Math.max(+shopState.min || 0, 0), shopState.max);
  }catch(e){}
}
/* the price slider must span the real catalogue, not a hardcoded ₹3,000 */
function shopPriceBounds(){
  const f = shopFacets();
  return { min: f.min || 0, max: f.max || 3000 };
}
function fabricOptionsHTML(){
  const f = shopFacets();
  if (!f.fabrics.length) return '';
  return f.fabrics.map(([k, n]) =>
    '<option value="' + esc(k) + '"' + (String(shopState.fabric).toLowerCase() === k ? ' selected' : '') + '>' +
    esc(facetLabel(k)) + ' (' + n + ')</option>').join('');
}
function colourOptionsHTML(){
  const f = shopFacets();
  return f.colours.map(([k, n]) =>
    '<option value="' + esc(k) + '"' + (String(shopState.colour).toLowerCase() === k ? ' selected' : '') + '>' +
    esc(facetLabel(k)) + ' (' + n + ')</option>').join('');
}
function occasionOptionsHTML(){
  /* occasion is derived from the category (occasionOf) — only offer the ones
     that actually exist in the loaded catalogue */
  const have = {};
  try{ (PRODUCTS || []).forEach(p => { if (p && !p.hidden) { const o = occasionOf(p); have[o] = (have[o] || 0) + 1; } }); }catch(e){}
  return ['daily', 'office', 'wedding', 'festival', 'party']
    .filter(o => (have[o] || 0) >= FACET_MIN)
    .map(o => '<option value="' + o + '"' + (shopState.occ === o ? ' selected' : '') + '>' + occLabel(o) + ' (' + have[o] + ')</option>')
    .join('');
}

/* ── active-filter chips (removable) + Clear All ─────────────────────────── */
/* 👚 V88 (owner) — does this saree really come with a blouse piece?
   Read from the product's own `blouse` field: "Blouse piece included",
   "Full set included" and "1.5 m blouse piece" all count; "—" or empty does not.
   Never guessed from price or category. */
function hasBlousePiece(p){
  try{
    const b = String((p && p.blouse) || '').trim().toLowerCase();
    if (!b || b === '—' || b === '-' || b === 'na' || b === 'n/a') return false;
    return /blouse|set|includ/.test(b);
  }catch(e){ return false; }
}
function shopActiveChips(){
  const f = shopFacets();
  const chips = [];
  if (shopState.cat) chips.push(['cat', '📁 ' + catNameOf(shopState.cat)]);
  if (shopState.q) chips.push(['q', '🔍 "' + shopState.q + '"']);
  if (shopState.fabric) chips.push(['fabric', '🧵 ' + facetLabel(shopState.fabric)]);
  if (shopState.colour) chips.push(['colour', '🎨 ' + facetLabel(shopState.colour)]);
  if (shopState.occ) chips.push(['occ', '🎉 ' + occLabel(shopState.occ)]);
  if (shopState.avail) chips.push(['avail', '✅ In stock']);
  if (shopState.blouse) chips.push(['blouse', '👚 ' + t('blousePiece')]);
  const lo = +shopState.min || 0, hi = +shopState.max || 0;
  if (lo > (f.min || 0) || (hi && hi < (f.max || 0))) chips.push(['price', '💰 ' + money(lo) + ' – ' + money(hi || f.max)]);
  if (!chips.length) return '';
  return '<div class="sv-chips" id="activeChips">' +
    chips.map(c => '<button type="button" class="sv-chip" data-unset="' + c[0] + '" aria-label="Remove filter">' + esc(c[1]) + ' ✕</button>').join('') +
    '<button type="button" class="sv-chip sv-clear" data-unset="all">🧹 ' +
      loc('எல்லா filter-ம் அழி', 'అన్ని ఫిల్టర్లు తీసివేయి', 'ಎಲ್ಲಾ ಫಿಲ್ಟರ್ ತೆಗೆಯಿರಿ', 'Clear all filters', 'എല്ലാ ഫിൽട്ടറും മായ്ക്കൂ') + '</button>' +
  '</div>';
}

/* ── honest empty state (Phase 12) ───────────────────────────────────────── */
function shopEmptyHTML(){
  const ask = shopState.q || (shopState.cat ? catNameOf(shopState.cat) : 'sarees');
  return '<div class="sv-empty">' +
    '<div class="sv-e-ic">🪡</div>' +
    '<b>' + loc('சேலை எதுவும் கிடைக்கல', 'ఏ చీర దొరకలేదు', 'ಯಾವುದೇ ಸೀರೆ ಸಿಗಲಿಲ್ಲ', 'No sarees found', 'ഒരു സാരിയും കണ്ടെത്തിയില്ല') + '</b>' +
    '<p>' + loc('வேற search ட்ரை பண்ணுங்க அல்லது filter-ஐ மாத்துங்க.', 'వేరే శోధన ప్రయత్నించండి లేదా ఫిల్టర్ మార్చండి.', 'ಬೇರೆ ಹುಡುಕಾಟ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಫಿಲ್ಟರ್ ಬದಲಿಸಿ.', 'Try another search or adjust your filters.', 'മറ്റൊരു തിരയൽ പരീക്ഷിക്കൂ അല്ലെങ്കിൽ ഫിൽട്ടർ മാറ്റൂ.') + '</p>' +
    '<div class="sv-e-b">' +
      '<button type="button" class="btn btn-maroon" data-unset="all">🧹 ' + loc('Filter-ஐ அழி', 'ఫిల్టర్ తీసివేయి', 'ಫಿಲ್ಟರ್ ತೆಗೆಯಿರಿ', 'Clear Filters', 'ഫിൽട്ടർ മായ്ക്കൂ') + '</button>' +
      '<a class="btn btn-outline" href="shop.html">🛍️ ' + loc('எல்லா சேலைகளும்', 'అన్ని చీరలు', 'ಎಲ್ಲಾ ಸೀರೆಗಳು', 'Explore All Sarees', 'എല്ലാ സാരികളും') + '</a>' +
      '<a class="btn btn-wa" href="' + waLink('Hi SK Sarees! 🙏 I am looking for: ' + ask + '. Please send photos & prices.') + '" target="_blank" rel="noopener">💬 ' + loc('WhatsApp-ல் கேளுங்க', 'WhatsApp లో అడగండి', 'WhatsApp ನಲ್ಲಿ ಕೇಳಿ', 'Ask on WhatsApp', 'WhatsApp-ൽ ചോദിക്കൂ') + '</a>' +
    '</div>' +
  '</div>';
}
function shopSkeletonHTML(n){
  let s = '';
  for (let i = 0; i < (n || 6); i++) s += '<div class="sv-sk"><span class="sv-sk-i"></span><span class="sv-sk-l"></span><span class="sv-sk-l s"></span></div>';
  return s;
}

/* ══════════════ ✨ YOU MAY ALSO LIKE — premium carousel ══════════════
   Uses the EXISTING rec.js similarity engine (content-based attributes +
   her own view/order history). Never the current product, never a duplicate,
   never a hidden product, never an invented one. */
var YMAL_N = 12;
var __ymalOrder = 'match';
function ymalList(p, order){
  try{
    if (!p || !p.id) return [];
    const raw = (window.REC && REC.recommendFor) ? REC.recommendFor(p, 24) : [];
    const seen = {}; const out = [];
    seen[String(p.id)] = 1;
    raw.forEach(r => {
      const x = byId(r && r.id);
      if (!x || x.hidden || seen[String(x.id)]) return;
      seen[String(x.id)] = 1;
      out.push({ p: x, score: +r.score || 0, reason: r.reason || '' });
    });
    if (order === 'asc') out.sort((a, b) => (+a.p.price || 0) - (+b.p.price || 0));
    else if (order === 'desc') out.sort((a, b) => (+b.p.price || 0) - (+a.p.price || 0));
    else out.sort((a, b) => b.score - a.score);
    return out.slice(0, YMAL_N);
  }catch(e){ return []; }
}
function ymalCard(o){
  const p = o.p;
  const price = +p.price || 0, mrp = +p.mrp || 0;
  const pct = mrp > price ? Math.round((mrp - price) / mrp * 100) : 0;
  const out = p.stock != null && +p.stock <= 0;
  const url = productUrl(p);
  return '<article class="yl-card">' +
    '<a class="yl-img" href="' + esc(url) + '" aria-label="' + esc(p.name) + '">' +
      '<img src="' + esc(p.img || IMG_PLACEHOLDER) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
      (pct > 0 && !out ? '<span class="yl-off">' + pct + '% OFF</span>' : '') +
      (out ? '<span class="yl-out">' + loc('இருப்பு இல்லை', 'స్టాక్ లేదు', 'ಸ್ಟಾಕ್ ಇಲ್ಲ', 'Out of stock', 'സ്റ്റോക്ക് ഇല്ല') + '</span>' : '') +
      (o.score ? '<span class="yl-match">' + o.score + '% ' + loc('பொருத்தம்', 'సరిపోలిక', 'ಹೊಂದಾಣಿಕೆ', 'match', 'പൊരുത്തം') + '</span>' : '') +
    '</a>' +
    '<div class="yl-b">' +
      '<h3 class="yl-n"><a href="' + esc(url) + '">' + esc(smartTitle(p)) + '</a></h3>' +
      '<p class="yl-id">' + esc(p.sku || p.id || '') + (o.reason ? ' · ' + esc(o.reason) : '') + '</p>' +
      '<p class="yl-price"><b>' + money(price) + '</b>' + (pct > 0 ? '<s>' + money(mrp) + '</s>' : '') + '</p>' +
      (p.stock != null && +p.stock > 0 && +p.stock <= 5 ? '<p class="yl-stock">🔥 ' + loc('கடைசி ' + p.stock + ' மட்டும்', 'చివరి ' + p.stock + ' మాత్రమే', 'ಕೊನೆಯ ' + p.stock + ' ಮಾತ್ರ', 'Only ' + p.stock + ' left', 'വെറും ' + p.stock + ' എണ്ണം') + '</p>' : '') +
      '<div class="yl-a">' +
        '<button type="button" class="yl-cart" data-add="' + esc(p.id) + '">🛒 ' + loc('கார்ட்', 'కార్ట్', 'ಕಾರ್ಟ್', 'Add', 'കാർട്ട്') + '</button>' +
        (out ? '<a class="yl-buy dis" href="' + esc(url) + '">' + loc('விவரம்', 'వివరాలు', 'ವಿವರ', 'Details', 'വിവരങ്ങൾ') + '</a>'
             : '<button type="button" class="yl-buy" data-buynow="' + esc(p.id) + '" data-qty="1">' + loc('இப்போதே வாங்க', 'ఇప్పుడే కొనండి', 'ಈಗಲೇ ಖರೀದಿಸಿ', 'Buy Now', 'ഇപ്പോൾ വാങ്ങൂ') + '</button>') +
      '</div>' +
    '</div>' +
  '</article>';
}
function renderYmal(p){
  const host = document.getElementById('recSection');
  if (!host) return false;
  if (!p || !p.id) return false;
  const items = ymalList(p, __ymalOrder);
  if (!items.length){
    /* no honest recommendation → no section at all (never filler products) */
    host.innerHTML = '';
    return true;
  }
  const opt = (k, lab) => '<button type="button" class="yl-o' + (__ymalOrder === k ? ' on' : '') + '" data-ylsort="' + k + '">' + lab + '</button>';
  host.innerHTML =
    '<section class="yl">' +
      '<div class="yl-hd">' +
        '<div class="yl-t">' +
          '<h2>' + loc('இதையும் விரும்பலாம்', 'మీకు ఇవి కూడా నచ్చవచ్చు', 'ನಿಮಗೂ ಇವು ಇಷ್ಟವಾಗಬಹುದು', 'You May Also Like', 'നിങ്ങൾക്കും ഇത് ഇഷ്ടപ്പെടാം') + '</h2>' +
          '<p>' + loc('உங்களுக்காக தேர்ந்தெடுக்கப்பட்ட அழகான சேலைகள்', 'మీ కోసం ఎంపిక చేసిన అందమైన చీరలు', 'ನಿಮಗಾಗಿ ಆಯ್ದ ಸುಂದರ ಸೀರೆಗಳು', 'Discover more beautiful sarees selected for you', 'നിനക്കായി തിരഞ്ഞെടുത്ത സുന്ദരമായ സാരികൾ') + '</p>' +
        '</div>' +
        '<div class="yl-ctl">' +
          '<div class="yl-sort" role="group" aria-label="Sort recommendations">' +
            opt('match', '✨ ' + loc('பொருத்தம்', 'సరిపోలిక', 'ಹೊಂದಾಣಿಕೆ', 'Best match', 'പൊരുത്തം')) +
            opt('asc', '₹ ' + loc('குறைவு → அதிகம்', 'తక్కువ → ఎక్కువ', 'ಕಡಿಮೆ → ಹೆಚ್ಚು', 'Low → High', 'കുറവ് → കൂടിയത്')) +
            opt('desc', '₹ ' + loc('அதிகம் → குறைவு', 'ఎక్కువ → తక్కువ', 'ಹೆಚ್ಚು → ಕಡಿಮೆ', 'High → Low', 'കൂടിയത് → കുറവ്')) +
          '</div>' +
          '<div class="yl-nav">' +
            '<button type="button" class="yl-ar" data-ylnav="-1" aria-label="Previous">‹</button>' +
            '<button type="button" class="yl-ar" data-ylnav="1" aria-label="Next">›</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="yl-rail" id="ylRail" tabindex="0" aria-label="Recommended sarees, swipe or use arrow keys">' +
        items.map(ymalCard).join('') +
      '</div>' +
      '<div class="yl-dots" id="ylDots" aria-hidden="true">' + items.map((_, i) => '<i' + (i === 0 ? ' class="on"' : '') + '></i>').join('') + '</div>' +
    '</section>';
  bindYmal(p);
  return true;
}
function bindYmal(p){
  const rail = document.getElementById('ylRail');
  if (!rail) return;
  bindV68Clicks();   /* 👁 Quick View on the recommendation cards */
  /* arrows (desktop) — one card width per tap, native smooth scroll */
  document.querySelectorAll('[data-ylnav]').forEach(b => {
    b.addEventListener('click', () => {
      try{
        const card = rail.querySelector('.yl-card');
        const step = (card ? card.getBoundingClientRect().width : 240) + 12;
        rail.scrollBy({ left: (+b.dataset.ylnav || 1) * step, behavior: 'smooth' });
      }catch(e){}
    });
  });
  /* sort control — re-render from the same engine, no extra network work */
  document.querySelectorAll('[data-ylsort]').forEach(b => {
    b.addEventListener('click', () => {
      __ymalOrder = b.dataset.ylsort || 'match';
      const x = rail.scrollLeft;
      renderYmal(p);
      try{ const r2 = document.getElementById('ylRail'); if (r2) r2.scrollLeft = x; }catch(e){}
      try{ track('ymal_sort', { order: __ymalOrder, product: p && p.id }); }catch(e){}
    });
  });
  /* scroll dots (mobile indicator) — throttled to animation frames */
  const dots = document.getElementById('ylDots');
  if (dots){
    let raf = 0;
    rail.addEventListener('scroll', () => {
      if (raf) return;
      raf = (window.requestAnimationFrame || setTimeout)(() => {
        raf = 0;
        try{
          const cards = rail.querySelectorAll('.yl-card');
          if (!cards.length) return;
          const w = cards[0].getBoundingClientRect().width + 12;
          const i = Math.min(cards.length - 1, Math.max(0, Math.round(rail.scrollLeft / w)));
          dots.querySelectorAll('i').forEach((d, n) => d.classList.toggle('on', n === i));
        }catch(e){}
      }, 60);
    }, { passive: true });
  }
  /* arrow keys when the rail has focus (desktop accessibility) */
  rail.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    try{
      const card = rail.querySelector('.yl-card');
      const step = (card ? card.getBoundingClientRect().width : 240) + 12;
      rail.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * step, behavior: 'smooth' });
      e.preventDefault();
    }catch(err){}
  });
}

/* ============================ SHOP ============================ */
let shopState = { cat: '', q: '', fabric: '', colour: '', occ: '', avail: false, blouse: false, min: 0, max: 0, sort: 'viewed', shown: 12, list: [] };   /* 🛍️ V68: max 0 = "whatever the catalogue really costs" (shopPriceBounds) */   /* 🔥 default = most viewed */
/* 🖼️ category-folder hero image — a real saree photo from THAT category
   (fallback: any product, then the share banner). Also used for og:image. */
function catHeroImage(slug){
  /* 🖼️ SAME image as the folder page's og:image → what she SHARES is what
     she SEES (category product photo; share-banner for empty categories) */
  try{
    const inCat = PRODUCTS.find(p => !p.hidden && p.cat === slug && p.img);
    return inCat ? inCat.img : 'share-banner.jpg';
  }catch(e){ return 'share-banner.jpg'; }
}
/* ══════════════════════════════════════════════════════════════════════════
   V54 — SHOP PAGE in the marketplace grid style (Sort · Category · Gender ·
   Filters bar + clean 2-column cards).  Only REAL data is shown:
     • price / strike / % off      → the product itself
     • “₹X with 1 Special Offer”   → only when a real discount exists (🚫 V71:
                                     the automatic 5% online discount is gone, so
                                     mscOfferPrice() now returns the plain price
                                     and the offer line disappears by itself)
     • rating + count              → ONLY reviews customers actually wrote
     • 🏪 Salem badge              → the real shop
   ══════════════════════════════════════════════════════════════════════════ */
function mscOfferPrice(p){
  try{
    const off = Math.min(CONFIG.onlineDiscountCap || 999999, Math.round((+p.price || 0) * (CONFIG.onlineDiscount || 0) / 100));
    return Math.max(1, (+p.price || 0) - off);
  }catch(e){ return +p.price || 0; }
}
function mscCardHTML(p){
  const price = +p.price || 0;
  const mrp = +p.mrp || 0;
  const pct = mrp > price ? Math.round((mrp - price) / mrp * 100) : 0;
  const offer = mscOfferPrice(p);
  const revs = realRevCount(p);
  const avg = realAvgRating(p);
  const out = p.stock != null && +p.stock <= 0;
  const wish = Store.wish.includes(p.id);
  return '<article class="msc' + (out ? ' out' : '') + '" data-purl="' + esc(productUrl(p)) + '">' +
    '<a class="msc-img" href="' + esc(productUrl(p)) + '" data-qv="' + esc(p.id) + '" data-url="' + esc(productUrl(p)) + '" aria-label="' + esc(p.name) + '">' +
      '<img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
      '<span class="card-heart' + (wish ? ' on' : '') + '" data-wish="' + esc(p.id) + '" role="button" aria-label="Wishlist">' + (wish ? '❤️' : '🤍') + '</span>' +
      (out ? '<span class="msc-out">' + loc('இருப்பு இல்லை', 'స్టాక్ లేదు', 'ಸ್ಟಾಕ್ ಇಲ್ಲ', 'Out of stock', 'സ്റ്റോക്ക് ഇല്ല') + '</span>' : '') +
    '</a>' +
    '<div class="msc-b">' +
      /* 🏷️ V89 (owner: "shop page la product title varama SK Sarees nu varuthu") —
         the card now leads with the real saree name; the store name stays as the
         small brand line above it, exactly like the marketplace cards do. */
      '<a class="msc-brand" href="' + esc(productUrl(p)) + '">SK Sarees</a>' +
      '<a class="msc-t" href="' + esc(productUrl(p)) + '">' + esc(String(smartTitle(p)).split(' | ')[0]) + '</a>' +
      '<div class="msc-price"><b>' + money(price) + '</b>' +
        (pct > 0 ? '<s>' + money(mrp) + '</s><em>' + pct + '% off</em>' : '') + '</div>' +
      (offer < price ? '<div class="msc-offer">' + money(offer) + ' ' + loc('1 ஆஃபருடன்', '1 ఆఫర్‌తో', '1 ಆಫರ್ ಜೊತೆ', 'with 1 Special Offer', '1 ഓഫറോടെ') + '</div>' : '') +
      '<p class="msc-code">' + esc(p.sku || p.id || '') + '</p>' +
      cardSpecHTML(p) +
      '<div class="msc-act">' +
        '<button type="button" class="msc-qv" data-yqv="' + esc(p.id) + '" aria-label="Quick view">👁</button>' +
        (out ? '' : '<button type="button" class="msc-add" data-add="' + esc(p.id) + '">🛒 ' + loc('கார்ட்', 'కార్ట్', 'ಕಾರ್ಟ್', 'Add', 'കാർട്ട്') + '</button>' +
                    '<button type="button" class="msc-buy" data-buynow="' + esc(p.id) + '" data-qty="1">' + loc('இப்போதே வாங்க', 'ఇప్పుడే కొనండి', 'ಈಗಲೇ ಖರೀದಿಸಿ', 'Buy Now', 'ഇപ്പോൾ വാങ്ങൂ') + '</button>') +
      '</div>' +
      '<div class="msc-foot">' +
        (revs > 0 && avg > 0
          ? '<span class="msc-rate">' + avg.toFixed(1) + ' ★</span><span class="msc-cnt">(' + revs + ')</span>'
          : '<span class="msc-new">✨ ' + loc('புதியது', 'కొత్తది', 'ಹೊಸದು', 'New', 'പുതിയത്') + '</span>') +
        '<span class="msc-trust">🏪 Salem</span>' +
      '</div>' +
    '</div>' +
  '</article>';
}
/* the Sort / Category / Gender / Filters bar */
function mshopBarHTML(){
  const cat = CATEGORIES.find(c => c.slug === shopState.cat);
  return '<div class="mshop-bar">' +
    '<button type="button" class="mshop-b" data-msbtn="sort"><span class="mshop-ic">⇅</span>' + loc('வரிசை', 'క్రమం', 'ಕ್ರಮ', 'Sort', 'ക്രമം') + '</button>' +
    '<button type="button" class="mshop-b" data-msbtn="cat"><span class="mshop-t">' + (cat ? esc(cat.name) : loc('வகை', 'వర్గం', 'ವರ್ಗ', 'Category', 'വിഭാഗം')) + '</span><span class="mshop-c">▾</span></button>' +
    '<button type="button" class="mshop-b" data-msbtn="gender"><span class="mshop-t">' + loc('யாருக்கு', 'ఎవరికి', 'ಯಾರಿಗೆ', 'Gender', 'ആർക്ക്') + '</span><span class="mshop-c">▾</span></button>' +
    '<button type="button" class="mshop-b" data-msbtn="filters"><span class="mshop-ic">⚙</span>' + loc('பில்டர்', 'ఫిల్టర్', 'ಫಿಲ್ಟರ್', 'Filters', 'ഫിൽട്ടർ') + '</button>' +
  '</div>';
}
function mshopSheet(kind){
  try{
    if (kind === 'sort'){
      const opts = [['viewed', '🔥 ' + loc('அதிகம் பார்த்தது', 'ఎక్కువ చూసినవి', 'ಹೆಚ್ಚು ನೋಡಿದ', 'Most viewed', 'കൂടുതൽ കണ്ടത്')],
                    ['price-asc', '₹ ' + loc('குறைவு → அதிகம்', 'తక్కువ → ఎక్కువ', 'ಕಡಿಮೆ → ಹೆಚ್ಚು', 'Price: Low → High', 'കുറവ് → കൂടുതൽ')],
                    ['price-desc', '₹ ' + loc('அதிகம் → குறைவு', 'ఎక్కువ → తక్కువ', 'ಹೆಚ್ಚು → ಕಡಿಮೆ', 'Price: High → Low', 'കൂടുതൽ → കുറവ്')],
                    ['discount', '🔥 ' + loc('அதிக தள்ளுபடி', 'ఎక్కువ డిస్కౌంట్', 'ಹೆಚ್ಚು ರಿಯಾಯಿತಿ', 'Biggest discount', 'കൂടുതൽ ഡിസ്കൗണ്ട്')]];
      openModal('<div class="msheet"><b class="msheet-h">' + loc('வரிசைப்படுத்து', 'క్రమబద్ధీకరించు', 'ಕ್ರಮಗೊಳಿಸಿ', 'Sort by', 'ക്രമീകരിക്കൂ') + '</b>' +
        opts.map(o => '<button type="button" class="msheet-r' + (shopState.sort === o[0] ? ' on' : '') + '" data-mssort="' + o[0] + '">' + o[1] + (shopState.sort === o[0] ? ' ✓' : '') + '</button>').join('') +
        '</div>');
      return;
    }
    if (kind === 'cat' || kind === 'gender'){
      /* 🛍️ V68 — liveCategories(): only real ones, plus gayathri-silk / combo
         which were missing from CATEGORIES and had no door at all. */
      let list = liveCategories();
      if (kind === 'gender'){
        /* every saree we sell is for women — say it honestly and show the
           women/kids groups only */
        list = list.filter(c => !/men|dhoti/i.test(c.slug));
      }
      openModal('<div class="msheet"><b class="msheet-h">' + (kind === 'cat' ? loc('வகை', 'వర్గం', 'ವರ್ಗ', 'Category', 'വിഭാഗം') : loc('யாருக்கு', 'ఎవరికి', 'ಯಾರಿಗೆ', 'Gender', 'ആർക്ക്')) + '</b>' +
        (kind === 'gender' ? '<p class="msheet-sub">' + loc('எங்க சேலைகள் எல்லாமே பெண்களுக்கானது 🩷', 'మా చీరలు అన్నీ మహిళల కోసమే 🩷', 'ನಮ್ಮ ಸೀರೆಗಳೆಲ್ಲಾ ಮಹಿಳೆಯರಿಗಾಗಿ 🩷', 'All our sarees are for women 🩷', 'ഞങ്ങളുടെ സാരികളെല്ലാം സ്ത്രീകൾക്കുള്ളതാണ് 🩷') + '</p>' : '') +
        '<button type="button" class="msheet-r' + (!shopState.cat ? ' on' : '') + '" data-mscat="">' + loc('எல்லாம்', 'అన్నీ', 'ಎಲ್ಲಾ', 'All', 'എല്ലാം') + '</button>' +
        list.map(c => '<button type="button" class="msheet-r' + (shopState.cat === c.slug ? ' on' : '') + '" data-mscat="' + esc(c.slug) + '">' + c.emoji + ' ' + esc(c.name) + '</button>').join('') +
        '</div>');
      return;
    }
    /* 🛍️ V68 — Phase 11: a real bottom-sheet filter panel.
       Same auto-derived facets as the desktop panel: a value only appears if
       at least FACET_MIN sarees really carry it, and every chip shows its
       count so she can see what she will get before she taps. */
    if (kind === 'filters'){
      const f = shopFacets();
      const chipRow = (attr, key, cur, opts) => opts.length ? (
        '<b class="msheet-l">' + key + '</b>' +
        '<div class="msheet-chips">' +
          '<button type="button" class="msheet-c' + (!cur ? ' on' : '') + '" data-' + attr + '="">' +
            loc('எல்லாம்', 'అన్నీ', 'ಎಲ್ಲಾ', 'All', 'എല്ലാം') + '</button>' +
          opts.map(o => '<button type="button" class="msheet-c' + (String(cur).toLowerCase() === o[0] ? ' on' : '') +
            '" data-' + attr + '="' + esc(o[0]) + '">' + esc(facetLabel(o[0])) + ' <small>' + o[1] + '</small></button>').join('') +
        '</div>') : '';
      openModal('<div class="msheet msheet-f">' +
        '<b class="msheet-h">⚙ ' + loc('பில்டர்', 'ఫిల్టర్‌లు', 'ಫಿಲ್ಟರ್‌ಗಳು', 'Filters', 'ഫിൽട്ടറുകൾ') + '</b>' +
        chipRow('msfab', '🧵 ' + loc('துணி', 'ఫ్యాబ్రిక్', 'ಬಟ್ಟೆ', 'Fabric', 'ഫാബ്രിക്'), shopState.fabric, f.fabrics) +
        chipRow('mscol', '🎨 ' + loc('நிறம்', 'రంగు', 'ಬಣ್ಣ', 'Colour', 'നിറം'), shopState.colour, f.colours) +
        chipRow('msocc', '🎉 ' + loc('நிகழ்வு', 'సందర్భం', 'ಸಂದರ್ಭ', 'Occasion', 'അവസരം'), shopState.occ,
          f.cats.map(c => [occasionOf({ cat: c[0] }), c[1]]).filter((v, i, a) => v[0] && a.findIndex(x => x[0] === v[0]) === i)) +
        '<b class="msheet-l">💰 ' + loc('விலை', 'ధర', 'ಬೆಲೆ', 'Price', 'വില') + '</b>' +
        '<div class="msheet-chips">' +
          '<button type="button" class="msheet-c' + (!(+shopState.min > 0) && +shopState.max >= f.max ? ' on' : '') + '" data-msband="">' +
            loc('எல்லா விலை', 'అన్ని ధరలు', 'ಎಲ್ಲಾ ಬೆಲೆ', 'Any price', 'എല്ലാ വില') + '</button>' +
          f.bands.map(b => '<button type="button" class="msheet-c' + ((+shopState.min === b[0] && +shopState.max === b[1]) ? ' on' : '') +
            '" data-msband="' + b[0] + '-' + b[1] + '">₹' + b[0] + '–' + b[1] + ' <small>' + b[2] + '</small></button>').join('') +
        '</div>' +
        /* 👚 V88 — blouse piece filter in the mobile sheet too (no feature stripping) */
        '<button type="button" class="msheet-r' + (shopState.blouse ? ' on' : '') + '" data-msblouse="1">' +
          '👚 ' + t('blousePiece') + (shopState.blouse ? ' ✓' : '') + '</button>' +
        '<button type="button" class="msheet-r' + (shopState.avail ? ' on' : '') + '" data-msavail="1">' +
          '✅ ' + loc('இருப்பில் உள்ளவை மட்டும்', 'స్టాక్‌లో ఉన్నవి మాత్రమే', 'ಸ್ಟಾಕ್‌ನಲ್ಲಿರುವವು ಮಾತ್ರ', 'In stock only', 'സ്റ്റോക്കിൽ ഉള്ളവ മാത്രം') +
          (shopState.avail ? ' ✓' : '') + '</button>' +
        '<div class="msheet-acts">' +
          '<button type="button" class="msheet-reset" data-msreset="1">🧹 ' + loc('அழி', 'రీసెట్', 'ರೀಸೆಟ್', 'Reset', 'റീസെറ്റ്') + '</button>' +
          '<button type="button" class="msheet-apply" data-msapply="1">' + loc('பாருங்க', 'చూడండి', 'ನೋಡಿ', 'Show sarees', 'കാണൂ') +
            ' (<span id="msheetN">' + (shopState.list || []).length + '</span>)</button>' +
        '</div>' +
      '</div>');
      return;
    }
    /* anything else → open the existing filter panel and scroll to it */
    const det = document.querySelector('.shop-filters');
    if (det){ det.open = true; try{ det.scrollIntoView({ behavior: 'smooth', block: 'start' }); }catch(e){ det.scrollIntoView(); } }
    else toast('⚙ ' + loc('பில்டர் கீழே இருக்கு', 'ఫిల్టర్ కింద ఉంది', 'ಫಿಲ್ಟರ್ ಕೆಳಗಿದೆ', 'Filters are below', 'ഫിൽട്ടർ താഴെയുണ്ട്'));
  }catch(e){}
}

function renderShop(){
  /* 🛍️ V68 — the price ceiling comes from the REAL catalogue, and any filter
     value that has no products behind it is dropped instead of emptying the
     grid (that was the "No sarees found" trap: Linen / Organza / Net do not
     exist in this catalogue at all). */
  try{
    const __pb = shopPriceBounds();
    if (!(+shopState.max > 0) || +shopState.max > __pb.max) shopState.max = __pb.max;
    if (+shopState.min > shopState.max) shopState.min = 0;
    shopGuardState();
  }catch(e){}
  const app = document.getElementById('app'); if (!app) return;
  const params = safeParams();
  const cq = params.get('cat');
  if (cq && (cq === 'elampillai' || CATEGORIES.some(c => c.slug === cq))) shopState.cat = cq;  /* ignore unknown/festival slugs */
  /* 📁 category-folder pages (e.g. /kanchipuram-sarees/) preset the filter */
  else if (window.__CAT_PRESET && CATEGORIES.some(c => c.slug === window.__CAT_PRESET)) shopState.cat = window.__CAT_PRESET;
  const sq = params.get('q');
  if (sq) shopState.q = sq;                     /* search by name/SKU/colour from index */
  const smx = params.get('max');
  if (smx && +smx > 0) shopState.max = +smx;    /* price filter chips from the homepage */
  const smn = params.get('min');
  if (smn && +smn >= 0) shopState.min = +smn;   /* price RANGE chips (₹500–₹999 etc.) */
  /* 🔎 V33 deep-links from the home "Find Your Perfect Saree" panel */
  const fq2 = params.get('fabric'); if (fq2) shopState.fabric = fq2;
  const cq2 = params.get('colour'); if (cq2) shopState.colour = cq2;
  const oq2 = params.get('occ'); if (oq2) shopState.occ = oq2;
  if (params.get('avail') === '1') shopState.avail = true;
  /* 👚 V88 — "Blouse Piece Included" (deep-linked from the home quick filters) */
  if (params.get('blouse') === '1') shopState.blouse = true;
  /* 🎨 unique colours across the live catalog (drives the Colour filter) */
  const allColours = [];
  try{
    PRODUCTS.forEach(p => (p.colors || []).forEach(c => { c = String(c).trim(); if (c && allColours.indexOf(c) === -1) allColours.push(c); }));
  }catch(e){}
  const colOpts = allColours.map(c => '<option value="' + esc(c) + '"' + (shopState.colour === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  /* 🔍 smart suggestions — product names / SKUs / colours appear as you type */
  const suggest = [];
  try{
    PRODUCTS.filter(p => !p.hidden).slice(0, 40).forEach(p => {
      [p.name, p.color, p.sku].forEach(v => { v = String(v || '').trim(); if (v && suggest.indexOf(v) === -1) suggest.push(v); });
    });
  }catch(e){}
  const datalist = suggest.length ? '<datalist id="searchSuggest">' + suggest.map(s => '<option value="' + esc(s) + '">').join('') + '</datalist>' : '';
  /* 📁 category-folder page = CLEAN LANDING: hero image + grid only
     (search, chips, filters removed — the sarees are the hero) */
  const presetCat = (window.__CAT_PRESET && CATEGORIES.find(c => c.slug === window.__CAT_PRESET)) || null;
  const crumbCat = presetCat || CATEGORIES.find(c => c.slug === shopState.cat) || null;
  app.innerHTML =
    '<div class="wrap page">' +
      /* 🧭 V81 (CRO spec) — a visible breadcrumb, matching the JSON-LD one */
      '<nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">🏠 ' + loc('ஹோம்', 'హోమ్', 'ಹೋಮ್', 'Home', 'ഹോം') + '</a><span>›</span><a href="shop.html">' + loc('கடை', 'షాప్', 'ಶಾಪ್', 'Shop', 'കട') + '</a>' +
      (crumbCat ? '<span>›</span><b id="crumbCat">' + esc(crumbCat.name) + '</b>' : '<b id="crumbCat" hidden></b>') + '</nav>' +
      /* 🧻 V97 (owner): the shop hero banner is gone — the page opens with
         the Shop All Sarees heading + search. A category folder keeps its
         own photo hero. */
      (presetCat
        ? '<div class="cat-hero"><img class="cat-hero-img" src="' + esc(catHeroImage(presetCat.slug)) + '" alt="' + esc(presetCat.name) + '" fetchpriority="high" decoding="async" onload="imgLoaded(this)" onerror="imgSafe(this)">' +
            '<div class="cat-hero-over"><span class="ch-kick">' + presetCat.emoji + ' SK Sarees</span>' +
            '<h1>' + esc(presetCat.name) + '</h1>' +
            '<p>🔒 Secure UPI • 🚚 Fast Delivery • ↩️ Easy Returns</p></div></div>'
        : '<div class="v95-h1row"><span class="v95-h1-ic" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1.2 13H4.8L6 7z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></svg></span><h1>Shop All Sarees</h1></div>' +
          '<div class="v95-h1-div" aria-hidden="true"></div>') +
      '<div class="v95-search">' +
        '<svg class="v95-s-ic" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>' +
        '<input id="shopSearch" list="searchSuggest" type="search" placeholder="Search sarees, fabric, colour… (suggestions as you type)">' +
      '</div>' + datalist +
      mshopBarHTML() +
      '<div id="priceBands" class="sv-bands">' + shopFacets().bands.map(b =>
        '<button type="button" class="sv-band' + ((+shopState.min === b[0] && +shopState.max === b[1]) ? ' on' : '') + '" data-band="' + b[0] + '-' + b[1] + '">' +
        money(b[0]) + ' – ' + money(b[1]) + ' <em>(' + b[2] + ')</em></button>').join('') + '</div>' +
      '<div id="activeChips">' + shopActiveChips() + '</div>' +
      /* 🛍️ V68 — discovery rails (only when she is not filtering) */
      '<div id="shopRails">' + shopRailsHTML() + '</div>' +
      '<p class="small muted" id="countLbl" style="margin:12px 0 6px">⏳ Loading sarees…</p>' +
      '<div class="mshop-grid" id="grid"></div>' +
      '<div style="text-align:center;margin-top:10px"><button type="button" class="btn btn-outline" id="loadMore" style="width:auto;min-width:200px">Load More ↓</button></div>' +
      '<div id="shopSentinel" style="height:1px"></div>' +
      '<div id="empty" style="display:none"></div>' +
      trustSecHTML() +
      /* 🧻 V97 (owner): "Keep Browsing", "Picked For You" and "Most/Recently
         Viewed" sections removed from the shop page — they duplicated the
         rails that are also gone. Liked Sarees + trust strip stay. */
      likedSareesHTML() +      /* ❤️ "{Name}'s Liked Sarees" */
    '</div>';
  drawChips();
  bindShop();
  updateShopList();
}
function drawChips(){
  const chips = document.getElementById('catChips'); if (!chips) return;
  /* 🛟 hide categories with ZERO products — a customer can never land on an empty grid */
  const live = liveCategories();   /* 🛍️ V68 — + the catalogue categories that were missing from CATEGORIES (gayathri-silk, combo) */
  chips.innerHTML = '<button type="button" class="chip' + (!shopState.cat ? ' on' : '') + '" data-cat="">All</button>' +
    live.map(c => '<button type="button" class="chip' + (shopState.cat === c.slug ? ' on' : '') + '" data-cat="' + c.slug + '">' + c.emoji + ' ' + catName(c) + '</button>').join('');
  /* 🧭 V81 — the breadcrumb follows the chosen category */
  try{
    const cc = document.getElementById('crumbCat');
    if (cc){ const c = CATEGORIES.find(x => x.slug === shopState.cat); cc.textContent = c ? catName(c) : ''; cc.hidden = !c; }
  }catch(e){}
}
/* 🛍️ V68 — one document-level click binder shared by every V68 surface:
   the shop page, the PDP "You May Also Like" rail and any future card grid.
   Guarded so re-rendering (filters, sort, Load More) never stacks handlers.
   Quick View must work on the product page too — it used to be wired only
   inside bindShop(), so a recommendation's 👁 did nothing there. */
/* 🛍️ V68 — SHOP DISCOVERY RAILS (Phase 10).
   Three rails, each rendered ONLY when real data supports it:
     👀 Recently Viewed  — her own browsing history on this device
     ❤️ Your Wishlist    — sarees she actually saved
     ✨ Picked For You   — rec.js similarity from the last saree she opened
   There is no "Best Sellers" rail: this store has no real sales/view data on
   the client, so inventing one would be a lie. While she is filtering or
   searching, the rails step aside — she asked for something specific. */
function shopRailsHTML(){
  try{
    if (shopState.q || shopState.cat || shopState.fabric || shopState.colour || shopState.occ ||
        shopState.avail || (+shopState.min > 0) || (+shopState.max > 0 && +shopState.max < shopPriceBounds().max)) return '';
    const seen = {};
    const uniq = list => (list || []).filter(p => {
      if (!p || p.hidden || !p.id || seen[p.id]) return false;
      seen[p.id] = 1; return true;
    });
    let rv = [];
    try{ rv = JSON.parse(localStorage.getItem('sk_recent') || '[]'); }catch(e){}
    const viewed = uniq((Array.isArray(rv) ? rv : []).map(byId));
    const wish = uniq((Store.wish || []).map(byId));
    let picks = [];
    try{
      const seedP = viewed[0] || wish[0];
      if (seedP && window.REC && REC.recommendFor){
        picks = uniq((REC.recommendFor(seedP, 12) || []).map(o => byId(o && o.id)));
      }
    }catch(e){}
    const rail = (icon, title, list, trackName, max) => {
      if (list.length < 2) return '';   /* a rail of one is not a rail */
      return '<section class="sv-rail-sec" data-rail="' + trackName + '">' +
        '<h3 class="sv-rail-h">' + icon + ' ' + title +
          '<a class="sv-rail-all" href="shop.html">' + loc('எல்லாம்', 'అన్నీ', 'ಎಲ್ಲಾ', 'View all', 'എല്ലാം') + ' →</a></h3>' +
        '<div class="sv-rail">' + list.slice(0, max || 10).map(p =>
          '<div class="sv-rc">' + mscCardHTML(p) + '</div>').join('') + '</div>' +
      '</section>';
    };
    /* 📈 V81 (CRO spec) — discovery rails, each gated on REAL data:
       Trending = the shop's own view/like counters, New = admin's New badge,
       Best Sellers = products that actually carry customer reviews. */
    let stats0 = null;
    try{ stats0 = LS.get('sk_reel_counts_cache', null) || {}; }catch(e){ stats0 = {}; }
    const vc0 = (stats0 && stats0.c) || {}; const vv0 = (stats0 && stats0.v) || {};
    const trend = uniq(PRODUCTS.filter(p => p && !p.hidden && ((+vv0[p.id] || 0) * 2 + (+vc0[p.id] || 0) * 3) > 0)
      .sort((a, b) => ((+vv0[b.id] || 0) * 2 + (+vc0[b.id] || 0) * 3) - ((+vv0[a.id] || 0) * 2 + (+vc0[a.id] || 0) * 3)));
    const fresh = uniq(PRODUCTS.filter(p => p && !p.hidden && p.badge === 'New'));
    const bests = uniq(PRODUCTS.filter(p => p && !p.hidden && (+p.reviews || 0) > 0).sort((a, b) => (b.reviews || 0) - (a.reviews || 0)));
    /* 🧻 V97 (owner): New Arrivals / Recently Viewed / Picked For You rails
       removed — the shop opens straight onto the grid. Trending, Best Sellers
       and the wishlist rail stay (real data only). */
    return rail('🔥', loc('இப்போது ட்ரெண்டிங்', 'ఇప్పుడు ట్రెండింగ್', 'ಈಗ ಟ್ರೆಂಡಿಂಗ್', 'Trending Now', 'ഇപ്പോൾ ട്രെൻഡിംഗ്'), trend, 'trending') +
           rail('🏆', loc('பெஸ்ட் செல்லர்கள்', 'బెస్ట్ సెల్లర్లు', 'ಬೆಸ್ಟ್ ಸೆಲ್ಲರ್‌ಗಳು', 'Best Sellers', 'ബെസ്റ്റ് ಸെല്ലറുകൾ'), bests, 'best', 12) +
           rail('❤️', likedSareesTitle(), wish, 'wish');
  }catch(e){ return ''; }
}
/* 🧹 V88 — removing an active filter chip must STICK.
   renderShop() re-reads the URL on every render (that is how deep links from the
   home quick filters work), so a chip that only cleared shopState was silently
   re-applied from ?blouse=1&avail=1 the moment the grid repainted. The chip's own
   params are now dropped from the address bar first, so the URL and the visible
   chips always agree — and a shared/refreshed link keeps the filter she kept. */
const SHOP_PARAM_OF = { cat: ['cat'], q: ['q'], fabric: ['fabric'], colour: ['colour'],
  occ: ['occ'], avail: ['avail'], blouse: ['blouse'], price: ['min', 'max'] };
function shopStripParams(key){
  try{
    const keys = (key === 'all')
      ? ['cat', 'q', 'fabric', 'colour', 'occ', 'avail', 'blouse', 'min', 'max']
      : (SHOP_PARAM_OF[key] || []);
    if (!keys.length) return;
    const u = new URL(location.href);
    let hit = false;
    keys.forEach(k => { if (u.searchParams.has(k)) { u.searchParams.delete(k); hit = true; } });
    if (!hit) return;
    const qs = u.searchParams.toString();
    const next = u.pathname + (qs ? '?' + qs : '') + u.hash;
    if (window.history && history.replaceState) history.replaceState(null, '', next);
  }catch(e){}
}
function bindV68Clicks(){
  if (window.__v68ClicksBound) return;
  window.__v68ClicksBound = true;
  document.addEventListener('click', e => {
    const un = e.target.closest('[data-unset]');
    if (un){
      const k = un.dataset.unset;
      if (k === 'all'){ shopState.q = ''; shopState.fabric = ''; shopState.colour = ''; shopState.occ = ''; shopState.avail = false; shopState.blouse = false; shopState.cat = ''; shopState.min = 0; shopState.max = shopPriceBounds().max; }
      else if (k === 'blouse'){ shopState.blouse = false; }
      else if (k === 'price'){ shopState.min = 0; shopState.max = shopPriceBounds().max; }
      else if (k === 'avail'){ shopState.avail = false; }
      else { shopState[k] = ''; }
      shopState.shown = 12;
      shopStripParams(k);        /* 🧹 V88 — otherwise the URL puts the chip back */
      try{ track('filter_used', { type: 'unset', value: k }); }catch(err){}
      renderShop();
      return;
    }
    const band = e.target.closest('[data-band]');
    if (band){
      const parts = String(band.dataset.band).split('-');
      const on = band.classList.contains('on');
      shopState.min = on ? 0 : (+parts[0] || 0);
      shopState.max = on ? shopPriceBounds().max : (+parts[1] || shopPriceBounds().max);
      shopState.shown = 12;
      try{ track('filter_used', { type: 'price-band', value: band.dataset.band }); }catch(err){}
      renderShop();
      return;
    }
    const qv = e.target.closest('[data-yqv]');
    if (qv){ e.preventDefault(); try{ openQuickView(qv.dataset.yqv); }catch(err){} }
  });
}
function bindShop(){
  const el = (id) => document.getElementById(id);
  if (el('shopSearch')){
    el('shopSearch').value = shopState.q || '';
    el('shopSearch').addEventListener('input', e => { shopState.q = e.target.value; shopState.shown = 12; updateShopList(); });
  }
  if (el('fFilter')) el('fFilter').addEventListener('change', e => { shopState.fabric = e.target.value; shopState.shown = 12; updateShopList(); });
  if (el('cFilter')) el('cFilter').addEventListener('change', e => { shopState.colour = e.target.value; shopState.shown = 12; updateShopList(); });
  if (el('pFilter')) el('pFilter').addEventListener('input', e => { shopState.max = +e.target.value; if (el('priceLbl')) el('priceLbl').textContent = money(shopState.max); shopState.shown = 12; updateShopList(); });
  if (el('sFilter')) el('sFilter').addEventListener('change', e => { shopState.sort = e.target.value; shopState.shown = 12; track('filter_used', { type: 'sort', value: e.target.value }); updateShopList(); });
  /* 🎉 V33 occasion + availability filters */
  if (el('oFilter')) el('oFilter').addEventListener('change', e => { shopState.occ = e.target.value; shopState.shown = 12; track('filter_used', { type: 'occasion', value: e.target.value }); updateShopList(); });
  if (el('availFilter')) el('availFilter').addEventListener('change', e => { shopState.avail = e.target.checked; shopState.shown = 12; track('filter_used', { type: 'availability', value: e.target.checked }); updateShopList(); });
  /* 👚 V88 */
  if (el('blouseFilter')) el('blouseFilter').addEventListener('change', e => { shopState.blouse = e.target.checked; shopState.shown = 12; track('filter_used', { type: 'blouse_piece', value: e.target.checked }); updateShopList(); });
  /* ✕ Clear all filters */
  if (el('clearFilters')) el('clearFilters').addEventListener('click', () => {
    shopState.q = ''; shopState.fabric = ''; shopState.colour = ''; shopState.occ = ''; shopState.avail = false; shopState.blouse = false;
    shopState.cat = ''; shopState.min = 0; shopState.max = shopPriceBounds().max; shopState.shown = 12;
    try{ history.replaceState(null, '', location.pathname); }catch(e2){}
    renderShop();
    track('filter_used', { type: 'clear' });
  });
  if (el('catChips')) el('catChips').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    shopState.cat = b.dataset.cat; shopState.shown = 12; drawChips(); updateShopList();
  });
  if (el('loadMore')) el('loadMore').addEventListener('click', () => { shopState.shown += 12; updateShopList(); });
  /* 🛍️ V68 — removable active-filter chips, Clear All, quick price bands and
     the card Quick View button. Registered ONCE (bindShop runs on every filter
     change, so a plain addEventListener here would stack up duplicates). */
  bindV68Clicks();
  /* infinite scroll: auto-load when the sentinel becomes visible */
  const sentinel = el('shopSentinel');
  if (sentinel && 'IntersectionObserver' in window){
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && shopState.shown < shopState.list.length){
        shopState.shown += 12; updateShopList();
      }
    }, { rootMargin: '300px' });
    io.observe(sentinel);
  }
}
function shopList(){
    let l = PRODUCTS.filter(p =>
    !p.hidden &&
    (!shopState.cat || (shopState.cat === 'elampillai' ? /elampillai/i.test(String(p.name || '')) : p.cat === shopState.cat)) &&
    (!shopState.q || (p.name + ' ' + p.fabric + ' ' + p.color + ' ' + (p.sku || '')).toLowerCase().includes(shopState.q.toLowerCase())) &&
    (!shopState.fabric || p.fabric.toLowerCase().includes(shopState.fabric.toLowerCase())) &&
    (!shopState.colour || (p.colors || []).indexOf(shopState.colour) !== -1 || String(p.color || '').toLowerCase().includes(shopState.colour.toLowerCase())) &&
    (!shopState.occ || occasionOf(p) === shopState.occ) &&
    (!shopState.avail || (p.stock == null || p.stock > 0)) &&
    (!shopState.blouse || hasBlousePiece(p)) &&
    p.price <= shopState.max && p.price >= (shopState.min || 0));
  switch (shopState.sort){
    case 'foryou': {
      /* ✨ AI sort — the taste engine ranks the WHOLE grid for her */
      const tp = tasteProfile();
      l = l.slice().sort((a, b) => (tp.signals ? tasteScore(b, tp) - tasteScore(a, tp) : (b.reviews || 0) - (a.reviews || 0)));
      break;
    }
    case 'price-asc': l = l.slice().sort((a, b) => a.price - b.price); break;
    case 'price-desc': l = l.slice().sort((a, b) => b.price - a.price); break;
    case 'discount': l = l.slice().sort((a, b) => offPct(b) - offPct(a)); break;
    case 'bestselling': l = l.slice().sort((a, b) => b.reviews - a.reviews); break;
    case 'viewed': {
      /* 🔥 MOST VIEWED first — global views + likes (Firestore) + her dwell time */
      const stats = (LS.get('sk_reel_counts_cache', null) || {});
      const dw = LS.get('sk_dwell', {}) || {};
      const vc = stats.c || {}; const vv = stats.v || {};
      l = l.slice().sort((a, b) => (((+vv[b.id] || 0) * 2) + (+vc[b.id] || 0) * 3 + (b.reviews || 0) + (+dw[b.id] || 0) / 30) - (((+vv[a.id] || 0) * 2) + (+vc[a.id] || 0) * 3 + (a.reviews || 0) + (+dw[a.id] || 0) / 30));
      break;
    }
    case 'popular': l = l.slice().sort((a, b) => (b.rating || 0) - (a.rating || 0)); break;
  }
  return l;
}
/* ============================ 🎞️ REELS-STYLE SHOP CARDS ============================
   Swipeable photo cards (Instagram/Meesho style): flick through the saree's
   photos, small title + rating + price below. Photo browsing made easy —
   she SEES the saree from every angle before opening the product page. */
function reelPhotos(p){
  try{
    const gal = [];
    (p.images || []).forEach(u => { const c = cleanImg(u); if (c) gal.push(c); });
    (p.imgs || []).forEach(u => { const c = cleanImg(u); if (c) gal.push(c); });
    const main = cleanImg(p.img || p.image);
    if (main) gal.unshift(main);
    const uniq = [];
    gal.forEach(u => { if (u && uniq.indexOf(u) === -1) uniq.push(u); });
    return uniq.length ? uniq.slice(0, 6) : [img('printed-cotton.jpg')];
  }catch(e){ return [p && p.img].filter(Boolean); }
}
function cardReelHTML(p){
  const photos = reelPhotos(p);
  const out = p.stock != null && p.stock <= 0;
  const off = offPct(p);
  const multi = photos.length > 1;
  const rCount = realRevCount(p);   /* ✅ honest */
  return '<article class="reel-card">' +
    '<div class="reel-imgs' + (multi ? '' : ' single') + '" data-reel="' + esc(p.id) + '" data-qv="' + esc(p.id) + '" data-url="' + esc(productUrl(p)) + '">' +
      photos.map((u, i) => '<div class="reel-slide"><img src="' + esc(u) + '" alt="' + esc(p.name) + '" loading="' + (i === 0 ? 'eager' : 'lazy') + '" onload="imgLoaded(this)" onerror="imgSafe(this)"></div>').join('') +
      (out ? '<span class="badge red">Out of Stock</span>' : '') +
      (off && !out ? '<span class="offchip">-' + off + '%</span>' : '') +
      '<span class="card-heart' + (Store.wish.includes(p.id) ? ' on' : '') + '" data-wish="' + p.id + '" role="button" aria-label="Save to wishlist">' + (Store.wish.includes(p.id) ? '❤️' : '🤍') + '</span>' +
      (multi ? '<div class="reel-dots">' + photos.map((_, i) => '<i class="' + (i === 0 ? 'on' : '') + '"></i>').join('') + '</div>' : '') +
      (multi
        ? '<button type="button" class="reel-nav rl" data-reelnav="-1" aria-label="Previous photo">‹</button>' +
          '<button type="button" class="reel-nav rr" data-reelnav="1" aria-label="Next photo">›</button>'
        : '') +
    '</div>' +
    '<div class="reel-info">' +
      '<h3>' + esc(smartTitle(p)) + '</h3>' +
      '<div class="reel-meta"><span class="reel-rate">' + (realAvgRating(p) > 0 ? '⭐ ' + realAvgRating(p) + (rCount ? ' <em>(' + rCount + ')</em>' : '') : '✨ New') + '</span><b class="reel-price">' + money(p.price) + '</b></div>' +
    '</div>' +
  '</article>';
}
/* swipe vs tap: flick = browse photos, clean tap = open product page */
function initReelCards(){
  try{
    let startX = 0, moved = false, isDown = false, downX = 0, sl0 = 0;
    document.addEventListener('touchstart', e => { if (e.target.closest('.reel-imgs')){ startX = e.touches[0].clientX; moved = false; } }, { passive: true });
    document.addEventListener('touchmove', e => { if (e.target.closest('.reel-imgs') && Math.abs(e.touches[0].clientX - startX) > 12) moved = true; }, { passive: true });
    /* desktop: drag to browse */
    document.addEventListener('mousedown', e => { const r = e.target.closest('.reel-imgs'); if (r){ isDown = true; moved = false; downX = e.pageX; sl0 = r.scrollLeft; r.classList.add('dragging'); } });
    document.addEventListener('mousemove', e => {
      if (!isDown) return;
      const r = document.querySelector('.reel-imgs.dragging');
      if (r){ const d = e.pageX - downX; if (Math.abs(d) > 10) moved = true; r.scrollLeft = sl0 - d; }
    });
    document.addEventListener('mouseup', () => { if (isDown){ isDown = false; const r = document.querySelector('.reel-imgs.dragging'); if (r) r.classList.remove('dragging'); setTimeout(() => { moved = false; }, 60); } });
    document.addEventListener('click', e => {
      /* ‹ › arrows */
      const nav = e.target.closest('[data-reelnav]');
      if (nav){
        e.preventDefault(); e.stopPropagation();
        const box = nav.closest('.reel-imgs');
        if (box){
          const w = box.clientWidth || 1;
          if (box.scrollBy) box.scrollBy({ left: (+nav.dataset.reelnav) * w, behavior: 'smooth' });
          else box.scrollLeft += (+nav.dataset.reelnav) * w;
        }
        return;
      }
      if (e.target.closest('[data-wish]')) return;   /* heart handled elsewhere */
      /* 🛍️ V62 (owner request): on the SHOP page, tapping a product image opens
         the PRODUCT PAGE — no quick-view layer in between. The whole card
         (image + name + price) is wrapped in a real link for SEO as well. */
      const mcard = e.target.closest('.msc-img');
      if (mcard && !moved){
        const url = mcard.dataset.url || ('product.html?id=' + encodeURIComponent(mcard.dataset.qv || ''));
        if (url) location.href = url;      /* plain navigation — no preventDefault */
        return;
      }
      const r = e.target.closest('.reel-imgs');
      if (r && !moved){
        e.preventDefault();
        /* ✅ V42: full-screen Quick View (like Shobitam) instead of leaving the grid */
        try{ if (r.dataset.qv && typeof openQuickView === 'function'){ openQuickView(r.dataset.qv); return; } }catch(err0){}
        try{ location.href = r.dataset.url; }catch(err){}
      }
      moved = false;
    });
    /* dots follow the swipe (scroll doesn't bubble → capture) */
    document.addEventListener('scroll', e => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('reel-imgs')){
        const idx = Math.round(t.scrollLeft / Math.max(1, t.clientWidth));
        const dots = t.querySelector('.reel-dots');
        if (dots) Array.from(dots.children).forEach((d, i) => d.classList.toggle('on', i === idx));
      }
    }, true);
  }catch(e){}
}
function updateShopList(){
  /* 🛍️ V68 — keep the discovery rails in step with the filters */
  try{ const __r = document.getElementById('shopRails'); if (__r) __r.innerHTML = shopRailsHTML(); }catch(e){}

  shopState.list = shopList();
  const grid = document.getElementById('grid'); if (!grid) return;
  const visible = shopState.list.slice(0, shopState.shown);
  const cl = document.getElementById('countLbl');
  const empty = document.getElementById('empty');
  const lm = document.getElementById('loadMore');
  const ac = document.getElementById('activeChips');
  if (ac) ac.innerHTML = shopActiveChips();          /* 🛍️ V68 — always in sync */
  /* 🛍️ V68 — HONEST empty state.
     The old code quietly substituted 8 unrelated "popular" sarees and told her
     they matched. That is exactly the "no random unrelated products" rule the
     owner set, so now: say there is no match, show the filters she can remove,
     and offer three real ways out (clear / explore / ask on WhatsApp). */
  if (!visible.length){
    grid.innerHTML = '';
    if (cl) cl.textContent = '';
    if (empty){ empty.style.display = 'block'; empty.innerHTML = shopEmptyHTML(); }
    if (lm) lm.style.display = 'none';
    try{ track('shop_empty', { cat: shopState.cat, q: shopState.q, fabric: shopState.fabric, colour: shopState.colour }); }catch(e){}
    return;
  }
  /* 🛍️ V54: marketplace grid card on the shop page (reels stay on the home page) */
  grid.innerHTML = visible.map(mscCardHTML).join('');
  const more = shopState.shown < shopState.list.length;
  if (cl) cl.textContent = shopState.list.length + ' sarees' + (more ? ' · ' + visible.length + ' ' + loc('காட்டுகிறது', 'చూపుతోంది', 'ತೋರಿಸುತ್ತಿದೆ', 'shown', 'കാണിക്കുന്നു') : '');
  if (empty){ empty.style.display = 'none'; empty.innerHTML = ''; }
  if (lm){
    lm.style.display = more ? 'inline-flex' : 'none';
    /* end-of-list message (Phase 11) — only once everything is on screen */
    let eol = document.getElementById('shopEol');
    if (!more){
      if (!eol){
        eol = document.createElement('p');
        eol.id = 'shopEol'; eol.className = 'sv-eol';
        lm.parentNode.insertBefore(eol, lm);
      }
      eol.textContent = '🎉 ' + loc('எல்லா சேலைகளும் காட்டிடுச்சு', 'అన్ని చీరలు చూపించాము', 'ಎಲ್ಲಾ ಸೀರೆಗಳು ತೋರಿಸಲಾಗಿದೆ', 'That is every saree in this selection', 'ഈ തിരഞ്ഞെടുപ്പിലെ എല്ലാ സാരികളും കാണിച്ചു') + ' · ' + shopState.list.length;
    } else if (eol){ eol.remove(); }
  }
}

/* ============================ FAST ORDER (ads → WhatsApp, no friction) ============================
   Ad visitors often bounce at full checkout. Fast Order asks ONLY name + phone,
   then opens WhatsApp with the full order — the seller confirms & closes. */
function fastOrderModal(p){
  try{
    if (!p) return;
    openModal('<h2 style="font-size:1.05rem;font-weight:800;margin-bottom:6px">⚡ Fast Order — 30 seconds</h2>' +
      '<p class="small muted" style="margin-bottom:10px">Just your name &amp; number — we will confirm on WhatsApp. <b>No payment needed now.</b></p>' +
      '<div style="display:flex;gap:8px;align-items:center;background:var(--bg);border-radius:10px;padding:8px;margin-bottom:10px"><img src="' + esc(p.img) + '" style="width:52px;height:40px;object-fit:cover;border-radius:8px" onerror="imgSafe(this)" onload="imgLoaded(this)" loading="lazy" decoding="async"><div style="flex:1;min-width:0"><b style="font-size:.85rem">' + esc(p.name) + '</b><br><small class="muted">' + money(p.price) + (p.mrp ? ' <s>' + money(p.mrp) + '</s>' : '') + '</small></div></div>' +
      '<div class="field"><label>Your Name *</label><input id="foName" value="' + esc((Store.profile || {}).name || '') + '" placeholder="e.g. Lakshmi"></div>' +
      '<div class="field"><label>WhatsApp / Mobile *</label><input id="foPhone" value="' + esc((Store.profile || {}).phone || '') + '" placeholder="10-digit mobile" inputmode="numeric" maxlength="10"></div>' +
      '<button type="button" class="btn btn-maroon" id="foGo" style="margin-top:4px">💬 Confirm on WhatsApp</button>');
    document.getElementById('foGo').addEventListener('click', () => {
      const nm = document.getElementById('foName').value.trim();
      const ph = document.getElementById('foPhone').value.trim();
      if (!validPhone(ph)){ toast('⚠️ Enter a valid 10-digit number'); return; }
      /* save customer */
      try{
        Store.profile = Object.assign({}, Store.profile, { name: Store.profile.name || nm || '', phone: ph });
        Store.saveProfile(); saveCoDraft();
        renderHeader();
        autoRegisterReseller(nm, ph);   /* 🤝 auto-reseller: every share link now carries this user's code */
      }catch(e){}
      const msg = '⚡ Fast Order — SK Sarees\n\n🪡 ' + p.name + ' — ' + money(p.price) + '\n👤 ' + (nm || 'Customer') + '\n📱 ' + ph + '\n\nPlease confirm my order. Thank you!';
      try{ window.open(waLink(msg), '_blank', 'noopener'); }catch(e){}
      closeModal();
      toast('✅ WhatsApp opened — send it!');
    });
  }catch(e){}
}

/* 🎨 AI-style colour preview — see the saree design in other shades (try-on feel) */
const TRY_COLORS = [
  { n:'Classic', css:'' }, { n:'Red', css:'hue-rotate(0deg) saturate(1.1)' },
  { n:'Maroon', css:'hue-rotate(-18deg) saturate(1.05) brightness(.92)' },
  { n:'Gold', css:'hue-rotate(35deg) saturate(1.4) brightness(1.08)' },
  { n:'Green', css:'hue-rotate(90deg) saturate(1.15)' },
  { n:'Blue', css:'hue-rotate(160deg) saturate(1.1)' },
  { n:'Purple', css:'hue-rotate(230deg) saturate(1.1)' },
  { n:'Pink', css:'hue-rotate(-30deg) saturate(1.15) brightness(1.05)' },
  { n:'Peacock', css:'hue-rotate(120deg) saturate(1.2)' },
];
function openTryOn(p){
  try{
    if (!p) return;
    const img = p.img || (p.images || [])[0];
    openModal('<h2 style="font-size:1.05rem;font-weight:800;margin-bottom:4px">🎨 Try-On Preview</h2>' +
      '<p class="small muted" style="margin-bottom:10px">See how <b>' + esc(p.name) + '</b> looks in other shades — tap a colour!</p>' +
      '<div style="text-align:center;background:var(--bg);border-radius:14px;padding:12px">' +
        '<img id="tryImg" src="' + esc(img) + '" alt="Try-on preview" style="max-height:280px;width:auto;border-radius:12px;transition:filter .3s" loading="lazy" decoding="async">' +
      '</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:12px">' +
        TRY_COLORS.map((c, i) => '<button type="button" class="try-swatch' + (i === 0 ? ' on' : '') + '" data-try="' + i + '" style="background:' + swatchBg(c.css) + '"><span>' + c.n + '</span></button>').join('') +
      '</div>' +
      '<p class="small muted" style="text-align:center;margin-top:10px">💡 Colour may vary by screen. Ask us on WhatsApp for real photos.</p>');
    document.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
      const c = TRY_COLORS[+b.dataset.try];
      const im = document.getElementById('tryImg');
      if (im) im.style.filter = c.css;
      document.querySelectorAll('[data-try]').forEach(x => x.classList.toggle('on', x === b));
    }));
  }catch(e){}
}
function swatchBg(css){
  if (!css) return 'linear-gradient(135deg,#eee,#fff)';
  /* approximate swatch color per hue — keep simple: return a tint */
  const map = {
    'hue-rotate(0deg) saturate(1.1)':'#d0342c',
    'hue-rotate(-18deg) saturate(1.05) brightness(.92)':'#064E3B',
    'hue-rotate(35deg) saturate(1.4) brightness(1.08)':'#c99a2e',
    'hue-rotate(90deg) saturate(1.15)':'#1d8a4e',
    'hue-rotate(160deg) saturate(1.1)':'#1565c0',
    'hue-rotate(230deg) saturate(1.1)':'#6a1b9a',
    'hue-rotate(-30deg) saturate(1.15) brightness(1.05)':'#e91e63',
    'hue-rotate(120deg) saturate(1.2)':'#00695c',
  };
  return map[css] || '#ddd';
}

/* ============================ TRUST + ENGAGEMENT HELPERS ============================ */
/* 🔖 social proof — REAL data only (COD availability + the product's real
   rating when it has one). The old version printed a made-up "N customers
   have already ordered" count — removed permanently (no fake order counts). */
/* 📏 blouse size guide (saree-specific — reduces returns) */
/* ============================ 🌐 LOC (ta/te/kn/en micro-strings) ============================
   Small UI phrases localized for Tamil / Telugu / Kannada / English users —
   the greeting and personal sections speak HER language. */
function loc(ta, te, kn, en, ml){ return lang === 'ta' ? ta : lang === 'te' ? te : lang === 'kn' ? kn : lang === 'ml' ? (ml || en) : en; }
/* 🌐 category names in her language (English fallback for the rest) */
const CAT_NAMES = {
  kanchipuram: ['கஞ்சிபுரம் சேலைகள்', 'కంచిపురం చీరలు', 'ಕಾಂಚೀಪುರಂ ಸೀರೆಗಳು', 'Kanchipuram Sarees', 'കാഞ്ചീപുരം സാരികൾ'],
  'soft-silk': ['சாஃப்ட் சில்க் சேலைகள்', 'సాఫ్ట్ సిల్క్ చీరలు', 'ಸಾಫ್ಟ್ ಸಿಲ್ಕ್ ಸೀರೆಗಳು', 'Soft Silk Sarees', 'സോഫ്റ്റ് സിൽക് സാരികൾ'],
  cotton: ['காட்டன் சேலைகள்', 'కాటన్ చీరలు', 'ಕಾಟನ್ ಸೀರೆಗಳು', 'Cotton Sarees', 'കോട്ടൺ സാരികൾ'],
  silk: ['பட்டு சேலைகள்', 'సిల్క్ చీరలు', 'ಸಿಲ್ಕ್ ಸೀರೆಗಳು', 'Silk Sarees', 'സിൽക് സാരികൾ'],
  wedding: ['திருமண சேலைகள்', 'వివాహ చీరలు', 'ಮದುವೆ ಸೀರೆಗಳು', 'Wedding Sarees', 'വിവാഹ സാരികൾ'],
  'party-wear': ['பார்ட்டி சேலைகள்', 'పార్టీ చీరలు', 'ಪಾರ್ಟಿ ಸೀರೆಗಳು', 'Party Wear Sarees', 'പാർട്ടി സാരികൾ'],
  georgette: ['ஜார்ஜெட் சேலைகள்', 'జార్జెట్ చీరలు', 'ಜಾರ್ಜೆಟ್ ಸೀರೆಗಳು', 'Georgette Sarees', 'ജോർജറ്റ് സാരികൾ'],
  designer: ['டிசைனர் சேலைகள்', 'డిజైనర్ చీరలు', 'ಡಿಸೈನರ್ ಸೀರೆಗಳು', 'Designer Sarees', 'ഡിസൈനർ സാരികൾ'],
  'daily-wear': ['தினசரி சேலைகள்', 'రోజువారీ చీరలు', 'ದೈನಂದಿನ ಸೀರೆಗಳು', 'Daily Wear Sarees', 'ദൈനംദിന സാരികൾ'],
  'office-wear': ['ஆபீஸ் சேலைகள்', 'ఆఫీస్ చీరలు', 'ಆಫೀಸ್ ಸೀರೆಗಳು', 'Office Wear Sarees', 'ഓഫീസ് സാരികൾ'],
  bridal: ['பிரைடல் சேலைகள்', 'బ్రైడల్ చీరలు', 'ಬ್ರೈಡಲ್ ಸೀರೆಗಳು', 'Bridal Sarees', 'ബ്രൈഡൽ സാരികൾ'],
  combo: ['தோத்தி + சட்டை காம்போ', 'ధోతీ + షర్ట్ కాంబో', 'ಧೋತಿ + ಶರ್ಟ್ ಕಾಂಬೊ', 'Dhoti + Shirt Combos', 'ധോത്തി + ഷർട്ട് കോമ്പോ'],
};
function catName(c){
  try{
    const slug = (c && c.slug) ? c.slug : c;
    const m = CAT_NAMES[slug];
    return m ? loc(m[0], m[1], m[2], m[3], m[4]) : ((c && c.name) ? c.name : c);
  }catch(e){ return (c && c.name) ? c.name : c; }
}

/* ============================ 🧠 TASTE ENGINE (engagement algorithm) ============================
   Builds a taste profile from what she VIEWS 👀 / LIKES ❤️ / CARTS 🛒 (local
   device only — zero server). Every page then shows MORE of the sarees SHE
   loves (her categories, colours, fabrics, budget) → she keeps browsing
   longer → deeper engagement → more orders. Signal weights: wish 6 >
   cart 5 > recent view 4→1 (older views matter less). */
function tasteProfile(){
  const cats = {}, cols = {}, fabs = {};
  let priceW = 0, priceN = 0;
  const add = (p, w) => {
    if (!p || p.hidden) return;
    if (p.cat) cats[p.cat] = (cats[p.cat] || 0) + w;
    try{ (p.colors || []).forEach(c => { c = String(c || '').trim(); if (c) cols[c] = (cols[c] || 0) + w / 2; }); }catch(e){}
    const f = String(p.fabric || '').toLowerCase();
    ['silk','cotton','georgette','organza','linen','net','chiffon','velvet'].forEach(k => { if (f.indexOf(k) !== -1) fabs[k] = (fabs[k] || 0) + w; });
    priceW += (p.price || 0) * w; priceN += w;
  };
  try{ (Store.wish || []).slice(-12).forEach(id => add(byId(id), 6)); }catch(e){}      /* ❤️ strongest signal */
  try{ (Store.cart || []).forEach(i => add(byId(i.id), 5)); }catch(e){}                /* 🛒 buying intent */
  /* 💳 PURCHASED items — the strongest taste proof of all (weight 7) */
  try{ (Store.orders || []).slice(0, 8).forEach(o => (o.items || []).forEach(i => add(byId(i.id), 7))); }catch(e){}
  try{
    const rv = JSON.parse(localStorage.getItem('sk_recent') || '[]');
    (Array.isArray(rv) ? rv : []).slice(0, 10).forEach((id, i) => add(byId(id), Math.max(1, 4 - Math.floor(i / 3)))); /* 👀 recent views */
  }catch(e){}
  /* ⏱️ dwell time: how long she studied each saree page (10s+ = strong interest) */
  try{
    const dw = LS.get('sk_dwell', {}) || {};
    Object.keys(dw).forEach(id => { const s = +dw[id] || 0; if (s >= 3) add(byId(id), Math.min(4, 1 + s / 15)); });
  }catch(e){}
  /* ✨ Style Quiz answers — she TOLD us her occasion, budget & colour (weight 8) */
  try{
    const qz = LS.get('sk_quiz', null);
    if (qz){
      if (qz.cat) cats[qz.cat] = (cats[qz.cat] || 0) + 8;
      if (qz.color) cols[qz.color] = (cols[qz.color] || 0) + 6;
      if (qz.maxPrice){ priceW += (+qz.maxPrice) * 8; priceN += 8; }
    }
  }catch(e){}
  return { cats, cols, fabs, avgPrice: priceN ? Math.round(priceW / priceN) : 0, signals: priceN };
}
/* 🧠 explainable AI — one-line summary of her taste ("why these picks") */function tasteSummaryHTML(){
  try{
    const tp = tasteProfile();
    if (!tp.signals) return '';
    const parts = [];
    const topCat = Object.keys(tp.cats).sort((a, b) => tp.cats[b] - tp.cats[a])[0];
    if (topCat) parts.push('🏷️ ' + topCat);
    const topCols = Object.keys(tp.cols).sort((a, b) => tp.cols[b] - tp.cols[a]).slice(0, 2);
    if (topCols.length) parts.push('🎨 ' + topCols.join(' + '));
    if (tp.avgPrice) parts.push('💰 ~' + money(tp.avgPrice));
    if (!parts.length) return '';
    return '<div class="ai-taste">🧠 ' + loc('AI கற்றுக்கொண்டது — உங்கள் taste:', 'AI నేర్చుకుంది — మీ టేస్ట్:', 'AI ಕಲಿತಿದೆ — ನಿಮ್ಮ ರುಚಿ:', 'AI learned your taste:') + ' ' + parts.join(' · ') + '</div>';
  }catch(e){ return ''; }
}
function tasteScore(p, tp){
  try{
    tp = tp || tasteProfile();
    if (!tp.signals) return 0;
    let s = 0;
    s += (tp.cats[p.cat] || 0) * 3;
    try{ (p.colors || []).forEach(c => { s += (tp.cols[String(c || '').trim()] || 0); }); }catch(e){}
    const f = String(p.fabric || '').toLowerCase();
    ['silk','cotton','georgette','organza','linen','net','chiffon','velvet'].forEach(k => { if (f.indexOf(k) !== -1) s += (tp.fabs[k] || 0); });
    if (tp.avgPrice){ const d = Math.abs((p.price || 0) - tp.avgPrice); if (d < 300) s += 2; else if (d < 600) s += 1; }   /* her budget range */
    if (p.badge === 'Bestseller') s += 1;
    return s;
  }catch(e){ return 0; }
}
/* 🌈 DIVERSITY — a good recommender never shows 4 sarees from the same
   category. diversePicks keeps at most maxPerCat per category so her "For
   You" slate feels hand-curated, not repetitive (beats filter-bubble). */
function diversePicks(list, limit, maxPerCat){
  try{
    const out = [], seen = {};
    for (const x of list){
      const c = (x.p && x.p.cat) || 'other';
      if ((seen[c] || 0) >= (maxPerCat || 2)) continue;
      seen[c] = (seen[c] || 0) + 1;
      out.push(x);
      if (out.length >= limit) break;
    }
    if (out.length < limit){
      const chosen = new Set(out.map(x => x.p.id));
      for (const x of list){
        if (out.length >= limit) break;
        if (!chosen.has(x.p.id)){ out.push(x); chosen.add(x.p.id); }
      }
    }
    return out;
  }catch(e){ return list.slice(0, limit); }
}
/* 🌈 diverse slate in the "{Name} Will Love" strip */
function tastePicksHTML(limit){
  try{
    limit = limit || 6;
    const tp = tasteProfile();
    if (!tp.signals) return '';          /* brand-new visitor → generic strips cover her */
    const exclude = new Set();
    (Store.wish || []).forEach(id => exclude.add(id));
    (Store.cart || []).forEach(i => exclude.add(i.id));
    try{ JSON.parse(localStorage.getItem('sk_recent') || '[]').slice(0, 3).forEach(id => exclude.add(id)); }catch(e){}
    const ranked = PRODUCTS.filter(p => !p.hidden && p.stock > 0 && !exclude.has(p.id))
      .map(p => ({ p, s: tasteScore(p, tp) }))
      .filter(x => x.s >= 3)
      .sort((a, b) => b.s - a.s);
    let picks = diversePicks(ranked, limit, 2);   /* max 2 per category */
    if (picks.length < limit){
      /* widen: pull the next-best (score ≥ 1) to KEEP VARIETY instead of
         repeating the same category again and again */
      const chosen = new Set(picks.map(x => x.p.id));
      const wider = PRODUCTS.filter(p => !p.hidden && p.stock > 0 && !exclude.has(p.id) && !chosen.has(p.id))
        .map(p => ({ p, s: tasteScore(p, tp) }))
        .filter(x => x.s >= 1)
        .sort((a, b) => b.s - a.s);
      const merged = diversePicks(picks.concat(wider), limit, 2);
      if (merged.length > picks.length) picks = merged;
    }
    const finalPicks = picks.map(x => x.p);
    if (picks.length < 2) return '';
    const nm = userName();
    const title = loc(
      nm ? nm + ' பிடிக்கும் வகைகள்' : 'உங்களுக்கு பிடிக்கும் வகைகள்',
      nm ? nm + ' కి నచ్చిన చీరలు' : 'మీకు నచ్చిన చీరలు',
      nm ? nm + ' ಗೆ ಇಷ್ಟವಾದ ಸೀರೆಗಳು' : 'ನಿಮಗೆ ಇಷ್ಟವಾದ ಸೀರೆಗಳು',
      nm ? 'Sarees ' + nm + ' Will Love' : 'Sarees You Will Love');
    return '<section class="sec taste-sec"><div class="sec-head"><h2><span class="tick"></span>✨ ' + title + '</h2><a href="shop.html">' + t('viewAll') + '</a></div>' +
      '<div class="prow">' + finalPicks.map(cardHTML).join('') + '</div>' +
      '<p class="small muted" style="margin-top:8px">🤝 ' + loc('நீங்கள் பார்த்து பிடித்தவற்றின் அடிப்படையில் தேர்ந்தெடுக்கப்பட்டவை', 'మీరు చూసిన & ఇష్టపడిన వాటి ఆధారంగా ఎంపిక చేయబడింది', 'ನೀವು ನೋಡಿದ ಮತ್ತು ಇಷ್ಟಪಟ್ಟ ಸೀರೆಗಳ ಆಧಾರದಲ್ಲಿ ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ', 'Picked specially from what you viewed & loved') + '</p></section>';
  }catch(e){ return ''; }
}

/* ============================ 👤 CUSTOMER NAME — personal bond ============================
   1st visit: ask her name once (polite popup, skippable) → saved on this device.
   Every page then greets her by name and shows "{Name}'s Liked Sarees" +
   "{Name}'s Viewed Sarees". Builds a warm 1-to-1 relationship with the store. */
function likedSareesTitle(){
  const nm = userName();
  return loc(
    nm ? esc(nm) + ' பிடித்த சேலைகள்' : 'நீங்கள் பிடித்த சேலைகள்',
    nm ? esc(nm) + ' నచ్చిన చీరలు' : 'మీకు నచ్చిన చీరలు',
    nm ? esc(nm) + ' ಇಷ್ಟಪಟ್ಟ ಸೀರೆಗಳು' : 'ನಿಮಗೆ ಇಷ್ಟವಾದ ಸೀರೆಗಳು',
    nm ? esc(nm) + "'s Liked Sarees" : 'Your Liked Sarees');
}
function viewedSareesTitle(){
  const nm = userName();
  return loc(
    nm ? esc(nm) + ' பார்த்த சேலைகள்' : 'சமீபத்தில் பார்த்த சேலைகள்',
    nm ? esc(nm) + ' చూసిన చీరలు' : 'ఇటీవల చూసినవి',
    nm ? esc(nm) + ' ನೋಡಿದ ಸೀರೆಗಳು' : 'ಇತ್ತೀಚೆಗೆ ನೋಡಿದವು',
    nm ? esc(nm) + "'s Viewed Sarees" : 'Recently Viewed');
}
/* ❤️ "{Name}'s Liked Sarees" — her wishlist strip, shown on every page */
function likedSareesHTML(max){
  try{
    const list = (Store.wish || []).map(byId).filter(Boolean).slice(0, max || 4);
    if (!list.length) return '';
    return '<section class="sec"><div class="sec-head"><h2><span class="tick"></span>❤️ ' + likedSareesTitle() +
      ' <span class="like-count">' + (Store.wish || []).length + '</span></h2><a href="profile.html">View all →</a></div>' +
      '<div class="prow">' + list.map(cardHTML).join('') + '</div></section>';
  }catch(e){ return ''; }
}
/* 👀 "{Name}'s Viewed Sarees" — grid (profile page, full list) */
function viewedCardsHTML(max){
  try{
    let rv = [];
    try{ rv = JSON.parse(localStorage.getItem('sk_recent') || '[]'); }catch(e){}
    const prods = (Array.isArray(rv) ? rv : []).map(byId).filter(Boolean).slice(0, max || 8);
    return prods.length ? prods.map(cardHTML).join('') : '<p class="muted small" style="padding:6px 2px">👀 Nothing yet — sarees you open will appear here.</p>';
  }catch(e){ return ''; }
}
/* 🤝 home greeting strip — "{Name}, here is your bond with us" */
/* 🔑 account card — login with mobile + pincode (data follows her everywhere) */
function accountCardHTML(){
  try{
    const a = Auth.current();
    if (a){
      return '<div class="form-card acct-card"><h3>🔑 ' + loc('கணக்கு', '஖ாதெ', '஖ாதெ', 'Account') + '</h3>' +
        '<p class="small" style="margin:2px 0 10px">📱 <b>' + esc(a.phone.slice(0, 2) + '•••••' + a.phone.slice(-3)) + '</b> • ' + loc('எல்லா சாதனம் ஒன்றாக ஒன்று 🎉', 'ଅந்தன் பணி வி஧மா஦ மோதது', 'எல்லா பாவதெ஗ளல்லி ஒஂ஦ே', 'same data on all devices 🎉') + '</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-outline" data-login="1" style="flex:1">🔄 ' + loc('புதுப்பிக்கு', 'ரெசிக்கு', 'புத்ஸமக்கு', 'Refresh') + '</button>' +
          '<button type="button" class="btn btn-outline" data-logout="1" style="flex:1">🔓 ' + loc('வெளியேறு', 'லா஗்அவுட்', 'லா஗்அபீட்', 'Logout') + '</button>' +
        '</div></div>';
    }
    return '<div class="form-card acct-card"><h3>🔑 ' + loc('உள்ளேறு — எல்லா சாதனம் ஒன்றாக ஒன்று', 'லா஗ின் — அனைதேது பந்துல லோகமாது', 'லா஗ிந் — எல்லா ஡ேடா ஒஂ஦ே', 'Login — same data everywhere') + '</h3>' +
      '<p class="small muted" style="margin:2px 0 10px">📱 ' + loc('எண் = username • பின்கோட் = password', 'மொபைல் = username • பின்கோட் = password', 'மொபைல் = username • பின்கோட் = password', 'Mobile = username • Pincode = password') + '</p>' +
      '<button type="button" class="btn btn-maroon" data-login="1" style="width:100%">🔓 ' + loc('உள்ளேறு', 'லா஗ின்', 'லா஗ிந்', 'Login') + '</button>' +
      '<p class="small muted" style="margin-top:8px">📢 ' + loc('முதல் ஆர்டர் போடும்போது கணக்கு தானாக உருவாகும்!', 'மொ஦டி ஆர்டர் தந்நே ஖ாதெ வேருதுஂ஦ி!', 'மொ஦ல ஆர்டர் இதுவே ஖ாதெ தயாரிட்டி஦ெ!', 'Account is created automatically with your first order!') + '</p></div>';
  }catch(e){ return ''; }
}
/* 🤝 profile page: her relationship card with the store */
function personalProfileCardHTML(){
  try{
    const nm = userName();
    if (!nm) return '';
    let viewed = 0;
    try{ viewed = JSON.parse(localStorage.getItem('sk_recent') || '[]').length; }catch(e){}
    const since = memberSinceText();
    return '<div class="form-card greet-card">' +
      '<h3>🙏 ' + greetWord() + ', ' + esc(nm) + '!</h3>' +
      '<p class="small" style="margin:2px 0 10px">' + loc('நீங்கள் SK Sarees குடும்பத்தின் ஒரு அங்கம்', 'మీరు SK Sarees కుటుంబంలో భాగం', 'ನೀವು SK Sarees ಕುಟುಂಬದ ಭಾಗ', 'You are part of the SK Sarees family') + (since ? ' — <b>' + loc(since + ' முதல்', since + ' నుండి', since + ' ದಿಂದ', 'since ' + since) + '</b>' : '') + ' 🤝</p>' +
      '<div class="greet-stats">' +
        '<span>❤️ <b>' + (Store.wish || []).length + '</b> ' + loc('பிடித்தது', 'నచ్చినవి', 'ಇಷ್ಟ', 'liked') + '</span>' +
        (viewed ? '<span>👀 <b>' + viewed + '</b> ' + loc('பார்த்தது', 'చూసినవి', 'ನೋಡಿದವು', 'viewed') + '</span>' : '') +
        '<span>📦 <b>' + (Store.orders || []).length + '</b> ' + loc('ஆர்டர்கள்', 'ఆర్డర్లు', 'ಆರ್ಡರ್‌ಗಳು', 'orders') + '</span>' +
        '<span>⭐ <b>' + pointsBalance() + '</b> ' + loc('பாயிண்ட்', 'పాయింట్లు', 'ಪಾಯಿಂಟ್‌ಗಳು', 'points') + '</span>' +
      '</div></div>';
  }catch(e){ return ''; }
}
/* 📢 SHARE THE WEBSITE — photo + link together: native share sheet carries the
   premium banner IMAGE file + text + URL (WhatsApp chat-ல image-um link-um
   சேர்ந்து போகும்). Fallback: wa.me link (OG tags show the preview image). */
async function shareSite(){
  const url = (CONFIG.siteUrl || location.origin) + '/';
  const msg = loc(
    '🪡 SK Sarees — Salem-ன் பிரீமியம் சேலை கடை! 🥻\n\n✨ Kanchipuram silk, soft silk, cotton & wedding sarees\n💰 ₹649 முதல் • 40% வரை OFF\n🚚 UPI-ல pay பண்ணா இலவச டெலிவரி • 5% OFF\n\n👉 ' + url,
    '🪡 SK Sarees — Salem ప్రీమియం చీరల షాప్! 🥻\n\n✨ Kanchipuram silk, soft silk, cotton & wedding sarees\n💰 ₹649 నుండి • 40% వరకు OFF\n🚚 UPI లో చెల్లిస్తే ఫ్రీ డెలివరీ • 5% OFF\n\n👉 ' + url,
    '🪡 SK Sarees — Salem ಪ್ರೀಮಿಯಂ ಸೀರೆ ಅಂಗಡಿ! 🥻\n\n✨ Kanchipuram silk, soft silk, cotton & wedding sarees\n💰 ₹649 ರಿಂದ • 40% ವರೆಗೆ OFF\n🚚 UPI ಗೆ ಉಚಿತ ಡೆಲಿವರಿ • 5% OFF\n\n👉 ' + url,
    '🪡 SK Sarees — Premium saree shop from Salem! 🥻\n\n✨ Kanchipuram silk, soft silk, cotton & wedding sarees\n💰 From ₹649 • Up to 40% OFF\n🚚 Pay by UPI — FREE courier + 5% OFF\n\n👉 ' + url);
  /* 🖼️ attach the premium banner image */
  let file = null;
  try{
    const img = (CONFIG.siteUrl || location.origin) + '/share-banner.jpg';
    if (navigator.canShare){
      const blob = await fetch(img).then(r => r.ok ? r.blob() : null).catch(() => null);
      if (blob && blob.size && blob.size < 4.5e6) file = new File([blob], 'sk-sarees.jpg', { type: blob.type || 'image/jpeg' });
    }
  }catch(e){}
  try{
    if (navigator.share){
      const payload = { title: CONFIG.storeName, text: msg, url };
      if (file && navigator.canShare({ files: [file] })) payload.files = [file];
      navigator.share(payload).then(() => {}, () => { try{ window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }catch(e2){} });
      return;
    }
  }catch(e){}
  try{ window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }catch(e){}
}

/* 🎫 Scratch & Win REMOVED on request (2026-09-05) — clean shopping focus */
/* ============================ ✨ AI STYLE QUIZ ============================
   3 taps — occasion · budget · colour vibe → AI curates her personal
   collection instantly (taste engine + quiz filters). Answers also FEED the
   taste engine, so the whole site gets smarter about her. 100% local AI. */
const SQ_OCC = [
  ['👰', 'Wedding / Bridal', 'wedding'],
  ['🎉', 'Party / Function', 'party'],
  ['🌿', 'Daily Wear', 'daily'],
  ['💼', 'Office', 'office'],
  ['🙏', 'Festival / Puja', 'festival'],
];
const SQ_BUDGET = [
  [800, 'Under ₹800'],
  [1500, '₹800 – ₹1,500'],
  [2500, '₹1,500 – ₹2,500'],
  [0, 'No limit — show me the best!'],
];
const SQ_VIBE = [
  ['🔴', 'Rich Reds & Maroons', 'Red'],
  ['💜', 'Royal Purples', 'Purple'],
  ['🟢', 'Fresh Greens', 'Green'],
  ['🟡', 'Golden Yellows', 'Yellow'],
  ['💙', 'Cool Blues & Teals', 'Blue'],
  ['🎲', 'Surprise me, AI!', ''],
];
let sq = { step: 1, occ: '', occLabel: '', budget: 0, budgetLabel: '', vibe: '', vibeLabel: '' };
function openStyleQuiz(){
  sq = { step: 1, occ: '', occLabel: '', budget: 0, budgetLabel: '', vibe: '', vibeLabel: '' };
  drawStyleQuiz();
}
function drawStyleQuiz(){
  try{
    const prog = '<div class="sq-prog">' + [1, 2, 3].map(i => '<i class="' + (i <= sq.step ? 'on' : '') + '"></i>').join('') + '</div>';
    let body = '';
    if (sq.step === 1){
      body = '<div class="sq-q">' + loc('எந்த சந்தர்ப்பத்திற்கு? 🥻', 'ఎంత సందర్భానికి? 🥻', 'ಯಾವ ಸಂದರ್ಭಕ್ಕೆ? 🥻', 'What is the occasion? 🥻') + '</div>' +
        '<p class="sq-hint">' + loc('முதல் கேள்வி — 3-ல் 1', 'మొదటి ప్రశ్న — 1/3', 'ಮೊದಲ ಪ್ರಶ್ನೆ — 1/3', 'Question 1 of 3') + '</p>' +
        '<div class="sq-opts">' + SQ_OCC.map(o => '<button type="button" class="sq-opt" data-sqocc="' + o[2] + '" data-sqlbl="' + esc(o[1]) + '"><span class="sq-e">' + o[0] + '</span>' + o[1] + '</button>').join('') + '</div>';
    } else if (sq.step === 2){
      body = '<div class="sq-q">' + loc('பட்ஜெட் எவ்வளவு? 💰', 'బడ్జెట్ ఎంత? 💰', 'ಬಜೆಟ್ ಎಷ್ಟು? 💰', 'What is your budget? 💰') + '</div>' +
        '<p class="sq-hint">' + loc('இரண்டாம் கேள்வி — 3-ல் 2', 'రెండో ప్రశ్న — 2/3', 'ಎರಡನೇ ಪ್ರಶ್ನೆ — 2/3', 'Question 2 of 3') + '</p>' +
        '<div class="sq-opts">' + SQ_BUDGET.map(b => '<button type="button" class="sq-opt" data-sqbud="' + b[0] + '" data-sqlbl="' + esc(b[1]) + '"><span class="sq-e">💰</span>' + b[1] + '</button>').join('') + '</div>';
    } else if (sq.step === 3){
      body = '<div class="sq-q">' + loc('எந்த நிறம் பிடிக்கும்? 🎨', 'ఏ రంగు నచ్చుతుంది? 🎨', 'ಯಾವ ಬಣ್ಣ ಇಷ್ಟ? 🎨', 'Which colour vibe? 🎨') + '</div>' +
        '<p class="sq-hint">' + loc('கடைசி கேள்வி — 3-ல் 3', 'చివరి ప్రశ్న — 3/3', 'ಕೊನೆಯ ಪ್ರಶ್ನೆ — 3/3', 'Last question — 3 of 3') + '</p>' +
        '<div class="sq-opts">' + SQ_VIBE.map(v => '<button type="button" class="sq-opt" data-sqvibe="' + esc(v[2]) + '" data-sqlbl="' + esc(v[1]) + '"><span class="sq-e">' + v[0] + '</span>' + v[1] + '</button>').join('') + '</div>';
    }
    openModal('<div class="sq-card">' +
      '<h3 class="np-title">✨ ' + loc('AI ஸ்டைல் வினாடி வினா', 'AI స్టైల్ క్విజ్', 'AI ಸ್ಟೈಲ್ ಕ್ವಿಜ್', 'AI Style Quiz') + '</h3>' +
      prog + body +
      '<button type="button" class="np-skip" data-close>' + loc('விடுங்கள் — நானே பார்க்கிறேன்', 'వదిలివేయి — నేనే చూస్తా', 'ಬಿಡಿ — ನಾನೇ ನೋಡುತ್ತೇನೆ', 'Skip — I\'ll browse myself') + '</button>' +
    '</div>');
    /* wire answers */
    document.querySelectorAll('[data-sqocc]').forEach(b => b.addEventListener('click', () => {
      sq.occ = b.dataset.sqocc; sq.occLabel = b.dataset.sqlbl || ''; sq.step = 2; drawStyleQuiz();
    }));
    document.querySelectorAll('[data-sqbud]').forEach(b => b.addEventListener('click', () => {
      sq.budget = +b.dataset.sqbud || 0; sq.budgetLabel = b.dataset.sqlbl || ''; sq.step = 3; drawStyleQuiz();
    }));
    document.querySelectorAll('[data-sqvibe]').forEach(b => b.addEventListener('click', () => {
      sq.vibe = b.dataset.sqvibe || ''; sq.vibeLabel = b.dataset.sqlbl || '';
      /* 🤖 brief "AI thinking" moment → feels intelligent, costs nothing */
      openModal('<div class="sq-card"><div class="sq-thinking">🤖 ' + loc('AI உங்களுக்கான சேலைகளை தேர்ந்தெடுக்கிறது', 'AI మీ కోసం చీరలను ఎంపిక చేస్తోంది', 'AI ನಿಮಗಾಗಿ ಸೀರೆಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡುತ್ತಿದೆ', 'AI is curating your sarees') + '<span class="dots"><i>.</i><i>.</i><i>.</i></span></div></div>');
      setTimeout(quizShowResults, 850);
    }));
  }catch(e){}
}
function quizShowResults(){
  try{
    /* filter by her answers (relaxing filters if too few matches) */
    let pool = PRODUCTS.filter(p => !p.hidden && p.stock > 0);
    let byCat = pool.filter(p => p.cat === sq.occ);
    if (sq.occ === 'party') byCat = pool.filter(p => p.cat === 'party' || p.cat === 'fancy');
    if (sq.occ === 'daily') byCat = pool.filter(p => p.cat === 'daily' || p.cat === 'cotton');
    if (byCat.length >= 2) pool = byCat;
    if (sq.budget){
      const byPrice = pool.filter(p => p.price <= sq.budget);
      if (byPrice.length >= 2) pool = byPrice;
    }
    const tp = tasteProfile();
    const picks = pool.map(p => ({
      p, s: tasteScore(p, tp) + (sq.vibe && (p.colors || []).some(c => String(c).toLowerCase().indexOf(sq.vibe.toLowerCase()) !== -1) ? 6 : 0)
    })).sort((a, b) => b.s - a.s).slice(0, 6).map(x => x.p);
    /* ✨ quiz answers feed the taste engine → whole site becomes smarter */
    try{ LS.set('sk_quiz', { cat: sq.occ, maxPrice: sq.budget, color: sq.vibe }); }catch(e){}
    const reason = '✨ ' + loc('ஏனென்றால் நீங்கள் தேர்ந்தெடுத்தது:', 'ఎందుకంటే మీరు ఎంచుకున్నారు:', 'ಏಕೆಂದರೆ ನೀವು ಆಯ್ಕೆ ಮಾಡಿದ್ದೀರಿ:', 'Because you chose:') + ' <b>' + esc(sq.occLabel || '—') + '</b> · <b>' + esc(sq.budgetLabel || '—') + '</b> · <b>' + esc(sq.vibeLabel || '—') + '</b>';
    openModal('<div class="sq-card">' +
      '<h3 class="np-title">🤖 ' + loc('AI உங்களுக்காக தேர்ந்தெடுத்தவை', 'AI మీ కోసం ఎంపిక చేసినవి', 'AI ನಿಮಗಾಗಿ ಆಯ್ಕೆಮಾಡಿದವು', 'AI Picks for You') + '</h3>' +
      '<div class="sq-reason">' + reason + '</div>' +
      (picks.length
        ? '<div class="sq-cards"><div class="ai-cards">' + picks.map(aiCard).join('') + '</div>' + tasteSummaryHTML() + '</div>'
        : '<p class="muted small" style="padding:14px 0">😕 ' + loc('இந்த combination-ல இப்போ ஸ்டாக் இல்லை — வேற விருப்பம் தேர்ந்தெடுங்கள்', 'ఈ combination లో స్టాక్ లేదు — వేరే ఎంపిక చేయండి', 'ಈ combination ನಲ್ಲಿ ಸ್ಟಾಕ್ ಇಲ್ಲ — ಬೇರೆ ಆಯ್ಕೆ ಮಾಡಿ', 'No stock for this combination right now — try another pick') + '</p>') +
      '<div class="sq-btns">' +
        (sq.occ ? '<a class="btn btn-maroon" href="shop.html?cat=' + encodeURIComponent(sq.occ) + '">🛍️ ' + loc('இவற்றை ஷாப் செய்', 'ఇవి షాప్ చేయి', 'ಇವುಗಳನ್ನು ಶಾಪ್ ಮಾಡಿ', 'Shop these') + '</a>' : '') +
        '<button type="button" class="btn btn-outline" data-sqretake>🔁 ' + loc('மீண்டும் முயற்சி', 'మళ్ళీ ప్రయత్నించు', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'Retake') + '</button>' +
      '</div></div>');
    const rt = document.querySelector('[data-sqretake]');
    if (rt) rt.addEventListener('click', () => { openStyleQuiz(); });
  }catch(e){}
}
/* ✨ quiz banner — home page invitation */
/* ⏱️ dwell tracking — how long she studies each product page (engagement
   signal for the taste engine; hidden-tab time doesn't count) */
function initDwellTracking(){
  try{
    const flush = () => {
      try{
        if (!window.__pdpStart || !window.__pdpId) return;
        const secs = Math.round((Date.now() - window.__pdpStart) / 1000);
        if (secs > 0){
          const d = LS.get('sk_dwell', {}) || {};
          d[window.__pdpId] = (d[window.__pdpId] || 0) + secs;
          /* keep the map small — last 25 sarees she studied */
          const keys = Object.keys(d);
          if (keys.length > 25){
            keys.sort((a, b) => (d[b] || 0) - (d[a] || 0));
            keys.slice(25).forEach(k => { delete d[k]; });
          }
          LS.set('sk_dwell', d);
        }
        window.__pdpStart = Date.now();   /* reset — hidden time is not credit */
      }catch(e){}
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  }catch(e){}
}

/* ⏰ OFFER TIMER (Meesho-style) — "Offer ends in 02:14:33" red countdown on
   discounted sarees. One shared 1-second ticker updates every timer on the
   page; deadline = tonight midnight (fresh offers every day). */
function offerTimerProduct(p){
  /* deterministic daily rotation — ~2 of 3 discounted products show it */
  try{
    let h = 0; const s = String(p.id || '') + new Date().toDateString();
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 3 !== 0;
  }catch(e){ return false; }
}
function startOfferTimers(){
  try{
    const tick = () => {
      try{
        const now = new Date();
        const end = new Date(); end.setHours(23, 59, 59, 999);
        const s = Math.max(0, Math.floor((end - now) / 1000));
        const txt = String(Math.floor(s / 3600)).padStart(2, '0') + ':' +
                    String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ':' +
                    String(s % 60).padStart(2, '0');
        document.querySelectorAll('.ot-t').forEach(el => { el.textContent = txt; });
      }catch(e){}
    };
    tick();
    setInterval(tick, 1000);
  }catch(e){}
}
/* 🙏 FIRST VISIT: ask her name after ONE FULL MINUTE of REAL BROWSING — only
   seconds where the tab is actually VISIBLE count (hidden/idle tab = no
   credit), and time accumulates across every page she visits. She shops
   undisturbed first; the ask comes after she's genuinely engaged. */
/* ⏱️ ACTIVE TIME ENGINE — one heartbeat that counts REAL visible seconds
   (hidden tab = no credit). Powers BOTH the 1-min name popup and the 2-min
   Scratch & Win card. Runs on every page, time accumulates across pages. */
let __activeIv = null;
function activeMs(){ try{ return +LS.get('sk_active_ms', 0) || 0; }catch(e){ return 0; } }
function startActiveEngine(){
  try{
    if (__activeIv) return;
    __activeIv = setInterval(() => {
      try{
        if (document.visibilityState !== 'visible') return;
        LS.set('sk_active_ms', activeMs() + 1000);
      }catch(e){}
    }, 1000);
  }catch(e){}
}
function maybeAskName(){
  /* 🚫 V54: disabled — no name popup for customers any more */
  return;
  try{
    if (userName() || LS.get('sk_name_asked', 0)) return;
    const chk = setInterval(() => {
      try{
        if (userName() || LS.get('sk_name_asked', 0)){ clearInterval(chk); return; }
        if (activeMs() >= 60000 && !document.querySelector('#modalRoot .modal')){ clearInterval(chk); openNamePopup(); }
      }catch(e){}
    }, 1000);
  }catch(e){}
}
function openNamePopup(){
  try{
    if (userName() || LS.get('sk_name_asked', 0)) return;
    /* another popup active (scratch card / upsell)? wait politely and retry */
    if (document.querySelector('#modalRoot .modal')){ setTimeout(openNamePopup, 12000); return; }
    openModal(
      '<div class="np-card">' +
        '<div class="np-emoji">🪡</div>' +
        '<h3 class="np-title">' + greetWord() + '! 🙏</h3>' +
        '<p class="np-sub">' + loc(' <b>SK Sarees</b>, Salem-க்கு வரவேற்கிறோம்.<br>உங்கள் பெயர் என்ன?', '<b>SK Sarees</b>, Salemకి స్వాగతం.<br>మీ పేరు ఏమిటి?', '<b>SK Sarees</b>, Salem ಗೆ ಸ್ವಾಗತ.<br>ನಿಮ್ಮ ಹೆಸರು ಏನು?', 'Welcome to <b>SK Sarees</b>, Salem.<br>What is your name?') +
          (lang === 'en' ? '' : ' <span class="muted">(What is your name?)</span>') + '</p>' +
        '<input id="npIn" class="np-input" placeholder="' + loc('e.g. பிரியா', 'e.g. ప్రియా', 'e.g. ಪ್ರಿಯಾ', 'e.g. Priya') + '" maxlength="30" autocomplete="off">' +
        '<button type="button" class="btn btn-maroon btn-xl np-save" id="npSave">' + loc('💛 என் பெயரை சேமி', '💛 నా పేరు సేవ్ చేయి', '💛 ನನ್ನ ಹೆಸರನ್ನು ಉಳಿಸಿ', '💛 Save My Name') + '</button>' +
        '<button type="button" class="np-skip" id="npSkip">' + loc('விடுங்கள் — பிறகு', 'వదిలివేయి — తర్వాత', 'ಬಿಡಿ — ನಂತರ', 'Skip — maybe later') + '</button>' +
        '<p class="np-note">🔒 ' + loc('உங்கள் போனில் மட்டும் சேமிக்கப்படும். உங்கள் பெயரால் அழைத்து, பிடித்த சேலைகளை தயாராக வைத்திருப்போம்!', 'మీ ఫోన్‌లో మాత్రమే సేవ్ అవుతుంది. మీ పేరుతో పిలిచి, మీకు నచ్చిన చీరలను సిద్ధంగా ఉంచుతాము!', 'ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಮಾತ್ರ ಉಳಿಸಲಾಗುತ್ತದೆ. ನಿಮ್ಮ ಹೆಸರಿನಿಂದ ಕರೆದು, ನಿಮಗೆ ಇಷ್ಟವಾದ ಸೀರೆಗಳನ್ನು ಸಿದ್ಧವಾಗಿಡುತ್ತೇವೆ!', 'Saved only on your phone. We greet you by name &amp; keep your liked sarees ready for you!') + '</p>' +
      '</div>');
    LS.set('sk_name_asked', 1);   /* asked once — skipping/closing never nags again */
    const inp = document.getElementById('npIn');
    const save = () => {
      const v = (inp ? inp.value : '').trim();
      if (v.length < 2){ toast('⚠️ Please type your name 🙂'); if (inp) inp.focus(); return; }
      saveUserName(v);
      closeModal();
      toast('🙏 ' + greetWord() + ', ' + esc(userName()) + '! ' + loc('SK Sarees குடும்பத்திற்கு வரவேற்கிறோம் 🎉', 'SK Sarees కుటుంబానికి స్వాగతం 🎉', 'SK Sarees ಕುಟುಂಬಕ್ಕೆ ಸ್ವಾಗತ 🎉', 'Welcome to the SK Sarees family 🎉'));
      try{ renderHeader(); }catch(e){}
      try{ rerenderPage(); }catch(e){}
    };
    if (inp){
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
      setTimeout(() => { try{ inp.focus(); }catch(e2){} }, 350);
    }
    const sv = document.getElementById('npSave'); if (sv) sv.addEventListener('click', save);
    const sk = document.getElementById('npSkip'); if (sk) sk.addEventListener('click', closeModal);
  }catch(e){}
}
/* re-render the current page right after the name is saved (sections appear at once) */
function rerenderPage(){
  const page = document.body.dataset.page;
  if (page === 'home') renderHome();
  else if (page === 'shop') renderShop();
  else if (page === 'product') renderProduct();
  else if (page === 'cart') renderCartPage();
  else if (page === 'checkout') renderCheckoutPage();
  else if (page === 'orders') renderOrdersPage();
  else if (page === 'profile') renderProfilePage();
}
/* 👀 recently viewed (feeds repeat engagement) */
function trackRecentView(p){
  try{
    if (!p) return;
    let rv = JSON.parse(localStorage.getItem('sk_recent') || '[]');
    rv = rv.filter(x => x !== p.id);
    rv.unshift(p.id);
    localStorage.setItem('sk_recent', JSON.stringify(rv.slice(0, 12)));
  }catch(e){}
}
function recentViewHTML(){
  try{
    const rv = JSON.parse(localStorage.getItem('sk_recent') || '[]').slice(1, 7); /* skip current */
    const prods = rv.map(byId).filter(Boolean);
    if (prods.length < 2) return '';
    return '<section class="sec"><div class="sec-head"><h2><span class="tick"></span>👀 ' + viewedSareesTitle() + '</h2></div>' +
      '<div class="prow">' + prods.map(cardHTML).join('') + '</div></section>';
  }catch(e){ return ''; }
}
/* 🔥 KEEP BROWSING — taste-ranked when she has history (MORE of what she
   loves → longer engagement), trending as fallback. Never a dead end. */
function keepBrowsingHTML(){
  try{
    const tp = tasteProfile();
    let picks;
    if (tp.signals){
      picks = PRODUCTS.filter(p => !p.hidden && p.stock > 0)
        .map(p => ({ p, s: tasteScore(p, tp) }))
        .filter(x => x.s > 1)
        .sort((a, b) => b.s - a.s)
        .map(x => x.p)
        .slice(0, 10);
    }
    if (!picks || picks.length < 4){
      picks = PRODUCTS.filter(p => !p.hidden && p.stock > 0)
        .slice().sort((a, b) => (b.reviews || 0) - (a.reviews || 0)).slice(0, 8);
    }
    if (picks.length < 2) return '';
    const title = tp.signals
      ? loc('இன்னும் ரொம்ப சேலைகள் — உங்களுக்காக', 'మరిన్ని చీరలు — మీ కోసం', 'ಇನ್ನಷ್ಟು ಸೀರೆಗಳು — ನಿಮಗಾಗಿ', 'Keep Browsing — Picked for You')
      : loc('தொடர்ந்து பாருங்க — டிரெண்டிங் சேலைகள்', 'కొనసాగించండి — ట్రెండింగ్ చీరలు', 'ಮುಂದುವರಿಸಿ — ಟ್ರೆಂಡಿಂಗ್ ಸೀರೆಗಳು', 'Keep Browsing — Trending Sarees');
    return '<section class="sec"><div class="sec-head"><h2><span class="tick"></span>🔥 ' + title + '</h2><a href="shop.html">' + t('viewAll') + '</a></div>' +
      '<div class="prow">' + picks.map(cardHTML).join('') + '</div></section>';
  }catch(e){ return ''; }
}

/* ============================ PRODUCT ============================ */
/* 🌸 SMART TITLE — customers never see a bare SKU like "SK9393".
   SKU-like names become beautiful descriptive titles from the saree's real
   attributes (fabric · collection · occasion) — great for buyers AND for
   Google/Facebook link previews. Real names are kept as-is. */
function smartTitle(p){
  try{
    const raw = String((p && p.name) || '').trim();
    const bare = raw.replace(/[\s_-]+/g, '');
    /* ✅ V56: ONLY a real SKU-looking name (e.g. "SK75319", "SK08122264") is
       replaced. A human-written name like "Bridal Semi Silk" or "Fancy saree"
       is the owner's own product name and is NEVER overwritten — rewriting it
       confused customers and cost Google/EAN matching. */
    const skuLike = !raw || raw.length < 5 ||
      /^[a-z]{0,4}[0-9]{4,16}$/i.test(bare) ||      /* SK75319 · 1006310727 */
      /^[0-9a-f]{10,}$/i.test(bare) ||               /* long id/hash */
      /^\d+$/.test(bare);
    /* ✨ real name → still append Category + Occasion (name + category + vocation) */
    const occOf = (cat) => /wedding|bridal|kanchipuram/.test(cat || '') ? 'Wedding & Festive Wear' :
                /party|fancy/.test(cat || '') ? 'Party & Function Wear' :
                /office/.test(cat || '') ? 'Office & Daily Wear' :
                /daily|cotton|printed/.test(cat || '') ? 'Daily & Casual Wear' :
                'Festive & Everyday Wear';
    if (!skuLike){
      const catName = (CATEGORIES.find(c => c.slug === p.cat) || {}).name || '';
      let t = raw;
      if (catName && raw.toLowerCase().indexOf(catName.toLowerCase().split(' ')[0]) === -1) t += ' | ' + catName;
      const occTxt = occOf(p.cat);
      if (occTxt && t.indexOf(occTxt) === -1) t += ' | ' + occTxt;
      return t;
    }
    const occ = occOf(p.cat);
    const cat = (CATEGORIES.find(c => c.slug === p.cat) || {}).name || '';
    const f = String(p.fabric || '').toLowerCase();
    const fab = /soft silk/.test(f) ? 'Soft Silk' :
                /semi silk/.test(f) ? 'Semi Silk' :
                /cotton/.test(f) ? 'Cotton' :
                /georgette/.test(f) ? 'Georgette' :
                /organza/.test(f) ? 'Organza' :
                /linen/.test(f) ? 'Linen' :
                /chiffon/.test(f) ? 'Chiffon' : 'Silk';
    return '🌸 Premium ' + fab + ' Saree' + (cat ? ' | ' + cat : '') + ' | ' + occ;
  }catch(e){ return (p && p.name) || ''; }
}
/* 🌐 V28 — shared translated strings (product + checkout + cart funnel) */
const L_COD      = () => loc('UPI பேமென்ட்', 'UPI పేమెంట్', 'UPI ಪೇಮೆಂಟ್', 'UPI Payment', 'UPI പേമെന്റ്');   /* 🚫 V57 COD removed */
const L_7DAY     = () => loc('7 நாள் மாற்றுத்திட்டம்', '7 రోజుల రీప్లేస్‌మెంట్', '7 ದಿನಗಳ ಬದಲಿ', '7-Day Replacement', '7 ദിവസത്തെ റീപ്ലേസ്മെന്റ്');
const L_QUALITY  = () => loc('தரச் சோதனை முடிந்தது', 'క్వాలిటీ చెక్ ముగింది', 'ಗುಣಮಟ್ಟ ಪರಿಶೀಲನೆ ಮುಗಿದಿದೆ', 'Quality Checked', 'ക്വാളിറ്റി ചെക്ക് ചെയ്തു');
const L_DISPATCH = () => loc('விரைவு அனுப்புதல்', 'వేగవంతమైన డిస్పాచ్', 'ವೇಗದ ಡಿಸ್ಪಾಚ್', 'Fast Dispatch', 'വേഗമേറിയ ഡിസ്പാച്ച്');
const L_SECURE   = () => loc('பாதுகாப்பான பணப்பட்டுதல்', 'సురక్షిత చెల్లింపు', 'ಸುರಕ್ಷಿತ ಪಾವತಿ', 'Secure Payment', 'സുരക്ഷിത പേയ്മെന്റ്');
/* 🛒 / ▶▶ icons for the product-page buttons (screenshot style) */
const SVG_CART2 = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3h2.2l2.3 11.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.5L21 7H6"/></svg>';
const SVG_FF2 = '<svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M3 5.5v13l9.5-6.5z"/><path d="M11.5 5.5v13L21 12z"/></svg>';
const L_BUYNOW   = () => loc('இப்போதே வாங்க', 'ఇప్పుడే కొనండి', 'ಈಗಲೇ ಖರೀದಿಸಿ', 'BUY NOW', 'ഇപ്പോൾ തന്നെ വാങ്ങൂ');
const L_ADDCART  = () => loc('வண்டியில் சேர்', 'కార్ట్‌లో చేర్చండి', 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ', 'ADD TO CART', 'കാർട്ടിലേക്ക് ചേർക്കൂ');
const L_YOUSAVE  = () => loc('நீங்கள் மிச்சம் செய்கிறீர்கள்', 'మీరు ఆదా చేస్తారు', 'ನೀವು ಉಳಿಸುತ್ತೀರಿ', 'You Save', 'നിങ്ങൾ ലാഭിക്കുന്നു');
const L_QTY      = () => loc('அளவு', 'పరిమాణం', 'ಪ್ರಮಾಣ', 'Quantity', 'അളവ്');
/* ✅ V34 HONESTY: the catalog's `reviews` field is an unchecked admin number.
   Only reviews actually written by customers (localStorage / Firestore) count. */
const realRevCount = (p) => { try{ return realReviewCount(p && p.id); }catch(e){ return 0; } };
/* ✅ V38: the TRUE average star rating, computed from written reviews only.
   0 when there are none — never fall back to the admin `p.rating` field. */
const realAvgRating = (p) => {
  try{
    const list = LS.get('sk_reviews_' + (p && p.id), []) || [];
    if (!list.length) return 0;
    const sum = list.reduce((s, r) => s + (Math.min(5, Math.max(1, +r.rating || 0)) || 0), 0);
    return Math.round((sum / list.length) * 10) / 10;
  }catch(e){ return 0; }
};
const L_DAYS     = () => loc('நாட்கள்', 'రోజులు', 'ದಿನಗಳು', 'Days', 'ദിവസം');
/* ═══════════ V39 UI: share rewards + wear & earn ═══════════ */
function sharePanelHTML(p){
  const saved = ShareDisc.saved(p.id);
  const left = Math.max(0, SHARE_MAX - saved);
  const pct = Math.round((saved / SHARE_MAX) * 100);
  const mine = (function(){ try{ return myResellerCode(); }catch(e){ return ''; } })();
  return '<div class="sh-card">' +
    '<b class="sh-title">💚 ' + loc('ஷேர் பண்ணுங்க — ஒவ்வொரு ஷேருக்கும் ₹5 OFF', 'షేర్ చేయండి — ప్రతి షేర్‌కు ₹5 ఆఫ్', 'ಶೇರ್ ಮಾಡಿ — ಪ್ರತಿ ಶೇರ್‌ಗೆ ₹5 ಆಫ್', 'Share it — ₹5 OFF per share', 'ഷെയർ ചെയ്യൂ — ഓരോ ഷെയറിനും ₹5 ഓഫ്') + '</b>' +
    '<p class="sh-sub">' + loc('WhatsApp குரூப் / Status-ல் இந்த சேலையை ஷேர் பண்ணுங்க. ₹50 வரை குறையும் (இந்த சேலைக்கு மட்டும்).', 'WhatsApp గ్రూప్ / స్టేటస్‌లో ఈ చీరను షేర్ చేయండి. ₹50 వరకు తగ్గుతుంది (ఈ చీరకు మాత్రమే).', 'WhatsApp ಗ್ರೂಪ್ / ಸ್ಟೇಟಸ್‌ನಲ್ಲಿ ಈ ಸೀರೆ ಶೇರ್ ಮಾಡಿ. ₹50 ವರೆಗೆ ಕಡಿಮೆಯಾಗುತ್ತದೆ (ಈ ಸೀರೆಗೆ ಮಾತ್ರ).', 'Share this saree on WhatsApp group / Status. Up to ₹50 off — this saree only.', 'WhatsApp ഗ്രൂപ്പ് / സ്റ്റാറ്റസിൽ ഈ സാരി ഷെയർ ചെയ്യൂ. ₹50 വരെ കുറയും (ഈ സാരിക്ക് മാത്രം).') + '</p>' +
    '<div class="sh-now">' +
      '<div class="sh-num"><b>' + (saved ? '−' + money(saved) : '₹0') + '</b><small>' + loc('சேமிப்பு', 'ఆదా', 'ಉಳಿತಾಯ', 'saved', 'ലാഭം') + '</small></div>' +
      '<div class="sh-left"><b>' + money(left) + '</b><small>' + loc('இன்னும் குறையலாம்', 'ఇంకా తగ్గవచ్చు', 'ಇನ್ನೂ ಕಡಿಮೆಯಾಗಬಹುದು', 'more possible', 'ഇനിയും കുറയാം') + '</small></div>' +
    '</div>' +
    '<div class="sh-bar"><i style="width:' + pct + '%"></i></div>' +
    '<button type="button" class="sh-btn" data-sharenow="' + esc(p.id) + '"' + (left <= 0 ? ' disabled' : '') + '>' +
      (left <= 0
        ? '✅ ' + loc('₹50 முழுவதும் குறைந்துவிட்டது!', '₹50 పూర్తిగా తగ్గింది!', '₹50 ಸಂಪೂರ್ಣ ಕಡಿಮೆಯಾಗಿದೆ!', 'Full ₹50 off unlocked!', '₹50 മുഴുവൻ കുറഞ്ഞു!')
        : '📤 ' + loc('WhatsApp-ல் ஷேர் பண்ணு (₹5 OFF)', 'WhatsApp లో షేర్ చేయి (₹5 ఆఫ్)', 'WhatsApp ನಲ್ಲಿ ಶೇರ್ ಮಾಡಿ (₹5 ಆಫ್)', 'Share on WhatsApp (₹5 OFF)', 'WhatsApp-ൽ ഷെയർ ചെയ്യൂ (₹5 ഓഫ്)')) + '</button>' +
    '<small class="sh-next">' + loc('உண்மையில் ஷேர் ஆனா மட்டுமே கணக்கில் எடுக்கும்', 'నిజంగా షేర్ అయితేనే లెక్కిస్తుంది', 'ನಿಜವಾಗಿ ಶೇರ್ ಆದರೆ ಮಾತ್ರ ಎಣಿಸುತ್ತದೆ', 'Counted only when the share really happens', 'യഥാർത്ഥത്തിൽ ഷെയർ ചെയ്താൽ മാത്രം കണക്കാക്കും') + '</small>' +
    /* 💰 single-level referral: friend orders from your link → 5% commission */
    '<button type="button" class="sh-earn" data-earnjoin="1">' +
      (mine ? '💰 ' + loc('உங்க code: ', 'మీ కోడ్: ', 'ನಿಮ್ಮ ಕೋಡ್: ', 'Your code: ') + '<b>' + esc(mine) + '</b> · ' + loc('ஒவ்வொரு ஆர்டருக்கும் 5%', 'ప్రతి ఆర్డర్‌కు 5%', 'ಪ್ರತಿ ಆರ್ಡರ್‌ಗೆ 5%', '5% on every order')
             : '💰 ' + loc('இலவச code எடுங்க — நண்பர் ஆர்டர் பண்ணா 5% கமிஷன்', 'ఉచిత కోడ్ పొందండి — ఫ్రెండ్ ఆర్డర్ చేస్తే 5% కమిషన్', 'ಉಚಿತ ಕೋಡ್ ಪಡೆಯಿರಿ — ಸ್ನೇಹಿತ ಆರ್ಡರ್ ಮಾಡಿದರೆ 5% ಕಮಿಷನ್', 'Get a free code — earn 5% when a friend orders')) +
    '</button>' +
  '</div>';
}
function wearEarnHTML(p){
  const c = WearEarn.claimed() ? WearEarn.coupon() : null;
  if (c){
    return '<div class="wear-card done"><b>🎉 ' + loc('Wear & Earn — பெற்றீர்கள்!', 'Wear & Earn — పొందారు!', 'Wear & Earn — ಪಡೆದಿದ್ದೀರಿ!', 'Wear & Earn — you earned it!', 'Wear & Earn — നേടി!') + '</b>' +
      '<div class="wear-coupon"><b>' + esc(c.code) + '</b><span>' + money(c.value) + ' OFF · ' + loc('குறைந்தபட்சம்', 'కనీసం', 'ಕನಿಷ್ಠ', 'min', 'മിനിമം') + ' ' + money(c.min) + '</span></div>' +
      '<small>' + loc('checkout-ல் இந்த கூப்பன் போட்டு ₹100 சேமிக்கவும்.', 'checkout లో ఈ కూపన్ పెట్టి ₹100 ఆదా చేయండి.', 'checkout ನಲ್ಲಿ ಈ ಕೂಪನ್ ಹಾಕಿ ₹100 ಉಳಿಸಿ.', 'Use this code at checkout and save ₹100.', 'checkout-ൽ ഈ കൂപ്പൺ ഇട്ട് ₹100 ലാഭിക്കൂ.') + '</small></div>';
  }
  return '<div class="wear-card">' +
    '<b>📸 ' + loc('Wear & Earn — போட்டோ அனுப்பி ₹100 OFF', 'Wear & Earn — ఫోటో పంపి ₹100 ఆఫ్', 'Wear & Earn — ಫೋಟೋ ಕಳುಹಿಸಿ ₹100 ಆಫ್', 'Wear & Earn — send a photo, get ₹100 OFF', 'Wear & Earn — ഫോട്ടോ അയച്ച് ₹100 ഓഫ്') + '</b>' +
    '<p>' + loc('நீங்க வாங்கின சேலை போட்டுட்டு ஒரு போட்டோ அனுப்புங்க. உடனே ₹100 OFF கூப்பன்! (உங்க அனுமதியுடன் மட்டும் website-ல் காட்டுவோம்)', 'మీరు కొన్న చీర వేసుకుని ఫోటో పంపండి. వెంటనే ₹100 ఆఫ్ కూపన్! (మీ అనుమతితో మాత్రమే వెబ్‌సైట్‌లో చూపిస్తాం)', 'ನೀವು ಖರೀದಿಸಿದ ಸೀರೆ ಉಟ್ಟು ಫೋಟೋ ಕಳುಹಿಸಿ. ತಕ್ಷಣ ₹100 ಆಫ್ ಕೂಪನ್! (ನಿಮ್ಮ ಒಪ್ಪಿಗೆಯಿಂದ ಮಾತ್ರ ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ತೋರಿಸುತ್ತೇವೆ)', 'Send a photo wearing our saree — get ₹100 OFF instantly. (We only show it on the site with your permission.)', 'നിങ്ങൾ വാങ്ങിയ സാരി ഉടുത്ത് ഫോട്ടോ അയയ്ക്കൂ — ഉടൻ ₹100 ഓഫ്! (നിങ്ങളുടെ അനുമതിയോടെ മാത്രം സൈറ്റിൽ കാണിക്കും)') + '</p>' +
    '<div class="wear-form">' +
      '<input id="wePhone" inputmode="numeric" maxlength="10" placeholder="' + loc('WhatsApp number', 'WhatsApp నంబర్', 'WhatsApp ಸಂಖ್ಯೆ', 'Your WhatsApp number', 'WhatsApp നമ്പർ') + '">' +
      '<label class="wear-photo" for="wePhoto">📷 ' + loc('போட்டோ தேர்ந்தெடு', 'ఫోటో ఎంచుకోండి', 'ಫೋಟೋ ಆರಿಸಿ', 'Choose your photo', 'ഫോട്ടോ തിരഞ്ഞെടുക്കൂ') + '</label>' +
      '<input id="wePhoto" type="file" accept="image/*" style="display:none" onchange="wearPhotoPick(this)">' +
      '<button type="button" class="wear-btn" data-wearclaim="' + esc(p.id) + '">🎁 ' + loc('₹100 OFF பெறுங்கள்', '₹100 ఆఫ్ పొందండి', '₹100 ಆಫ್ ಪಡೆಯಿರಿ', 'Claim ₹100 OFF', '₹100 ഓഫ് നേടൂ') + '</button>' +
    '</div>' +
    '<small class="wear-note">' + loc('போட்டோ இல்லாமலும் claim பண்ணலாம் — பிறகு WhatsApp-ல் அனுப்புங்க.', 'ఫోటో లేకుండా కూడా క్లెయిమ్ చేయవచ్చు — తర్వాత WhatsApp లో పంపండి.', 'ಫೋಟೋ ಇಲ್ಲದೆಯೂ ಕ್ಲೈಮ್ ಮಾಡಬಹುದು — ನಂತರ WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ.', 'You can claim without a photo too — just send it later on WhatsApp.', 'ഫോട്ടോ ഇല്ലാതെയും ക്ലെയിം ചെയ്യാം — പിന്നീട് WhatsApp-ൽ അയയ്ക്കൂ.') + '</small>' +
  '</div>';
}
window.__wearPhoto = '';
function wearPhotoPick(input){
  try{
    const f = (input.files || [])[0];
    if (!f) return;
    if (!/^image\//.test(f.type || '')){ toast('⚠️ Images only'); input.value = ''; return; }
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        try{
          const MAX = 700;
          const sc = Math.min(1, MAX / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.width * sc));
          cv.height = Math.max(1, Math.round(img.height * sc));
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          window.__wearPhoto = cv.toDataURL('image/jpeg', 0.8);
          toast('✅ ' + (loc ? loc('போட்டோ தயார் — claim பண்ணுங்கள்!', 'ఫోటో సిద్ధం — క్లెయిమ్ చేయండి!', 'ಫೋಟೋ ಸಿದ್ಧ — ಕ್ಲೈಮ್ ಮಾಡಿ!', 'Photo ready — now claim!', 'ഫോട്ടോ തയ്യാർ — ക്ലെയിം ചെയ്യൂ!') : 'Photo ready'));
        }catch(e){}
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  }catch(e){}
}
function wearClaim(pid){
  try{
    const ph = ((document.getElementById('wePhone') || {}).value || '').replace(/\D/g, '');
    if (ph && !/^\d{10}$/.test(ph)){ toast('⚠️ ' + loc('10 இலக்க எண் கொடுங்கள்', '10 అంకెల నంబర్ ఇవ్వండి', '10 ಅಂಕಿಯ ಸಂಖ್ಯೆ ನೀಡಿ', '10-digit number please', '10 അക്ക നമ്പർ നൽകൂ')); return; }
    try{ if (pid) localStorage.setItem('sk_wear_pid', String(pid)); }catch(e){}
    const c = WearEarn.claim(window.__wearPhoto || '', ph);
    window.__wearPhoto = '';
    if (!c){ toast('⚠️ ' + loc('மீண்டும் முயற்சிக்கவும்', 'మళ్ళీ ప్రయత్నించండి', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'Please try again', 'വീണ്ടും ശ്രമിക്കൂ')); return; }
    try{ if (typeof fbqSafe === 'function') fbqSafe('CompleteRegistration', { content_name:'Wear & Earn' }); }catch(e){}
    toast('🎉 ' + c.code + ' — ' + money(c.value) + ' OFF ' + loc('பெற்றீர்கள்!', 'పొందారు!', 'ಪಡೆದಿದ್ದೀರಿ!', 'unlocked!', 'നേടി!'));
    try{
      const msg = '📸 Wear & Earn claim\n\n' + (pid ? 'Saree: ' + (byId(pid) || {}).name + ' (SKU: ' + (byId(pid) || {}).sku + ')\n' : '') + (ph ? 'Phone: ' + ph + '\n' : '') + 'Coupon given: ' + c.code + '\n\nHere is my photo wearing the saree 👇';
      window.open(waLink(msg), '_blank', 'noopener');
    }catch(e2){}
    if (document.body.dataset.page === 'product'){ try{ renderProduct(); }catch(e3){} }
  }catch(e){}
}
/* ═══════════ V40: WhatsApp group card + popup ═══════════ */
function waGroupCardHTML(){
  return '<div class="wag-card">' +
    '<div class="wag-ic">📢</div>' +
    '<div class="wag-txt"><b>' + loc('WhatsApp குரூப்-ல் சேருங்கள்', 'WhatsApp గ్రూప్‌లో చేరండి', 'WhatsApp ಗ್ರೂಪ್ ಸೇರಿ', 'Join our WhatsApp group', 'WhatsApp ഗ്രൂപ്പിൽ ചേരൂ') + '</b>' +
      '<small>' + loc('புதிய சேலை, ஆஃபர் எல்லாம் முதலில் தெரியும்', 'కొత్త చీరలు, ఆఫర్లు మొదట తెలుస్తాయి', 'ಹೊಸ ಸೀರೆ, ಆಫರ್ ಮೊದಲು ತಿಳಿಯುತ್ತದೆ', 'New sarees & offers first', 'പുതിയ സാരികളും ഓഫറുകളും ആദ്യം') + '</small></div>' +
    '<button type="button" class="wag-btn" id="wagOpen">' + loc('சேர்', 'చేరండి', 'ಸೇರಿ', 'Join', 'ചേരൂ') + '</button>' +
  '</div>';
}
function openWaGroupPopup(){
  const link = (typeof CONFIG !== 'undefined' && CONFIG.waGroup) || 'https://chat.whatsapp.com/';
  openModal('<div style="text-align:center">' +
    '<div style="font-size:2.6rem;line-height:1">📢</div>' +
    '<h2 style="font-size:1.08rem;font-weight:900;margin:10px 0 4px;color:var(--maroon)">' + loc('SK Sarees WhatsApp குரூப்', 'SK Sarees WhatsApp గ్రూప్', 'SK Sarees WhatsApp ಗ್ರೂಪ್', 'SK Sarees WhatsApp Group', 'SK Sarees WhatsApp ഗ്രൂപ്പ്') + '</h2>' +
    '<p class="small muted" style="margin:0 0 14px;line-height:1.6">' + loc('புதிய சேலை வரும்போது, ஆஃபர் வரும்போது முதலில் இங்கே தெரியும். யாரும் உங்களைத் தொந்தரவு செய்ய மாட்டாங்க.', 'కొత్త చీరలు, ఆఫర్లు మొదట ఇక్కడ తెలుస్తాయి. ఎవరూ ఇబ్బంది పెట్టరు.', 'ಹೊಸ ಸೀರೆ, ಆಫರ್ ಮೊದಲು ಇಲ್ಲಿ ತಿಳಿಯುತ್ತದೆ. ಯಾರೂ ಬ bother ಮಾಡುವುದಿಲ್ಲ.', 'New sarees and offers reach you first. No spam — leave any time.', 'പുതിയ സാരികളും ഓഫറുകളും ആദ്യം ഇവിടെ. ബുദ്ധിമുട്ടിക്കില്ല.') + '</p>' +
    '<a class="btn btn-wa" style="width:100%;min-height:50px;font-size:.92rem" href="' + esc(link) + '" target="_blank" rel="noopener">' + SVG_WA + loc('குரூப்-ல் சேருங்கள்', 'గ్రూప్‌లో చేరండి', 'ಗ್ರೂಪ್ ಸೇರಿ', 'JOIN THE GROUP', 'ഗ്രൂപ്പിൽ ചേരൂ') + '</a>' +
    '<button type="button" class="btn btn-ghost" style="width:100%;margin-top:8px;min-height:44px" onclick="closeModal()">' + loc('பிறகு', 'తర్వాత', 'ನಂತರ', 'Not now', 'പിന്നീട്') + '</button>' +
  '</div>');
}
/* ═══════════ V44: FULL-SCREEN STORY VIEW (index / shop / product page) ═══════════
   Tap a saree photo → Instagram-status style full-screen viewer:
     • segmented progress bar at the top (▓▓░░)
     • 5 seconds per photo → the next photo changes automatically
     • tap the RIGHT half of the photo = forward, LEFT half = backward
     • native swipe still works, ✕ / Esc closes
     • caption + price + Product Details + Buy Now / Chat stay under the photo */
var __QV_MS = 5000;
var __qvTimer = null, __qvIdx = 0, __qvN = 0, __qvPhotos = [], __qvLockUntil = 0;
function qvStopTimer(){
  if (__qvTimer){ clearTimeout(__qvTimer); __qvTimer = null; }
}
/* paint the segmented bar: past = full, current = filling for 5s, future = empty */
function qvPaint(idx){
  var segs = Array.prototype.slice.call(document.querySelectorAll('#qvSegs .qv-seg'));
  for (var i = 0; i < segs.length; i++){
    var s = segs[i], bar = s.querySelector('i');
    if (!bar) continue;
    if (i < idx){ s.className = 'qv-seg done'; bar.style.transition = 'none'; bar.style.width = '100%'; }
    else if (i === idx){
      bar.style.transition = 'none'; bar.style.width = '0';
      try{ void bar.offsetWidth; }catch(e){}
      bar.style.transition = 'width ' + __QV_MS + 'ms linear';
      bar.style.width = '100%';
      s.className = 'qv-seg on';
    } else { s.className = 'qv-seg'; bar.style.transition = 'none'; bar.style.width = '0'; }
  }
}
function qvAuto(){
  qvStopTimer();
  if (!__qvN || __qvIdx >= __qvN - 1) return;          /* last photo → stay, no loop */
  __qvTimer = setTimeout(function(){ qvGoTo(__qvIdx + 1); }, __QV_MS);
}
function qvGoTo(idx){
  var track = document.getElementById('qvTrack');
  if (!track || !__qvN) return;
  idx = Math.max(0, Math.min(__qvN - 1, idx));
  __qvIdx = idx;
  __qvLockUntil = Date.now() + 520;                    /* ignore the scroll we cause ourselves */
  var w = track.clientWidth || 1;
  try{
    if (typeof track.scrollTo === 'function') track.scrollTo({ left: idx * w, behavior: 'smooth' });
    else track.scrollLeft = idx * w;
  }catch(e){ try{ track.scrollLeft = idx * w; }catch(e2){} }
  qvPaint(idx);
  qvAuto();
}
function openQuickView(pid, startIdx, photoList){
  try{
    var p = byId(pid); if (!p) return;
    var photos = [];
    try{
      photos = (photoList && photoList.length ? photoList : (typeof reelPhotos === 'function' ? reelPhotos(p) : [])).filter(Boolean);
    }catch(e){}
    if (!photos.length && p.img) photos = [p.img];
    if (!photos.length) return;
    qvStopTimer();
    __qvPhotos = photos;
    __qvN = photos.length;
    __qvIdx = Math.max(0, Math.min(photos.length - 1, +startIdx || 0));

    var out = p.stock != null && p.stock <= 0;
    var price = (typeof ShareDisc !== 'undefined') ? ShareDisc.priceOf(p) : p.price;
    var onPd = (document.body.dataset.page === 'product');
    var qText = qvQuoteOf(p);                     /* 🌸 kavithai / thathuvam line */
    var ov = document.getElementById('qvOv'); if (ov) ov.remove();

    var slides = photos.map(function(u, i){
      return '<div class="qv-slide">' +
        '<img src="' + esc(u) + '" alt="' + esc(p.name) + '" loading="' + (Math.abs(i - __qvIdx) <= 1 ? 'eager' : 'lazy') + '" onerror="imgSafe(this)">' +
        (photos.length > 1 ? '<b class="qv-count">' + (i + 1) + ' / ' + photos.length + '</b>' : '') +
        (i === 0 ? '<span class="qv-hint">↔ tap side · ↕ swipe</span>' : '') +
      '</div>';
    }).join('');

    ov = document.createElement('div');
    ov.id = 'qvOv'; ov.className = 'qv-ov';
    ov.innerHTML =
      '<div class="qv-segs" id="qvSegs">' + photos.map(function(){ return '<span class="qv-seg"><i></i></span>'; }).join('') + '</div>' +
      '<button type="button" class="qv-x" id="qvX" aria-label="Close">✕</button>' +
      '<button type="button" class="qv-status" id="qvStatus" aria-label="WhatsApp Status">📲</button>' +
      '<div class="qv-scroll" id="qvScroll">' +
        '<div class="qv-track" id="qvTrack">' + slides + '</div>' +
        '<div class="qv-cap">' +
          '<h2>' + esc(smartTitle(p)) + '</h2>' +
          '<div class="qv-price"><b>' + money(price) + '</b>' +
            (p.mrp > p.price ? '<s>' + money(p.mrp) + '</s>' : '') +
            (offPct(p) ? '<span class="qv-off">' + offPct(p) + '% OFF</span>' : '') +
          '</div>' +
          '<div class="qv-meta">' + (p.fabric ? '🧵 ' + esc(p.fabric) + ' · ' : '') + '🏷️ SKU: ' + esc(p.sku || p.id) + (out ? ' · ❌ Out of stock' : '') + '</div>' +
          (qText ? '<p class="qv-quote">💬 ' + esc(qText) + '</p>' : '') +
        '</div>' +
        '<button type="button" class="qv-det" id="qvDet">' + loc('தயாரிப்பு விவரங்கள்', 'ఉత్పత్తి వివరాలు', 'ಉತ್ಪನ್ನ ವಿವರಗಳು', 'Product Details', 'പ്രൊഡക്ട് വിവരങ്ങൾ') + ' ▾</button>' +
        '<div class="qv-detbox" id="qvDetBox" style="display:none">' + qvDetailsHTML(p) + '</div>' +
        (onPd
          ? '<button type="button" class="qv-full qv-close2" id="qvClose2">✕ ' + loc('மூடு — விவரங்கள் கீழே', 'మూసివేయి — వివరాలు కింద', 'ಮುಚ್ಚಿ — ವಿವರಗಳು ಕೆಳಗೆ', 'Close — details below', 'അടയ്ക്കൂ — വിവരങ്ങൾ താഴെ') + '</button>'
          : '<a class="qv-full" href="' + productUrl(p) + '">' + loc('முழு பக்கத்தை பார்க்க', 'పూర్తి పేజీ చూడండి', 'ಪೂರ್ಣ ಪುಟ ನೋಡಿ', 'View full product page', 'പൂർണ്ണ പേജ് കാണൂ') + ' →</a>') +
      '</div>' +
      '<div class="qv-cta">' +
        (out
          ? '<button type="button" class="qv-buy" data-notify="' + esc(p.id) + '">🔔 ' + loc('இருப்பு வரும்போது சொல்லுங்கள்', 'స్టాక్ వచ్చినప్పుడు చెప్పండి', 'ಸ್ಟಾಕ್ ಬಂದಾಗ ಹೇಳಿ', 'Notify me', 'സ്റ്റോക്ക് വരുമ്പോൾ അറിയിക്കൂ') + '</button>'
          : '<button type="button" class="qv-buy" data-buynow="' + esc(p.id) + '" data-qty="1">' + loc('இப்போதே வாங்க', 'ఇప్పుడే కొనండి', 'ಈಗಲೇ ಖರೀದಿಸಿ', 'Buy Now', 'ഇപ്പോൾ വാങ്ങൂ') + '</button>') +
        '<a class="qv-chat" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener">' + SVG_WA + loc('சாட்', 'చాట్', 'ಚಾಟ್', 'Chat', 'ചാറ്റ്') + '</a>' +
      '</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';

    var track = ov.querySelector('#qvTrack');
    if (track){
      /* start exactly on the photo that was tapped — no animation */
      requestAnimationFrame(function(){
        try{ track.scrollLeft = __qvIdx * (track.clientWidth || 1); }catch(e){}
        qvPaint(__qvIdx);
        qvAuto();
      });
      /* manual swipe → sync the bar + restart the 5s timer */
      track.addEventListener('scroll', function(){
        if (Date.now() < __qvLockUntil) return;
        var cur = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        cur = Math.max(0, Math.min(__qvN - 1, cur));
        if (cur !== __qvIdx){ __qvIdx = cur; qvPaint(cur); qvAuto(); }
      }, { passive: true });
      /* tap RIGHT half = forward · tap LEFT half = backward */
      var qvDown = null;
      var qvTapAt = function(x, y, t0){
        if (!qvDown) return;
        var dx = x - qvDown.x, dy = y - qvDown.y, dt = Date.now() - (t0 || qvDown.t);
        qvDown = null;
        if (Math.abs(dx) > 14 || Math.abs(dy) > 14 || dt > 700) return;   /* that was a swipe, not a tap */
        var r = track.getBoundingClientRect();
        if (!r || !r.width) return;
        if (x - r.left > r.width * 0.5) qvGoTo(__qvIdx + 1);              /* RIGHT half → forward */
        else qvGoTo(__qvIdx - 1);                                          /* LEFT half  → backward */
      };
      track.addEventListener('pointerdown', function(ev){ qvDown = { x: ev.clientX, y: ev.clientY, t: Date.now() }; }, { passive: true });
      track.addEventListener('pointerup', function(ev){ qvTapAt(ev.clientX, ev.clientY, qvDown && qvDown.t); }, { passive: true });
      /* very old phones without PointerEvents → touch fallback */
      if (!window.PointerEvent){
        track.addEventListener('touchstart', function(ev){ var p0 = ev.touches[0]; if (p0) qvDown = { x: p0.clientX, y: p0.clientY, t: Date.now() }; }, { passive: true });
        track.addEventListener('touchend', function(ev){ var p0 = ev.changedTouches[0]; if (p0) qvTapAt(p0.clientX, p0.clientY, qvDown && qvDown.t); }, { passive: true });
      }
      /* ↕ VERTICAL swipe — bottom→top = next photo, top→bottom = previous photo
         (finger never lifts, exactly like a WhatsApp status) */
      var vy = null, vx = null, vLock = false;
      track.addEventListener('touchstart', function(ev){
        if (!ev.touches || ev.touches.length !== 1) return;
        vy = ev.touches[0].clientY; vx = ev.touches[0].clientX; vLock = false;
        qvStopTimer();                                   /* pause while the finger is down */
      }, { passive: true });
      track.addEventListener('touchmove', function(ev){
        if (vy == null || !ev.touches || ev.touches.length !== 1) return;
        var dy0 = ev.touches[0].clientY - vy, dx0 = ev.touches[0].clientX - vx;
        if (!vLock && Math.abs(dy0) > 10 && Math.abs(dy0) > Math.abs(dx0)) vLock = true;
        if (vLock){ try{ ev.preventDefault(); }catch(e1){} }   /* don't scroll the page */
      }, { passive: false });
      track.addEventListener('touchend', function(ev){
        if (vy == null) return;
        var t0 = (ev.changedTouches && ev.changedTouches[0]) || {};
        var dy = (t0.clientY || 0) - vy, dx = (t0.clientX || 0) - vx;
        vy = null; vLock = false;
        if (Math.abs(dy) > 46 && Math.abs(dy) > Math.abs(dx)) qvGoTo(__qvIdx + (dy < 0 ? 1 : -1));
        else qvAuto();                                   /* short tap / no move → resume */
      }, { passive: true });
      /* 🖱 desktop: mouse-drag up / down also changes the photo */
      var my = null;
      track.addEventListener('mousedown', function(ev){ my = ev.clientY; }, { passive: true });
      track.addEventListener('mouseup', function(ev){
        if (my == null) return;
        var dy = ev.clientY - my; my = null;
        if (Math.abs(dy) > 70) qvGoTo(__qvIdx + (dy < 0 ? 1 : -1));
      }, { passive: true });
    }
    ov.querySelector('#qvX').addEventListener('click', closeQuickView);
    var c2 = ov.querySelector('#qvClose2'); if (c2) c2.addEventListener('click', closeQuickView);
    /* 📲 WhatsApp Status — the customer's own status = finger-touch sharing */
    var stBtn = ov.querySelector('#qvStatus');
    if (stBtn) stBtn.addEventListener('click', function(){
      try{ qvStopTimer(); }catch(e){}
      try{ saveReelStatus(p, qText); }catch(e){}
    });
    ov.querySelector('#qvDet').addEventListener('click', function(){
      var box = ov.querySelector('#qvDetBox');
      var open = box.style.display !== 'none';
      box.style.display = open ? 'none' : 'block';
      this.textContent = loc('தயாரிப்பு விவரங்கள்', 'ఉత్పత్తి వివరాలు', 'ಉತ್ಪನ್ನ ವಿವರಗಳು', 'Product Details', 'പ്രൊഡക്ട് വിവരങ്ങൾ') + (open ? ' ▾' : ' ▴');
    });
    /* keyboard: ← backward · → forward · Esc close */
    document.addEventListener('keydown', function esc2(ev){
      if (!document.getElementById('qvOv')){ document.removeEventListener('keydown', esc2); return; }
      if (ev.key === 'Escape') closeQuickView();
      else if (ev.key === 'ArrowRight') qvGoTo(__qvIdx + 1);
      else if (ev.key === 'ArrowLeft') qvGoTo(__qvIdx - 1);
    });
  }catch(e){ console.warn('quick view', e); }
}
function closeQuickView(){
  try{ qvStopTimer(); }catch(e){}
  try{ var ov = document.getElementById('qvOv'); if (ov) ov.remove(); }catch(e){}
  try{ document.body.style.overflow = ''; }catch(e){}
  /* product page → keep the big photo on the last one you saw */
  try{
    if (document.body.dataset.page === 'product' && __qvPhotos.length){
      var u = __qvPhotos[__qvIdx];
      var mi = document.getElementById('pdMainImg');
      if (mi && u && mi.getAttribute('src') !== u) mi.src = u;
      var th = Array.prototype.slice.call(document.querySelectorAll('[data-thumb]'));
      for (var i = 0; i < th.length; i++) th[i].classList.toggle('on', i === __qvIdx);
      window.__pdGalIdx = __qvIdx;
    }
  }catch(e){}
}
/* 🌸 the kavithai / thathuvam line shown inside the story view (same pool as
   reels.html, in the customer's language) — words, never a fake claim */
function qvQuoteOf(p){
  try{ return (typeof reelQuoteFor === 'function') ? (reelQuoteFor(p, 0) || '') : ''; }catch(e){ return ''; }
}
function qvDetailsHTML(p){
  const cat = (CATEGORIES.find(c => c.slug === p.cat) || {});
  const rows = [
    ['🧵 ' + loc('துணி', 'ఫ్యాబ్రిక్', 'ಫ್ಯಾಬ್ರಿಕ್', 'Fabric', 'തുണി'), p.fabric],
    ['📏 ' + loc('நீளம்', 'పొడవు', 'ಉದ್ದ', 'Length', 'നീളം'), p.length],
    ['👩‍🦰 ' + loc('பிளவுஸ்', 'బ్లౌజ్', 'ಬ್ಲೌಸ್', 'Blouse', 'ബ്ലൗസ്'), p.blouse],
    ['🎨 ' + loc('நிறம்', 'రంగు', 'ಬಣ್ಣ', 'Colour', 'നിറം'), p.color || (p.colors || []).join(', ')],
    ['🎉 ' + loc('சந்தர்ப்பம்', 'సందర్భం', 'ಸಂದರ್ಭ', 'Occasion', 'അവസരം'), cat.name],
    ['🫧 ' + loc('கழுவும் முறை', 'వాష్ కేర్', 'ವಾಷ್ ಕೇರ್', 'Wash care', 'വാഷ് കെയർ'), p.wash]
  ].filter(r => r[1]);
  return '<div class="qv-rows">' + rows.map(r => '<div><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>').join('') + '</div>' +
    (p.desc ? '<p class="qv-desc">' + esc(p.desc) + '</p>' : '');
}
/* ============================ 🔍 V65 — PRODUCT-PAGE SEO ============================
   BEFORE (audit P0-3): every product shared ONE canonical — product.html with the
   ?id= stripped — plus one generic title and one generic description. All 388
   sarees collapsed into a single duplicate page, so nothing but the home page was
   indexable. The Product schema also emitted a broken image URL
   (siteRoot + absolute blogger URL) and the reseller ?ref link as the offer URL.
   AFTER: each product gets its own canonical (id kept), a unique title +
   description built only from REAL fields (name, fabric, colour, SKU, price),
   matching og:/twitter: tags, and a corrected Product schema.
   No invented data — AggregateRating still appears only when real reviews exist,
   and junk catalogue values ("New", "Premium fabric", "Multi") are filtered out.
   ==================================================================================== */
function seoSiteRoot(){
  try{
    const r = String((typeof CONFIG !== 'undefined' && CONFIG.siteUrl) || location.origin || 'https://www.sksaree.shop');
    return r.replace(/\/+$/, '');
  }catch(e){ return 'https://www.sksaree.shop'; }
}
/* the owner's own product name, title-cased — but a SKU-only name is expanded
   by the existing smartTitle() so we never publish "SK75217" as a title */
function seoName(p){
  const raw = String((p && p.name) || '').replace(/\s+/g, ' ').trim();
  const bare = raw.replace(/[\s_-]+/g, '');
  const skuLike = !raw || raw.length < 5 || /^[a-z]{0,4}[0-9]{4,16}$/i.test(bare) ||
                  /^[0-9a-f]{10,}$/i.test(bare) || /^\d+$/.test(bare);
  if (skuLike){
    try{ const st = String(smartTitle(p) || '').trim(); if (st) return st; }catch(e){}
    return raw || 'Saree';
  }
  /* word-wise so a token like "3d embossed" becomes "3D Embossed" */
  return raw.split(' ').map(w =>
    /^\d/.test(w) ? w.replace(/^(\d+)([a-z])/, (m, d, c) => d + c.toUpperCase())
                   : w.replace(/^([a-z])/, (m, c) => c.toUpperCase())
  ).join(' ');
}
/* absolute canonical that KEEPS ?id= — one URL per product */
function seoCanonical(p){
  try{ return seoSiteRoot() + '/product.html?id=' + encodeURIComponent(p && p.id || ''); }
  catch(e){ return 'product.html?id=' + encodeURIComponent((p && p.id) || ''); }
}
/* every gallery photo as an absolute https URL (blogger URLs pass through) */
function seoImages(p){
  try{
    const root = seoSiteRoot();
    const gal = (Array.isArray(p && p.images) && p.images.length) ? p.images : [p && p.img];
    const list = [];
    gal.forEach(u => {
      let s = '';
      try{ s = String(cleanImg(u || '')).trim(); }catch(e){ s = String(u || '').trim(); }
      if (!s || /^data:image\//i.test(s)) return;
      if (/^\/\//.test(s)) s = 'https:' + s;
      else if (/^\//.test(s)) s = root + s;
      else if (!/^https?:\/\//i.test(s)) s = root + '/' + s;
      if (list.indexOf(s) === -1) list.push(s);
    });
    return list.slice(0, 6);
  }catch(e){ return []; }
}
/* the catalogue holds placeholder junk in fabric/colour — never print it in a
   title, description or schema ("New", "Premium fabric", "Multi", "Bestseller") */
function seoField(v){
  const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  if (!s || s.length > 40) return '';
  if (/^(new|bestseller|sale|multi|multicolour|multi-color|-|na|n\/a|none|null|premium fabric|premium|standard|good|best|fancy saree)$/i.test(s)) return '';
  return s;
}
function seoDesc(p, name){
  try{
    const sku  = String(p.sku || p.id || '').trim();
    const fab  = seoField(p.fabric);
    const col  = seoField(p.color);
    const cat  = seoField(p.category || p.cat);
    const len  = seoField(p.length);
    const price = displayPriceOf(p);
    let s = 'Buy ' + name + (sku ? ' (' + sku + ')' : '') + ' online at SK Sarees, Salem — ₹' + price + '.';
    if (fab) s += ' ' + fab + ' saree';
    else s += ' Saree';
    if (col) s += ' in ' + col + '.'; else s += '.';
    if (cat && cat.toLowerCase() !== name.toLowerCase()) s += ' ' + cat + ' collection.';
    if (len) s += ' Length ' + len + '.';
    s += ' UPI payment, FREE courier across India, 7-day replacement.';
    if (s.length > 158) s = 'Buy ' + name + (sku ? ' (' + sku + ')' : '') + ' — ₹' + price + '. UPI payment, FREE courier across India, 7-day replacement. SK Sarees, Salem.';
    return s.slice(0, 160);
  }catch(e){ return 'Buy premium sarees online from SK Sarees, Salem. UPI payment, FREE courier, 7-day replacement.'; }
}
function seoTitle(p, name){
  const sku = String(p.sku || p.id || '').trim();
  let t = name + (sku && sku.toUpperCase() !== name.toUpperCase() ? ' (' + sku + ')' : '');
  let tail = ' | SK Sarees Salem';
  if ((t + tail).length > 62) tail = ' | SK Sarees';
  if ((t + tail).length > 62) t = t.slice(0, Math.max(10, 62 - tail.length)).replace(/\s+\S*$/, '') || t.slice(0, 62 - tail.length);
  return (t + tail).trim();
}
function setMeta(sel, attr, val, fallbackTag){
  try{
    if (!val) return null;
    let el = document.head.querySelector(sel);
    if (!el){
      el = document.createElement('meta');
      const m = /(\w+)="([^"]+)"$/.exec(sel.replace(/]$/, ''));
      if (m) el.setAttribute(m[1], m[2]); else if (fallbackTag) el.setAttribute(fallbackTag[0], fallbackTag[1]);
      document.head.appendChild(el);
    }
    el.setAttribute(attr, val);
    return el;
  }catch(e){ return null; }
}
function pdpSeo(p){
  /* an unknown / archived id must never be indexed */
  if (!p || !p.id){
    setMeta('meta[name="robots"]', 'content', 'noindex, nofollow', ['name', 'robots']);
    try{ const c = document.head.querySelector('link[rel="canonical"]'); if (c) c.setAttribute('href', seoSiteRoot() + '/shop.html'); }catch(e){}
    return;
  }
  const name  = seoName(p);
  const title = seoTitle(p, name);
  const desc  = seoDesc(p, name);
  const url   = seoCanonical(p);
  const imgs  = seoImages(p);
  const price = displayPriceOf(p);
  document.title = title;
  setMeta('meta[name="description"]', 'content', desc, ['name', 'description']);
  setMeta('meta[name="robots"]', 'content', 'index, follow', ['name', 'robots']);
  const fab = seoField(p.fabric), col = seoField(p.color), cat = seoField(p.category || p.cat);
  setMeta('meta[name="keywords"]', 'content',
    [name, fab ? fab + ' saree' : '', col ? col + ' saree' : '', cat, 'buy saree online', 'SK Sarees Salem', 'UPI payment saree']
      .filter(Boolean).join(', ').slice(0, 240), ['name', 'keywords']);
  try{ const c = document.head.querySelector('link[rel="canonical"]'); if (c) c.setAttribute('href', url); }catch(e){}
  /* share preview */
  setMeta('meta[property="og:type"]', 'content', 'product', ['property', 'og:type']);
  setMeta('meta[property="og:title"]', 'content', title, ['property', 'og:title']);
  setMeta('meta[property="og:description"]', 'content', desc, ['property', 'og:description']);
  setMeta('meta[property="og:url"]', 'content', url, ['property', 'og:url']);
  setMeta('meta[property="og:site_name"]', 'content', 'SK Sarees', ['property', 'og:site_name']);
  if (imgs[0]){
    setMeta('meta[property="og:image"]', 'content', imgs[0], ['property', 'og:image']);
    setMeta('meta[name="twitter:image"]', 'content', imgs[0], ['name', 'twitter:image']);
  }
  setMeta('meta[property="product:price:amount"]', 'content', String(price), ['property', 'product:price:amount']);
  setMeta('meta[property="product:price:currency"]', 'content', 'INR', ['property', 'product:price:currency']);
  setMeta('meta[property="product:availability"]', 'content',
    (+p.stock > 0 ? 'in stock' : 'out of stock'), ['property', 'product:availability']);
  setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image', ['name', 'twitter:card']);
  setMeta('meta[name="twitter:title"]', 'content', title, ['name', 'twitter:title']);
  setMeta('meta[name="twitter:description"]', 'content', desc, ['name', 'twitter:description']);
  /* WhatsApp / share buttons should carry the SEO description too */
  try{ window.__pdpSeo = { title: title, desc: desc, url: url, img: imgs[0] || '' }; }catch(e){}
}

/* ══════════════════════════════════════════════════════════════════════════
   👀 V72 — the three PRODUCT-PAGE blocks that the live Firestore refresh can
   change. They are shared by the first paint and by pdApplyLive() below, so a
   refresh can never drift from what renderProduct() would have drawn.
   ══════════════════════════════════════════════════════════════════════════ */
/* ══════════════════════════════════════════════════════════════════════════
   👀 V72 — NO MORE BLINK ON THE PRODUCT PAGE (owner report)
   "catalog.json iruka product click panni open panna piragu live firestore
   product load agumpothu blink aguthu, appadi aga kudathu."

   The live-refresh callback used to end in `renderProduct()`, i.e. a FULL
   rebuild: photo, title, price, buttons and the whole info column were torn out
   and repainted a beat after the first paint. Because the Firestore copy and
   the catalog.json copy differ in at least one field for most products, that
   happened on practically every product she opened.

   Now:
     · pdLiveDiffers() compares only VISIBLE values, normalised — rounded
       numbers and sorted colourStock keys — so a cosmetic difference in field
       order or a string-vs-number price triggers nothing at all;
     · pdApplyLive() then rewrites just the price block, the quantity total, the
       stock chip, the buy buttons and (only if it really moved) the main photo.
       Everything else — the gallery, the thumbs, the title, the reviews, the
       scroll position — is left completely alone, so there is no flash.
   A `hidden` flip is the one case that still goes through renderProduct(),
   because that path redirects to the home page.
   ══════════════════════════════════════════════════════════════════════════ */
function pdLiveDiffers(old, live){
  try{
    const num = v => (Number.isFinite(+v) ? Math.round(+v * 100) / 100 : 0);
    const cs = o => {
      try{
        const r = {};
        Object.keys(o || {}).sort().forEach(k => { r[k] = Math.round(+(o[k] || 0)); });
        return Object.keys(r).length ? JSON.stringify(r) : '';
      }catch(e){ return ''; }
    };
    const gal0 = p => { try{ return String((p && (p.img || p.image)) || ''); }catch(e){ return ''; } };
    return num(old.price) !== num(live.price)
        || num(old.mrp)   !== num(live.mrp)
        || Math.round(+old.stock || 0) !== Math.round(+live.stock || 0)
        || cs(old.colourStock) !== cs(live.colourStock)
        || gal0(old) !== gal0(live);
  }catch(e){ return false; }
}
function pdApplyLive(live){
  try{
    if (document.body.dataset.page !== 'product') return false;
    const info = document.querySelector('.pd-info');
    if (!info) return false;
    /* the qty the shopper already picked must survive the patch */
    let qty = 1;
    try{ qty = Math.max(1, parseInt((document.getElementById('qtyVal') || {}).textContent, 10) || 1); }catch(e){}
    let touched = 0;

    /* 🚫 V86 (owner: "firestore details without blink") — every block is
       diffed BEFORE touching the DOM, so an unchanged price/chip/button row is
       never rebuilt: no reflow, no flash, focus and scroll stay put. */
    const priceBox = info.querySelector('.pd-priceblock');
    if (priceBox){
      const html = pdPriceBlockHTML(live).replace(/^\s*<div class="pd-priceblock">/, '').replace(/<\/div>\s*$/, '');
      if (priceBox.innerHTML !== html){ priceBox.innerHTML = html; touched++; }
    }
    const qt = document.getElementById('qtyTotal');
    const qtTxt = money((+live.price || 0) * qty);
    if (qt && qt.textContent !== qtTxt) qt.textContent = qtTxt;
    /* the stock chip is a direct child of .pd-info, between the price and qty */
    /* compare DOM-to-DOM (outerHTML vs outerHTML): the browser re-serialises
       self-closing SVG tags, so a string-vs-DOM compare would always "differ"
       and rebuild the buttons for nothing = the blink we are killing. */
    const chip = info.querySelector('.lowchip, .instock');
    const chipWrap = document.createElement('div');
    chipWrap.innerHTML = pdStockChipHTML(live);
    const chipFresh = chipWrap.firstElementChild;
    if (chip && chipFresh && chip.outerHTML !== chipFresh.outerHTML){
      chip.replaceWith(chipFresh);
      touched++;
    }
    const btns = info.querySelector('.pd-btns');
    const btnsWrap = document.createElement('div');
    btnsWrap.innerHTML = pdBtnsHTML(live);
    const btnsFresh = btnsWrap.firstElementChild;
    if (btns && btnsFresh && btns.outerHTML !== btnsFresh.outerHTML){
      btns.replaceWith(btnsFresh);
      touched++;
    }
    /* the main photo only if the URL really changed — and the new file is
       fully downloaded BEFORE the swap, so the shopper never sees a blank
       frame (that blank frame was the "blink"). */
    const main = document.getElementById('pdMainImg');
    const src = String((live && (live.img || live.image)) || '');
    if (main && src && main.getAttribute('src') !== src){
      const pre = new Image();
      pre.onload = () => { try{ const m2 = document.getElementById('pdMainImg'); if (m2 && m2.getAttribute('src') !== src) m2.setAttribute('src', src); }catch(e2){} };
      pre.onerror = () => {};
      pre.src = src;
      touched++;
    }
    try{ window.__pdPainted = { id: live.id, price: live.price, mrp: live.mrp, stock: live.stock, colourStock: live.colourStock, img: src || ((window.__pdPainted || {}).img || '') }; }catch(e){}
    try{ window.__pdLivePatched = (window.__pdLivePatched || 0) + 1; }catch(e){}
    return touched > 0;
  }catch(e){ return false; }
}
/* 🧵 V86 — which sizes does THIS product offer? Admin-added `sizes` first;
   combo sets fall back to the shirt-size list; nothing = normal page. */
function pdSizeList(p){
  try{
    const s = (p && Array.isArray(p.sizes) && p.sizes.length) ? p.sizes.slice(0, 12)
      : (p && p.cat === 'combo' ? ['S36', 'M38', 'L40', 'XL42', 'XXL44'] : []);
    return s.map(x => String(x).trim()).filter(Boolean);
  }catch(e){ return []; }
}
function pdSizeSecHTML(p){
  const list = pdSizeList(p);
  if (!list.length) return '';
  if (__pdPick.id !== p.id) __pdPick = { id: p.id, size: '', sleeve: '' };   /* fresh product = fresh pick */
  const combo = p.cat === 'combo';
  return '<div class="cmb-sec pd-combo-sel">' +
    '<h2>👔 ' + (combo ? 'Shirt &amp; Dhoti Size' : 'Size Select') + '</h2>' +
    '<div id="pdSizeWrap" style="border:1.5px solid transparent;border-radius:12px;padding:6px;margin:-6px 0 0">' +
      '<div class="cmb-sizes" id="pdSizes">' + list.map(s =>
        '<button type="button" class="cmb-size' + (__pdPick.size === s ? ' on' : '') + '" data-pdsize="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
      '<div id="pdSizeErr" hidden style="color:#C1191F;font-weight:800;font-size:.84rem;margin-top:7px">⚠️ ' +
        loc('அடுத்த step-க்கு போக shirt size select செய்யவும்', 'తదుపరి స్టెప్‌కు వెళ్లడానికి shirt size select చేయండి', 'ಮುಂದಿನ ಹಂತಕ್ಕೆ shirt size ಆಯ್ಕೆಮಾಡಿ', 'select a shirt size to continue', 'അടുത്ത സ്റ്റെപ്പിലേക്ക് ഒരു size തിരഞ്ഞെടുക്കുക') + '</div>' +
    '</div>' +
    (combo
      ? '<h2 style="margin-top:10px">👕 Sleeve Type</h2>' +
        /* 🧵 V89 (owner): full/half hand is a REQUIRED choice on combos — the red
           line lives INSIDE this box (standing validation rule: never a popup). */
        '<div id="pdSleeveWrap" style="border:1.5px solid transparent;border-radius:12px;padding:6px;margin:-6px 0 0">' +
          '<div class="cmb-sizes" id="pdSleeves">' + ['Full Hand', 'Half Hand'].map(s =>
            '<button type="button" class="cmb-size' + (__pdPick.sleeve === s ? ' on' : '') + '" data-pdsleeve="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
          '<div id="pdSleeveErr" hidden style="color:#C1191F;font-weight:800;font-size:.84rem;margin-top:7px">⚠️ ' +
            loc('Full Hand / Half Hand select செய்யவும்', 'Full Hand / Half Hand select చేయండి', 'Full Hand / Half Hand ಆಯ್ಕೆಮಾಡಿ', 'select Full Hand or Half Hand to continue', 'Full Hand / Half Hand തിരഞ്ഞെടുക്കുക') + '</div>' +
        '</div>'
      : '') +
    '</div>';
}
/* 🔴 V86 — the size gate. Add / Buy / WhatsApp on THIS product page cannot go
   to the next step until a size is picked. Red border + red line INSIDE the
   size box — never a popup, never a toast (standing checkout-validation rule). */
function pdSizeGate(pid){
  try{
    if (document.body.dataset.page !== 'product') return false;
    const box = document.getElementById('pdSizes');
    if (!box) return false;                                   /* no sizes = no gate */
    if (String(currentProductId()) !== String(pid)) return false;  /* rail cards add other products */
    if (__pdPick.size) return false;                          /* she picked — go on */
    const wrap = document.getElementById('pdSizeWrap');
    const err = document.getElementById('pdSizeErr');
    if (wrap) wrap.style.borderColor = '#C1191F';
    if (err) err.hidden = false;
    box.querySelectorAll('.cmb-size').forEach(b => { b.style.borderColor = '#C1191F'; b.style.color = '#C1191F'; });
    try{ (wrap || box).scrollIntoView({ block: 'center', behavior: 'smooth' }); }catch(e){}
    return true;
  }catch(e){ return false; }
}
/* 🧵 V89 (owner: "full hand / half hand select pannalana red color error
   varanum") — combos cannot be added / bought / WhatsApp-ordered until a sleeve
   type is picked. Same treatment as the V86 size gate: red border + red line
   INSIDE the sleeve box, scrolled into view. Never a popup, never a toast. */
function pdSleeveGate(pid){
  try{
    if (document.body.dataset.page !== 'product') return false;
    const p0 = byId(currentProductId());
    if (!p0 || p0.cat !== 'combo') return false;          /* sleeves = combos only */
    if (String(currentProductId()) !== String(pid)) return false;
    const box = document.getElementById('pdSleeves');
    if (!box) return false;
    if (__pdPick.sleeve) return false;                    /* she picked — go on */
    const wrap = document.getElementById('pdSleeveWrap');
    const err = document.getElementById('pdSleeveErr');
    if (wrap) wrap.style.borderColor = '#C1191F';
    if (err) err.hidden = false;
    box.querySelectorAll('.cmb-size').forEach(b => { b.style.borderColor = '#C1191F'; b.style.color = '#C1191F'; });
    try{ (wrap || box).scrollIntoView({ block: 'center', behavior: 'smooth' }); }catch(e){}
    return true;
  }catch(e){ return false; }
}
function pdSleeveClearErr(){
  try{
    const wrap = document.getElementById('pdSleeveWrap');
    const err = document.getElementById('pdSleeveErr');
    if (wrap) wrap.style.borderColor = 'transparent';
    if (err) err.hidden = true;
    const box = document.getElementById('pdSleeves');
    if (box) box.querySelectorAll('.cmb-size').forEach(b => { b.style.borderColor = ''; b.style.color = ''; });
  }catch(e){}
}
function pdSizeClearErr(){
  try{
    const wrap = document.getElementById('pdSizeWrap');
    const err = document.getElementById('pdSizeErr');
    if (wrap) wrap.style.borderColor = 'transparent';
    if (err) err.hidden = true;
    const box = document.getElementById('pdSizes');
    if (box) box.querySelectorAll('.cmb-size').forEach(b => { b.style.borderColor = ''; b.style.color = ''; });
  }catch(e){}
}
function pdPriceBlockHTML(p){
  const out = p.stock != null && p.stock <= 0;
  const low = !out && p.stock <= 5;
  const off = offPct(p);
  return '<div class="pd-priceblock">' +
  (p.mrp && p.mrp > p.price && !out ? '<span class="pdlbl">' + loc('சலுகை விலை', 'ఆఫర్ ధర', 'ಆಫರ್ ಬೆಲೆ', 'OFFER PRICE', 'ഓഫർ വില') + '</span>' : '<span class="pdlbl">' + loc('விலை', 'ధర', 'ಬೆಲೆ', 'PRICE', 'വില') + '</span>') +
  '<div class="pd-price">' + (p.mrp && p.mrp > p.price ? '<s class="old-price">' + money(p.mrp) + '</s>' : '') + '<b>' + money(p.price) + '</b>' + (off && !out ? '<span class="off">' + off + '% OFF</span>' : '') + '</div>' +
  (p.mrp && p.mrp > p.price && !out ? '<p class="pd-save">' + L_YOUSAVE() + ' ' + money(p.mrp - p.price) + '</p>' : '') +
'</div>';
}
function pdStockChipHTML(p){
  const out = p.stock != null && p.stock <= 0;
  const low = !out && p.stock <= 5;
  const off = offPct(p);
  return (out
  ? '<div class="lowchip out" style="margin:6px 0">😮 <b>' + loc('கையிருப்பு இல்லை', 'స్టాక్ లేదు', 'ಸ್ಟಾಕ್ ಇಲ್ಲ', 'Out of stock', 'സ്റ്റോക്ക് ഇല്ല') + '</b> — ' + loc('WhatsApp-ல் கேளுங்கள், அடுத்த தொகுதி விரைவில்!', 'WhatsApp లో అడగండి, త్వరలో అందుబాటులో!', 'WhatsApp ನಲ್ಲಿ ಕೇಳಿ, ಮುಂದಿನ ಬ್ಯಾಚ್ ಬರುತ್ತಿದೆ!', 'ask us on WhatsApp, next batch arriving soon!', 'WhatsApp-ൽ ചോദിക്കൂ, അടുത്ത ബാച്ച് വരുന്നു!') + '</div>'
  : low
    ? '<div class="lowchip" style="margin:6px 0">🔥 <b>' + loc('இன்னும்', 'ఇంకా', 'ಇನ್ನೂ', 'Only', 'ഇനിയും') + ' ' + p.stock + ' ' + loc('மட்டுமே', 'మాత్రమే', 'ಮಾತ್ರ', 'left', 'മാത്രം') + '</b> — ' + loc('விரைவில் ஆர்டர் செய்யுங்கள்!', 'త్వరగా ఆర్డర్ చేయండి!', 'ಬೇಗ ಆರ್ಡರ್ ಮಾಡಿ!', 'order soon, stock is limited!', 'വേഗം ഓർഡർ ചെയ്യൂ!') + '</div>'
    : '<div class="instock" style="margin:6px 0">✅ <b>' + loc('கையிருப்பில் உள்ளது', 'స్టాక్‌లో ఉంది', 'ಸ್ಟಾಕ್ ಇದೆ', 'In stock', 'സ്റ്റോക്കിലുണ്ട്') + '</b> — ' + loc('இன்றே ஆர்டர் செய்யுங்கள், 24 மணி நேரத்தில் அனுப்பப்படும்', 'ఈరోజే ఆర్డర్ చేయండి, 24 గంటల్లో డిస్పాచ్', 'ಇಂದೇ ಆರ್ಡರ್ ಮಾಡಿ, 24 ಗಂಟೆಗಳಲ್ಲಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ', 'order today, dispatched within 24 hrs', 'ഇന്നുതന്നെ ഓർഡർ ചെയ്യൂ, 24 മണിക്കൂറിനുള്ളിൽ അയയ്ക്കും') + '</div>');
}
function pdBtnsHTML(p){
  const out = p.stock != null && p.stock <= 0;
  const low = !out && p.stock <= 5;
  const off = offPct(p);
  return '<div class="pd-btns">' +
  (out
    ? '<button type="button" class="btn btn-xl" data-notify="' + p.id + '">🔔 Notify Me When Back in Stock</button>'
    : '<button type="button" class="btn btn-atc btn-xl" data-add="' + esc(p.id) + '">' + SVG_CART2 + '<span>' + L_ADDCART() + '</span></button>' +
      '<button type="button" class="btn btn-pd-buy btn-xl" id="pdBuyBtn" data-buynow="' + esc(p.id) + '" data-qty="1">' + SVG_FF2 + '<span>' + L_BUYNOW() + '</span></button>' +
      '<a class="btn btn-wa btn-xl pd-wa-big pd-wa-outline" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener">' + SVG_WA + loc('WHATSAPP-ல் ஆர்டர் செய்யுங்கள்', 'WHATSAPP లో ఆర్డర్', 'WHATSAPP ನಲ್ಲಿ ಆರ್ಡರ್', 'ORDER ON WHATSAPP', 'WHATSAPP-ൽ ഓർഡർ') + '</a>' +
      /* 🏷️ V95 (owner): the old "ask for live video" second CTA did not bring
         orders — replaced with the offers rail, the page that converts browsers
         into buyers (real discounted stock, deep-linked). */
      '<a class="btn btn-xl pd-live" href="shop.html?off=1">🏷️ ' +
        loc('இன்றைய ஆஃபர்கள் பாருங்க', 'నేటి ఆఫర్లు చూడండి', 'ಇಂದಿನ ಆಫರ್‌ಗಳು ನೋಡಿ', 'See Today’s Offers', 'ഇന്നത്തെ ഓഫറുകൾ കാണൂ') + ' →</a>') +
'</div>';
}

function renderProduct(){
  const app = document.getElementById('app'); if (!app) return;
  /* 🔐 defensive id: safeParams fixes broken links like
     product.html?id=SK75250?ref=SHA9088 → id=SK75250 & ref=SHA9088 */
  const id = currentProductId();
  let p = byId(id);
  if (!p){
    /* Instant path: if a cached copy exists in the raw cloud cache, use it NOW
       (no spinner, no waiting) — the catalog cache is merged at startup, this is
       a fallback for edge cases. */
    try{
      const raw = JSON.parse(localStorage.getItem('sk_products_cloud') || '[]');
      const hit = raw.find(x => String(x.id || x.sku) === String(id));
      if (hit){
        const np = normalizeProduct(hit);
        if (!PRODUCTS.some(x => x.id === np.id)) PRODUCTS.unshift(np);
        p = np;
      }
    }catch(e){}
  }
  if (!p){
    /* Not cached at all — fetch from Firestore fast (pull + one-time get in parallel).
       The product may exist in the cloud. */
    window.__pdTry = (window.__pdTry || 0) + 1;
    let done = false;
    const finish = (prod, msg) => {
      if (done) return; done = true;
      if (prod){
        try{ PRODUCTS.unshift(prod); Sync.saveLocal(); }catch(e){ try{ PRODUCTS.unshift(prod); }catch(e2){} }
        renderProduct();
      } else {
        /* 🔍 V65 — an unknown / removed id must never be indexed */
        try{ pdpSeo(null); }catch(e){}
        app.innerHTML = '<div class="wrap page"><div class="empty"><div class="e-ic">🪡</div><b>' +
          loc('இந்த சேலை கிடைக்கவில்லை', 'ఈ చీర దొరకలేదు', 'ಈ ಸೀರೆ ಸಿಗಲಿಲ್ಲ', 'We couldn\'t find that saree', 'ഈ സാരി കണ്ടെത്തിയില്ല') + '</b>' +
          '<span class="muted small" style="max-width:44ch">' + esc(msg || 'This saree may have been sold or the link is old — browse the full collection below.') + '</span>' +
          '<form class="pd-search404" onsubmit="event.preventDefault();location.href=\'shop.html?q=\'+encodeURIComponent(this.q.value)">' +
            '<input name="q" type="search" placeholder="' + esc(loc('சேலை தேடுங்கள்…', 'చీర వెతకండి…', 'ಸೀರೆ ಹುಡುಕಿ…', 'Search sarees…', 'സാരി തിരയൂ…')) + '">' +
            '<button type="submit">🔍</button></form>' +
          '<div class="nf-404-cats">' + ['silk', 'cotton', 'soft-silk', 'combo'].map(c => {
            const k = catOf(c); return k ? '<a href="shop.html?cat=' + esc(c) + '">' + esc(k.name || c) + '</a>' : '';
          }).join('') + '</div>' +
          '<div style="display:grid;gap:8px;grid-template-columns:1fr 1fr;max-width:340px;margin:14px auto 0">' +
          '<a class="btn btn-maroon" href="shop.html">🛍️ ' + esc(loc('எல்லா சேலைகள்', 'అన్ని చీరలు', 'ಎಲ್ಲಾ ಸೀರೆಗಳು', 'All Sarees', 'എല്ലാ സാരികളും')) + '</a>' +
          '<a class="btn btn-outline" href="' + waLink('Hi SK Sarees! I am looking for a saree that is not on the site.') + '" target="_blank" rel="noopener">💬 WhatsApp</a></div></div></div>';
      }
    };
    /* ⚡ V91 (owner: "loading product nu varuthu — fast load aganum mobile-la")
       — a shimmer skeleton instead of the old "Loading product…" spinner text:
       the page looks like it is already painting (image block + text lines +
       button row), which reads far faster on a phone, and it is replaced by the
       real page the moment catalog.json / Firestore answers. */
    app.innerHTML = '<div class="wrap pd-skel" aria-busy="true" aria-label="Loading">' +
      '<div class="pd-skel-img"></div>' +
      '<div class="pd-skel-lines"><i></i><i style="width:72%"></i><i style="width:46%"></i><i style="width:58%"></i></div>' +
      '<div class="pd-skel-btns"><i></i><i></i></div></div>';
    /* ⚡ INSTANT path: static catalog.json FIRST (local file — near-instant).
       preloadCatalog(id) merges the uploaded catalog into PRODUCTS even when
       other caches already exist, then tells us if THIS id is now found.
       Only if the catalog still doesn't have it do we go to Firestore / give
       up — so an uploaded catalog.json always fixes "Loading product…". */
    const gate = Promise.race([
      preloadCatalog(id),
      new Promise(res => setTimeout(() => res(false), 2000)),
    ]);
    gate.then(() => {
      if (done) return;
      const now = byId(id);
      if (now){ finish(now); return; }
      if (!FS.enabled()){
        finish(null, 'This saree may have been removed from the store, or the link is old. Browse our full collection below.');
        return;
      }
      /* 🔒 READ-OPTIMIZED: read ONLY this product's document (1 doc), never the
         whole products collection — catalog.json + local cache already cover
         the store for browsing. */
      FS.getProduct(id).then(doc => {
        if (done) return;
        if (doc){
          try{ finish(normalizeProduct(doc)); }
          catch(err){ finish(null); }
        } else {
          /* retry a couple of times before giving up (slow cloud) */
          if (window.__pdTry < 3){
            setTimeout(() => { if (!done) renderProduct(); }, 600);
          } else {
            finish(null, 'This saree may have been removed from the store, or the link is old. Browse our full collection below.');
          }
        }
      }).catch(() => {
        if (done) return;
        if (window.__pdTry < 3){ setTimeout(() => { if (!done) renderProduct(); }, 600); }
        else finish(null, 'Cloud sync is not responding right now — please check your internet and try again.');
      });
      /* safety: never leave the spinner hanging */
      setTimeout(() => finish(null, 'Cloud sync is not responding right now — please check your internet and try again.'), 5000);
    });
    return;
  }
  window.__pdTry = 0;
  /* Product detail only: one Firestore read gives an admin-edited saree its
     latest values. Home/shop browsing still uses catalog.json only. */
  /* 🔄 V66 — ONE Firestore read for THIS product only (never the whole
     collection), so a shared product link opens with the shop's real current
     stock / price / photos even on a phone that has never visited before.
     🐛 BUG FIXED: the refresh used to be gated on `updatedAt`, a field that
     normalizeProduct() threw away — so the test was always '' vs '' and the page
     kept showing the stale cached copy. That is exactly why a sold-out (stock 1)
     saree still looked available to the next customer. It now compares the
     fields a buyer actually sees and saves the fresh copy to the device cache. */
  try{
    if (p && FS.enabled() && window.__pdLiveChecked !== id){
      window.__pdLiveChecked = id;
      FS.getProduct(id).then(doc => {
        if (!doc) return;
        let live = null;
        try{ live = normalizeProduct(doc); }catch(err){ return; }
        if (!live || !live.id) return;
        const i = PRODUCTS.findIndex(x => x.id === live.id);
        const old = i >= 0 ? PRODUCTS[i] : p;
        if (i >= 0) PRODUCTS[i] = live; else PRODUCTS.unshift(live);
        if (!(document.body && document.body.dataset.page === 'admin')) { try{ LS.set('sk_products', PRODUCTS); }catch(e2){} }
        /* 👀 V72 — a hidden product still needs the full path (it redirects),
           but a price / stock / photo change must NOT rebuild the page. */
        if (!!live.hidden !== !!old.hidden){ renderProduct(); return; }
        if (pdLiveDiffers(old, live)) pdApplyLive(live);
      }).catch(() => {});
    }
  }catch(e){}
  /* 🚫 hidden product → customers go straight home (admin can still open it) */
  if (p.hidden && !isAdminDevice()){
    try{ location.replace('index.html'); }catch(e){}
    app.innerHTML = '<div class="wrap page"><div class="empty"><div class="e-ic">🚫</div><b>This saree is no longer available</b>' +
      '<a class="btn btn-maroon" style="max-width:240px;margin:14px auto 0" href="index.html">🏠 Back to Home</a></div></div>';
    return;
  }
  try{ window.__pdPainted = { id: p.id, price: p.price, mrp: p.mrp, stock: p.stock, colourStock: p.colourStock, img: p.img || p.image || '' }; }catch(e){}
  const off = offPct(p), cat = catOf(p.cat);
  const eta = deliveryEstimate();
  try{ if (window.REC) REC.trackView(p.id); }catch(e){}
  const related = PRODUCTS.filter(x => !x.hidden && x.cat === p.cat && x.id !== p.id).slice(0, 4);
  const userRevs = LS.get('sk_reviews_' + p.id, []);
  const revTotal = realRevCount(p);   /* ✅ honest */
  const revAvg = realAvgRating(p);    /* ✅ V38: computed from written reviews */   /* ✅ V25 real review count — drives the honest review summary */
  /* ✅ "Verified customer" badge shows ONLY for reviews posted by users who
     saved their address & phone (real, reachable customers — honest trust) */
  const revs = (userRevs.length
    ? userRevs.slice().reverse().map(revCardHTML).join('')
    : '') +
    '<div id="remoteRevs"></div>' +   /* 📡 reviews + photos from ALL customers (Firestore) */
    /* 🛟 never show a negative empty state — products with catalog reviews show
       their rating; brand-new ones show an honest order-risk-free trust line */
    (userRevs.length ? '' : (function(){
      /* ✅ V34 HONESTY: only WRITTEN reviews count. The catalog `reviews` number is
         an unchecked admin field — showing "132 customers loved this" from it would
         be fake social proof. Real reviews arrive from Firestore (remoteRevs). */
      const written = realRevCount(p);
      /* ✅ V56 HONESTY: star average is computed from written reviews only —
         the catalogue `rating` field is never shown (it was fabricated). */
      const avg = realAvgRating(p);
      return written > 0
        ? '<p class="small" style="font-weight:800;color:var(--green);margin:2px 0">⭐ ' + (avg > 0 ? avg + '/5 — ' : '') + written + ' ' + loc('வாடிக்கையாளர் கருத்துகள்', 'కస్టమర్ రివ్యూలు', 'ಗ್ರಾಹಕರ ವಿಮರ್ಶೆಗಳು', 'customer reviews', 'ഉപഭോക്തൃ അവലോകനങ്ങൾ') + '</p>'
        : '<p class="small" style="font-weight:800;color:var(--green);margin:2px 0">🌱 ' + loc('இன்னும் எழுத்துப்பூர்வ கருத்து இல்லை — நீங்கள் முதல் ஆளாகலாம்!', 'ఇంకా వ్రాసిన రివ్యూ లేదు — మీరు మొదటి వ్యక్తి కావచ్చు!', 'ಇನ್ನೂ ಬರೆದ ವಿಮರ್ಶೆ ಇಲ್ಲ — ನೀವು ಮೊದಲಿಗರಾಗಬಹುದು!', 'No written reviews yet — you could be the first!', 'ഇനിയും എഴുതിയ അവലോകനം ഇല്ല — നിങ്ങൾക്ക് ആദ്യത്തെയാളാകാം!') + '</p>';
    })());
  /* gallery: main image (big) + thumbnails (from Firestore images/imgs + main img) */
  const gal = [];
  try{
    (p.images || []).forEach(u => { const c = cleanImg(u); if (c) gal.push(c); });
    (p.imgs || []).forEach(u => { const c = cleanImg(u); if (c) gal.push(c); });
    const main = cleanImg(p.img || p.image);
    if (main) gal.unshift(main);
  }catch(e){ try{ gal.push(cleanImg(p.img)); }catch(e2){} }
  const uniq = []; gal.forEach(u => { if (u && uniq.indexOf(u) === -1) uniq.push(u); });
  const gallery = uniq.length ? uniq : [img('printed-cotton.jpg')];
  window.__pdGallery = gallery;   /* 📄 full-screen gallery source */
  window.__pdGalIdx = 0;
  const liked = Store.wish.includes(p.id);
  const out = p.stock != null && p.stock <= 0;
  const low = !out && p.stock <= 5;
  const thumbs = gallery.map((u, i) => '<button type="button" class="pd-thumb' + (i === 0 ? ' on' : '') + '" data-thumb="' + i + '" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(u) + '" alt="" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)"></button>').join('');
  /* 🎬 V39 VIDEO GALLERY — every video of this saree in one player + rail */
  const vidList = (p.videos && p.videos.length) ? p.videos : (p.video ? [p.video] : []);
  const vidBlock = vidList.length
    ? '<div class="pd-video"><h3>🎬 ' + loc('இந்த சேலையின் உண்மையான வீடியோ', 'ఈ చీర నిజమైన వీడియో', 'ಈ ಸೀರೆಯ ನಿಜವಾದ ವೀಡಿಯೊ', 'SEE THIS SAREE IN REAL VIDEO', 'ഈ സാരിയുടെ യഥാർത്ഥ വീഡിയോ') + '</h3>' +
      '<div class="video-frame"><iframe id="pdVidFrame" src="https://www.youtube.com/embed/' + esc(vidList[0]) + '?rel=0" title="Product video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>' +
      (vidList.length > 1
        ? '<div class="pd-vid-rail">' + vidList.map((v, i) =>
            '<button type="button" class="pd-vid-th' + (i === 0 ? ' on' : '') + '" data-vid="' + esc(v) + '" aria-label="Video ' + (i + 1) + '">' +
              '<img src="https://img.youtube.com/vi/' + esc(v) + '/hqdefault.jpg" alt="" loading="lazy" onerror="imgSafe(this)">' +
              '<span>' + (i + 1) + '</span></button>').join('') + '</div>'
        : '') +
      '<p class="pdv-more">' + loc('இன்னும் போட்டோ / வீடியோ வேண்டுமா?', 'ఇంకా ఫోటోలు / వీడియో కావాలా?', 'ಇನ್ನಷ್ಟು ಫೋಟೋ / ವೀಡಿಯೊ ಬೇಕಾ?', 'Want more real photos/videos?', 'കൂടുതൽ ഫോട്ടോ / വീഡിയോ വേണോ?') + '</p>' +
      '<a class="btn prp-btn" style="width:100%;box-sizing:border-box" href="' + waLink('Hi SK Sarees, I want the real video/photos of ' + smartTitle(p) + ', SKU ' + esc(p.sku || p.id) + '.') + '" target="_blank" rel="noopener">💬 ' + loc('WhatsApp-ல் வீடியோ கேளுங்கள்', 'WhatsApp లో వీడియో అడగండి', 'WhatsApp ನಲ್ಲಿ ವೀಡಿಯೊ ಕೇಳಿ', 'GET REAL VIDEO ON WHATSAPP', 'WhatsApp-ൽ വീഡിയോ ചോദിക്കൂ') + '</a></div>'
    : '';
  /* 📄 Product + 🧭 Breadcrumb JSON-LD schema (SEO) */
  try{
    const revCount = realRevCount(p);   /* ✅ honest */
    const siteRoot = CONFIG.siteUrl || 'https://www.sksaree.shop';
    const bl = document.getElementById('pdBreadcrumbLd') || document.createElement('script');
    bl.id = 'pdBreadcrumbLd'; bl.type = 'application/ld+json';
    bl.textContent = JSON.stringify({ '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement:[
      { '@type':'ListItem', position:1, name:'Home', item: siteRoot + '/' },
      { '@type':'ListItem', position:2, name: cat ? cat.name : 'Shop Sarees', item: siteRoot + '/shop.html' },
      { '@type':'ListItem', position:3, name: p.name }
    ]});
    document.head.appendChild(bl);
    const pl = document.getElementById('pdProductLd') || document.createElement('script');
    pl.id = 'pdProductLd'; pl.type = 'application/ld+json';
    pl.textContent = JSON.stringify({ '@context':'https://schema.org', '@type':'Product',
      name: p.name, sku: p.sku || p.id,
      description: String(p.desc || p.name).slice(0, 240),
      image: seoImages(p),
      brand: { '@type':'Brand', name:'SK Sarees' },
      offers: { '@type':'Offer', url: seoCanonical(p), priceCurrency:'INR', price: displayPriceOf(p),
        availability: out ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock' },
      ...(revCount > 0 && realAvgRating(p) > 0 ? { aggregateRating: { '@type':'AggregateRating', ratingValue: realAvgRating(p), reviewCount: revCount } } : {})
    });
    document.head.appendChild(pl);
  }catch(e){}
  /* 📊 product_view tracking (GA4 + Meta Pixel) */
  try{ fbqSafe('ViewContent', { content_ids:[String(p.id)], content_name:p.name, value:p.price, currency:'INR' }); }catch(e){}
  try{ if (typeof gtag === 'function') gtag('event', 'product_view', { items:[{ item_id:String(p.id), item_name:p.name, price:p.price }] }); }catch(e){}
  const draftD = Object.assign({}, (Store.profile || {}), (loadCoDraft() || {}));
  app.innerHTML =
    /* 🧭 V30: breadcrumb removed (user request) */
    '<div class="wrap pd-wrap" style="margin-top:12px">' +
      '<div>' +
        '<div class="pd-gal">' +
          '<div class="main" id="pdMain" data-qv="' + esc(p.id) + '" title="Tap to see all photos"><img id="pdMainImg" src="' + esc(gallery[0]) + '" alt="' + esc(p.name) + '" fetchpriority="high" decoding="async" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
            (gallery.length > 1 ? '<span class="pd-photocount">📸 ' + gallery.length + '</span>' : '') + '</div>' +

          (gallery.length > 1 ? '<div class="pd-thumbs">' + thumbs + '</div>' : '') +
        '</div>' +
        vidBlock +
      '</div>' +
      '<div class="pd-info">' +
        /* 👀 V71 (owner request) — the category label ("Office Wear") and the live
           view counter now share ONE row above the title: category LEFT, views
           RIGHT. The counter is still filled from Firestore after render and
           stays empty until a genuine number exists, so it never invents one.
           .pd-topline is a plain flex row; h1 stays a direct child of .pd-info
           so the `body[data-page="product"] .pd-info > h1` rules still apply. */
        '<div class="pd-topline">' +
          '<span class="pd-cat">' + (cat ? cat.emoji + ' ' + esc(cat.name) : '') + '</span>' +
          '<div class="pd-views" id="pdViews" aria-live="polite"></div>' +
        '</div>' +
        '<h1>' + esc(smartTitle(p)) + '</h1>' +
        starsHTML(p) +
        '<p class="pd-skuline">SKU: ' + esc(p.sku || p.id) + '</p>' +
        /* 🧵 one-line honest benefit (from real product data only) */
        '<p class="pd-benefit">' + esc([p.fabric, cat ? cat.name : '', (p.blouse || '')].filter(Boolean).join(' • ')) + '</p>' +
        /* 💰 PRICE — current price dominant; old price smaller; honest savings */
        pdPriceBlockHTML(p) +
        /* 🛡️ trust chips — right under the price (kills hesitation instantly) */
        pdStockChipHTML(p) +
        /* 🧵 V86 (owner: "admin la add panna shirt size product page-la kaattu")
           — the size row lists THE ADMIN'S sizes (Firestore `sizes` field);
           combo sets without explicit sizes keep the V83 shirt-size list.
           A product with no sizes at all renders the normal page. */
        pdSizeSecHTML(p) +
        /* 👀 V71 — the view counter moved up next to the category label. */
        '<div class="qty-row"><b>' + L_QTY() + '</b>' + '<div class="qty"><button type="button" data-qm>−</button><span id="qtyVal">1</span><button type="button" data-qp>+</button></div><b id="qtyTotal" style="color:#B8860B;font-size:1.1rem;margin-left:auto">' + money(p.price) + '</b></div>' +
        /* 🔴 BUY NOW + sub-line + 📱 REAL VIDEO CTA + WhatsApp order */
        pdBtnsHTML(p) +
        /* 🧵 V86 — combo: the picked size rides the colour slot (V83 behaviour).
           Any OTHER sized product: the size rides the sleeve slot so colour-wise
           stock is never confused. Both stay empty until she picks. */
        '<input type="hidden" id="pdSelColour" value="' + esc(p.cat === 'combo' ? __pdPick.size : ((p.colors || [])[0] || '')) + '">' +
        '<input type="hidden" id="pdSelSleeve" value="' + esc(p.cat === 'combo' ? __pdPick.sleeve : __pdPick.size) + '">' +
        /* 🛡️ V38: honest "what you get / what if" block right under the CTA */
        '<div class="pd-delivery"><b>🚚 ' + loc('டெலிவரி தகவல்', 'డెలివరీ సమాచారం', 'ಡೆಲಿವರಿ ಮಾಹಿತಿ', 'DELIVERY INFORMATION', 'ഡെലിവറി വിവരം') + '</b>' +
          '<div class="pdl-rows"><span>தமிழ்நாடு</span><b>' + (ZONES.tn.days[0]) + '–' + (ZONES.tn.days[1]) + ' ' + L_DAYS() + '</b></div>' +
          '<div class="pdl-rows"><span>' + loc('ஆந்திரா / கர்நாடகா', 'ఆంధ్ర / కర్ణాటక', 'ಆಂಧ್ರ / ಕರ್ನಾಟಕ', 'Andhra / Karnataka', 'ആന്ധ്ര / കർണാടക') + '</span><b>' + (ZONES.apka ? ZONES.apka.days[0] : 3) + '–' + (ZONES.apka ? ZONES.apka.days[1] : 4) + ' ' + L_DAYS() + '</b></div>' +
          '<div class="pdl-rows"><span>' + loc('மற்ற மாநிலங்கள்', 'ఇతర రాష్ట్రాలు', 'ಇತರ ರಾಜ್ಯಗಳು', 'Other States', 'മറ്റ് സംസ്ഥാനങ്ങൾ') + '</span><b>' + (ZONES.other.days[0]) + '–' + (ZONES.other.days[1]) + ' ' + L_DAYS() + '</b></div>' +
          '<div class="pdl-rows"><span>' + loc('அனுப்புதல்', 'డిస్పాచ్', 'ಡಿಸ್ಪಾಚ್', 'Dispatch', 'ഡിസ്പാച്ച്') + '</span><b>' + loc('மாலை 5 மணிக்கு முன் = same-day', 'సాయం 5కి ముందు = same-day', 'ಸಂಜೆ 5ಕ್ಕೆ ಮೊದಲು = same-day', 'before 5 PM = same day', '5 മണിക്കും മുമ്പ് = same day') + '</b></div>' +
          '<div class="pdl-pinrow">' +
            '<input id="pdlPin" inputmode="numeric" maxlength="6" autocomplete="postal-code" placeholder="PIN கோட்" value="' + esc(draftD.pincode || '') + '" aria-label="PIN code">' +
            '<button type="button" id="pdlBtn">' + loc('சரிபார்', 'చెక్', 'ಚೆಕ್', 'CHECK', 'ചെക്ക്') + '</button>' +
          '</div>' +
          '<p class="small" id="pdlResult" style="margin:0;color:#333"></p>' +
        '</div>' +
        /* 🎁 V39: SHARE → ₹100 OFF (tiered) */
        '<div id="shCardBox">' + sharePanelHTML(p) + '</div>' +
        /* 📦 WHAT YOU RECEIVE — honest, from product data */
        /* 📋 PRODUCT DETAILS — clean rows (spec) */
        '<details class="pd-acc pd-specs" open><summary>📋 ' + loc('தயாரிப்பு விவரங்கள்', 'ఉత్పత్తి వివరాలు', 'ಉత్పನ್ನ ವಿವರಗಳು', 'PRODUCT DETAILS', 'പ്രൊഡക്ട് വിവരങ്ങൾ') + '</summary><ul>' +
          '<li><span>🧵 ' + loc('துணி வகை', 'ఫ్యాబ్రిక్', 'ಫ್ಯಾಬ್ರಿಕ್', 'Fabric', 'തുണി തരം') + '</span><b>' + esc(p.fabric || '—') + '</b></li>' +
          '<li><span>📏 ' + loc('சேலை நீளம்', 'చీర పొడవు', 'ಸೀರೆ ಉದ್ದ', 'Saree Length', 'സാരി നീളം') + '</span><b>' + esc(lenLabel(p) || p.length || '—') + '</b></li>' +
          '<li><span>👩‍🦰 ' + loc('ரவிக்கை', 'బ్లౌజ్', 'ಬ್ಲೌಸ್', 'Blouse', 'ബ്ലൗസ്') + '</span><b>' + esc(p.blouse || '—') + '</b></li>' +
          '<li><span>🎉 ' + loc('சந்தர்ப்பம்', 'సందర్భం', 'ಸಂದರ್ಭ', 'Occasion', 'അവസരം') + '</span><b>' + esc(cat ? cat.name : '—') + '</b></li>' +
          '<li><span>🫧 ' + loc('கழுவும் முறை', 'వాష్ కేర్', 'ವಾಷ್ ಕೇರ್', 'Wash Care', 'വാഷ് കെയർ') + '</span><b>' + esc(p.wash || '—') + '</b></li>' +
          '<li><span>🎨 ' + loc('நிறம்', 'రంగు', 'ಬಣ್ಣ', 'Colour', 'നിറം') + '</span><b>' + esc(p.color || ((p.colors || [])[0] || '—')) + '</b></li>' +
          '<li><span>🏷️ SKU</span><b>' + esc(p.sku || p.id) + '</b></li>' +
          '<li><span>📦 ' + loc('நீங்கள் பெறுவீர்கள்', 'మీరు అందుకుంటారు', 'ನೀವು ಪಡೆಯುತ್ತೀರಿ', 'You Receive', 'നിങ്ങൾക്ക് ലഭിക്കും') + '</span><b>' + loc('1 சேலை', '1 చీర', '1 ಸೀರೆ', '1 Saree', '1 സാരി') + '' + (p.blouse ? ' — ' + esc(p.blouse) : '') + '</b></li>' +
        '</ul></details>' +
        /* 💳 V25 payment options — only what checkout actually supports */
        '<details class="pd-acc pd-pay" open><summary>💳 ' + loc('பணம் செலுத்தும் வழிகள்', 'చెల్లింపు విధానాలు', 'ಪಾವತಿ ಆಯ್ಕೆಗಳು', 'PAYMENT OPTIONS', 'പേയ്മെന്റ് ഓപ്ഷനുകൾ') + '</summary>' +
          '<div class="pdl-rows"><span>💳 UPI</span><b>GPay • PhonePe • Paytm</b></div>' +
          '<div class="pdl-rows"><span>🚚 ' + loc('கொரியர்', 'కొరియర్', 'ಕೊರಿಯರ್', 'Courier', 'കൊറിയർ') + '</span><b>' + loc('எல்லா ஆர்டருக்கும் இலவசம்', 'ప్రతి ఆర్డర్‌కు ఉచితం', 'ಪ್ರತಿ ಆರ್ಡರ್‌ಗೆ ಉಚಿತ', 'FREE on every order', 'എല്ലാ ഓർഡറിനും സൗജന്യം') + '</b></div>' +
          '<div class="pdl-rows"><span>✅ ' + loc('ஆர்டர் உறுதி', 'ఆర్డర్ నిర్ధారణ', 'ಆರ್ಡರ್ ದೃಢೀಕರಣ', 'Order confirmation', 'ഓർഡർ സ്ഥിരീകരണം') + '</span><b>' + loc('payment verify ஆனதும் WhatsApp-ல', 'payment verify అయ్యాక WhatsApp లో', 'payment verify ಆದಮೇಲೆ WhatsApp ನಲ್ಲಿ', 'on WhatsApp after we verify your payment', 'payment verify ആയാൽ WhatsApp-ൽ') + '</b></div>' +
        '</details>' +
        /* ❓ compact FAQ — real policies only */
        '<div class="pd-faq"><b>❓ ' + loc('சிறிய கேள்விகள்', 'త్వరిత ప్రశ్నలు', 'ತ್ವರಿತ ಪ್ರಶ್ನೆಗಳು', 'QUICK QUESTIONS', 'ചെറിയ ചോദ്യങ്ങൾ') + '</b>' +
          '<details><summary>' + loc('டெலிவரி எத்தனை நாள்?', 'డెలివరీ ఎన్ని రోజులు?', 'ಡೆಲಿವರಿ ಎಷ್ಟು ದಿನ?', 'How many days will delivery take?', 'ഡെലിവറി എത്ര ദിവസം?') + '</summary><div>' + loc('தமிழ்நாடு 2–3 நாட்கள் • ஆந்திரா/கர்நாடகா 3–4 நாட்கள் • மற்ற மாநிலங்கள் 5–7 நாட்கள்.', 'తమిళనాడు 2–3 రోజులు • ఆంధ్ర/కర్ణాటక 3–4 రోజులు • ఇతర రాష్ట్రాలు 5–7 రోజులు.', 'ತಮಿಳುನಾಡು 2–3 ದಿನ • ಆಂಧ್ರ/ಕರ್ನಾಟಕ 3–4 ದಿನ • ಇತರ ರಾಜ್ಯಗಳು 5–7 ದಿನ.', 'Tamil Nadu 2–3 days • Andhra/Karnataka 3–4 days • Other states 5–7 days.', 'തമിഴ്നാട് 2–3 ദിവസം • ആന്ധ്ര/കർണാടക 3–4 ദിവസം • മറ്റ് സംസ്ഥാനങ്ങൾ 5–7 ദിവസം.') + '</div></details>' +
          '<details><summary>' + loc('ஆர்டர் செய்யும் முன் உண்மையான வீடியோ பார்க்கலாமா?', 'ఆర్డర్ ముందు నిజమైన వీడియో చూడవచ్చా?', 'ಆರ್ಡರ್ ಮೊದಲು ನಿಜವಾದ ವೀಡಿಯೋ ನೋಡಬಹುದಾ?', 'Can I see a real video before ordering?', 'ഓർഡർ ചെയ്യും മുമ്പ് യഥാർത്ഥ വീഡിയോ കാണാമോ?') + '</summary><div>' + loc('ஆம்! WhatsApp-ல் SKU அனுப்புங்கள் — உடனே உண்மையான வீடியோ/புகைப்படங்களை அனுப்புகிறோம்.', 'అవును! WhatsApp లో SKU పంపండి — వెంటనే నిజమైన వీడియో/ఫోటోలు పంపుతాము.', 'ಹೌದು! WhatsApp ನಲ್ಲಿ SKU ಕಳುಹಿಸಿ — ತಕ್ಷಣ ನಿಜವಾದ ವೀಡಿಯೊ/ಫೋಟೋ ಕಳುಹಿಸುತ್ತೇವೆ.', 'Yes! Send us the SKU on WhatsApp — we share the real video/photos right away.', 'അതെ! WhatsApp-ൽ SKU അയയ്ക്കൂ — ഉടനടി യഥാർത്ഥ വീഡിയോ/ഫോട്ടോ അയയ്ക്കാം.') + '</div></details>' +
          '<details><summary>' + loc('SK Sarees-ஐ எப்படி தொடர்பு கொள்வது?', 'SK Sarees ను ఎలా సంప్రదించాలి?', 'SK Sarees ಅನ್ನು ಹೇಗೆ ಸಂಪರ್ಕಿಸಬೇಕು?', 'How can I contact SK Sarees?', 'SK Sarees-നെ എങ്ങനെ ബന്ധപ്പെടണം?') + '</summary><div>WhatsApp / ' + loc('கால்', 'కాల్', 'ಕಾಲ್', 'Call', 'കാൾ') + ': <a href="tel:+91' + CONFIG.waNumber.slice(2) + '">+91 ' + CONFIG.waDisplay + '</a> • 9 AM – 9 PM, all days.</div></details>' +
        '</div>' +
        /* 📢 V40: WhatsApp GROUP (replaces the old "need help" card) */
        waGroupCardHTML() +
        /* 💬 COMPACT REVIEW SUMMARY — no big form; expandable */
        /* 💬 V25 honest reviews: score is shown ONLY when real review data
           exists; no data → truthful "new saree" line (never an invented 4.5/5) */
        '<div class="pd-reviews"><div class="pdr-head">' +
          (revTotal > 0 && revAvg > 0
            ? '<div class="pdr-score"><span class="pdr-stars">' + '★'.repeat(Math.min(5, Math.max(1, Math.round(revAvg)))) + '</span><b>' + revAvg + '/5</b></div>' +
              '<span class="pdr-count">' + revTotal + ' ' + loc('வாடிக்கையாளர் கருத்துகள்', 'కస్టమర్ రివ్యూలు', 'ಗ್ರಾಹಕರ ವಿಮರ್ಶೆಗಳು', 'customer reviews', 'ഉപഭോക്തൃ അവലോകനങ്ങൾ') + '</span>'
            : '<span class="pdr-count">🌱 ' + loc('New saree — no reviews yet', 'కొత్త చీర — ఇంకా రివ్యూలు లేవు', 'ಹೊಸ ಸೀರೆ — ಇನ್ನೂ ರಿವ್ಯೂ ಇಲ್ಲ', 'New saree — no reviews yet', 'പുതിയ സാരി — റിവ്യൂകൾ ഇല്ല') + '</span>') +
        '</div>' +
        '<details class="pdr-read"><summary>📖 ' + loc('வாடிக்கையாளர் கருத்துகளை படியுங்கள்', 'రివ్యూలు చదవండి', 'ರಿವ್ಯೂಗಳನ್ನು ಓದಿ', 'Read Customer Reviews', 'റിവ്യൂകൾ വായിക്കൂ') + '</summary>' +
          '<div>' + revs + '</div>' +
        '</details>' +
        '<details class="pdr-write"><summary>✍️ ' + loc('Share your experience — Write a Review', 'మీ అనుభవం పంచుకోండి', 'ನಿಮ್ಮ ಅನುಭವ ಹಂಚಿಕೊಳ್ಳಿ', 'Share your experience — Write a Review', 'നിങ്ങളുടെ അനുഭവം പങ്കിടുക') + '</summary>' +
          '<div class="rev-form">' +
            '<input id="rvName" placeholder="Your name" maxlength="40">' +
            '<select id="rvStars"><option value="5">★★★★★ Excellent</option><option value="4">★★★★☆ Very good</option><option value="3">★★★☆☆ Good</option><option value="2">★★☆☆☆ Average</option><option value="1">★☆☆☆☆ Poor</option></select>' +
            '<textarea id="rvText" rows="2" placeholder="Share your experience…" maxlength="300"></textarea>' +
            '<input id="rvCity" placeholder="' + loc('உங்கள் ஊர் (எ.கா. Chennai)', 'మీ ఊరు (ఉదా. Chennai)', 'ನಿಮ್ಮ ಊರು (ಉದಾ. Chennai)', 'Your city (e.g. Chennai)', 'നിങ്ങളുടെ നഗരം (ഉദാ. Chennai)') + '" maxlength="30">' +
            '<label class="rv-photo-btn" id="rvPhotoLbl" for="rvPhoto">📷 ' + loc('புகைப்படம் சேர்க்க (விருப்பம்)', 'ఫోటో జోడించండి', 'ಫೋಟೋ ಸೇರಿಸಿ', 'Add Photo (optional)', 'ഫോടോ ചേർക്കുക') + '</label>' +
            '<input id="rvPhoto" type="file" accept="image/*" style="display:none" onchange="attachReviewPhoto(this)">' +
            '<button type="button" class="btn btn-maroon btn-sm" data-comment="' + p.id + '">✍️ ' + loc('கருத்து பதிவிடு', 'రివ్యూ పోస్ట్', 'ರಿವ್ಯೂ ಪೋಸ್ಟ್', 'Post Review', 'റിവ്യൂ പോസ്റ്റ്') + '</button>' +
          '</div>' +
        '</details></div>' +
        /* 📸 V39: WEAR & EARN — photo → ₹100 OFF */
        '<div id="wearingGallery"></div>' +
        
      '</div>' +
    '</div>' +
    '<div class="wrap" id="recSection"></div>' +
    /* 📌 sticky mobile purchase bar — WHATSAPP + BUY NOW (spec) */
    /* 📌 V88 (owner) — sticky bar started as PRICE + WhatsApp + Buy Now.
       🚫 V90 (owner): the PRICE is gone from the floating bar and the
       WhatsApp button sits properly aligned beside Buy Now — two even,
       vertically-centred buttons, label always visible. */
    '<div class="sticky-bar sb2 sb3">' +
      '<a class="btn sb-wa-lbl" id="sbWa" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener">' + SVG_WA + '<span>WhatsApp</span></a>' +
      '<button type="button" class="btn btn-pd-buy" id="sbBuy" data-buynow="' + esc(p.id) + '" data-qty="1">' + SVG_FF2 + '<span>' + L_BUYNOW() + '</span></button>' +
    '</div>';
  /* 🔍 V65 — unique title / description / canonical / OG per product.
     (the old code gave all 388 products ONE canonical + ONE description,
      so Google collapsed them into a single duplicate page) */
  try{ pdpSeo(p); }catch(e){}
  try{ trackRecentView(p); }catch(e){}
  /* ⏱️ dwell-time signal: remember WHEN she opened this saree — flushed on
     leave/hidden so the taste engine knows which sarees she STUDIED */
  try{ window.__pdpStart = Date.now(); window.__pdpId = p.id; }catch(e){}
  /* AI-style similar-saree recommendations (30) + Explore More sections */
  /* 🛍️ V68 — premium "You May Also Like" carousel. Same rec.js similarity
     engine underneath; if anything at all goes wrong we fall back to the V62
     renderer so the section can never disappear. */
  try{
    if (!renderYmal(p) && window.REC) REC.renderSimilar(p, document.getElementById('recSection'));
  }catch(e){ try{ if (window.REC) REC.renderSimilar(p, document.getElementById('recSection')); }catch(e2){} }
  try{ if (document.querySelector('#recSection .yl')) { /* 🛍️ V68 owns the heading now */ } else { const rh = document.querySelector('#recSection h2'); if (rh) rh.innerHTML = '✨ ' + loc('இதையும் விரும்பலாம்', 'ఇది కూడా నచ్చవచ్చు', 'ಇದೂ ಇಷ್ಟವಾಗಬಹುದು', 'You May Also Like', 'ഇതും ഇഷ്ടപ്പെടാം'); } }catch(e){}
  /* 💰 Share & Earn box under the product */
  try{
    const earnWa = document.getElementById('earnWa');
    /* 🔗 registered → one-tap share (link + coupon auto-generate).
       Unregistered → straight to the Share & Earn registration page. */
    if (earnWa){
      if (myResellerCode()){
        earnWa.addEventListener('click', () => shareEarnProduct(p));
      } else {
        earnWa.textContent = '🚀 ' + loc('Register & Start Earning →', 'பதிவு பண்ணி ஈன் செய்யத் தெவைக்க →', 'ರೆಜಿಸ್ಟರ್ பண்ணி என் துவங்களுக்கு →', 'Register & Start Earning →');
        earnWa.addEventListener('click', () => { try{ location.href = 'profile.html'; }catch(e){} });   /* 🔗 💠 Get Your Personal Share Link section */
      }
    }
  }catch(e){}
  /* qty buttons — auto-update the total amount EVERYWHERE (main + sticky bar)
     and pass the qty along when using "Buy Now" (main + mobile floating bar) */
  const qtyRefresh = () => {
    const v = document.getElementById('qtyVal'); if (!v) return;
    const n = Math.max(1, Math.min(10, +v.textContent || 1));
    const dyn = document.getElementById('qtyTotal');
    if (dyn) dyn.textContent = money(p.price * n);
    /* 📌 sticky bar — BUY NOW stays live as qty changes (🚫 V90: no price here) */
    const sbBuy = document.getElementById('sbBuy');
    if (sbBuy){ sbBuy.dataset.qty = n; sbBuy.innerHTML = SVG_FF2 + '<span>' + L_BUYNOW() + '</span>'; }
    const addB = document.querySelector('.pd-btns [data-add]');
    if (addB) addB.innerHTML = SVG_CART2 + '<span>' + L_ADDCART() + ' ×' + n + '</span>';
    const pdBuy = document.getElementById('pdBuyBtn');
    if (pdBuy){ pdBuy.dataset.qty = n; pdBuy.innerHTML = SVG_FF2 + '<span>' + L_BUYNOW() + '</span>'; }
    const pdBot = document.getElementById('pdBuyBottom');
    if (pdBot){ pdBot.dataset.qty = n; pdBot.innerHTML = SVG_FF2 + '<span>' + L_BUYNOW() + '</span>'; }
  };
  document.querySelectorAll('[data-qp]').forEach(b => b.addEventListener('click', () => { const v = document.getElementById('qtyVal'); v.textContent = Math.min(10, +v.textContent + 1); qtyRefresh(); }));
  /* 🚚 delivery form — pincode → ETA + pre-fills checkout */
  const pdlBtn = document.getElementById('pdlBtn');
  if (pdlBtn){
    const pdlGo = function(){
      const pin = ((document.getElementById('pdlPin') || {}).value || '').trim();
      const nm = ((document.getElementById('pdlName') || {}).value || '').trim();
      const ph = ((document.getElementById('pdlPhone') || {}).value || '').replace(/\D/g, '');
      const ad = ((document.getElementById('pdlAddr') || {}).value || '').trim();
      try{
        let dft = {};
        try{ dft = JSON.parse(localStorage.getItem('sk_co_draft') || '{}') || {}; }catch(e2){}
        if (nm.length >= 2) dft.name = nm;
        if (/^\d{10}$/.test(ph)) dft.phone = ph;
        if (ad.length >= 10) dft.address = ad;
        if (/^\d{6}$/.test(pin)) dft.pincode = pin;
        try{ localStorage.setItem('sk_co_draft', JSON.stringify(dft)); }catch(e3){}
        try{ sessionStorage.setItem('sk_co_draft', JSON.stringify(dft)); }catch(e4){}
      }catch(e2){}
      const r = document.getElementById('pdlResult');
      if (!r) return;
      if (!/^\d{6}$/.test(pin)){ r.innerHTML = '<span style="color:#B00020">⚠️ Enter a valid 6-digit pincode</span>'; return; }
      const est = deliveryEstimate(pin, 'cod');
      const zone = ZONES[deliveryZone(pin)] || ZONES.tn;
      r.innerHTML = '🚚 <b>' + esc(zone.name) + '</b> — Delivery by <b>' + (est.to ? est.to.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' }) : '') + '</b><br>🚚 Courier <b>FREE</b> on online payment • 🔒 secure UPI';
    };
    pdlBtn.addEventListener('click', pdlGo);
    const pdlPinEl = document.getElementById('pdlPin');
    if (pdlPinEl) pdlPinEl.addEventListener('input', function(){ if (/^\d{6}$/.test(pdlPinEl.value)) pdlGo(); });
  }
  document.querySelectorAll('[data-qm]').forEach(b => b.addEventListener('click', () => { const v = document.getElementById('qtyVal'); v.textContent = Math.max(1, +v.textContent - 1); qtyRefresh(); }));
  qtyRefresh();
  /* 📌 floating BUY bar (IndiaMART single-CTA): shows ONLY while the in-page
     BUY NOW is scrolled out of view — never two buttons at once */
  try{
    const sb = document.querySelector('.sticky-bar.sb2');
    const pb = document.getElementById('pdBuyBtn');
    if (sb && pb){
      if ('IntersectionObserver' in window){
        const io = new IntersectionObserver(function(en){ try{ sb.classList.toggle('show', !(en && en[0] && en[0].isIntersecting)); }catch(e2){} }, { threshold: .2 });
        io.observe(pb);
      } else {
        const chk = function(){ try{ const r = pb.getBoundingClientRect(); const vh = window.innerHeight || document.documentElement.clientHeight || 667; sb.classList.toggle('show', r.bottom < 0 || r.top > vh); }catch(e2){} };
        window.addEventListener('scroll', chk, { passive: true });
        chk();
      }
    }
  }catch(e){}
  /* 👈👉 swipe the gallery to switch photos (mobile) */
  const mainBox = document.getElementById('pdMain');
  if (mainBox){
    let sx = null;
    mainBox.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    mainBox.addEventListener('touchend', e => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx;
      sx = null;
      if (Math.abs(dx) < 40) return;
      const thumbs = Array.from(document.querySelectorAll('[data-thumb]'));
      if (!thumbs.length) return;
      const cur = thumbs.findIndex(b => b.classList.contains('on'));
      const next = dx < 0 ? Math.min(cur + 1, thumbs.length - 1) : Math.max(cur - 1, 0);
      if (next !== cur && thumbs[next]) thumbs[next].click();
    }, { passive: true });
  }
  /* comment */
  document.querySelectorAll('[data-comment]').forEach(b => b.addEventListener('click', () => {
    const name = (document.getElementById('rvName') || {}).value || '';
    const stars = (document.getElementById('rvStars') || {}).value || '5';
    const text = (document.getElementById('rvText') || {}).value || '';
    const city = String((document.getElementById('rvCity') || {}).value || '').trim().slice(0, 30);
    if (!text.trim()){ toast('✍️ Please write your comment first'); return; }
    /* 🩺 V65 — Firestore rejects a review under 4 characters, so this button
       used to say "posted" while nothing was ever saved. */
    if (text.trim().length < 4){ toast('✍️ கொஞ்சம் detail-ஆ எழுதுங்க (4 எழுத்துக்கு மேல)'); return; }
    const list = LS.get('sk_reviews_' + p.id, []);
    const rev = { name: name || 'Anonymous', rating: +stars, text, city, photo: (window.__revPhoto || ''), verified: !!(Store.profile && Store.profile.address && Store.profile.phone), date: Date.now() };
    list.push(rev); LS.set('sk_reviews_' + p.id, list);
    if (FS.enabled()) FS.saveReview(p.id, rev).catch(() => {});
    window.__revPhoto = '';
    toast('✅ Thank you! Testimonial posted');
    renderProduct();
  }));
  /* 📡 reviews + photos from ALL customers (Firestore — one read) */
  try{ loadRemoteReviews(p); }catch(e){}
  try{ initProductViews(p); }catch(e){}   /* 👀 V66 real view counter */
  try{ buildWearingGallery(p); }catch(e){}

}

/* ============================ 📱 BUY NOW — MOBILE NUMBER POPUP ============================
   Buy Now click → ask the 10-digit WhatsApp number → the moment the 10th digit
   is typed, auto-redirect to checkout (number pre-filled there). IndiaMART-
   style lead capture: the number arrives BEFORE the order, zero extra taps. */
function buyNowGo(pid, qty, colour, sleeve){
  const url = 'checkout.html?buy=' + encodeURIComponent(pid) + '&qty=' + Math.max(1, +qty || 1) + (colour ? '&colour=' + encodeURIComponent(colour) : '') + (sleeve ? '&sleeve=' + encodeURIComponent(sleeve) : '');
  try{ if (window.__testNav){ window.__testNav(url); return; } }catch(e){}   /* test hook */
  try{ location.href = url; }catch(e){ try{ location.replace(url); }catch(e2){} }
}
function buyNowPopup(p, qty, colour){
  if (!p) return;
  qty = Math.max(1, Math.min(10, +qty || 1));
  /* last-used number → prefilled (she just taps Continue) */
  let known = '';
  try{ known = String(LS.get('sk_buyer_phone', '') || '').trim(); }catch(e){}
  if (!validPhone(known)){ try{ const pr = Store.profile || {}; if (validPhone(pr.phone)) known = String(pr.phone).trim(); }catch(e){} }
  if (!validPhone(known)){ try{ const dft = loadCoDraft() || {}; if (validPhone(dft.phone)) known = String(dft.phone).trim(); }catch(e){} }
  if (!validPhone(known)){ try{ const au = (typeof Auth !== 'undefined') ? Auth.current() : null; if (au && validPhone(au.phone)) known = String(au.phone).trim(); }catch(e){} }
  /* ✅ number already saved → NO popup, straight to checkout (ask only the 1st time) */
  if (validPhone(known)){
    try{
      let dft2 = {};
      try{ dft2 = JSON.parse(localStorage.getItem('sk_co_draft') || '{}') || {}; }catch(e2){}
      dft2.phone = known;
      try{ localStorage.setItem('sk_co_draft', JSON.stringify(dft2)); }catch(e3){}
      try{ sessionStorage.setItem('sk_co_draft', JSON.stringify(dft2)); }catch(e4){}
    }catch(e2){}
    buyNowGo(p.id, qty, colour);
    return;
  }
  try{ const oldOv = document.querySelector('.bn-ov'); if (oldOv) oldOv.remove(); }catch(e){}
  const ov = document.createElement('div');
  ov.className = 'bn-ov';
  ov.innerHTML =
    '<div class="bn-card" role="dialog" aria-label="Enter your mobile number">' +
      '<button type="button" class="bn-x" aria-label="Close">✕</button>' +
      '<div class="bn-ic">📱</div>' +
      '<b class="bn-t">' + loc('இந்த சேலையை வாங்குறீங்களா?', 'ఈ చీర కొనుగోలు చేస్తున్నారా?', 'ಈ ಸೀರೆಯನ್ನು ಖರೀದಿಸುತ್ತೀರಾ?', 'Buying this saree?') + '</b>' +
      '<p class="bn-s">' + loc('உங்க WhatsApp number கொடுங்க — 10 digits டைப் பண்ணவும் automatic-ஆ checkout ஓபன் ஆகும்!', 'మీ WhatsApp నంబర్ ఇవ్వండి — 10 అంకెలు టైప్ చేస్తే checkout ఆటోమేటిక్‌గా ఓపెన్ అవుతుంది!', 'ನಿಮ್ಮ WhatsApp ಸಂಖ್ಯೆ ನೀಡಿ — 10 ಅಂಕಿಗಳನ್ನು ಟೈಪ್ ಮಾಡಿದರೆ checkout ಸ್ವಯಂಚಾಲಿತವಾಗಿ ತೆರೆಯುತ್ತದೆ!', 'Enter your WhatsApp number — checkout opens automatically after 10 digits!') + '<br><small>' + esc(smartTitle(p)) + ' • ' + money(p.price * qty) + '</small></p>' +
      '<div class="bn-in"><span>+91</span><input id="bnPhone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="10" placeholder="10-digit mobile" value="' + esc(known) + '"></div>' +
      '<p class="bn-err" id="bnErr"></p>' +
      '<button type="button" class="bn-go" id="bnGo">Continue → Checkout</button>' +
      '<p class="bn-note">🔒 Secure UPI Payment • 🚚 Fast Delivery • ↩️ 7-Day Replacement</p>' +
    '</div>';
  document.body.appendChild(ov);
  const inp = ov.querySelector('#bnPhone');
  const err = ov.querySelector('#bnErr');
  const goBtn = ov.querySelector('#bnGo');
  const close = function(){ try{ ov.remove(); }catch(e){} };
  ov.querySelector('.bn-x').addEventListener('click', close);
  ov.addEventListener('click', function(e2){ if (e2.target === ov) close(); });
  let done = false;
  const go = function(){
    if (done) return;
    const ph = String(inp.value || '').replace(/\D/g, '');
    if (!validPhone(ph)){
      err.textContent = '⚠️ ' + loc('சரியான 10-digit mobile number கொடுங்க', 'సరైన 10-అంకెల WhatsApp నంబర్ ఇవ్వండి', 'ಸರಿಯಾದ 10-ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನೀಡಿ', 'Enter a valid 10-digit mobile number');
      return;
    }
    done = true;
    err.textContent = '';
    try{ LS.set('sk_buyer_phone', ph); }catch(e){}
    /* pre-fill the checkout form with this number */
    try{
      let dft = {};
      try{ dft = JSON.parse(localStorage.getItem('sk_co_draft') || '{}') || {}; }catch(e2){}
      dft.phone = ph;
      try{ localStorage.setItem('sk_co_draft', JSON.stringify(dft)); }catch(e3){}
      try{ sessionStorage.setItem('sk_co_draft', JSON.stringify(dft)); }catch(e4){}
    }catch(e){}
    goBtn.textContent = '✅ ' + loc('Checkout ஓபன் ஆகுது…', 'Checkout ఓపెన్ అవుతోంది…', 'checkout ತೆರೆಯುತ್ತಿದೆ…', 'Opening checkout…');
    goBtn.classList.add('ready');
    setTimeout(function(){ try{ ov.remove(); }catch(e){} buyNowGo(p.id, qty, colour); }, 350);
  };
  goBtn.addEventListener('click', go);
  inp.addEventListener('input', function(){
    inp.value = inp.value.replace(/\D/g, '').slice(0, 10);
    err.textContent = '';
    const full = inp.value.length === 10;
    goBtn.classList.toggle('ready', full);
    if (full) setTimeout(go, 300);          /* ⚡ auto-redirect on the 10th digit */
  });
  goBtn.classList.toggle('ready', validPhone(String(inp.value || '').replace(/\D/g, '')));
  try{ inp.focus(); if (known) inp.setSelectionRange(known.length, known.length); }catch(e){}
}

/* ============================ 📷 PHOTO REVIEW ============================
   Works on ANY static host (GitHub Pages too!): her photo is compressed ON
   HER PHONE via canvas (~640px, ~60-80KB base64) and stored with the review
   (device + Firestore doc). No server, no storage bucket, no uploads. */
/* one review card — used for local AND Firestore reviews.
   ✅ "Verified customer" badge ONLY for reviews from address-saved users. */
function revCardHTML(r){
  try{
    const verified = !!(r && r.verified);
    return '<div class="rev" style="margin-bottom:8px"><div class="rev-top"><span class="avatar" style="background:#064E3B">' + esc((r.name || 'A')[0]) + '</span><div><b>' + esc(r.name || 'Anonymous') + '</b><small>' +
      (verified ? '\u2705 Verified customer' : loc('\u0bb5\u0bbe\u0b9f\u0bbf\u0b95\u0bcd\u0b95\u0bc8\u0baf\u0bbe\u0bb3\u0bb0\u0bcd \u0bb0\u0bbf\u0bb5\u0bcd\u0baf\u0bc2', '\u0c15\u0c38\u0c4d\u0c1f\u0c2e\u0c30\u0c4d \u0c30\u0bbf\u0bb5\u0bcd\u0baf\u0bc2', '\u0c97\u0ccd\u0cb0\u0bbe\u0cb9\u0c95 \u0cb5\u0cbf\u0cae\u0cb0\u0ccd\u0cb6\u0cc6', 'Customer review')) +
      '</small></div></div><div class="stars">' + '\u2605'.repeat(r.rating || 5) + '\u2606'.repeat(5 - (r.rating || 5)) + '</div><p>' + esc(r.text || '') + '</p>' +
      (r.photo ? '<span class="rev-photo" role="button" data-revphoto="1" title="Customer photo \u2014 tap to view"><img src="' + r.photo + '" alt="customer photo" onload="imgLoaded(this)" style="width:88px;height:88px;object-fit:cover;border-radius:12px;border:2px solid #e8c66a;display:block;margin-top:7px;box-shadow:0 3px 9px rgba(61,10,27,.14)" loading="lazy" decoding="async"></span>' : '') +
      '</div>';
  }catch(e){ return ''; }
}
/* \U0001F4E1 Firestore reviews (+photos) — they show for EVERYONE on ANY device
   (that was the missing piece: photos only lived on the poster's phone).
   One small query per product page view. */
/* ============================ 👀 V66 PRODUCT VIEW COUNTER ============================
   Counts how many people actually opened this saree's page and shows the number
   under the price.

   Honest by construction:
     · one view = one device, counted at most once per calendar day, so a
       refresh or a back-button does not inflate the number;
     · the counter lives in Firestore `product_views/{productId}`, whose rules
       accept exactly one change from an anonymous visitor: views + 1;
     · if there is no data yet, the network is down, or the rules have not been
       published, the line stays empty — it never invents a number. */
/* 👀 V71 — when a product-view write does not reach Firestore, say so instead of
   swallowing it. The overwhelmingly common cause on this shop is that
   firebase/firestore.rules has never been published: Firestore then answers
   "permission-denied" to every anonymous write and the counter stays at 0
   forever while the code looks correct. The reason is kept in three places so it
   can actually be diagnosed: window.__viewWriteErr (console/tests),
   localStorage sk_view_fails + sk_view_last_err (survives a reload), and the
   admin console pill (see app-admin.js renderAdmin). */
function viewWriteFailed(id, e){
  let msg = '';
  try{ msg = String((e && (e.message || e.code)) || (typeof FS !== 'undefined' && FS.lastError) || ''); }catch(e2){}
  if (!msg) msg = 'write refused (rules not published, offline, or blocked)';
  msg = msg.slice(0, 140);
  try{ window.__viewWriteErr = { id: String(id || ''), at: Date.now(), error: msg }; }catch(e3){}
  try{
    const n = Math.min(99999, (parseInt(localStorage.getItem('sk_view_fails') || '0', 10) || 0) + 1);
    localStorage.setItem('sk_view_fails', String(n));
    localStorage.setItem('sk_view_last_err', msg);
  }catch(e4){}
  try{ console.warn('[SK Sarees] product view not recorded for ' + id + ': ' + msg); }catch(e5){}
}

function initProductViews(p){
  const id = String((p && p.id) || '');
  if (!id || !document.getElementById('pdViews')) return;
  if (typeof FS === 'undefined' || !FS.enabled || !FS.enabled()) return;
  let done = false;
  const paint = n => {
    if (done) return; done = true;
    const box = document.getElementById('pdViews'); if (!box) return;
    const v = Math.max(0, Math.round(+n || 0));
    box.classList.toggle('on', v > 0);
    box.innerHTML = v > 0
      ? '<span class="pdv-ic" aria-hidden="true">👀</span><b>' + v + '</b> ' +
        loc('முறை பார்க்கப்பட்டது',
            'సార్లు చూశారు',
            'ಬಾರಿ ವೀಕ್ಷಿಸಲಾಗಿದೆ',
            'views',
            'തവണ കണ്ടു')
      : '';
  };
  /* 👀 V71 — still at most one counted view per device per day, BUT the day is
     only stamped AFTER Firestore confirms the write. The V66 order was the
     reason views never accumulated: it wrote `sk_view_<id>` first, so when the
     bump was refused (rules not published, offline, or an ad-blocker) that
     visit was silently thrown away and never retried for the rest of the day.
     Now a failed write leaves the flag clear, so the next product view — or the
     next page load — tries again, and the reason is recorded for the admin. */
  const key = 'sk_view_' + id;
  const today = new Date().toISOString().slice(0, 10);
  let already = false;
  try{ already = localStorage.getItem(key) === today; }catch(e){ already = false; }
  const markDay = () => { try{ localStorage.setItem(key, today); }catch(e){} };
  /* One write ATTEMPT per product per page load. renderProduct() can run twice
     for one visit (initial render + the router), and because a refused write
     deliberately leaves the day flag clear, two attempts in the same tick would
     both fire and double-count the moment the rules are published. The retry we
     want is on the NEXT page load, not twice in this one. */
  try{ window.__viewAttempted = window.__viewAttempted || {}; }catch(e){}
  let attempted = false;
  try{ attempted = !!window.__viewAttempted[id]; window.__viewAttempted[id] = true; }catch(e){}
  try{
    const work = (already || attempted)
      ? Promise.resolve(FS.productViews(id))
      : Promise.resolve(FS.bumpProductView(id)).then(wrote => {
          if (wrote) markDay();
          else viewWriteFailed(id, '');
          return FS.productViews(id);
        });
    work.then(n => paint(n)).catch(e => { viewWriteFailed(id, e); paint(0); });
  }catch(e){ viewWriteFailed(id, e); paint(0); }
  setTimeout(() => paint(0), 8000);   /* never leave the slot half-painted */
}

function loadRemoteReviews(p){
  try{
    if (!FS.enabled()) return;
    FS.getProductReviews(p.id, 12).then(list => {
      try{
        const box = document.getElementById('remoteRevs');
        if (!box || !list || !list.length) return;
        const local = LS.get('sk_reviews_' + p.id, []);
        const seen = new Set(local.map(r => (r.name || '') + '|' + (r.text || '')));   /* don't repeat her own */
        const fresh = list.filter(r => r && r.text && !seen.has((r.name || '') + '|' + (r.text || ''))).slice(0, 8);
        if (fresh.length) box.innerHTML = fresh.map(revCardHTML).join('');
        try{ buildWearingGallery(p); }catch(e3){}
      }catch(e){}
    }).catch(() => {});
  }catch(e){}
}
/* 📸 CUSTOMERS WEARING SK SAREES — real review photos only (never fake) */
function buildWearingGallery(p){
  try{
    const box = document.getElementById('wearingGallery');
    if (!box) return;
    let photos = [];
    try{ (LS.get('sk_reviews_' + p.id, []) || []).forEach(r => { if (r && r.photo) photos.push(r.photo); }); }catch(e2){}
    document.querySelectorAll('#remoteRevs .rev-photo img').forEach(im => { const s = im.getAttribute('src'); if (s) photos.push(s); });
    photos = photos.filter((u, i) => photos.indexOf(u) === i).slice(0, 10);
    if (photos.length < 1){ box.innerHTML = ''; return; }
    box.innerHTML = '<div class="pd-wear"><b>📸 CUSTOMERS WEARING SK SAREES</b><div class="pd-wear-strip">' +
      photos.map(u => '<img src="' + esc(u) + '" alt="Customer wearing this saree" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)">').join('') +
      '</div></div>';
  }catch(e){}
}
let __revPhoto = '';
function attachReviewPhoto(input){
  try{
    const f = (input.files || [])[0];
    if (!f) return;
    if (!/^image\//.test(f.type || '')){ toast('⚠️ Images only'); input.value = ''; return; }
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        try{
          const MAX = 640;
          const sc = Math.min(1, MAX / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.width * sc));
          cv.height = Math.max(1, Math.round(img.height * sc));
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          __revPhoto = cv.toDataURL('image/jpeg', 0.72);
          window.__revPhoto = __revPhoto;
          const lbl = document.getElementById('rvPhotoLbl');
          if (lbl) lbl.innerHTML = '✅ ' + loc('போட்டோ ரெடி!', 'ఫోటో ready!', 'ಫೋಟೋ ready!', 'Photo ready!') + '<img class="rv-preview" src="' + __revPhoto + '" alt="preview" loading="lazy" decoding="async">';
          toast('📷 ' + loc('போட்டோ ரெடி!', 'ఫోటో ready!', 'ಫೋಟೋ ready!', 'Photo ready!'));
        }catch(e){ toast('⚠️ ' + loc('போட்டோ சேர்க்க முடியவில்லை', 'ఫోటో జోడించలేకపోయాము', 'ಫೋಟೋ ಸೇರಿಸಲಾಗಲಿಲ್ಲ', 'Could not add photo')); }
      };
      img.onerror = () => { toast('⚠️ ' + loc('இந்த போட்டோ format support இல்லை — JPG-ஆ மாற்றி அனுப்புங்கள்', 'ఈ ఫోటో ఫార్మాట్ సపోర్ట్ లేదు — JPG గా మార్చి పంపండి', 'ಈ ಫೋಟೋ ಸಪೋರ್ಟ್ ಆಗುವುದಿಲ್ಲ — JPG ಆಗಿ ಬದಲಾಯಿಸಿ ಕಳುಹಿಸಿ', 'This photo format is not supported — please send as JPG')); };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  }catch(e){ toast('⚠️ Photo error'); }
}

/* ============================ 🎬 INSTAGRAM REELS SHOWCASE ============================
   Beautiful reel-style cards for @sksarees_collection — vertical 9:16 tiles
   with play buttons that open the Instagram profile. Static-host friendly
   (no API, no embed script) + big Follow button. */
/* ============================ SHARE (WhatsApp family/group + Status) ============================ */
/* share the product to ANY WhatsApp chat / family group — user picks the recipient */
/* 💰 SHARE & EARN — one tap: shares the saree photo + her referral link
   (auto ?ref=CODE if she has one) + the friend coupon. Nothing technical
   is shown on the page — everything generates on click. */
async function shareEarnProduct(p){
  if (!p) return;
  /* ✅ V45: link-only (instant, no image). The ₹5 credit is applied ONLY when a
     real share is confirmed — the Web Share API resolved, or the customer
     actually left the page and came back from WhatsApp. */
  if (ShareDisc.saved(p.id) >= SHARE_MAX){ toast('✅ ' + loc('₹50 முழுவதும் குறைந்துவிட்டது', '₹50 పూర్తిగా తగ్గింది', '₹50 ಸಂಪೂರ್ಣ ಕಡಿಮೆಯಾಗಿದೆ', 'You already have the full ₹50 off', '₹50 മുഴുവൻ ലഭിച്ചു')); return; }
  const url = shareUrl(p);
  const deal = '🌸 ' + smartTitle(p) + '\n💰 ₹' + ShareDisc.priceOf(p) + '\n\n👉 ' + url;

  const credit = () => {
    const now = ShareDisc.add(p.id);
    try{ const box = document.getElementById('shCardBox'); if (box) box.innerHTML = sharePanelHTML(p); }catch(e){}
    try{ const pb = document.querySelector('.pd-price b'); if (pb) pb.textContent = money(ShareDisc.priceOf(p)); }catch(e){}
    toast('🎁 ₹' + now + ' ' + loc('குறைந்தது! இப்போது', 'తగ్గింది! ఇప్పుడు', 'ಕಡಿಮೆಯಾಗಿದೆ! ಈಗ', 'off! Now', 'കുറഞ്ഞു! ഇപ്പോൾ') + ' ₹' + ShareDisc.priceOf(p));
    try{ fbqSafe('Share', { content_ids:[String(p.id)], content_name:'Product share' }); }catch(e){}
    try{ if (typeof gtag === 'function') gtag('event', 'share', { method:'whatsapp', content_id:String(p.id) }); }catch(e){}
  };

  try{
    if (navigator.share){
      await navigator.share({ title: smartTitle(p), text: deal, url });
      credit();
      return;
    }
  }catch(err){
    if (err && err.name === 'AbortError') return;   /* cancelled → no credit */
  }

  try{
    const t0 = Date.now();
    let done = false;
    const onBack = () => {
      if (done || document.visibilityState !== 'visible') return;
      if (Date.now() - t0 < 1200) return;           /* too fast → never left */
      done = true;
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('focus', onBack);
      credit();
    };
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('focus', onBack);
    window.open('https://wa.me/?text=' + encodeURIComponent(deal), '_blank', 'noopener');
  }catch(e){}
}
async function shareWaProduct(p){
  if (!p) return;
  const msg = '🛍️ Guess what I found on SK Sarees website!\n\n' + waProductMsg(p) +
    '\n\n📢 Share with your family & friends — they will love this saree too! Visit www.sksaree.shop for more 😍';
  /* 🖼️ photo + link together via the native share sheet (image lands in WhatsApp) */
  try{
    if (navigator.share){
      let file = null;
      try{
        const imgUrl = p.img || ((p.images || [])[0]);
        if (navigator.canShare && imgUrl){
          const blob = await fetchImageBlob(imgUrl);   /* 🖼️ proxy-backed — googleusercontent-safe */
          if (blob && blob.size && blob.size < 4.5e6) file = new File([blob], 'sk-saree.jpg', { type: blob.type || 'image/jpeg' });
        }
      }catch(e2){}
      const payload = { title: p.name, text: msg, url: productUrl(p) };
      if (file && navigator.canShare({ files: [file] })) payload.files = [file];
      navigator.share(payload).then(() => {}, () => { try{ window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }catch(e3){} });
      return;
    }
  }catch(e){}
  try{ window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }catch(e){}
}
/* 📢 VIRAL share — sends the saree to WhatsApp GROUPS with a viral caption AND
   THE PRODUCT PHOTO (image goes into the chat — Web Share API files). Falls
   back to text+link share, then wa.me link. Works on mobile + desktop. */
async function viralShareProduct(p){
  if (!p) return;
  const url = productUrl(p);
  const off = offPct(p);
  const msg =
    '🪡 ** சேலை பாருங்க! ** சேலை பாருங்க! 🎉\n\n' +
    '✨ ' + p.name + '\n' +
    '💰 விலை: ' + money(p.price) + (off ? ' (' + off + '% OFF)' : '') + (p.mrp ? ' (MRP ' + money(p.mrp) + ')' : '') + '\n' +
    '🚚 UPI-ல pay பண்ணா இலவச டெலிவரி\n' +
    '✅ 7 நாள் ரிட்டர்ன் • South India-வின் நம்பர் 1 சேலை ஸ்டோர் 🏆\n\n' +
    '👉 ' + url + '\n\n' +
    '🔥 Group-ல உள்ள அனைவருக்கும் பகிருங்க — உங்களுக்கும் ரெசலர் மார்கின் ' + (CONFIG.resellerMarginPct || 5) + '%! 🎁';
  /* 🖼️ attach the actual saree photo — WhatsApp chat-ல image-um share ஆகும் */
  let file = null;
  try{
    const imgUrl = p.img || ((p.images || [])[0]);
    if (navigator.canShare && imgUrl){
      const blob = await fetchImageBlob(imgUrl);   /* 🖼️ proxy-backed — googleusercontent-safe */
      if (blob && blob.size && blob.size < 4.5e6){
        file = new File([blob], 'sk-saree.jpg', { type: blob.type || 'image/jpeg' });
      }
    }
  }catch(e){}
  /* 📱 native share sheet → customer picks any WhatsApp group/chat (never blocked) */
  try{
    if (navigator.share){
      const payload = { title: p.name, text: msg, url };
      if (file && navigator.canShare({ files: [file] })) payload.files = [file];
      navigator.share(payload).then(() => {}, () => {
        try{ window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }catch(e2){}
      });
      return;
    }
  }catch(e){}
  try{ window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); }catch(e){}
}
/* share the saree PHOTO to WhatsApp Status (mobile: image → long-press → WhatsApp → My Status) */
async function shareProductStatus(p){
  if (!p) return;
  const imgUrl = p.img || ((p.images || [])[0]);
  if (!imgUrl){ toast('⚠️ No photo to share'); return; }
  /* try the Web Share API with the actual image file (mobile status picker) */
  try{
    if (navigator.canShare){
      const blob = await fetchImageBlob(imgUrl);   /* 🖼️ proxy-backed — googleusercontent-safe */
      if (blob){
        const file = new File([blob], 'saree.jpg', { type: (blob.type || 'image/jpeg') });
        if (navigator.canShare({ files: [file] })){
          await navigator.share({ files: [file], title: p.name, text: p.name + ' — SK Sarees' });
          return;
        }
      }
    }
  }catch(e){ /* user cancelled or API failed — fall through */ }
  /* fallback: open the photo full-size → long-press → Share → WhatsApp Status */
  try{ window.open(imgUrl, '_blank'); }catch(e){}
  toast('📸 Photo opened — long-press it → Share → WhatsApp Status');
}

/* ============================ CART ============================ */
function renderCartPage(){
  const app = document.getElementById('app'); if (!app) return;
  if (!Store.cart.length){
    app.innerHTML = '<div class="wrap page"><h1>🛒 ' + loc('உங்கள் கார்ட்', 'మీ కార్ట్', 'ನಿಮ್ಮ ಕಾರ್ಟ್', 'Your Cart', 'നിങ്ങളുടെ കാർട്ട്') + '</h1><div class="empty"><div class="e-ic">🛒</div><b>' + loc('உங்கள் கார்ட் காலியாக உள்ளது', 'మీ కార్ట్ ఖాళీగా ఉంది', 'ನಿಮ್ಮ ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ', 'Your cart is empty', 'നിങ്ങളുടെ കാർട്ട് കാലിയാണ്') + '</b>' +
      '<a class="btn btn-maroon" style="max-width:240px;margin:14px auto 0" href="shop.html">🛍️ ' + loc('சேலைகள் வாங்குங்கள்', 'చీరలు కొనండి', 'ಸೀರೆಗಳನ್ನು ಖರೀದಿಸಿ', 'Shop Sarees', 'സാരികൾ വാങ്ങൂ') + '</a></div>' +
      '</div>';
    return;
  }
  let __pin = ''; try{ __pin = (JSON.parse(localStorage.getItem('sk_co_draft') || '{}') || {}).pincode || ''; }catch(e){}
  const t = cartTotal(), n = cartCount(), sh = shipForWeight(cartWeightGrams(), __pin);   /* ✅ V41: zone × qty */
  const disc = couponDiscount(co.data.coupon, t);
  const bundle = bundleDiscount();               /* 2+ sarees → ₹50 off */
  const coup = couponFor(co.data.coupon);
  app.innerHTML = '<div class="wrap page"><h1>🛒 ' + loc('உங்கள் கார்ட்', 'మీ కార్ట్', 'ನಿಮ್ಮ ಕಾರ್ಟ್', 'Your Cart', 'നിങ്ങളുടെ കാർട്ട്') + '</h1>' +
    '<div>' + Store.cart.map(i => {
      const p = byId(i.id); if (!p) return '';
      const lk = encodeURIComponent(p.id) + '::' + encodeURIComponent(i.colour || '');
      return '<div class="cart-item">' +
        '<a href="product.html?id=' + encodeURIComponent(p.id) + '"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy" width="200" height="150" onerror="imgSafe(this)" onload="imgLoaded(this)"></a>' +
        '<div style="flex:1;min-width:0;padding-right:26px">' +
          '<h4><a href="product.html?id=' + encodeURIComponent(p.id) + '">' + esc(p.name) + '</a></h4>' +
          (i.colour ? '<div class="ci-col">🎨 ' + esc(i.colour) + '</div>' : '') +
          (i.sleeve ? '<div class="ci-col">👕 ' + esc(i.sleeve) + '</div>' : '') +
          '<div class="ci-price">' + money(p.price) + '</div>' +
          '<div class="qty"><button type="button" data-cqm="' + lk + '">−</button><span>' + i.qty + '</span><button type="button" data-cqp="' + lk + '">+</button></div>' +
        '</div>' +
        '<button type="button" class="rm" data-rm="' + lk + '" aria-label="Remove">✕</button></div>';
    }).join('') + '</div>' +
    /* 🚫 V28: cart-page recommendations REMOVED (user request) — cart shows
       only items + summary + checkout actions */
    '<div class="summary">' +
      '<div class="coupon-box"><div style="display:flex;gap:8px">' +
        '<input id="cartCoupon" placeholder="WELCOME50 (₹50 OFF)" value="' + esc(co.data.coupon || '') + '" style="flex:1;min-width:0;width:auto;border:1.5px solid var(--line);border-radius:10px;padding:0 14px;font-size:16px;background:#fff;outline:none;text-transform:uppercase;min-height:50px;box-sizing:border-box">' +
        '<button type="button" class="btn btn-outline btn-sm" id="cartCouponBtn" style="flex:0 0 auto;width:auto;min-width:100px;min-height:50px;padding:0 16px;font-size:.95rem;white-space:nowrap">' + loc('பயன்படுத்து', 'వాడండి', 'ಬಳಸಿ', 'Apply', 'ഉപയോഗിക്കൂ') + '</button>' +
      '</div>' + (coup && disc > 0 ? '<p class="small" style="color:var(--green);font-weight:800;margin-top:6px">🎟️ Coupon <b>' + esc(coup.code) + '</b> applied — ₹' + disc + ' off!' +
        (coup.expiry ? ' <span class="muted">(valid till ' + esc(coup.expiry) + ')</span>' : '') +
        (couponRemaining(coup) !== Infinity ? ' <span class="muted">(' + couponRemaining(coup) + ' uses left)</span>' : '') +
        '</p>' : (co.data.coupon ? '<p class="small muted" style="margin-top:6px">Coupon invalid, expired or fully used</p>' : '')) + '</div>' +
      '<div class="row"><span>' + loc('பொருட்கள் மொத்தம்', 'వస్తువుల మొత్తం', 'ವಸ್ತುಗಳ ಒಟ್ಟು', 'Items total', 'ഇനങ്ങളുടെ തുക') + '</span><b>' + money(t) + '</b></div>' +
      (disc > 0 ? '<div class="row"><span>Coupon discount</span><b style="color:var(--green)">−' + money(disc) + '</b></div>' : '') +
      (bundle > 0 ? '<div class="row"><span>🎁 Bundle deal (2+ sarees)</span><b style="color:var(--green)">−' + money(bundle) + '</b></div>' : '') +
      (pointsBalance() > 0 ? '<label style="display:flex;gap:8px;align-items:center;font-size:.82rem;font-weight:700;padding:6px 0"><input type="checkbox" id="usePts"' + (co.data.usePoints ? ' checked' : '') + ' style="width:18px;height:18px"> ⭐ Use ' + pointsBalance() + ' points (−' + money(Math.min(pointsRedeemable(), t - disc - bundle)) + ')</label>' : '') +
      (co.data.usePoints && (function(){ try{ return coTotals().pts; }catch(e){ return 0; } })() > 0 ? '<div class="row"><span>⭐ Points discount</span><b style="color:var(--green)">−' + money((function(){ try{ return coTotals().pts; }catch(e){ return 0; } })()) + '</b></div>' : '') +
      /* 🚚 V77 — CONFIG.shipFreeAbove is 0, so shipForWeight() ALWAYS returns 0 and
         the "× ₹30" rate shown here could never apply. Dead text removed; the parcel
         weight stays because it is genuinely useful. No carrier name on the cart
         page: the courier is chosen later, in checkout. */
      '<div class="row"><span>🚚 ' + loc('கொரியர்', 'కొరియర్', 'ಕೊರಿಯರ್', 'Courier', 'കൊറിയർ') + ' (' + shipKg(cartWeightGrams()) + 'kg)</span><b>' + (sh ? money(sh) : 'FREE 🎉') + '</b></div>' +
      '<div class="row total"><span>' + loc('மொத்தம் (ஆன்லைன்)', 'మొత్తం (ఆన్‌లైన్)', 'ಒಟ್ಟು (ಆನ್‌ಲೈನ್)', 'Total (Pay Online)', 'ആകെ (ഓൺലൈൻ)') + '</span><b>' + money(Math.max(0, t - disc - bundle - (co.data.usePoints ? (function(){ try{ return coTotals().pts; }catch(e){ return 0; } })() : 0)) + sh) + '</b></div>' +

      '<div class="cod-note">🚚 ' + loc('கூரியர் முழுசும் இலவசம்', 'కొరియర్ పూర్తిగా ఉచితం', 'ಕೊರಿಯರ್ ಸಂಪೂರ್ಣ ಉಚಿತ', 'Courier is completely FREE', 'കൊറിയർ പൂർണ്ണമായും സൗജന്യം') + ' <b>' + money(0) + '</b> • ' + loc('UPI-ல pay பண்ணுங்க → நாங்க verify பண்ணி → WhatsApp-ல order confirm', 'UPI లో pay చేయండి → మేము verify చేసి → WhatsApp లో order confirm', 'UPI ನಲ್ಲಿ pay ಮಾಡಿ → ನಾವು verify ಮಾಡಿ → WhatsApp ನಲ್ಲಿ order confirm', 'pay by UPI → we verify it → order confirmed on WhatsApp', 'UPI-ൽ pay ചെയ്യൂ → ഞങ്ങൾ verify ചെയ്ത് → WhatsApp-ൽ order confirm') + '</div>' +

      /* 🧧 V99 (owner): bundle deal = 2+ sarees AND a ₹1,000+ order. The note
         tells her exactly which of the two rules she still has to meet. */
      (bundle > 0
        ? '<div class="bundle-note" style="color:var(--green);border-color:#bfe6cf;background:#e9f7ef">🎉 Bundle deal applied! You saved <b>₹' + (CONFIG.bundleOff || 0) + '</b></div>'
        : n < (CONFIG.bundleCount || 2)
          ? '<div class="bundle-note">🎁 Buy ' + (CONFIG.bundleCount || 2) + ' sarees on a ₹' + (CONFIG.bundleMin || 1000).toLocaleString('en-IN') + '+ order — get <b>₹' + (CONFIG.bundleOff || 0) + ' off</b> automatically!</div>'
          : '<div class="bundle-note">🎁 Bundle deal (₹' + (CONFIG.bundleOff || 0) + ' off) unlocks on orders of ₹' + (CONFIG.bundleMin || 1000).toLocaleString('en-IN') + '+ — add <b>' + money(Math.max(0, (CONFIG.bundleMin || 1000) - coTotals().itemsTotal)) + '</b> more to unlock it!</div>') +
      '<p class="small muted" style="margin-top:8px">🔒 ' + loc('UPI-ல் pay பண்ணுங்க — கூரியர் இலவசம்', 'UPI లో చెల్లించండి — కొరియర్ ఉచితం', 'UPI ನಲ್ಲಿ ಪಾವತಿಸಿ — ಕೊರಿಯರ್ ಉಚಿತ', 'Pay by UPI — courier is FREE', 'UPI-ൽ അടയ്ക്കൂ — കൊറിയർ സൗജന്യം') + '</p>' +
      '<div style="display:grid;gap:10px;margin-top:14px">' +
        '<a class="btn btn-maroon btn-xl" href="checkout.html">' + loc('செக்அவுட் செல்லுங்கள் →', 'చెక్అవుట్‌కు వెళ్ళండి →', 'ಚೆಕ್ಔಟ್‌ಗೆ ಹೋಗಿ →', 'Proceed to Checkout →', 'ചെക്ക്ഔട്ടിലേക്ക് പോകൂ →') + '</a>' +
        '<a class="btn btn-wa" href="' + waLink(waCartMsg()) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>' + loc('அல்லது WhatsApp-ல் ஆர்டர் செய்யுங்கள்', 'లేదా WhatsApp లో ఆర్డర్ చేయండి', 'ಅಥವಾ WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ', 'Order on WhatsApp Instead', 'അല്ലെങ്കിൽ WhatsApp-ൽ ഓർഡർ ചെയ്യൂ') + '</a>' +
      '</div>' +
    '</div>' +
    trustSecHTML({}) +
    '</div>';
}

/* ============================ CHECKOUT ============================ */
/* 📍 V65 (audit P5) — city / district / state were specified but never collected:
   the order document always stored city:'' and state:''. They are OPTIONAL so
   checkout friction stays low, but the courier label + WhatsApp order now carry
   a complete address. */
let co = { step: 1, buyOnly: null, data: { name:'', phone:'', address:'', pincode:'', city:'', district:'', state:'', payment:'upi', coupon:'', courier:'' } };   /* 🚚 V77 courier:'' → defaults to COURIER_DEFAULT */
/* ✅ V36 BUGFIX: module-level idempotency flag — `co` is rebuilt after every order,
   so a flag stored on `co` was lost and a double-tap created duplicate orders. */
let __placingOrder = false;
/* 🇮🇳 Indian states — South India first */
const IN_STATES = ['Tamil Nadu','Puducherry','Karnataka','Andhra Pradesh','Telangana','Kerala','Maharashtra','Odisha','Goa','Gujarat','Madhya Pradesh','Chhattisgarh','West Bengal','Uttar Pradesh','Bihar','Jharkhand','Rajasthan','Punjab','Haryana','Delhi','Uttarakhand','Himachal Pradesh','Jammu & Kashmir','Assam','Other'];
/* 🗺️ state defaults to the visitor's language region (user request):
   Tamil/English → Tamil Nadu • Kannada → Karnataka • Telugu → Andhra • Malayalam → Kerala */
const LANG_STATE = { ta: 'Tamil Nadu', en: 'Tamil Nadu', kn: 'Karnataka', te: 'Andhra Pradesh', ml: 'Kerala' };
function renderCheckoutPage(){
  const app = document.getElementById('app'); if (!app) return;
  /* prefill order: what you last typed (draft) → saved profile → empty */
  const profile = Store.profile || {};
  const draft = loadCoDraft() || {};
  window.__savedCust = profile.phone ? { name: profile.name, phone: profile.phone } : null;
  co.data = Object.assign({}, co.data, {
    name: co.data.name || draft.name || profile.name || '',
    phone: co.data.phone || draft.phone || profile.phone || '',
    address: co.data.address || draft.address || profile.address || '',
    pincode: co.data.pincode || draft.pincode || profile.pincode || '',
    city: co.data.city || draft.city || '',
    district: co.data.district || draft.district || '',   /* 🚚 V77 — was dropped on every reload */
    state: co.data.state || draft.state || '',
    /* 🚚 V77 — BUGFIX. This assign is field-by-field, so a key that is not listed
       here is silently reset to its initial value on every page load. `courier`
       was missing: saveCoDraft() stored the choice correctly but nothing read it
       back, so a customer who picked a carrier and refreshed was reset to the
       default while localStorage still said otherwise. Falls back to
       COURIER_DEFAULT (guarded, because a stale cached data.js may lack it). */
    courier: co.data.courier || draft.courier || (typeof COURIER_DEFAULT !== 'undefined' ? COURIER_DEFAULT : 'professional'),
    payment: 'upi',   /* payment is chosen by BUTTON (Pay Online / COD WhatsApp) */
  });
  saveCoDraft();
  const qs = safeParams();
  const buy = qs.get('buy');
  const buyQty = Math.max(1, Math.min(10, +qs.get('qty') || 1));
  const buyCol = qs.get('colour') || '';
  const buySlv = qs.get('sleeve') || '';   /* 🧵 V83 */
  /* ⚡ BUY-NOW mode: order contains ONLY this product — the existing cart is
     left untouched (no merge). Clears after the order is placed. */
  if (buy && byId(buy)) co.buyOnly = { id: buy, qty: buyQty, colour: buyCol || '', sleeve: buySlv || '' };
  else co.buyOnly = null;
  if (!coItems().length && !Store.cart.length){
    app.innerHTML = '<div class="wrap page"><h1>🔒 ' + loc('பாதுகாப்பான செக்அவுட்', 'సురక్షిత చెక్అవుట్', 'ಸುರಕ್ಷಿತ ಚೆಕ್ಔಟ್', 'Secure Checkout', 'സുരക്ഷിത ചെക്ക്ഔട്ട്') + '</h1><div class="empty"><div class="e-ic">🛒</div><b>' + loc('உங்கள் கார்ட் காலியாக உள்ளது', 'మీ కార్ట్ ఖాళీగా ఉంది', 'ನಿಮ್ಮ ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ', 'Your cart is empty', 'നിങ്ങളുടെ കാർട്ട് കാലിയാണ്') + '</b>' +
      '<a class="btn btn-maroon" style="max-width:240px;margin:14px auto 0" href="shop.html">🛍️ Shop Sarees</a></div></div>';
    return;
  }
  drawCo();
}
/* items used for THIS checkout: buy-now → only the chosen product, else cart */
/* ⚖️ V36 BUGFIX: weight must come from the items actually being ordered
   (coItems() honours Buy-Now), NOT from Store.cart — in Buy-Now mode the cart
   may be empty, which under-charged the courier (₹30 instead of ₹60 on 1200 g). */
function orderWeightGrams(){
  try{
    return coItems().reduce((g, i) => {
      const p = byId(i.id);
      return g + (i.qty || 1) * ((p && p.weight) || CONFIG.sareeWeight || 800);
    }, 0) || (CONFIG.sareeWeight || 800);
  }catch(e){ return CONFIG.sareeWeight || 800; }
}
function coItems(){
  try{
    if (co.buyOnly){
      const p = byId(co.buyOnly.id);
      if (!p) return [];
      const off = Math.min(SHARE_MAX, Math.max(0, +(co.buyOnly.off != null ? co.buyOnly.off : ShareDisc.saved(p.id))));
      /* 🧵 V89 — carry the sleeve too. It was dropped here, so a Buy-Now combo
         lost its Full Hand / Half Hand pick all the way through checkout, the
         written order, and the admin order view. */
      return [{ id: p.id, name: p.name, price: Math.max(1, p.price - off), qty: co.buyOnly.qty || 1, colour: co.buyOnly.colour || '', sleeve: co.buyOnly.sleeve || '' }];
    }
  }catch(e){}
  return Store.cart.slice();
}
function coCartTotal(){
  /* ✅ V41: honour the per-line ₹1-per-share discount */
  return coItems().reduce((s, i) => {
    const p = byId(i.id);
    if (!p) return s;
    const off = Math.min(SHARE_MAX, Math.max(0, +(i.off || 0)));
    return s + Math.max(1, p.price - off) * i.qty;
  }, 0);
}
function coTotals(){
  const itemsTotal = coCartTotal();
  /* 💵 V30 PRICING (owner's model): saree ₹500 →
     • UPI / GPay / PhonePe  = ₹500 + ₹30 courier = ₹530 pay now
     • COD                   = courier charge paid NOW + ₹500 saree CASH at delivery
     FLAT courier always — no free-shipping rule. */
  const codFee = 0;
  /* 🚚 PRICING (🚫 V71 — the online-payment discount is removed)
       UPI (the only method) = sarees − coupon − bundle − points, courier FREE */
  const shipping = 0;   /* 🚫 V57: UPI only → courier is always FREE */
  const discount = couponDiscount(co.data.coupon, itemsTotal);
  const bundle = co.buyOnly ? 0 : bundleDiscount();   /* single-product order → NO bundle offer */
  const pts = co.data.usePoints ? Math.min(pointsRedeemable(), itemsTotal - discount - bundle) : 0;
  /* 🚫 V71 (owner request) — the automatic online-payment discount is GONE.
     `online` stays in the totals object as 0 so every consumer (invoice, admin
     Orders, pay page, tests) keeps working unchanged, and orders that were
     already placed WITH the discount still show their own saved number —
     cartTotals() only ever computes NEW orders. */
  const online = 0;
  const totalDisc = discount + bundle + pts + online;
  const grand = Math.max(0, itemsTotal - totalDisc) + codFee + shipping;
  const _etaV77 = deliveryEstimate(co.data.pincode, co.data.payment, co.data.courier);   /* 🚚 V77 — one call, courier-aware */
  return { itemsTotal, codFee, shipping, discount, bundle, pts, online, grand, eta: _etaV77.text, zone: _etaV77.zone };
}
/* 🎁 AI "Complete your look" — before paying, suggest matching sarees to add.
   Keeps the cart growing → bigger orders. */
/* ✨ "You may also love" on the order-success page — more sarees, next order */
/* 🧾 LIVE ORDER SUMMARY — items + price + courier details (zone/shipping/ETA
   per pincode) shown ABOVE the payment method; refreshes as the user types. */
/* 🎉 total savings on this order — MRP drop + coupon + bundle + online + points.
   "You saved ₹X" is the strongest single checkout-conversion line. */
function orderSavings(t){
  try{
    const mrpSave = coItems().reduce((s, i) => { const p = byId(i.id); return s + (p && p.mrp > p.price ? (p.mrp - p.price) * (i.qty || 1) : 0); }, 0);
    return Math.round(mrpSave + (t.discount || 0) + (t.bundle || 0) + (t.online || 0) + (t.pts || 0));
  }catch(e){ return 0; }
}
function coSummaryHTML(){
  try{
    const t = coTotals();
    const pin = co.data.pincode || '';
    const zone = deliveryZone(pin);
    const zn = ZONES[zone] || ZONES.tn;
    const rows = coItems().map(i => {
      const p = byId(i.id); if (!p) return '';
      const off = Math.min(SHARE_MAX, Math.max(0, +(i.off || 0)));
      return '<div class="row cos-item"><img src="' + esc(p.img) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'"><span>' + esc(p.name) + (i.colour ? ' (' + esc(i.colour) + ')' : '') + (i.sleeve ? ' · 👕 ' + esc(i.sleeve) : '') + ' ×' + i.qty +
        (off > 0 ? '<br><small style="color:#0e7d46;font-weight:800">🎁 ' + loc('ஷேர் தள்ளுபடி', 'షేర్ తగ్గింపు', 'ಶೇರ್ ರಿಯಾಯಿತಿ', 'Share discount', 'ഷെയർ ഡിസ്കൗണ്ട്') + ' −' + money(off) + '</small>' : '') +
        '</span><b>' + money(Math.max(1, p.price - off) * i.qty) + '</b></div>';
    }).join('');
    /* 🚚 V77 — this used to print the delivery ZONE name (e.g. "Tamil Nadu") as if
       it were a courier company. It now prints the carrier the customer chose.
       `zn` is still used by the row below, so the ZONES lookup stays. */
    const _cr = chosenCourier();
    const courier = pin
      ? '📦 Courier: <b>' + esc(_cr.name) + '</b> • ' + loc('கூரியர் இலவசம் (ஆன்லைன் pay)', 'కొరియర్ ఉచితం (ఆన్‌లైన్ పే)', 'ಕೊರಿಯರ್ ಉಚಿತ (ಆನ್‌ಲೈನ್ ಪೇ)', 'Courier <b>FREE</b> (paid online)', 'കൊറിയർ സൗജന്യം (ഓൺലൈൻ പേ)') + ' • ' + t.eta
      : '📦 Enter your <b>PIN code</b> to see courier + delivery date';
    /* 🎉 savings + 🚚 FREE-delivery nudge (grows the order value) */
    const saved = orderSavings(t);
    const cntHere = coItems().reduce(function(s2, i2){ return s2 + (i2.qty || 1); }, 0);
    /* 🚚 V30: free-courier nudge removed — courier is flat ₹30 now */
    let nudge = '';
    if (!co.buyOnly && cntHere < (CONFIG.bundleCount || 2))
      nudge = '<p class="co-nudge">🎁 ' + loc('இன்னொரு saree add பண்ணா ₹' + (CONFIG.bundleOff || 50) + ' Bundle OFF!', 'మరో చీర జోడిస్తే ₹' + (CONFIG.bundleOff || 50) + ' తగ్గింపు!', 'ಇನ್ನೊಂದು ಸೀರೆ ಸೇರಿಸಿದರೆ ₹' + (CONFIG.bundleOff || 50) + ' ರಿಯಾಯಿತಿ!', 'Add one more saree — ₹' + (CONFIG.bundleOff || 50) + ' Bundle OFF!') + ' <a href="shop.html">' + loc('ஷாப் பண்ணுங்க →', 'షాప్ చేయండి →', 'ಶಾಪ್ ಮಾಡಿ →', 'Shop →') + '</a></p>';
    return '<div class="form-card co-sum"><h3>🧾 ' + loc('ஆர்டர் சுருக்கம்', 'ఆర్డర్ సారాంశం', 'ಆರ್ಡರ್ ಸಾರಾಂಶ', 'Order Summary', 'ഓർഡർ സമ്മറി') + '</h3>' +
      (rows || '<p class="small muted">No items yet.</p>') +
      /* every rupee visible — the rows now ADD UP to the Total (trust!) */
      '<div class="row"><span>🧺 ' + loc('பொருட்கள் மொத்தம்', 'వస్తువుల మొత్తం', 'ವಸ್ತುಗಳ ಒಟ್ಟು', 'Items total', 'ഇനങ്ങளുടെ തുക') + '</span><b>' + money(t.itemsTotal) + '</b></div>' +
      (t.discount > 0 ? '<div class="row"><span>🎫 Coupon (' + esc(co.data.coupon || '') + ')</span><b class="co-save">−' + money(t.discount) + '</b></div>' : '') +
      (t.bundle > 0 ? '<div class="row"><span>🎁 Bundle deal</span><b class="co-save">−' + money(t.bundle) + '</b></div>' : '') +
      (t.online > 0 ? '<div class="row"><span>💳 ' + loc('ஆன்லைன் பேமென்ட் தள்ளுபடி', 'ఆన్‌లైన్ పేమెంట్ డిస్కౌంట్', 'ಆನ್‌ಲೈನ್ ಪೇಮೆಂಟ್ ರಿಯಾಯಿತಿ', 'Online payment discount', 'ഓൺലൈൻ പേമെന്റ് ഡിസ്കൗണ്ട്') + ' (' + (CONFIG.onlineDiscount || 0) + '%)</span><b class="co-save">−' + money(t.online) + '</b></div>' : '') +
      (t.pts > 0 ? '<div class="row"><span>⭐ Loyalty points</span><b class="co-save">−' + money(t.pts) + '</b></div>' : '') +
      ((function(){ const sv = coItems().reduce((s,i) => s + Math.min(SHARE_MAX, Math.max(0, +(i.off||0))) * (i.qty||1), 0); return sv > 0 ? '<div class="row"><span>🎁 ' + loc('ஷேர் தள்ளுபடி', 'షేర్ తగ్గింపు', 'ಶೇರ್ ರಿಯಾಯಿತಿ', 'Share discount', 'ഷെയർ ഡിസ്കൗണ്ട്') + '</span><b class="co-save">−' + money(sv) + '</b></div>' : ''; })()) +
      /* 🚚 V77 — was "Courier (0.8kg × ₹30)" while shipping is ALWAYS ₹0 under the
         V57 UPI-only model, so the rate shown could never apply. Now it names the
         carrier the customer picked and keeps the parcel weight (useful to pack). */
      '<div class="row"><span>🚚 ' + esc(chosenCourier().name) + ' (' + shipKg(orderWeightGrams()) + 'kg)</span><b class="' + (t.shipping ? '' : 'co-save') + '">' + (t.shipping ? money(t.shipping) : 'FREE 🎉') + '</b></div>' +
      (t.codFee > 0 ? '<div class="row"><span>💵 COD booking charge</span><b>+' + money(t.codFee) + '</b></div>' : '') +
      '<div class="row total"><span>' + loc('மொத்தம்', 'మొత్తం', 'ಒಟ್ಟು', 'Total', 'ആകെ') + '</span><b>' + money(t.grand) + '</b></div>' +
      (saved > 0 ? '<p class="co-saved">🎉 ' + loc('இந்த ஆர்டரில் நீங்கள்', 'ఈ ఆర్డర్‌లో మీరు', 'ಈ ಆರ್ಡರ್‌ನಲ್ಲಿ ನೀವು', 'You saved') + ' <b>₹' + saved.toLocaleString('en-IN') + '</b> ' + loc('மிச்சம் பண்ணிட்டீங்க!', 'ఆదా చేసారు!', 'ಉಳಿಸಿದ್ದೀರಿ!', 'on this order!') + '</p>' : '') +
      nudge +
      '<p class="small" style="border:1px dashed var(--line);border-radius:10px;padding:9px;background:var(--bg);margin-top:8px">' + courier + '</p>' +
      /* 🛡️ V88 — one policy, everywhere: the same block the home page shows */
      '<div style="margin-top:10px">' + policyBlockHTML({ compact: true }) + '</div>' +
      '</div>';
  }catch(e){ return ''; }
}
/* 🎟️ perks under the coupon: loyalty points to use + reseller commission on this order */
function checkoutPerksHTML(){
  try{
    const t = coTotals();
    let html = '';
    const pts = pointsBalance();
    if (pts > 0){
      html += '<label class="pts-card"><input type="checkbox" id="usePts"' + (co.data.usePoints ? ' checked' : '') + '><span class="pts-ic">⭐</span><span class="pts-txt"><b>Use my ' + pts + ' Loyalty Points</b><small>Save more on this order!</small></span><span class="pts-amt">−' + money(Math.min(pointsRedeemable(), t.itemsTotal - t.discount - t.bundle)) + '</span></label>';
    }
    const res = currentReseller();
    /* 🤫 commission is PRIVATE — only show it when the person CHECKING OUT is
       the reseller themself (their own device has sk_my_reseller = this code).
       A friend who just clicked ?ref=KAV7474 must NOT see the referrer's
       commission — they only see their own loyalty benefit. */
    if (res && res.code && myResellerCode() === res.code){
      const comm = resellerMarginFor({ totals: { grand: t.grand } });
      html += '<p class="small" style="border:1px dashed var(--gold);border-radius:10px;padding:9px;background:var(--gold-soft);margin-top:8px">💰 Your reseller commission on this order: <b style="color:var(--maroon)">' + money(comm) + '</b> (' + (CONFIG.resellerMarginPct || 5) + '%) — code <b>' + esc(res.code) + '</b></p>';
    }
    return html;
  }catch(e){ return ''; }
}
/* small helper: current items total for the payment button label */
/* 🤝 friends-pay helpers — the friend opens OUR pay page and pays */
function friendPayOrder(){
  try{
    let o = (Store.orders || []).find(x => x && x.id === co.pendingId);
    if (!o){
      createPendingPaymentOrder();
      o = (Store.orders || []).find(x => x && x.id === co.pendingId);
    }
    return o || null;
  }catch(e){
    try{
      const t = coTotals();
      return { id: co.pendingId || genOrderId(), date: new Date().toISOString(), payment: 'upi',
        customer: { name: (co.data.name || '').trim() }, items: coItems().map(safeItem), totals: t };
    }catch(e2){ return null; }
  }
}
function friendPayUrl(){
  const o = friendPayOrder();
  if (!o) return CONFIG.siteUrl || 'https://www.sksaree.shop';
  try{ return PayLink.url(o); }catch(e){ return (CONFIG.siteUrl || '') + '/pay.html?o=' + encodeURIComponent(o.id); }
}
function drawFriendQR(){
  const box = document.getElementById('pmfQr'); if (!box) return;
  const link = friendPayUrl();
  const go = () => {
    const lib = (typeof qrcode !== 'undefined') ? qrcode : (window.qrcode || null);
    if (!lib) return false;
    try{
      const qr = lib(0, 'M');
      qr.addData(link);
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    }catch(e){ box.innerHTML = '<p class="small muted">' + loc('QR வரைய முடியல — SHARE button-ஐ அழுத்துங்கள்.', 'QR గీయలేకపోయాం — SHARE బటన్ నొక్కండి.', 'QR ಬರೆಯಲಾಗಲಿಲ್ಲ — SHARE ಬಟನ್ ಒತ್ತಿ.', 'QR unavailable — use the SHARE button.', 'QR വരയ്ക്കാൻ കഴിഞ്ഞില്ല — SHARE ബട്ടൺ അമർത്തൂ.') + '</p>'; }
    return true;
  };
  if (go()) return;
  try{
    if (typeof ensureQrLib === 'function') ensureQrLib().then(ok => { if (!ok) box.innerHTML = '<p class="small muted">Use the SHARE button.</p>'; else go(); });
  }catch(e){}
}
function shareFriendPayLink(){
  try{
    const link = friendPayUrl();
    const o = friendPayOrder();
    const t = (o && o.totals) || coTotals();
    const nm = (co.data.name || '').split(' ')[0] || '';
    const msg = '🌸 *SK Sarees*' + (nm ? ' — ' + nm : '') + '\n\n' +
      (coItems().map(i => '👗 ' + ((byId(i.id) || {}).name || '') + ' ×' + i.qty).join('\n')) +
      '\n\n💰 ₹' + (t.grand || 0) + '\n👉 Pay here: ' + link +
      '\n\nநீங்க pay பண்ணா அந்த ஆர்டர் நேரடியா SK Sarees-க்கு போயிடும். நன்றி! 🩷';
    if (navigator.share){
      navigator.share({ title: 'SK Sarees — pay for my order', text: msg, url: link }).catch(() => {});
      return;
    }
  }catch(e){}
  const link = (function(){ try{ return friendPayUrl(); }catch(e){ return ''; } })();
  window.open(waLink('🌸 SK Sarees — ' + loc('இந்த ஆர்டரை pay பண்ணுங்க', 'ఈ ఆర్డర్ చెల్లించండి', 'ಈ ಆರ್ಡರ್ ಪಾವತಿಸಿ', 'please pay for this order', 'ഈ ഓർഡർ അടയ്ക്കൂ') + ': ' + link), '_blank', 'noopener');
}

/* ══════════════════════════════════════════════════════════════════════════
   V50 — PAYMENT METHOD screen (Meesho-style, step 2 of 3)
   • every option shows the price it costs + a green "Save ₹X" chip
   • COD  → full amount (courier now + saree cash at delivery)
   • Online / Ask-friends → online payment discount already applied
   • Ask Friends to Pay → blurred QR + SHARE (the friend opens our pay page)
   • Pay Online expands into GPay / PhonePe / Paytm / any-UPI rows
   • Reselling the order? → reseller programme
   • Price Details accordion + sticky price bar
   ══════════════════════════════════════════════════════════════════════════ */
function pmStepPill(n, total){
  return '<div class="mh-top"><span class="mh-title">' + loc('பணம் செலுத்தும் முறை', 'చెల్లింపు విధానం', 'ಪಾವತಿ ವಿಧಾನ', 'PAYMENT METHOD', 'പേയ്മെന്റ് രീതി') + '</span>' +
    '<span class="mh-pill">STEP ' + n + '/' + total + '</span></div>';
}
function pmSaveBanner(t){
  const save = orderSavings(t);
  if (!save) return '';
  return '<div class="mh-banner"><span class="mh-conf" aria-hidden="true">🎉</span>' +
    '<b>₹' + save.toLocaleString('en-IN') + ' ' + loc('மிச்சம்', 'ఆదా', 'ಉಳಿತಾಯ', 'SAVED', 'ലാഭം') + '</b>' +
    '<span>' + loc('இந்த ஆர்டரில்', 'ఈ ఆర్డర్‌లో', 'ಈ ಆರ್ಡರ್‌ನಲ್ಲಿ', 'on this order', 'ഈ ഓർഡറിൽ') + '</span></div>';
}
function pmPriceCol(price, wasPrice, save){
  return '<span class="pm-pc">' +
    (wasPrice && wasPrice > price ? '<s>₹' + wasPrice.toLocaleString('en-IN') + '</s>' : '') +
    '<b>₹' + price.toLocaleString('en-IN') + '</b>' +
    (save > 0 ? '<em class="pm-savechip">' + loc('மிச்சம்', 'ఆదా', 'ಉಳಿತಾಯ', 'Save', 'ലാഭം') + ' ₹' + save.toLocaleString('en-IN') + '</em>' : '') +
    '</span>';
}
function pmMethodHTML(t){
  const online = t.online || 0;
  /* 🚚 V51: ONLINE = items − 5% (no courier charge).  COD = items + courier.
     The COD courier is computed here (the current totals may still be online). */
  const codShip = (function(){ try{ return shipForWeight(orderWeightGrams(), co.data.pincode) || 0; }catch(e){ return 0; } })();
  const grandOnline = Math.max(0, t.grand);
  const grandCod = Math.max(0, (t.grand + online) - (t.shipping || 0) + codShip);
  /* 🚫 V57: UPI only — the customer picks "pay online" or "ask friends to pay" */
  const pick = co.data.pmTab === 'friends' ? 'friends' : 'online';
  const openUpi = co.data.upiOpen !== false;
  const items = coItems();
  const n = items.reduce((s, i) => s + (i.qty || 1), 0);

  /* 🚫 V57: CASH ON DELIVERY REMOVED — the shop is online-payment (UPI) only. */
  const codCard = '';

  const friendsCard =
    '<button type="button" class="pmx-card' + (pick === 'friends' ? ' on' : '') + '" data-pmpick="friends">' +
      pmPriceCol(grandOnline, grandCod, online) +
      '<span class="pmx-main"><b>' + loc('நண்பர் pay பண்ணட்டும்', 'ఫ్రెండ్ చెల్లించనివ్వండి', 'ಸ್ನೇಹಿತ ಪಾವತಿಸಲಿ', 'Ask Friends to Pay', 'സുഹൃത്ത് അടയ്ക്കട്ടെ') + ' 👥</b>' +
        '<small>' + loc('QR scan / லிங்க் அனுப்புங்கள் — அவங்க pay பண்ணுவாங்க', 'QR స్కాన్ / లింక్ పంపండి — వాళ్ళు చెల్లిస్తారు', 'QR ಸ್ಕ್ಯಾನ್ / ಲಿಂಕ್ ಕಳುಹಿಸಿ — ಅವರು ಪಾವತಿಸುತ್ತಾರೆ', 'share the QR / link — they pay for you', 'QR സ്കാൻ / ലിങ്ക് അയയ്ക്കൂ — അവർ അടയ്ക്കും') + '</small></span>' +
      '<span class="pmx-radio"></span></button>' +
    (true   /* 🐞 V55: the blurred QR shows immediately — no need to select first */
      ? '<div class="pmf-body' + (pick === 'friends' ? ' on' : '') + '">' +
          '<button type="button" class="pmf-qr pg-qrblur" id="pmfQrBlur" aria-label="Show QR">' +
            '<span class="pg-qrfake" aria-hidden="true"></span>' +
            '<span class="pg-qrreveal" id="pmfQrToggle" aria-hidden="true"></span>' +
          '</button>' +
          '<div class="pmf-qrbox" id="pmfQrBox" style="display:none"><div id="pmfQr"></div></div>' +
          '<p class="pmf-cap">' + loc('QR பார்க்க தட்டுங்கள்', 'QR చూడటానికి నొక్కండి', 'QR ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ', 'tap the QR to enlarge', 'QR കാണാൻ ടാപ്പ് ചെയ്യൂ') + '</p>' +
          '<button type="button" class="pmf-share" id="pmfShare">' + loc('ஷேர்', 'షేర్', 'ಶೇರ್', 'SHARE', 'ഷെയർ') + ' <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.7l7.4-4.3M8.3 13.3l7.4 4.3"/></svg></button>' +
          '<p class="pmf-note">' + loc('நண்பர் pay பண்ணதும் உங்களுக்கு WhatsApp-ல தகவல் வரும்.', 'ఫ్రెండ్ చెల్లించిన తర్వాత మీకు WhatsApp లో తెలియజేస్తాము.', 'ಸ್ನೇಹಿತ ಪಾವತಿಸಿದ ನಂತರ ನಿಮಗೆ WhatsApp ನಲ್ಲಿ ತಿಳಿಸುತ್ತೇವೆ.', 'We tell you on WhatsApp as soon as your friend pays.', 'സുഹൃത്ത് അടച്ചശേഷം നിങ്ങൾക്ക് WhatsApp-ൽ അറിയിക്കും.') + '</p>' +
        '</div>'
      : '');

  const appRow = (cls, name, extra, key) =>
    '<a class="pmx-approw" href="' + upiAppLink(key, grandOnline, 'Order SK Sarees') + '">' +
      '<i class="pmx-appic ' + cls + '"></i>' +
      '<span><b>' + name + '</b>' + (extra ? '<small>' + extra + '</small>' : '') + '</span>' +
      '</a>';

  const onlineCard =
    '<div class="pmx-card' + (pick === 'online' ? ' on' : '') + '" data-pmpick="online">' +
      pmPriceCol(grandOnline, grandCod, online) +
      '<span class="pmx-main"><b>' + loc('ஆன்லைன் pay', 'ఆన్‌లైన్ పే', 'ಆನ್‌ಲೈನ್ ಪೇ', 'Pay Online', 'ഓൺലൈൻ പേ') + '</b>' +
        '<small>' + loc('UPI — GPay · PhonePe · Paytm · கூரியர் இலவசம்', 'UPI — GPay · PhonePe · Paytm · కొరియర్ ఉచితం', 'UPI — GPay · PhonePe · Paytm · ಕೊರಿಯರ್ ಉಚಿತ', 'UPI — GPay · PhonePe · Paytm · FREE courier', 'UPI — GPay · PhonePe · Paytm · കൊറിയർ സൗജന്യം') + '</small></span>' +
      '<span class="pmx-radio"></span>' +
      (online > 0
        ? '<span class="pmx-extra">💸 ' + loc('EXTRA', 'అదనపు', 'ಹೆಚ್ಚುವರಿ', 'EXTRA', 'അധികം') + ' ₹' + online.toLocaleString('en-IN') + ' off | ' + loc('ஆன்லைன் பேமென்ட் தள்ளுபடி போட்டாச்சு', 'ఆన్‌లైన్ పేమెంట్ డిస్కౌంట్ వర్తించింది', 'ಆನ್‌ಲೈನ್ ಪೇಮೆಂಟ್ ರಿಯಾಯಿತಿ ಅನ್ವಯಿಸಲಾಗಿದೆ', 'Online payment discount applied', 'ഓൺലൈൻ പേമെന്റ് ഡിസ്കൗണ്ട് ബാധകം') + '</span>'
        : '') +
      (pick === 'online' && openUpi
        ? '<span class="pmx-apps">' +
            appRow('g', 'Google Pay', '', 'gpay') +
            appRow('p', 'PhonePe', '', 'phonepe') +
            appRow('t', 'Paytm', '', 'paytm') +
            '<a class="pmx-approw" href="' + upiLink(grandOnline, 'Order SK Sarees') + '"><i class="pmx-appic u"></i><span><b>' + loc('வேற எந்த UPI ஆப்பும்', 'ఏ ఇతర UPI యాప్', 'ಬೇರೆ ಯಾವುದೇ UPI ಆ್ಯಪ್', 'Any other UPI app', 'മറ്റേതെങ്കിലും UPI ആപ്പ്') + '</b><small>BHIM · Cred · Bank app</small></span></a>' +
          '</span>'
        : '') +
    '</div>';

  /* price details accordion */
  const rows =
    '<div class="pd-row"><span>' + loc('சேலை தொகை', 'చీర మొత్తం', 'ಸೀರೆ ಮೊತ್ತ', 'Items total', 'സാരി തുക') + ' (' + n + ')</span><b>' + money(t.itemsTotal) + '</b></div>' +
    (t.discount > 0 ? '<div class="pd-row"><span>🎫 Coupon</span><b class="pd-save">−' + money(t.discount) + '</b></div>' : '') +
    (t.bundle > 0 ? '<div class="pd-row"><span>🎁 Bundle</span><b class="pd-save">−' + money(t.bundle) + '</b></div>' : '') +
    (t.online > 0 ? '<div class="pd-row"><span>💳 ' + loc('ஆன்லைன் தள்ளுபடி', 'ఆన్‌లైన్ డిస్కౌంట్', 'ಆನ್‌ಲೈನ್ ರಿಯಾಯಿತಿ', 'Online discount', 'ഓൺലൈൻ ഡിസ്കൗണ്ട്') + '</span><b class="pd-save">−' + money(t.online) + '</b></div>' : '') +
    (t.pts > 0 ? '<div class="pd-row"><span>⭐ Points</span><b class="pd-save">−' + money(t.pts) + '</b></div>' : '') +
    '<div class="pd-row"><span>🚚 ' + loc('கூரியர்', 'కొరియర్', 'ಕೊರಿಯರ್', 'Courier', 'കൊറിയർ') + '</span><b>' + money(t.shipping) + '</b></div>' +
    '<div class="pd-row pd-total"><span>' + loc('மொத்தம்', 'మొత్తం', 'ಒಟ್ಟು', 'Total', 'ആകെ') + '</span><b>' + money(t.grand) + '</b></div>';

  return '<div class="wrap page mh-page">' +
    pmStepPill(2, 2) +
    /* item strip (what she is paying for) */
    '<div class="mh-items">' + items.slice(0, 3).map(i => {
      const p = byId(i.id) || {};
      return '<div class="mh-item"><img src="' + esc(p.img || '') + '" alt="" onerror="this.style.display=\'none\'" loading="lazy" decoding="async">' +
        '<span><b>' + esc(String(p.name || '').slice(0, 42)) + '</b><small>×' + (i.qty || 1) + ' · ' + money(Math.max(1, (p.price || 0) - Math.min(SHARE_MAX, +(i.off || 0)))) + '</small></span></div>';
    }).join('') + '</div>' +
    pmSaveBanner(t) +
    '<h3 class="mh-h">' + loc('பணம் செலுத்தும் முறையை தேர்ந்தெடுங்கள்', 'చెల్లింపు విధానం ఎంచుకోండి', 'ಪಾವತಿ ವಿಧಾನ ಆರಿಸಿ', 'Select payment method', 'പേയ്മെന്റ് രീതി തിരഞ്ഞെടുക്കൂ') + '</h3>' +
    codCard + friendsCard + onlineCard +
    /* 🛡️ V88 — no ambiguity at the moment of payment: UPI-only, 5% OFF, FREE courier */
    policyBlockHTML({ compact: true }) +
    /* honest extras */
    '<a class="mhrowse" href="share-earn.html"><span>💰 ' + loc('Reselling the order?', 'ఆర్డర్ రీసెల్లింగ్?', 'ಆರ್ಡರ್ ರೀಸೆಲಿಂಗ್?', 'Reselling the order?', 'ഓർഡർ റീസെല്ലിംഗ്?') + '</span><small>' + loc('5% கமிஷன் — இலவச code', '5% కమిషన్ — ఉచిత కోడ్', '5% ಕಮಿಷನ್ — ಉಚಿತ ಕೋಡ್', '5% commission — free code', '5% കമ്മീഷൻ — സൗജന്യ കോഡ്') + '</small><i>›</i></a>' +
    '<details class="mh-pricedet"' + (co.data.pdOpen ? ' open' : '') + '><summary>' + loc('விலை விவரம்', 'ధర వివరాలు', 'ಬೆಲೆ ವಿವರ', 'Price Details', 'വില വിവരം') + ' (' + n + ' ' + loc('சேலை', 'చీర', 'ಸೀರೆ', 'item', 'സാരി') + (n > 1 ? 's' : '') + ')</summary><div class="pd-body">' + rows + '</div></details>' +
    (pick === 'friends' ? '' : '') +
    '<div class="mh-space"></div>' +
    /* sticky bottom bar */
    '<div class="mh-bar">' +
      '<div class="mh-bar-l"><b>' + money(grandOnline) + '</b>' +
        (online > 0 && pick !== 'cod' ? '<em class="mh-bar-save">₹' + online.toLocaleString('en-IN') + ' OFF</em>' : '') +
        '<button type="button" class="mh-bar-pd" data-pdtoggle="1">' + loc('விலை விவரம்', 'ధర వివరాలు', 'ಬೆಲೆ ವಿವರ', 'VIEW PRICE DETAILS', 'വില വിവരം') + '</button></div>' +
      '<button type="button" class="mh-bar-go" id="pmContinue">' +
        loc('தொடரவும் · pay பண்ணு', 'కొనసాగించు · చెల్లించండి', 'ಮುಂದುವರಿಸಿ · ಪಾವತಿಸಿ', 'Continue · Pay Now', 'തുടരുക · അടയ്ക്കൂ') + '</button>' +
    '</div>' +
  '</div>';
}

/* ══════════════════════════════════════════════════════════════════════════
   V51 — REVIEW YOUR ORDER (step 1 of 2) — marketplace layout
   Product card + Low Stock chip + Sold by + delivery estimate + address
   (inline form when there is no address yet) + Price Details + sale timer +
   sticky bar. Nothing else: no trust cards, no graphics, no extra steps.
   ══════════════════════════════════════════════════════════════════════════ */
function rvwItemCard(){
  const items = coItems();
  const rows = items.map(i => {
    const p = byId(i.id) || {};
    const off = Math.min(SHARE_MAX, Math.max(0, +(i.off || 0)));
    const price = Math.max(1, (+p.price || 0) - off);
    const mrp = (+p.mrp || 0);
    const pct = mrp > price ? Math.round((mrp - price) / mrp * 100) : 0;
    const out = p.stock != null && +p.stock <= 0;
    const low = !out && p.stock != null && +p.stock <= 5;
    return '<div class="rvw-row">' +
      '<a class="rvw-img" href="product.html?id=' + encodeURIComponent(i.id) + '">' +
        '<img src="' + esc(p.img || '') + '" alt="" loading="lazy" onerror="imgSafe(this)"></a>' +
      '<div class="rvw-info">' +
        (out ? '<span class="rvw-chip out">' + loc('இருப்பு இல்லை', 'స్టాక్ లేదు', 'ಸ್ಟಾಕ್ ಇಲ್ಲ', 'Out of Stock', 'സ്റ്റോക്ക് ഇല്ല') + '</span>'
             : low ? '<span class="rvw-chip low">' + loc('குறைவு', 'తక్కువ', 'ಕಡಿಮೆ', 'Low Stock', 'കുറവ്') + '</span>' : '') +
        '<b class="rvw-name">' + esc(String(p.name || 'Saree').slice(0, 46)) + '</b>' +
        '<div class="rvw-price"><b>' + money(price) + '</b>' +
          (mrp > price ? ' <s>' + money(mrp) + '</s> ' : '') +
          (pct > 0 ? '<em>' + pct + '% Off</em>' : '') + '</div>' +
        /* 🧵 V89 — show the shopper's real picks. This review line hard-printed
           "Free Size" even when a colour/sleeve was chosen, so the Full Hand /
           Half Hand pick vanished before checkout. Now the chosen size/colour
           and, on combos, the sleeve are shown. */
        '<small class="rvw-meta">' + loc('அளவு', 'సైజ్', 'ಗಾತ್ರ', 'Size', 'സൈസ്') + ': ' + (i.colour ? esc(String(i.colour)) : loc('ஃப்ரீ சைஸ்', 'ఫ్రీ సైజ్', 'ಫ್ರೀ ಸೈಜ್', 'Free Size', 'ഫ്രീ സൈസ്')) +
          ' · ' + loc('எண்ணிக்கை', 'క్యూ', 'ಕ್ವಾ', 'Qty', 'എണ്ണം') + ': ' + (i.qty || 1) + (i.sleeve ? ' · 👕 ' + esc(String(i.sleeve)) : '') + '</small>' +
        (off > 0 ? '<small class="rvw-share">🎁 ' + loc('ஷேர் தள்ளுபடி', 'షేర్ డిస్కౌంట్', 'ಶೇರ್ ರಿಯಾಯಿತಿ', 'Share discount', 'ഷെയർ ഡിസ്കൗണ്ട്') + ' −' + money(off) + '</small>' : '') +
      '</div>' +
      '<a class="rvw-go" href="product.html?id=' + encodeURIComponent(i.id) + '" aria-label="View">›</a>' +
    '</div>';
  }).join('');
  return '<div class="rvw-card2">' + rows + '</div>';
}

function rvwAddrHTML(){
  const d = co.data;
  const saved = String(d.name || '').trim().length >= 2 && validPhone(d.phone) &&
    String(d.address || '').trim().length >= 10 && /^\d{6}$/.test(String(d.pincode || ''));
  if (saved && !co.editAddr){
    let eta = '';
    try{
      const e = deliveryEstimate(d.pincode, co.data.payment, co.data.courier);   /* 🚚 V77 */
      if (e && e.to) eta = e.to.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
    }catch(err){}
    return '<div class="rvw-block">' +
      '<div class="rvw-deliv"><span class="rvw-truck">🚚</span><b>' + loc('டெலிவரி', 'డెలివరీ', 'ಡೆಲಿವರಿ', 'Estimated Delivery by', 'ഡെലിവറി') + ' ' + esc(eta) + '</b></div>' +
      '<div class="rvw-addr">' +
        '<div class="rvw-addr-t"><b>' + esc(d.name) + '</b> <span>· ' + esc(d.phone) + '</span></div>' +
        '<p>' + esc(d.address) + [d.city, d.district, d.state].filter(x => String(x || '').trim()).map(x => ', ' + esc(String(x).trim())).join('') + ' — ' + esc(d.pincode) + '</p>' +
        '<button type="button" class="rvw-change" id="editAddrBtn">' + loc('மாற்று', 'మార్చు', 'ಬದಲಿಸಿ', 'Change', 'മാറ്റൂ') + '</button>' +
      '</div></div>';
  }
  /* no address yet → the form shows up right here */
  return '<div class="rvw-block rvw-form">' +
    '<b class="rvw-form-h">📍 ' + loc('டெலிவரி முகவரி', 'డెలివరీ చిరునామా', 'ಡೆಲಿವರಿ ವಿಳಾಸ', 'Delivery address', 'ഡെലിവറി വിലാസം') + '</b>' +
    '<label>' + loc('பெயர்', 'పేరు', 'ಹೆಸರು', 'Name', 'പേര്') + ' *<input id="coName" value="' + esc(d.name) + '" placeholder="' + loc('எ.கா. லக்ஷ்மி', 'ఉదా: లక్ష్మి', 'ಉದಾ: ಲಕ್ಷ್ಮಿ', 'e.g. Lakshmi', 'ഉദാ: ലക്ഷ്മി') + '"></label>' +
    '<label>' + loc('WhatsApp எண்', 'WhatsApp నంబర్', 'WhatsApp ಸಂಖ್ಯೆ', 'WhatsApp number', 'WhatsApp നമ്പർ') + ' *<input id="coPhone" value="' + esc(d.phone) + '" inputmode="numeric" maxlength="10" placeholder="10-digit mobile"></label>' +
    '<label>' + loc('முகவரி', 'చిరునామా', 'ವಿಳಾಸ', 'Address', 'വിലാസം') + ' *<input id="coAddr" value="' + esc(d.address) + '" placeholder="' + loc('வீட்டு எண், தெரு, ஊர்', 'ఇంటి నంబర్, వీధి, ఊరు', 'ಮನೆ ಸಂಖ್ಯೆ, ಬೀದಿ, ಊರು', 'House no, street, town', 'വീട്ട് നമ്പർ, തെരുവ്, ഊര്') + '"></label>' +
    '<label>PIN ' + loc('கோடு', 'కోడ్', 'ಕೋಡ್', 'Code', 'കോഡ്') + ' *<input id="coPin" value="' + esc(d.pincode) + '" inputmode="numeric" maxlength="6" placeholder="637502"></label>' +
    '<label>' + loc('மாநிலம்', 'రాష్ట్రం', 'ರಾಜ್ಯ', 'State', 'സംസ്ഥാനം') + ' <small style="font-weight:600;opacity:.6">(' + loc('விருப்பம்', 'ఐచ్ఛికం', 'ಐಚ್ಛಿಕ', 'optional', 'ഐച്ഛികം') + ')</small><input id="coState" value="' + esc(d.state || '') + '" maxlength="40" list="skStateList" placeholder="Tamil Nadu"></label>' +
    '<datalist id="skStateList">' + ['Tamil Nadu','Karnataka','Andhra Pradesh','Telangana','Kerala','Puducherry','Maharashtra','Delhi','Gujarat','Other'].map(s => '<option value="' + s + '"></option>').join('') + '</datalist>' +
    '</div>';
}

/* ============================ 🚚 V77 — COURIER PICKER ============================
   Owner request: "address fill ku keela courier selection add pannu".
   rvwPageHTML() renders this IMMEDIATELY AFTER rvwAddrHTML(), so it sits directly
   below the delivery-address block in checkout step 1 — and directly above the
   ETA strip, so picking a courier and watching the delivery date move are one
   glance apart.

   Load-bearing design notes:
   · COURIERS / COURIER_DEFAULT live in data.js. This function is defensive: if
     they are absent (an older cached data.js — the site serves max-age=600) it
     returns '' and checkout renders exactly as it did before V77. A new app.js
     can never be stranded by an old data.js, and the whole body is in try/catch
     so a throw can never blank the checkout page.
   · The 4 logos are the owner's own hotlinked blogger assets. THREE are opaque
     PNGs whose art sits on a white background and ONE (st) is 75% transparent, so
     every logo sits on its own white .cp-logo tile. Tint that tile and three of
     the four become visible white boxes.
   · onerror hides the <img> instead of showing a broken-image icon, and .cp-nm
     always carries the carrier name — a failed hotlink still leaves a usable card.
   · All four ship FREE (the V57 UPI-only model). This picker changes DELIVERY
     DAYS only and never touches money: coTotals() still returns shipping = 0.
   · data-courier is handled by the ONE delegated document click listener (next to
     #editAddrBtn), not by per-render listeners — so re-rendering cannot leak
     duplicate handlers.                                                          */
function courierPickerHTML(){
  try{
    if (typeof COURIERS === 'undefined' || !COURIERS || !COURIERS.length) return '';
    const cur = co.data.courier || (typeof COURIER_DEFAULT !== 'undefined' ? COURIER_DEFAULT : 'professional');
    const pin = String(co.data.pincode || '').trim();
    const hasPin = /^\d{6}$/.test(pin);
    const free = loc('இலவசம்', 'ఉచితం', 'ಉಚಿತ', 'FREE', 'സൗജന്യം');
    const dayW  = loc('நாள்', 'రోజు', 'ದಿನ', 'day', 'ദിവസം');
    const daysW = loc('நாட்கள்', 'రోజులు', 'ದಿನಗಳು', 'days', 'ദിവസം');
    const cards = COURIERS.map(function(c){
      const on = c.id === cur;
      let days = '';
      if (hasPin){
        try{
          const e = deliveryEstimate(pin, co.data.payment, c.id);
          if (e && e.days) days = (e.days[0] === e.days[1])
            ? e.days[0] + ' ' + dayW
            : e.days[0] + '–' + e.days[1] + ' ' + daysW;
        }catch(err){}
      }
      return '<button type="button" class="cp-card' + (on ? ' on' : '') + '" data-courier="' + esc(c.id) + '"'
        + ' aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(c.full || c.name) + '">'
        + '<span class="cp-chk" aria-hidden="true">' + (on ? '✓' : '') + '</span>'
        + '<span class="cp-logo"><img src="' + esc(c.logo) + '" alt="' + esc(c.name) + '" loading="lazy" onerror="this.hidden=true"></span>'
        + '<span class="cp-nm">' + esc(c.name) + '</span>'
        + '<span class="cp-days">' + (days ? esc(days) : '&nbsp;') + '</span>'
        + '<span class="cp-free">' + free + '</span>'
        + '</button>';
    }).join('');
    return '<div class="rvw-block cp-wrap" id="courierPick">'
      + '<b class="cp-h">🚚 ' + loc('கூரியர் தேர்வு', 'కొరియర్ ఎంపిక', 'ಕೊರಿಯರ್ ಆಯ್ಕೆ', 'Choose your courier', 'കൊറിയർ തിരഞ്ഞെടുക്കൂ') + '</b>'
      + '<div class="cp-grid">' + cards + '</div>'
      + (hasPin ? '' : '<p class="cp-note">📍 ' + loc('டெலிவரி நாட்களை பார்க்க மேலே PIN code உள்ளிடவும்', 'డెలివరీ రోజులు చూడటానికి పైన PIN కోడ్ నమోదు చేయండి', 'ಡೆಲಿವರಿ ದಿನಗಳನ್ನು ನೋಡಲು ಮೇಲಿನ PIN ಕೋಡ್ ನಮೂದಿಸಿ', 'Enter your PIN code above to see delivery days', 'ഡെലിവറി ദിവസങ്ങൾ കാണാൻ മുകളിലെ PIN കോഡ് നൽകൂ') + '</p>')
      + '</div>';
  }catch(e){ return ''; }
}
/* The carrier the customer actually chose, or the default. Never throws. */
function chosenCourier(){
  try{
    const id = co.data.courier || (typeof COURIER_DEFAULT !== 'undefined' ? COURIER_DEFAULT : 'professional');
    return (typeof courierById === 'function') ? courierById(id) : { id:id, name:'Professional' };
  }catch(e){ return { id:'professional', name:'Professional' }; }
}

function rvwPageHTML(){
  const t = coTotals();
  const d = co.data;
  const onlineSave = t.online || 0;
  const saved = orderSavings(t);
  let etaTxt = '';
  try{
    if (/^\d{6}$/.test(String(d.pincode || ''))){
      const e = deliveryEstimate(d.pincode, d.payment, d.courier);   /* 🚚 V77 */
      if (e && e.to) etaTxt = e.to.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
    }
  }catch(err){}

  return '<div class="wrap page rvw-page">' +
    /* header */
    '<div class="rvw-head">' +
      '<a class="rvw-back" href="cart.html" aria-label="Back">‹</a>' +
      '<span class="rvw-title">' + loc('உங்க ஆர்டரை சரிபாருங்கள்', 'మీ ఆర్డర్ చెక్ చేయండి', 'ನಿಮ್ಮ ಆರ್ಡರ್ ಪರಿಶೀಲಿಸಿ', 'REVIEW YOUR ORDER', 'ഓർഡർ പരിശോധിക്കൂ') + '</span>' +
      '<span class="mh-pill">STEP 1/2</span>' +
    '</div>' +
    /* green savings banner */
    '<div class="rvw-banner"><span class="rvw-conf">🎉</span><b>' + money(onlineSave ? onlineSave : saved) + ' ' + loc('OFF', 'ఆఫ్', 'ಆಫ್', 'OFF', 'ഓഫ്') + '</b>' +
      '<span>' + loc('இந்த ஆர்டரில்', 'ఈ ఆర్డర్‌లో', 'ಈ ಆರ್ಡರ್‌ನಲ್ಲಿ', 'on this order', 'ഈ ഓർഡറിൽ') + '</span></div>' +

    rvwItemCard() +
    '<div class="rvw-soldby">' + loc('விற்பவர்', 'విక్రేత', 'ಮಾರಾಟಗಾರ', 'Sold by', 'വിൽപ്പനക്കാരൻ') + ': <b>SK SAREES</b></div>' +
    rvwAddrHTML() +
    courierPickerHTML() +   /* 🚚 V77 — "address fill ku keela" */

    /* delivery estimate strip (always, when we know the PIN) */
    (etaTxt ? '<div class="rvw-eta">🚚 ' + loc('தோராயமான டெலிவரி', 'అంచనా డెలివరీ', 'ಅಂದಾಜು ಡೆಲಿವರಿ', 'Estimated Delivery by', 'ഏകദേശ ഡെലിവറി') + ' <b>' + esc(etaTxt) + '</b></div>' : '') +

    /* price details */
    '<details class="rvw-pd"' + (co.data.pdOpen ? ' open' : '') + '><summary><span>' + loc('விலை விவரம்', 'ధర వివరాలు', 'ಬೆಲೆ ವಿವರ', 'Price Details', 'വില വിവരം') + '</span><b>' + money(t.grand) + '</b><i>⌄</i></summary>' +
      '<div class="rvw-pd-body">' +
        '<div class="pd-row"><span>' + loc('சேலை தொகை', 'చీర మొత్తం', 'ಸೀರೆ ಮೊತ್ತ', 'Items total', 'സാരി തുക') + '</span><b>' + money(t.itemsTotal) + '</b></div>' +
        (t.online > 0 ? '<div class="pd-row"><span>💳 ' + loc('ஆன்லைன் தள்ளுபடி', 'ఆన్‌లైన్ డిస్కౌంట్', 'ಆನ್‌ಲೈನ್ ರಿಯಾಯಿತಿ', 'Online discount', 'ഓൺലൈൻ ഡിസ്കൗണ്ട്') + '</span><b class="pd-save">−' + money(t.online) + '</b></div>' : '') +
        (t.discount > 0 ? '<div class="pd-row"><span>🎫 Coupon</span><b class="pd-save">−' + money(t.discount) + '</b></div>' : '') +
        (t.bundle > 0 ? '<div class="pd-row"><span>🎁 Bundle</span><b class="pd-save">−' + money(t.bundle) + '</b></div>' : '') +
        (t.pts > 0 ? '<div class="pd-row"><span>⭐ Points</span><b class="pd-save">−' + money(t.pts) + '</b></div>' : '') +
        (t.shipping > 0 ? '<div class="pd-row"><span>🚚 ' + loc('கூரியர்', 'కొరియర్', 'ಕೊರಿಯರ್', 'Courier', 'കൊറിയർ') + '</span><b>' + money(t.shipping) + '</b></div>' : '') +
        (t.shipping === 0 ? '<div class="pd-row"><span>🚚 ' + loc('கூரியர்', 'కొరియర్', 'ಕೊರಿಯರ್', 'Courier', 'കൊറിയർ') + '</span><b class="pd-save">' + loc('இலவசம்', 'ఉచితం', 'ಉಚಿತ', 'FREE', 'സൗജന്യം') + '</b></div>' : '') +
        '<div class="pd-row pd-total"><span>' + loc('மொத்தம்', 'మొత్తం', 'ಒಟ್ಟು', 'Total', 'ആകെ') + '</span><b>' + money(t.grand) + '</b></div>' +
      '</div></details>' +

    /* sale timer */
    '<div class="rvw-sale"><b>' + loc('சேல் முடியும் நேரம்', 'సేల్ ముగిసే సమయం', 'ಸೇಲ್ ಮುಗಿಯುವ ಸಮಯ', 'Sale Ends in', 'സെയിൽ അവസാനിക്കുന്നു') + '</b>' +
      /* 🚚 V91 (owner: "same-day dispatch-ku pathila evening 5 kulla order
         panna today-dispatch countdown kamikanum") — the static chip became a
         LIVE countdown to the 5 PM cutoff. startDispatchTimer() already ticks
         every .dt-t and flips .ms-dispatch-on/-off on every page, so the same
         hooks work here with zero new machinery. */
      '<span class="offer-timer ot-static ms-dispatch-on">🚚 ' + loc('இன்றே டிஸ்பேட்ச் — ஆர்டர் செய்ய மீதம்', 'ఇవాళే డిస్పాచ్ — ఆర్డర్ చేయడానికి మిగిలింది', 'ಇಂದೇ ಡಿಸ್ಪ್ಯಾಚ್ — ಆರ್ಡರ್‌ಗೆ ಉಳಿದ ಸಮಯ', 'Today dispatch — order within', 'ഇന്ന് ഡിസ്പാച്ച് — ഓർഡറിന് ബാക്കി') + ' <b class="dt-t">--:--:--</b></span>' +
      '<span class="offer-timer ot-static ms-dispatch-off" hidden>🚚 ' + loc('இன்றைய டிஸ்பேட்ச் முடிந்தது — இப்போ ஆர்டர் செய்தால் நாளை அனுப்புவோம்', 'నేటి డిస్పాచ్ ముగిసింది — ఇప్పుడు ఆర్డర్ చేస్తే రేపు పంపుతాము', 'ಇಂದಿನ ಡಿಸ್ಪ್ಯಾಚ್ ಮುಗಿದಿದೆ — ಈಗ ಆರ್ಡರ್ ಮಾಡಿದರೆ ನಾಳೆ ಕಳುಹಿಸುತ್ತೇವೆ', 'Today dispatch closed — order now, ships tomorrow', 'ഇന്നത്തെ ഡിസ്പാച്ച് കഴിഞ്ഞു — ഇപ്പോൾ ഓർഡർ ചെയ്താൽ നാളെ അയക്കും') + '</span></div>' +

    '<div class="rvw-space"></div>' +
    /* sticky bar */
    '<div class="rvw-bar">' +
      '<div class="rvw-bar-l"><b>' + money(t.grand) + '</b>' +
        (saved > 0 ? '<em>' + money(saved) + ' ' + loc('மிச்சம்', 'ఆదా', 'ಉಳಿತಾಯ', 'OFF', 'ലാഭം') + '</em>' : '') +
        '<button type="button" class="rvw-bar-pd" data-pdtoggle="1">' + loc('விலை விவரம்', 'ధర వివరాలు', 'ಬೆಲೆ ವಿವರ', 'VIEW PRICE DETAILS', 'വില വിവരം') + '</button></div>' +
      '<button type="button" class="rvw-cont" id="rvwContinue">' + loc('தொடரவும்', 'కొనసాగించు', 'ಮುಂದುವರಿಸಿ', 'Continue', 'തുടരുക') + '</button>' +
    '</div>' +
  '</div>';
}

/* 💳 V57 — CONTINUE goes to the dedicated, deliberately simple PAY PAGE
   (pay.html) with this order's amount. The order is already saved as
   “payment waiting”, so nothing is lost if the customer closes the tab. */
function goToPayPage(){
  try{
    const id = co.pendingId;
    const order = (Store.orders || []).find(o => o && o.id === id) || { id, items: coItems().map(safeItem), totals: coTotals(), payment: 'upi' };
    const url = PayLink.url(order);
    /* 💳 strict: nothing else must render between Step 1 and the pay page */
    try{
      const app = document.getElementById('app');
      if (app) app.innerHTML = '<div class="wrap" style="padding:60px 18px;text-align:center;color:#7b7b7b;font-size:.9rem">💳 Opening secure payment…</div>';
    }catch(e){}
    try{ window.location.href = url; }catch(e){ try{ location.assign(url); }catch(e2){ window.open(url, '_self'); } }
    return true;
  }catch(e){
    try{ co.step = 3; drawCo(); }catch(e2){}    /* graceful fallback: inline pay */
    return false;
  }
}

/* 📱 open the customer's UPI app with this order's amount (called by Pay Now) */
function payNowOpenUpi(){
  try{
    const amt = coTotals().grand;
    const note = 'Order ' + (co.pendingId || '') + ' SK Sarees';
    window.__payNowLink = upiLink(amt, note);          /* test / debug hook */
    location.href = window.__payNowLink;
  }catch(e){}
}
function drawCo(){
  const app = document.getElementById('app'); if (!app) return;
  const d = co.data;
  const t = coTotals();
  const steps = '<div class="steps-ui">' +
    '<div class="step-dot ' + (co.step > 1 ? 'done' : 'on') + '"><span class="dot">' + (co.step > 1 ? '✓' : '1') + '</span><span class="lbl">' + loc('விவரங்கள்', 'వివరాలు', 'ವಿವರಗಳು', 'Details', 'വിവരങ്ങൾ') + '</span></div>' +
    '<div class="step-line ' + (co.step > 1 ? 'on' : '') + '"></div>' +
    '<div class="step-line ' + (co.step > 2 ? 'on' : '') + '"></div>' +
    '<div class="step-dot ' + (co.step >= 2 ? 'on' : '') + '"><span class="dot">2</span><span class="lbl">' + loc('முறை', 'విధానం', 'ವಿಧಾನ', 'Method', 'രീതി') + '</span></div>' +
    '<div class="step-line ' + (co.step > 2 ? 'on' : '') + '"></div>' +
    '<div class="step-dot ' + (co.step === 3 ? 'on' : '') + '"><span class="dot">3</span><span class="lbl">' + loc('பணம் செலுத்துதல்', 'చెల్లింపు', 'ಪಾವತಿ', 'Payment', 'പേയ്മെന്റ്') + '</span></div></div>';
  /* 🖼️ fresh item lines with product thumbnails */
  if (co.step === 1){
    /* 🧾 V51 — REVIEW YOUR ORDER (marketplace layout, step 1 of 2) */
    app.innerHTML = rvwPageHTML();
    try{ startOfferTimers(); }catch(e){}
  } else if (co.step === 2){
    /* 💳 V50 — Meesho-style PAYMENT METHOD screen (step 2 of 3) */
    app.innerHTML = pmMethodHTML(t);
  } else {
    const upiPay = d.payment === 'upi';
    /* reserve an order id now so the UPI payment note can carry it */
    if (!co.pendingId) co.pendingId = genOrderId();
    const note = 'Order ' + co.pendingId + ' SK Sarees';
    const booking = upiPay ? t.grand : (t.shipping || 0);   /* 🚚 V48 COD: courier charge only */
    app.innerHTML = '<div class="wrap page">' +
      '<div class="mh-top"><span class="mh-title">' + loc('பணம் செலுத்துங்கள்', 'చెల్లించండి', 'ಪಾವತಿಸಿ', 'PAYMENT', 'അടയ്ക്കൂ') + '</span><span class="mh-pill">STEP 2/2</span></div>' +
      (upiPay
        /* 💳 premium UPI payment experience (Razorpay-inspired, original SK design) */
        ?
        '<div class="pg-wrap">' +
          '<div class="pg-head">🔒 ' + loc('பாதுகாப்பான பணப்பட்டுதல்', 'సురక్షిత చెల్లింపు', 'ಸುರಕ್ಷಿತ ಪಾವತಿ', 'Secure Payment', 'സുരക്ഷിത പേയ്മെന്റ്') + '<small>' + loc('உங்கள் பணம் பாதுகாப்பான UPI மூலம் பாதுகாக்கப்படுகிறது', 'మీ చెల్లింపు సురక్షిత UPI ద్వారా రక్షించబడింది', 'ನಿಮ್ಮ ಪಾವತಿ ಸುರಕ್ಷಿತ UPI ಮೂಲಕ ರಕ್ಷಿಸಲ್ಪಟ್ಟಿದೆ', 'Your payment is protected by secure UPI', 'നിങ്ങളുടെ പേയ്മെന്റ് സുരക്ഷിത UPI വഴി സംരക്ഷിച്ചിരിക്കുന്നു') + '</small></div>' +
          '<div class="pg-amtbox"><b>' + money(t.grand) + '</b><span>' + loc('செலுத்த வேண்டிய தொகை', 'చెల్లించవలసిన మొత్తం', 'ಪಾವತಿಸಬೇಕಾದ ಮೊತ್ತ', 'Amount Payable', 'അടയ്ക്കേണ്ട തുക') + '</span><small>Order #' + esc(co.pendingId || '') + '</small></div>' +
          '<div class="pg-card">' +
            '<div class="pg-paytitle">' + loc('UPI மூலம் பாதுகாப்பாக செலுத்துங்கள்', 'UPI తో సురక్షితంగా చెల్లించండి', 'UPI ಮೂಲಕ ಸುರಕ್ಷಿತವಾಗಿ ಪಾವತಿಸಿ', 'Pay securely using UPI', 'UPI വഴി സുരക്ഷിതമായി പേയ്') + '</div>' +
            '<div class="pg-qrwrap">' +
              '<div class="pg-qrblur" id="pgQrBlur">' +
                '<div class="pg-qrfake" aria-hidden="true"></div>' +
                '<button type="button" class="pg-qrreveal" id="pgQrToggle">👁 ' + loc('QR பார்க்க தட்டுங்கள்', 'QR చూడటానికి నొక్కండి', 'QR ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ', 'Tap to show QR code', 'QR കാണാൻ ടാപ്പ് ചെയ്യൂ') + '</button>' +
              '</div>' +
              '<div class="pg-qrbox" id="pgQrBox" style="display:none"><div id="upiQR"></div></div>' +
            '</div>' +
            '<div class="pg-scan">' + loc('எந்த UPI ஆப்பிலும் ஸ்கேன் செய்யுங்கள்', 'ఏ UPI యాప్‌తోనైనా స్కాన్ చేయండి', 'ಯಾವುದೇ UPI ಆ್ಯಪ್‌ನಿಂದ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ', 'Scan with any UPI app', 'ഏത് UPI ആപ്പും ഉപയോഗിച്ച് സ്കാൻ ചെയ്യൂ') + '</div>' +
            '<div class="pg-apps">GPay • PhonePe • Paytm • BHIM • ' + loc('எந்த UPI ஆப்', 'ఏదైనా UPI యాప్', 'ಯಾವುದೇ UPI ಆ್ಯಪ್', 'Any UPI App', 'ഏത് UPI ആപ്പും') + '</div>' +
            '<div class="pg-upirow"><span>UPI ID</span><b>' + esc(CONFIG.upiId) + '</b><button type="button" class="pg-copy" data-u="' + esc(CONFIG.upiId) + '">COPY</button></div>' +
            '<a class="pg-cta" href="' + upiLink(t.grand, note) + '">🔒 ' + loc('செலுத்து', 'చెల్లించండి', 'ಪಾವತಿಸಿ', 'PAY', 'പേയ്') + ' ' + money(t.grand) + ' ' + loc('UPI மூலம்', 'UPI తో', 'UPI ಜೊತೆ', 'WITH UPI', 'UPI-ഉപയോഗിച്ച്') + ' →</a>' +
            /* 📱 V26 OPEN-APP buttons — one tap opens the UPI app with amount filled */
            '<div class="pg-appbtns">' +
              '<a class="pg-appbtn pg-appbtn-gpay" href="' + upiAppLink('gpay', t.grand, note) + '">📱 OPEN GOOGLE PAY</a>' +
              '<a class="pg-appbtn pg-appbtn-phonepe" href="' + upiAppLink('phonepe', t.grand, note) + '">📱 OPEN PHONEPE</a>' +
              '<a class="pg-appbtn pg-appbtn-paytm" href="' + upiAppLink('paytm', t.grand, note) + '">📱 OPEN PAYTM</a>' +
              '<a class="pg-appbtn pg-appbtn-upi" href="' + upiLink(t.grand, note) + '">📱 OPEN ANY UPI APP</a>' +
            '</div>' +
            '<p class="pg-apptip">' + loc('GPay / PhonePe திறக்கலையா? "OPEN ANY UPI APP" அழுத்தி UPI ID-ஐ காப்பி செய்யுங்கள் — அல்லது QR ஸ்கேன் செய்யுங்கள்.', 'GPay / PhonePe తెరవలేదా? "OPEN ANY UPI APP" నొక్కి UPI ID కాపీ చేయండి — లేదా QR స్కాన్ చేయండి.', 'GPay / PhonePe ತೆರೆಯಲಿಲ್ಲವೇ? "OPEN ANY UPI APP" ಒತ್ತಿ UPI ID ಕಾಪಿ ಮಾಡಿ — ಅಥವಾ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.', 'GPay / PhonePe not opening? Tap "OPEN ANY UPI APP" and copy the UPI ID — or scan the QR code.', 'GPay / PhonePe തുറന്നില്ലേ? "OPEN ANY UPI APP" അമർത്തി UPI ID കോപ്പി ചെയ്യൂ — അല്ലെങ്കിൽ QR സ്കാൻ ചെയ്യൂ.') + '</p>' +

          '</div>' +
          '<details class="pg-help"><summary>' + loc('எப்படி செலுத்துவது?', 'ఎలా చెల్లించాలి?', 'ಹೇಗೆ ಪಾವತಿಸಬೇಕೆ?', 'How to pay?', 'എങ്ങനെ പേയ്ക്കാം?') + '</summary><div>' +
            '<ol><li>' + loc('"Pay with UPI" அழுத்துங்கள்', '\"Pay with UPI\" నొక్కండి', '\"Pay with UPI\" ಒತ್ತಿ', 'Tap \"Pay with UPI\"', '\"Pay with UPI\" അമർത്തൂ') + '</li>' +
              '<li>' + loc('உங்கள் UPI ஆப்பை தேர்ந்தெடுங்கள்', 'మీ UPI యాప్ ఎంచుకోండి', 'ನಿಮ್ಮ UPI ಆ್ಯಪ್ ಆರಿಸಿ', 'Select your UPI app', 'നിങ്ങളുടെ UPI ആപ്പ് തിരഞ്ഞെടുക്കൂ') + '</li>' +
              '<li>' + loc('பணம் செலுத்துதலை முடிக்கவும்', 'చెల్లింపు పూర్తి చేయండి', 'ಪಾವತಿ ಪೂರ್ಣಗೊಳಿಸಿ', 'Complete the payment', 'പേയ്മെന്റ് പൂർത്തിയാക്കൂ') + '</li>' +
              '<li>' + loc('இந்த பக்கத்திற்கு திரும்பவும்', 'ఈ పేజీకి తిరిగి రండి', 'ಈ ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ', 'Return to this page', 'ഈ പേജിലേക്ക് മടങ്ങൂ') + '</li>' +
              '<li>' + loc('உங்கள் ஆர்டர் உறுதி செய்யப்படும்', 'మీ ఆర్డర్ నిర్ధారించబడుతుంది', 'ನಿಮ್ಮ ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲ್ಪಡುತ್ತದೆ', 'Your order will be confirmed', 'നിങ്ങളുടെ ഓർഡർ സ്ഥിരീകരിക്കപ്പെടും') + '</li></ol>' +
            '<p>' + loc('சிரமமா? QR கோடு அல்லது UPI ID காப்பி செய்து செலுத்துங்கள்.', 'ఇబ్బంది ఉందా? QR కోడ్ ఉపయోగించండి లేదా UPI ID కాపీ చేసి చెల్లించండి.', 'ತೊಂದರೆಯಾಗುತ್ತಿದೆಯಾ? QR ಕೋಡ್ ಬಳಸಿ ಅಥವಾ UPI ID ಕಾಪಿ ಮಾಡಿ ಪಾವತಿಸಿ.', 'Having trouble? Use the QR code or copy the UPI ID and pay manually.', 'ബുദ്ധിമുട്ടാ? QR കോഡ് ഉപയോഗിക്കൂ അല്ലെങ്കിൽ UPI ID കോപ്പി ചെയ്ത് പേയ്ക്കൂ.') + '</p>' +
          '</div></details>' +
          '<div class="pg-verify">💳 ' + loc('Payment verification pending — we will confirm once the payment is received.', 'చెల్లింపు ధృవీకరణ పెండింగ్ — చెల్లింపు అందిన తర్వాత నిర్ధారిస్తాము.', 'ಪಾವತಿ ದೃಢೀಕರಣ ಬಾಕಿ — ಪಾವತಿ ಸ್ವೀಕರಿಸಿದ ನಂತರ ದೃಢೀಕರಿಸುತ್ತೇವೆ.', 'Payment verification pending — we will confirm once the payment is received.', 'പേയ്മെന്റ് സ്ഥിരീകരണം ബാക്കി — പേയ്മെന്റ് ലഭിച്ചുകഴിഞ്ഞാൽ സ്ഥിരീകരിക്കും.') + '</div>' +
          '<button type="button" class="pg-paid" data-place="upi">✅ ' + loc("I've Paid — Confirm Order", "నేను చెల్లించాను — ఆర్డర్ నిర్ధారించండి", "ನಾನು ಪಾವತಿಸಿದೆನೆ — ಆರ್ಡರ್ ದೃಢೀಕರಿಸಿ", "I've Paid — Confirm Order", 'ഞാൻ പേയ്ച്ചു — ഓർഡർ സ്ഥിരീകരിക്കൂ') + '</button>' +
        '</div>'
        : '<div class="form-card"><h3>💵 Cash on Delivery</h3>' +
          '<div style="text-align:center"><b style="font-size:1.9rem;color:var(--maroon)">' + money(booking) + '</b><span class="muted small"> ' + loc('கூரியர் சார்ஜ் — இப்போது செலுத்தி புக் செய்யுங்கள்', 'కొరియర్ ఛార్జ్ — ఇప్పుడే చెల్లించి బుక్ చేయండి', 'ಕೊರಿಯರ್ ಶುಲ್ಕ — ಈಗಲೇ ಪಾವತಿಸಿ ಬುಕ್ ಮಾಡಿ', 'Courier charge — pay now &amp; book', 'കൊറിയർ ചാർജ് — ഇപ്പോൾ അടച്ച് ബുക്ക് ചെയ്യൂ') + '</span></div>' +
          '<div class="cod-note">🚚 ' + loc('கூரியர் சார்ஜ்', 'కొరియర్ ఛార్జ్', 'ಕೊರಿಯರ್ ಶುಲ್ಕ', 'Courier charge', 'കൊറിയർ ചാർജ്') + ' <b>' + money(booking) + '</b> ' + loc('மட்டும் இப்போ செலுத்துங்கள். சேலை தொகை', 'మాత్రమే ఇప్పుడు చెల్లించండి. చీర మొత్తం', 'ಮಾತ್ರ ಈಗ ಪಾವತಿಸಿ. ಸೀರೆ ಮೊತ್ತ', 'only, pay now. Saree amount', 'മാത്രം ഇപ്പോൾ അടയ്ക്കൂ. സാരി തുക') + ' <b>' + money(Math.max(0, t.grand - booking)) + '</b> ' + loc('முழுவதும் டெலிவரியில் பணமா கொடுங்கள்.', 'మొత్తం డెలివరీలో నగదుగా ఇవ్వండి.', 'ಪೂರ್ಣ ಡೆಲಿವರಿಯಲ್ಲಿ ನಗದಾಗಿ ನೀಡಿ.', 'in FULL cash at delivery.', 'മുഴുവൻ ഡെലിവറിയിൽ പണമായി നൽകൂ.') + '</div>' +
          '<div class="pg-qrwrap" style="margin-top:10px">' +
            '<div class="pg-qrblur" id="pgQrBlur">' +
              '<div class="pg-qrfake" aria-hidden="true"></div>' +
              '<button type="button" class="pg-qrreveal" id="pgQrToggle">👁 ' + loc('QR பார்க்க தட்டுங்கள்', 'QR చూడటానికి నొక్కండి', 'QR ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ', 'Tap to show QR code', 'QR കാണാൻ ടാപ്പ് ചെയ്യൂ') + '</button>' +
            '</div>' +
          '<div class="qr-box" id="pgQrBox" style="display:none"><div id="upiQR"></div><div class="upi-id">' + esc(CONFIG.upiId) + ' <button type="button" class="btn btn-ghost btn-sm" style="min-height:30px;padding:4px 10px" data-copy="' + esc(CONFIG.upiId) + '">Copy</button></div></div></div>' +
          '<a class="btn btn-gold btn-xl" href="' + upiLink(booking, 'COD booking ' + co.pendingId) + '">📲 ' + loc('முன்பணம் செலுத்து', 'బుకింగ్ చెల్లించండి', 'ಬುಕಿಂಗ್ ಪಾವತಿಸಿ', 'Pay', 'അടയ്ക്കൂ') + ' ₹' + booking + ' (UPI) →</a>' +
          '<div class="pg-appbtns">' +
            '<a class="pg-appbtn pg-appbtn-gpay" href="' + upiAppLink('gpay', booking, 'COD booking ' + co.pendingId) + '">📱 OPEN GOOGLE PAY</a>' +
            '<a class="pg-appbtn pg-appbtn-phonepe" href="' + upiAppLink('phonepe', booking, 'COD booking ' + co.pendingId) + '">📱 OPEN PHONEPE</a>' +
            '<a class="pg-appbtn pg-appbtn-paytm" href="' + upiAppLink('paytm', booking, 'COD booking ' + co.pendingId) + '">📱 OPEN PAYTM</a>' +
            '<a class="pg-appbtn pg-appbtn-upi" href="' + upiLink(booking, 'COD booking ' + co.pendingId) + '">📱 OPEN ANY UPI APP</a>' +
          '</div>' +
          '<p class="pg-apptip">' + loc('GPay / PhonePe திறக்கலையா? "OPEN ANY UPI APP" அழுத்தி UPI ID-ஐ காப்பி செய்யுங்கள் — அல்லது QR ஸ்கேன் செய்யுங்கள்.', 'GPay / PhonePe తెరవలేదా? "OPEN ANY UPI APP" నొక్కి UPI ID కాపీ చేయండి — లేదా QR స్కాన్ చేయండి.', 'GPay / PhonePe ತೆರೆಯಲಿಲ್ಲವೇ? "OPEN ANY UPI APP" ಒತ್ತಿ UPI ID ಕಾಪಿ ಮಾಡಿ — ಅಥವಾ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.', 'GPay / PhonePe not opening? Tap "OPEN ANY UPI APP" and copy the UPI ID — or scan the QR code.', 'GPay / PhonePe തുറന്നില്ലേ? "OPEN ANY UPI APP" അമർത്തി UPI ID കോപ്പി ചെയ്യൂ — അല്ലെങ്കിൽ QR സ്കാൻ ചെയ്യൂ.') + '</p>' +

          '<div class="verify-note" style="margin-top:8px">✅ ' + loc('கூரியர் சார்ஜ் ₹' + booking + ' செலுத்தியதும் கீழே அழுத்துங்கள் — ஆர்டர் புக் ஆகும்.', 'కొరియర్ ఛార్జ్ ₹' + booking + ' చెల్లించిన తర్వాత కింద నొక్కండి — ఆర్డర్ బుక్ అవుతుంది.', 'ಕೊರಿಯರ್ ಶುಲ್ಕ ₹' + booking + ' ಪಾವತಿಸಿದ ನಂತರ ಕೆಳಗೆ ಒತ್ತಿ — ಆರ್ಡರ್ ಬುಕ್ ಆಗುತ್ತದೆ.', 'After paying the ₹' + booking + ' courier charge, tap below to place your order.', 'കൊറിയർ ചാർജ് ₹' + booking + ' അടച്ചശേഷം താഴെ അമർത്തൂ — ഓർഡർ ബുക്ക് ആകും.') + '</div>' +
          '<button type="button" class="btn btn-maroon btn-xl" data-place="cod">✅ I\'ve Paid the COD Charge — Place Order →</button></div>') +
      '<button type="button" class="btn btn-ghost" data-back>← ' + loc('விவரங்களை மாற்ற திரும்பி செல்', 'వివరాలు మార్చడానికి వెనకకు', 'ವಿವರಗಳನ್ನು ಬದಲಾಯಿಸಲು ಹಿಂತಿರುಗಿ', 'Back to edit details', 'വിവരങ്ങൾ മാറ്റാൻ മടങ്ങൂ') + '</button>' +
    '</div>';
    /* ✅ V41: QR is drawn only when the customer taps "Show QR code"
       COD page → courier charge • UPI page → full payable amount */
    window.__pgAmt = upiPay ? t.grand : (t.shipping || 0);   /* 🚚 COD QR = courier charge */
  }
  /* (2026-09-28) liked/viewed saree strips REMOVED from checkout — clean,
     distraction-free payment page */
}
function drawUpiQR(){
  const box = document.getElementById('upiQR'); if (!box) return;
  const qrLib = (typeof qrcode !== 'undefined') ? qrcode : (window.qrcode || null);
  if (!qrLib){
    /* retry once the lib is ready */
    let tries = 0;
    const retry = setInterval(() => {
      tries++;
      const q2 = (typeof qrcode !== 'undefined') ? qrcode : (window.qrcode || null);
      if (q2){ clearInterval(retry); drawUpiQR(); }
      else if (tries > 20){ clearInterval(retry); box.innerHTML = '<p class="small muted">Scan unavailable — use the UPI app buttons below, “Pay Now” or the UPI ID.</p>'; }
    }, 150);
    return;
  }
  const t = coTotals();
  const note = 'Order ' + (co.pendingId || genOrderId()) + ' SK Sarees';
  try{
    const qr = qrLib(0, 'M');
    qr.addData(upiLink((window.__pgAmt != null ? window.__pgAmt : t.grand), note));   /* 🚚 V48: COD page = courier charge, UPI page = grand */
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }catch(e){ box.innerHTML = '<p class="small muted">Use the UPI app buttons below, “Pay Now” or the UPI ID.</p>'; }
}
/* 🔴 V73 — WHICH box is wrong.
   Before this the customer tapped Continue with an empty box and got one
   generic "Please fill all details correctly" while every field still looked
   perfectly fine. Now each missing/invalid box is marked .co-bad — red border,
   red placeholder text, a shake — and the first one is scrolled to + focused,
   so on a phone she lands exactly where the problem is. The rules themselves
   are unchanged (name >= 2, a real 10-digit mobile, address >= 10, 6-digit
   PIN); only the feedback is new. */
/* 🔴 V78 (owner: "please full name nu popup kamikama, fill pannatha idam
   placeholder red colour-la error kamikanum") — each rule now carries its OWN
   message, and that message becomes the field's placeholder in red. No popup:
   the empty box itself says what is missing, in the box, where her eyes are. */
function coBadFields(){
  const d = co.data || {};
  const bad = [];
  if (String(d.name || '').trim().length < 2)
    bad.push(['coName', loc('பெயர்', 'పేరు', 'ಹೆಸರು', 'Name', 'പೇര്'),
      loc('முழு பெயரை நிரப்பவும்', 'పూర్తి పేరు నింపండి', 'ಪೂರ್ಣ ಹೆಸರು ಭರ್ತಿ ಮಾಡಿ', 'Please fill full name', 'പൂർണ്ണ പേര് പൂരിപ്പിക്കൂ')]);
  if (!validPhone(d.phone))
    bad.push(['coPhone', loc('WhatsApp எண்', 'WhatsApp నంబర్', 'WhatsApp ಸಂಖ್ಯೆ', 'WhatsApp number', 'WhatsApp നമ്പർ'),
      loc('10-இலக்க மொபைல் நம்பர் நிரப்பவும்', '10-అంకెల మొబైల్ నంబర్ నింపండి', '10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ಭರ್ತಿ ಮಾಡಿ', 'Please fill 10-digit mobile number', '10 അക്ക മൊബൈൽ നമ്പർ പൂരിപ്പിക്കൂ')]);
  if (String(d.address || '').trim().length < 10)
    bad.push(['coAddr', loc('முகவரி', 'చిరునామా', 'ವಿಳಾಸ', 'Address', 'വിലാಸം'),
      loc('முழு முகவரியை நிரப்பவும்', 'పూర్తి చిరునామా నింపండి', 'ಪೂರ್ಣ ವಿಳಾಸ ಭರ್ತಿ ಮಾಡಿ', 'Please fill full address', 'പൂർണ്ണ വിലാസം പൂരിപ്പിക്കൂ')]);
  if (!/^\d{6}$/.test(String(d.pincode || '').trim()))
    bad.push(['coPin', 'PIN',
      loc('6-இலக்க PIN நிரப்பவும்', '6-అంకెల PIN నింపండి', '6 ಅಂಕಿಯ PIN ಭರ್ತಿ ಮಾಡಿ', 'Please fill 6-digit PIN code', '6 അക്ക PIN പൂരിപ്പിക്കൂ')]);
  return bad;
}
function coPaintBad(bad){
  try{
    ['coName', 'coPhone', 'coAddr', 'coPin'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.remove('co-bad');
      el.removeAttribute('aria-invalid');
    });
    const badIds = {}; (bad || []).forEach(b => { badIds[b[0]] = 1; });
    ['coName', 'coPhone', 'coAddr', 'coPin'].forEach(id => {
      if (badIds[id]) return;
      const el = document.getElementById(id);
      try{ if (el && el.dataset.phOrig !== undefined) el.placeholder = el.dataset.phOrig; }catch(e2){}
    });
    (bad || []).forEach(b => {
      const el = document.getElementById(b[0]);
      if (!el) return;
      el.classList.add('co-bad');
      el.setAttribute('aria-invalid', 'true');
      /* the error lives IN the box: original placeholder is kept in dataset
         and restored the moment the field becomes valid again */
      try{
        if (!el.dataset.phOrig) el.dataset.phOrig = el.placeholder || '';
        el.placeholder = b[2] || el.dataset.phOrig;
      }catch(e2){}
    });
  }catch(e){}
}
function coValid(){
  const bad = coBadFields();
  coPaintBad(bad);
  if (!bad.length) return true;
  try{
    const first = document.getElementById(bad[0][0]);
    if (first){
      if (first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      /* focus AFTER the scroll settles, or iOS jumps the page twice */
      setTimeout(() => { try{ first.focus({ preventScroll: true }); }catch(e){} }, 280);
    }
  }catch(e){}
  /* 🔴 V78 — NO toast/popup: the red placeholders are the message now. */
  return false;
}
/* cart item → safe product ref (never crashes if product was deleted) */
function safeItem(i){
  const p = byId(i.id) || {};
  return { id: i.id, name: p.name || i.name || 'Saree', price: +(p.price != null ? p.price : i.price) || 0, qty: i.qty || 1, colour: i.colour || '', sleeve: i.sleeve || '' };
}
/* remember the typed checkout details so they return on the next visit */
function saveCoDraft(){
  try{ localStorage.setItem('sk_co_draft', JSON.stringify(co.data)); }catch(e){}
  try{ sessionStorage.setItem('sk_co_draft', JSON.stringify(co.data)); }catch(e){}
}
function loadCoDraft(){
  let d = {};
  try{ const v = localStorage.getItem('sk_co_draft'); if (v) d = JSON.parse(v) || {}; }catch(e){}
  try{ const v = sessionStorage.getItem('sk_co_draft'); if (v && !d.name) d = JSON.parse(v) || {}; }catch(e){}
  return d;
}
function createPendingPaymentOrder(){
  try{
    if (!co.pendingId) co.pendingId = genOrderId();
    const _t0 = coTotals();
    const _ex = Store.orders.find(o => o && o.id === co.pendingId);
    if (_ex){
      /* 🔄 V50: the customer may switch UPI ⇄ COD after the draft order was
         created — keep its totals + payment mode in sync (never a wrong price) */
      try{
        _ex.payment = co.data.payment === 'cod' ? 'cod' : 'upi';
        _ex.totals = _t0;
        _ex.items = coItems().map(safeItem);
        Store.saveOrders();
        if (FS.enabled()) FS.saveOrder(_ex).catch(()=>{});
      }catch(e0){}
      return;
    }
    const d = co.data, t = coTotals(), res = currentReseller();
    const order = { id:co.pendingId, date:new Date().toISOString(), items:coItems().map(safeItem), customer:{name:d.name.trim(),phone:d.phone.trim(),address:d.address.trim(),pincode:d.pincode.trim(),city:(d.city||'').trim(),district:(d.district||'').trim(),state:(d.state||'').trim()}, courier:(d.courier||'').trim(), courierName:(typeof chosenCourier==='function'?chosenCourier().name:''), payment:'upi', totals:t, reseller:res ? {code:res.code,name:res.name,phone:res.phone}:null, margin:0, status:'pending', paidConfirmed:false, paymentStarted:true, bookingPaid:0, device:deviceId() };
    payTokenFor(order);                       /* 🔑 V73 — same token the pay link will carry */
    try{ co.payToken = order.payToken; }catch(e1){}
    Store.orders.unshift(order); Store.saveOrders();
    if (FS.enabled()) FS.saveOrder(order).catch(()=>{});
  }catch(e){}
}
function confirmPendingPayment(){
  const order = Store.orders.find(o => o.id === co.pendingId);
  if (!order){ doPlaceOrder('upi'); return; }
  /* 💳 V65 — the customer only CLAIMS the payment here. `paidConfirmed` stays
     false until the owner verifies the UPI credit in the admin panel. */
  order.paidClaimed = true; order.paidConfirmed = false;
  order.paymentStarted = true; order.status = 'pending';
  order.paymentClaimedAt = new Date().toISOString();
  order.paymentMarkedAt = order.paymentClaimedAt;
  /* ✅ V37 HONEST TRACKING: the customer SAYS they paid — the store has not
     verified it yet, so this is AddPaymentInfo, not Purchase. */
  if (!order.__payInfoTracked){ order.__payInfoTracked = true; fbqSafe('AddPaymentInfo', { value: (order.totals || {}).grand || 0, currency: 'INR', content_ids: (order.items || []).map(i => String(i.id)) }); try{ gtag && gtag('event', 'upi_payment_marked', { value: (order.totals || {}).grand || 0, currency: 'INR' }); }catch(e4){} }
  Store.saveOrders();
  if (FS.enabled()) FS.saveOrder(order).catch(()=>{});
  /* 📣 V73 — this button used to stop here: saveOrder() is an UPDATE, the rules
     allow order updates from admins only, so the guest write was refused and
     the shop never heard a thing. Now the claim goes through the channel a
     guest IS allowed to write, plus a pre-filled WhatsApp to the owner. */
  try{ claimToast(notifyOwnerClaim(order, (order.totals || {}).grand, order.upiRef || '')); }catch(eN){}
  if (!co.buyOnly){ Store.cart=[]; Store.saveCart(); syncCartReservation(); }
  renderOrderComplete(order, false);
}
function pendingPaymentHTML(o){
  if (o.payment !== 'upi' || payIsClaimedByCustomer(o)) return '';
  const amount = ((o.totals||{}).grand||0), note = 'Order ' + o.id + ' SK Sarees';
  return '<div class="pm-pay-block">' +
    '<div class="pm-pay-head"><b>📲 ' + loc('UPI பணம் முடிக்கவும்', 'UPI చెల్లింపు పూర్తి చేయండి', 'UPI ಪಾವತಿ ಪೂರ್ಣಗೊಳಿಸಿ', 'Complete UPI Payment', 'UPI പേയ്മെന്റ് പൂർത്തിയാക്കൂ') + '</b>' +
      '<span class="pm-pay-amt">' + money(amount) + '</span></div>' +
    '<p class="pm-pay-sub">' + loc('QR ஸ்கேன் செய்யுங்கள் அல்லது கீழே உள்ள பொத்தானை அழுத்தி UPI ஆப்பில் செலுத்துங்கள்', 'QR స్కాన్ చేయండి లేదా కింద బటన్ నొక్కండి', 'QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ', 'Scan the QR or tap the button below to pay from your UPI app', 'QR സ്കാൻ ചെയ്യൂ അല്ലെങ്കിൽ താഴെ ബട്ടൺ അമർത്തൂ') + '</p>' +
    '<div class="pm-qr"><div class="pendingQR" data-pendingqr="' + esc(o.id) + '"></div></div>' +
    '<div class="pm-upi-id">' + esc(CONFIG.upiId) + ' <button type="button" class="pm-copy" data-copy="' + esc(CONFIG.upiId) + '">COPY</button></div>' +
    '<a class="pm-pay-cta" href="' + upiLink(amount, note) + '">📲 ' + loc('செலுத்து', 'చెల్లించండి', 'ಪಾವತಿಸಿ', 'Pay', 'പേയ്') + ' ' + money(amount) + ' — ' + loc('UPI ஆப் திறக்கவும்', 'UPI యాప్ తెరవండి', 'UPI ಆ್ಯಪ್ ತೆರೆಯಿರಿ', 'Open UPI App', 'UPI ആപ്പ് തുറക്കൂ') + '</a>' +
    '<button type="button" class="pm-paid-btn" data-confirm-pending="' + esc(o.id) + '">✅ ' + loc("I've Paid — Waiting for Confirmation", "నేను చెల్లించాను — ధృవీకరణ కోసం వేచి ఉన్నాను", "ನಾನು ಪಾವತಿಸಿದೆನೆ — ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದ್ದೇನೆ", "I've Paid — Waiting for Confirmation", 'ഞാൻ പേയ്ച്ചു — സ്ഥിരീകരണത്തിനായി കാത്തിരിക്കുന്നു') + '</button>' +
  '</div>';
}
/* 🔌 QR library lazy-loader — orders/profile pages don't include qrcode.min.js
   in their HTML, so load it on demand (same-origin file at the site root).
   Works on ANY page without editing the HTML files. */
function ensureQrLib(){
  return new Promise(res => {
    try{
      if (typeof qrcode !== 'undefined' || window.qrcode) return res(true);
      if (window.__qrLoading) return setTimeout(() => ensureQrLib().then(res), 180);
      window.__qrLoading = 1;
      const s = document.createElement('script');
      s.src = 'qrcode.min.js';
      s.onload = () => { window.__qrLoading = 0; res(!!(typeof qrcode !== 'undefined' || window.qrcode)); };
      s.onerror = () => { window.__qrLoading = 0; res(false); };
      document.head.appendChild(s);
    }catch(e){ res(false); }
  });
}
function drawPendingQrs(){
  try{
    const lib = typeof qrcode !== 'undefined' ? qrcode : window.qrcode;
    if (!lib){ ensureQrLib().then(ok => { if (ok) drawPendingQrs(); }); return; }
    document.querySelectorAll('[data-pendingqr]').forEach(box => {
      const o = Store.orders.find(x => x.id === box.dataset.pendingqr);
      if (!o) return;
      const q = lib(0, 'M');
      q.addData(upiLink((o.totals || {}).grand || 0, 'Order ' + o.id + ' SK Sarees'));
      q.make();
      box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    });
  }catch(e){}
}
function doPlaceOrder(payment){
  try{
    const d = co.data;
    if (!coValid()) return;
    /* ✅ V36 BUGFIX: idempotency — a double-tap must never create two orders */
    if (__placingOrder){ return; }
    __placingOrder = true;
    setTimeout(() => { __placingOrder = false; }, 4000);   /* safety reset */
    recordLead(d.name, d.phone, d.coupon || '');   /* 📋 lead collected */
    const t = coTotals();
    const couponUsed = d.coupon || '';
    const myReseller = currentReseller();
    const order = {
      id: co.pendingId || genOrderId(), date: new Date().toISOString(),
      items: coItems().map(safeItem),
      customer: { name: d.name.trim(), phone: d.phone.trim(), address: d.address.trim(), pincode: d.pincode.trim(), city: (d.city || '').trim(), district: (d.district || '').trim(), state: (d.state || '').trim() },
      /* 🚚 V77 — courier at TOP level of the order (not inside customer) so the
         admin order list and the pay page can read it without touching the address
         object. courierName is denormalised on purpose: it keeps old orders readable
         if the COURIERS table is ever renamed. */
      courier: (d.courier || '').trim(), courierName: (typeof chosenCourier === 'function' ? chosenCourier().name : ''), trackingNo: '',
      payment,
      totals: t,
      reseller: myReseller ? { code: myReseller.code, name: myReseller.name, phone: myReseller.phone } : null,
      margin: 0,
      /* 💳 V65: UPI → the customer tapped "I've Paid", so this is a CLAIM
         (paidClaimed). paidConfirmed stays FALSE until the owner verifies the
         money in the admin panel. COD: legacy orders only. */
      status: 'pending',   /* 🔔 V55: every order waits for the shop's confirmation */
      attr: getAttribution(),                    /* ✅ V37: which ad brought her */
      paidConfirmed: false,                      /* 🔒 only the owner can set this */
      paidClaimed: payment === 'upi',            /* ✅ customer says they paid */
      paidClaimedAt: payment === 'upi' ? new Date().toISOString() : null,
      bookingPaid: payment === 'cod' ? (t.shipping || 0) : (payment === 'upi' ? t.grand : 0),
      device: deviceId(),
    };
    /* 🔑 V73 — reuse the draft order's token so the link the customer already
       has keeps working; a brand-new order simply gets a fresh one. */
    try{ if (co.payToken && !order.payToken) order.payToken = co.payToken; }catch(eT){}
    payTokenFor(order);
    order.margin = myReseller ? resellerMarginFor(order) : 0;   /* 💰 5% of grand */
    const orderCount = order.items.reduce((s, i) => s + (i.qty || 1), 0);
    Store.orders.unshift(order); Store.saveOrders();
    recordResellerOrder(order);               /* credit reseller margin */
    try{ Stats.refreshOrders(); renderStatsText(); }catch(e){}   /* bump order counter */
    if (FS.enabled()) FS.saveOrder(order).then(ok => { if (ok) markOrderSynced(order.id); }).catch(() => {});
    Store.profile = { name: order.customer.name, phone: order.customer.phone, address: order.customer.address, pincode: order.customer.pincode };
    try{ autoRegisterReseller(order.customer.name, order.customer.phone); }catch(e){}   /* 🤝 auto-reseller */
    Store.saveProfile();
    /* 🔑 AUTO-ACCOUNT: mobile = username, pincode = password */
    try{ Auth.autoCreate(order.customer.phone, order.customer.pincode); }catch(e2){}
    consumeStock(order.items);                 /* 1 psc model: stock goes down for next customer */
    if (!co.buyOnly){ Store.cart = []; Store.saveCart(); syncCartReservation(); }
    co.buyOnly = null;   /* buy-now order done → back to normal cart mode */
    co = { step: 1, data: { name: order.customer.name, phone: order.customer.phone, address: order.customer.address, pincode: order.customer.pincode, city: order.customer.city || '', district: order.customer.district || '', state: order.customer.state || '', payment:'upi', courier: order.courier || '' } };   /* 🚚 V77 */
    saveCoDraft();
    if (couponUsed) useCoupon(couponUsed);     /* count coupon usage (before co reset) */
    /* 🚫 V82 (owner: "loyalty point only add after dispatch") — points are
       earned by earnOnDispatch() when the parcel ships, not at placement. */
    try{ if (co.data.usePoints){ const used = Math.min(pointsRedeemable(), (t.pts || 0)); localStorage.setItem('sk_points', String(Math.max(0, pointsRedeemable() - used))); } }catch(e){}
    fbqSafe('InitiateCheckout', { value: t.grand, currency: 'INR', num_items: orderCount });
    /* ✅ V37: the order exists but money is not verified yet → AddPaymentInfo */
    if (!order.__payInfoTracked){ order.__payInfoTracked = true; fbqSafe('AddPaymentInfo', { value: t.grand, currency: 'INR', num_items: orderCount, content_ids: order.items.map(i => String(i.id)) }); try{ Store.saveOrders(); }catch(e2){} }
    try{ gtag && gtag('event', 'checkout_order_created', { value: t.grand, currency: 'INR' }); }catch(e5){}
    /* ✅ V42: the share discount was used on this order → reset it to ₹0 */
    try{ order.items.forEach(it => { try{ ShareDisc.clear(it.id); }catch(e0){} }); }catch(e0){}
    renderOrderComplete(order, false);
    try{ window.scrollTo({ top: 0, behavior: 'smooth' }); }catch(e){ try{ window.scrollTo(0, 0); }catch(e2){} }
  }catch(err){ console.warn(err); try{ renderOrderComplete({ id: genOrderId(), date: new Date().toISOString(), items: [], customer: co.data, payment, totals: coTotals(), status:'placed' }, false); }catch(e){} }
}
function doWaOrder(){
  try{
    const d = co.data;
    if (!coValid()) return;
    /* ✅ V36 BUGFIX: idempotency — a double-tap must never create two orders */
    if (__placingOrder){ return; }
    __placingOrder = true;
    setTimeout(() => { __placingOrder = false; }, 4000);   /* safety reset */
    const t = coTotals();
    const myReseller = currentReseller();
    const order = {
      id: co.pendingId || genOrderId(), date: new Date().toISOString(),
      items: coItems().map(safeItem),
      customer: { name: d.name.trim(), phone: d.phone.trim(), address: d.address.trim(), pincode: d.pincode.trim(), city: (d.city || '').trim(), district: (d.district || '').trim(), state: (d.state || '').trim() },
      /* 🚚 V77 — courier at TOP level of the order (not inside customer) so the
         admin order list and the pay page can read it without touching the address
         object. courierName is denormalised on purpose: it keeps old orders readable
         if the COURIERS table is ever renamed. */
      courier: (d.courier || '').trim(), courierName: (typeof chosenCourier === 'function' ? chosenCourier().name : ''), trackingNo: '',
      payment: 'cod', totals: t, status: 'pending',   /* 🔔 V55: shop must confirm COD */
      attr: getAttribution(),                     /* ✅ V37: which ad brought her */
      bookingPaid: t.shipping || 0,               /* 🚚 V48 courier charge paid now */
      reseller: myReseller ? { code: myReseller.code, name: myReseller.name, phone: myReseller.phone } : null,
      margin: 0,
      device: deviceId(),
    };
    try{ if (co.payToken && !order.payToken) order.payToken = co.payToken; }catch(eT){}
    payTokenFor(order);                       /* 🔑 V73 */
    order.margin = myReseller ? resellerMarginFor(order) : 0;   /* 💰 5% of grand */
    const couponUsed = d.coupon || '';
    Store.orders.unshift(order); Store.saveOrders();
    recordResellerOrder(order);               /* credit reseller margin */
    try{ Stats.refreshOrders(); renderStatsText(); }catch(e){}   /* bump order counter */
    if (FS.enabled()) FS.saveOrder(order).then(ok => { if (ok) markOrderSynced(order.id); }).catch(() => {});
    Store.profile = { name: order.customer.name, phone: order.customer.phone, address: order.customer.address, pincode: order.customer.pincode };
    try{ autoRegisterReseller(order.customer.name, order.customer.phone); }catch(e){}   /* 🤝 auto-reseller */
    Store.saveProfile();
    /* 🔑 AUTO-ACCOUNT: mobile = username, pincode = password */
    try{ Auth.autoCreate(order.customer.phone, order.customer.pincode); }catch(e2){}
    consumeStock(order.items);
    if (!co.buyOnly){ Store.cart = []; Store.saveCart(); syncCartReservation(); }
    co.buyOnly = null;   /* buy-now order done → back to normal cart mode */
    co = { step: 1, data: { name: order.customer.name, phone: order.customer.phone, address: order.customer.address, pincode: order.customer.pincode, city: order.customer.city || '', district: order.customer.district || '', state: order.customer.state || '', payment:'upi', courier: order.courier || '' } };   /* 🚚 V77 */
    saveCoDraft();
    /* ✅ V37 HONEST TRACKING: a WhatsApp order is a LEAD, not a purchase —
       staff still has to confirm it. Firing Purchase here made Meta optimise
       for the wrong people and inflated ROAS. */
    order.leadTracked = true;
    fbqSafe('Lead', { value: t.grand, currency: 'INR', content_name: 'WhatsApp COD order', content_ids: order.items.map(i => String(i.id)) });
    try{ gtag && gtag('event', 'whatsapp_order_submitted', { value: t.grand, currency: 'INR' }); }catch(e3){}
    const adSrc = attributionLabel();
    const msg = 'Hi! I want to confirm my COD order:\n\n🪡 Order ID: ' + order.id + (adSrc ? '\n📣 Ad: ' + adSrc : '') +
      '\n👤 Name: ' + order.customer.name + '\n📱 Phone: ' + order.customer.phone +
      '\n🏠 Address: ' + order.customer.address + ', ' + order.customer.pincode + '\n\nItems:\n' +
      order.items.map(i => '• ' + i.name + ' ×' + i.qty + ' — ' + money(i.price * i.qty)).join('\n') +
      '\n\n🚚 COD — courier charge ₹' + (t.shipping || 0) + ' only, I will pay it now to book.\nSaree amount ' + money(Math.max(0, t.grand - (t.shipping || 0))) + ' (FULL) — cash at delivery.\n\nTotal: ' + money(t.grand) + '\nETA: ' + t.eta + '\nPlease confirm my order. Thank you!';
    try{ window.open(waLink(msg), '_blank', 'noopener'); }catch(e){}
    if (couponUsed) useCoupon(couponUsed);   /* count coupon usage (before co reset) */
    /* 🚫 V82 (owner: "loyalty point only add after dispatch") — points are
       earned by earnOnDispatch() when the parcel ships, not at placement. */
    /* ✅ V42: the share discount was used → reset it to ₹0 */
    try{ order.items.forEach(it => { try{ ShareDisc.clear(it.id); }catch(e0){} }); }catch(e0){}
    renderOrderComplete(order, true);
    try{ window.scrollTo({ top: 0, behavior: 'smooth' }); }catch(e){ try{ window.scrollTo(0, 0); }catch(e2){} }
  }catch(err){ console.warn(err); try{ renderOrderComplete({ id: genOrderId(), date: new Date().toISOString(), items: [], customer: co.data, payment:'cod', totals: coTotals(), status:'placed' }, true); }catch(e){} }
}
/* ⬅️ V78 (owner: "payment success aanathum back button click panna home page
   than open aganum, checkout page poda kudathu") — once a success screen is up,
   Back must leave the checkout flow entirely. We push one extra history entry
   and intercept the pop that tries to return into it: the browser lands on
   home instead of a half-filled checkout form that could be submitted twice. */
/* ⬅️ V80 (owner: "after payment success page click back to go orders.html") —
   Back from the success window / pay success now lands on HER ORDERS, never on
   checkout and no longer on home either. Same one-pushState + popstate trick. */
function skGuardBackToOrders(){
  try{
    if (window.__skBackGuard) return;
    window.__skBackGuard = 1;
    history.pushState({ skDone: 1 }, '', location.href);
    window.addEventListener('popstate', function(){
      try{ location.replace(location.protocol + '//' + location.host + '/orders.html'); }catch(e){}
    });
  }catch(e){}
}
function renderOrderComplete(o, viaWa){
  /* 🎉 V26 — order success = SMALL MODERN WINDOW (user request) instead of
     the old long success page. Behind it: a short thank-you screen. */
  const app = document.getElementById('app'); if (!app) return;
  skGuardBackToOrders();   /* ⬅️ V80 — Back from here goes to her Orders, not checkout */
  const t = o.totals || { itemsTotal: 0, shipping: 0, codFee: 0, discount: 0, grand: 0, eta: '' };
  const isUpi = (o.payment || '') === 'upi' || String(o.payment || '').indexOf('upi') === 0;
  const booking = isUpi ? t.grand : (t.shipping || 0);          /* 🚚 V48 COD = courier charge */
  const paidNow = isUpi ? t.grand : booking;                    /* truthful: paid at this moment */
  const later = isUpi ? 0 : Math.max(0, t.grand - booking);     /* COD balance — cash at delivery */
  try{ const old = document.querySelector('.os-ov'); if (old) old.remove(); }catch(e){}
  app.innerHTML = '<div class="wrap page"><div class="empty" style="padding:34px 14px">' +
    '<div class="e-ic">🙏</div><b>Thank you, ' + esc(String((o.customer || {}).name || 'friend').split(' ')[0] || 'friend') + '!</b>' +
    '<span class="muted small" style="max-width:42ch">Order <b>#' + esc(o.id) + '</b> is placed. SK Sarees will confirm on WhatsApp shortly.</span></div></div>';
  const ov = document.createElement('div');
  ov.className = 'os-ov';
  ov.innerHTML =
    '<div class="os-card" role="dialog" aria-label="Order placed successfully">' +
      '<button type="button" class="os-x" aria-label="Close">✕</button>' +
      '<div class="os-tick"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>' +
      '<b class="os-t">' + (viaWa ? '🎉 ' + loc('WhatsApp-ல் ஆர்டர் அனுப்பப்பட்டது!', 'WhatsApp లో ఆర్డర్ పంపబడింది!', 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಕಳುಹಿಸಲಾಗಿದೆ!', 'Order Sent on WhatsApp!', 'WhatsApp-ൽ ഓർഡർ അയച്ചു!') : '🎉 ' + loc('ஆர்டர் வெற்றிகரமாக பதிவு செய்யப்பட்டது!', 'ఆర్డర్ విజయవంతంగా నమోదైంది!', 'ಆರ್ಡರ್ ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಾಗಿದೆ!', 'Order Placed Successfully!', 'ഓർഡർ വിജയകരമായി രേഖപ്പെടുത്തി!')) + '</b>' +
      '<span class="os-oid">Order #' + esc(o.id) + '</span>' +
      '<div class="os-rows">' +
        '<span>' + loc('இப்போது செலுத்தியது', 'ఇప్పుడు చెల్లించినది', 'ಈಗ ಪಾವತಿಸಿದ್ದು', 'Paid now', 'ഇപ്പോൾ അടച്ചത്') + '</span><b>' + money(paidNow) + '</b>' +
        (later > 0 ? '<span>' + loc('டெலிவரியின் போது பணம்', 'డెలివరీ సమయంలో నగదు', 'ಡೆಲಿವರಿ ಸಮಯದಲ್ಲಿ ನಗದು', 'Cash at delivery', 'ഡെലിവറി സമയത്ത് പണം') + '</span><b>' + money(later) + '</b>' : '') +
        '<span>' + loc('பணம் செலுத்தும் முறை', 'చెల్లింపు విధానం', 'ಪಾವತಿ ವಿಧಾನ', 'Payment', 'പേയ്മെന്റ്') + '</span><b>' + (isUpi ? 'UPI' : 'COD') + '</b>' +
        '<span>' + loc('டெலிவரி', 'డెలివరీ', 'ಡೆಲಿವರಿ', 'Delivery', 'ഡെലിവറി') + '</span><b>' + esc(t.eta || loc('வேகமான டெலிவரி', 'వేగవంతమైన డెలివరీ', 'ವೇಗದ ಡೆಲಿವರಿ', 'Fast delivery', 'വേഗമേറിയ ഡെലിവറി')) + '</b>' +
      '</div>' +
      (isUpi
        ? '<p class="os-note">⏳ Payment verification pending — we confirm on WhatsApp once received.</p>'
        : '<p class="os-note">🚚 Courier charge ₹' + booking + ' paid • saree amount ' + money(later) + ' — FULL cash at delivery.</p>') +
      '<div class="os-next"><b>' + loc('அடுத்து என்ன?', 'తర్వాత ఏమి?', 'ಮುಂದೆ ಏನು?', 'What next?', 'അടുത്തത് എന്ത്?') + '</b>' +
        '<span>1️⃣ ' + loc('ஆர்டர் பெறப்பட்டது', 'ఆర్డర్ అందింది', 'ಆರ್ಡರ್ ಸ್ವೀಕರಿಸಲಾಗಿದೆ', 'Order received', 'ഓർഡർ ലഭിച്ചു') + '</span>' +
        '<span>2️⃣ ' + loc('WhatsApp-ல் உறுதி', 'WhatsApp లో నిర్ధారణ', 'WhatsApp ನಲ್ಲಿ ದೃಢೀಕರಣ', 'WhatsApp confirmation', 'WhatsApp സ്ഥിരീകരണം') + '</span>' +
        '<span>3️⃣ ' + loc('24 மணி நேரத்தில் அனுப்புதல்', '24 గంటల్లో డిస్పాచ్', '24 ಗಂಟೆಗಳಲ್ಲಿ ಡಿಸ್ಪಾಚ್', 'Dispatch within 24 hrs', '24 മണിക്കൂറിനുള്ളിൽ ഡിസ്പാച്ച്') + '</span>' +
      '</div>' +
      '<div class="os-btns">' +
        '<a class="os-b1" href="orders.html?id=' + encodeURIComponent(o.id) + '&data=' + encodeURIComponent(JSON.stringify(o)) + '">📦 ' + loc('ஆர்டரை கண்காணி', 'ఆర్డర్ ట్రాక్ చేయండి', 'ಆರ್ಡರ್ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ', 'Track Order', 'ഓർഡർ ട്രാക്ക് ചെയ്യൂ') + '</a>' +
        '<a class="os-b2" href="shop.html">🛍️ ' + loc('தொடர்ந்து ஷாப்பிங் செய்யுங்கள்', 'షాపింగ్ కొనసాగించండి', 'ಶಾಪಿಂಗ್ ಮುಂದುವರಿಸಿ', 'Continue Shopping', 'ഷോപ്പിംഗ് തുടരൂ') + '</a>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);
  try{
    ov.querySelector('.os-x').addEventListener('click', () => { try{ ov.remove(); }catch(e){} });
    ov.addEventListener('click', e2 => { if (e2.target === ov){ try{ ov.remove(); }catch(e){} } });
  }catch(e){}
}

/* 💰 RESELLER COMMISSION CARD (profile page) — shows this visitor's reseller
   code, orders brought, pending margin (to be paid) and total paid so far. */
/* 🔗 GET YOUR PERSONAL SHARE LINK — profile card: if the visitor already has a
   code (from auto-registration or share-earn) show the link + copy/share;
   otherwise let them generate one right here with name + mobile. */
function myShareLinkCard(){
  try{
    const code = myResellerCode();
    if (code){
      const link = location.origin + '/shop.html?ref=' + encodeURIComponent(code);
      return '<div class="form-card"><h3>🔗 Get Your Personal Share Link</h3>' +
        '<p class="small muted" style="margin-bottom:8px">Your code: <b>' + esc(code) + '</b> — every order via this link earns you <b>' + (CONFIG.resellerMarginPct || 5) + '%</b> (UPI orders, confirmed on shipment).</p>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap"><input id="mslLink" readonly value="' + esc(link) + '" style="flex:1;min-width:180px;border:1.5px solid var(--line);border-radius:10px;padding:10px 12px;font-size:.78rem;background:var(--bg);outline:none"><button type="button" class="btn btn-maroon btn-sm" id="mslCopy" style="width:auto;min-width:110px">📋 Copy</button>' +
        '<a class="btn btn-wa btn-sm" id="mslWa" style="width:auto;min-width:110px" href="https://wa.me/?text=' + encodeURIComponent('🪡 Hi! Shop sarees on SK Sarees — use my link & get 5% off!\n👉 ' + link) + '" target="_blank" rel="noopener">💬 Share</a>' +
        '<a class="btn btn-gold btn-sm" href="share-earn.html" style="width:auto;min-width:110px">🎁 More ways</a></div></div>';
    }
    /* no code yet → generate option */
    return '<div class="form-card"><h3>🔗 Get Your Personal Share Link</h3>' +
      '<p class="small muted" style="margin-bottom:8px">Enter your name &amp; mobile — we create your personal code. Share it in family/WhatsApp groups: every UPI order via your link earns you <b>' + (CONFIG.resellerMarginPct || 5) + '%</b> (confirmed when the order ships, min payout ₹' + (CONFIG.resellerMinPayout || 100) + ').</p>' +
      '<div style="display:grid;gap:8px;grid-template-columns:1fr 1fr">' +
        '<div class="field" style="margin:0"><label>Your Name</label><input id="mslName" value="' + esc((Store.profile || {}).name || '') + '"></div>' +
        '<div class="field" style="margin:0"><label>WhatsApp / Mobile</label><input id="mslPhone" value="' + esc((Store.profile || {}).phone || '') + '" inputmode="numeric" maxlength="10"></div>' +
      '</div>' +
      '<button type="button" class="btn btn-maroon" id="mslGen" style="margin-top:10px">🔗 Generate My Share Link</button>' +
      '<p class="small muted" id="mslNote" style="margin-top:8px"></p></div>';
  }catch(e){ return ''; }
}
function resellerProfileCard(){
  try{
    const code = myResellerCode();
    if (!code) return '';
    const r = allResellers().find(x => x && x.code === code);
    if (!r) return '';
    const pending = (r.pendingMargin || 0);       /* earned but not yet shipped */
    const confirmed = (r.margin || 0);             /* confirmed on shipment — payable */
    const paid = r.paidTotal || 0;
    const minPayout = CONFIG.resellerMinPayout || 100;
    const canPay = confirmed >= minPayout;
    /* 📦 this reseller's orders (local orders tagged with their code) */
    const myOrders = Store.orders.filter(o => o.reseller && o.reseller.code === code);
    const orderRows = myOrders.length
      ? myOrders.slice(0, 10).map(o => '<div style="display:flex;justify-content:space-between;font-size:.75rem;padding:5px 0;border-bottom:1px dashed var(--line)"><span>#' + esc(o.id) + ' • ' + fmtDT(o.date) + '</span><b style="color:var(--green)">+' + money(o.margin || 0) + '</b></div>').join('')
      : '<p class="small muted">No referral orders on this device yet (orders placed by friends via your link appear here + are credited on your code).</p>';
    /* 💸 commission received history */
    let pays = [];
    try{ pays = JSON.parse(localStorage.getItem('sk_reseller_payments') || '[]').filter(x => x.code === code); }catch(e){}
    const payRows = pays.length
      ? pays.slice().reverse().slice(0, 8).map(x => '<div style="display:flex;justify-content:space-between;font-size:.75rem;padding:5px 0;border-bottom:1px dashed var(--line)"><span>💸 ' + fmtDT(x.date) + '</span><b style="color:var(--green)">' + money(x.amount) + '</b></div>').join('')
      : '<p class="small muted">No commission received yet.</p>';
    return '<div class="form-card"><h3>💰 My Commission</h3>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px">' +
        '<div style="background:var(--gold-soft);border:1.5px dashed var(--gold);border-radius:12px;padding:10px;text-align:center"><span class="muted small" style="display:block">Pending (till shipped)</span><b style="font-size:1.2rem;color:var(--maroon)">' + money(pending) + '</b></div>' +
        '<div style="background:var(--bg);border:1.5px solid var(--line);border-radius:12px;padding:10px;text-align:center"><span class="muted small" style="display:block">Confirmed</span><b style="font-size:1.2rem;color:var(--green)">' + money(confirmed) + '</b></div>' +
        '<div style="background:var(--bg);border:1.5px solid var(--line);border-radius:12px;padding:10px;text-align:center"><span class="muted small" style="display:block">Paid</span><b style="font-size:1.2rem;color:var(--green)">' + money(paid) + '</b></div>' +
      '</div>' +
      '<p class="small muted" style="margin-top:8px">Code: <b>' + esc(r.code) + '</b> • Orders: <b>' + (r.orders || 0) + '</b> • ' + (CONFIG.resellerMarginPct || 5) + '% per UPI order, confirmed when the order <b>ships</b>.</p>' +
      '<p class="small" style="border:1px dashed var(--gold);border-radius:10px;padding:9px;background:var(--gold-soft);margin-top:8px">💵 Payout via <b>GPay</b> when confirmed reaches <b>₹' + minPayout + '</b>' + (canPay ? ' — you can request now! 🎉' : ' (' + money(Math.max(0, minPayout - confirmed)) + ' more needed).') + '</p>' +
      '<h4 style="font-size:.85rem;margin:10px 0 4px">📦 My Referral Orders</h4>' + orderRows +
      '<h4 style="font-size:.85rem;margin:10px 0 4px">💸 Commission Received</h4>' + payRows +
      '<h4 style="font-size:.85rem;margin:10px 0 4px">💳 My UPI for receiving margin</h4>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><input id="rcUpi" value="' + esc(r.upi || '') + '" placeholder="e.g. 9876500000@ybl (edit to receive commission)" style="flex:1;min-width:180px;border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font-size:.78rem;outline:none"><button type="button" class="btn btn-maroon btn-sm" id="rcUpiSave" style="width:auto;min-width:90px">💾 Save</button></div>' +
      '<a class="btn btn-wa btn-sm" style="width:auto;margin-top:8px" href="' + waLink('Hi! I am a SK Sarees reseller (' + r.code + '). My confirmed commission is ' + money(confirmed) + ' — please pay to my UPI ' + (resellerUpiId(r)) + '. 🙏') + '" target="_blank" rel="noopener">💬 Ask for Commission on WhatsApp</a></div>';
  }catch(e){ return ''; }
}

/* ============================ REPEAT-SALES HELPERS ============================ */
/* 🔁 Order Again — re-adds a past order's items to the cart in one tap */
function orderAgain(o){
  try{
    if (!o || !o.items || !o.items.length){ toast('⚠️ No items to reorder'); return; }
    let added = 0;
    o.items.forEach(i => {
      const p = byId(i.id);
      if (p && p.stock > 0){ addToCart(i.id, Math.min(i.qty || 1, Math.max(1, +p.stock || 1))); added++; }
    });
    toast(added ? '🛒 ' + added + ' item(s) added — checkout to order again!' : '😞 Items out of stock now');
    if (added) setTimeout(() => { location.href = 'cart.html'; }, 900);
  }catch(e){}
}
/* ⭐ Loyalty points — earn 1 point per ₹50 spent (redeemable ₹1 = 1 point at checkout) */
function earnPoints(order){
  try{
    const pts = Math.floor(((order.totals || {}).grand || 0) / 50);
    if (pts <= 0) return;
    const cur = +localStorage.getItem('sk_points') || 0;
    localStorage.setItem('sk_points', String(cur + pts));
    localStorage.setItem('sk_points_earned', String((+localStorage.getItem('sk_points_earned') || 0) + pts));
  }catch(e){}
}
/* ⭐ V82 — points land ONLY once the order is dispatched (shipped / out for
   delivery / delivered), once per order id, on the customer's own device. */
function earnOnDispatch(o){
  try{
    if (!o || !o.id) return;
    const st = String(o.status || '');
    if (st !== 'shipped' && st !== 'out_for_delivery' && st !== 'delivered') return;
    const flag = 'sk_pts_' + o.id;
    if (localStorage.getItem(flag)) return;
    const pts = Math.floor((((o.totals || {}).grand) || 0) / 50);
    if (pts <= 0){ localStorage.setItem(flag, '1'); return; }
    localStorage.setItem(flag, '1');
    earnPoints(o);
    try{ toast('⭐ +' + pts + ' loyalty points — order dispatched!'); }catch(e){}
  }catch(e){}
}
function pointsBalance(){ try{ return +localStorage.getItem('sk_points') || 0; }catch(e){ return 0; } }
function pointsRedeemable(){ return pointsBalance(); } /* ₹1 per point */

/* ============================ ORDERS ============================ */
let orderFilter = 'all';
let ordersPage = 1;              /* pagination: 10 orders at a time */
const ORDERS_PAGE_SIZE = 10;
let msOrdSearch = '';             /* 🔎 My Orders search box (customer side) */
let openDetailId = null;         /* which order detail is open (fast toggle) */
/* ══════════════════════════════════════════════════════════════════════════
   V55 — MY ORDERS + ORDER DETAILS (marketplace layout)
   · list: search · filters · row = photo + status + delivery line + qty + ›
   · detail: product card · status · 4-step tracking with real dates ·
             delivery address · pay block for a pending UPI order
   Every line comes from the order itself: dates are only shown when the event
   really happened (no invented dates).
   ══════════════════════════════════════════════════════════════════════════ */
function msODate(iso){
  try{
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }catch(e){ return ''; }
}
function msODateLong(iso){
  try{
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }catch(e){ return ''; }
}
/* 💳 V65 (audit P0) — ONE meaning per payment field:
     paidClaimed   = the CUSTOMER tapped "I have paid" — a CLAIM, not verified
     paidConfirmed = the OWNER saw the UPI credit and verified it in the admin
   Before this fix the customer's own tap wrote paidConfirmed = true, so the
   admin panel showed "✅ Marked Paid" and HID the ✅ Payment Received /
   ❌ Not Received buttons for money nobody had actually checked. That broke the
   owner's rule "never mark an order paid without verification". The customer's
   own screens keep working through this helper. */
function payIsClaimedByCustomer(o){
  try{
    return !!(o && (o.paidConfirmed === true || o.paidClaimed === true || o.paymentClaimed === true));
  }catch(e){ return false; }
}
/* status → the words the customer sees */
function msOStatus(o){
  const st = String((o && o.status) || 'pending');
  const paid = payIsClaimedByCustomer(o);
  const isCod = (o && o.payment) === 'cod';
  /* ❌ V78 (owner: "payment failed admin kudutha customer-ku kamikanum") — the
     owner's verdict overrides everything else she would otherwise see. */
  if (o && o.payment === 'upi' && o.paymentRejected && !o.paidConfirmed)
    return { key: 'payfail', tone: 'bad', title: loc('பணம் தோல்வி — மீண்டும் முயற்சிக்கவும்', 'చెల్లింపు విఫలం — మళ్లీ ప్రయత్నించండి', 'ಪಾವತಿ ವಿಫಲ — ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'Payment failed — please try again', 'പേയ്മെന്റ് പരാജയം — വീണ്ടും ശ്രമിക്കൂ') };
  /* 🗑️ V79 (owner: "admin delete order customer show order deleted") */
  if (o && o.deletedByShop) return { key: 'deleted', tone: 'bad', title: loc('கடையால் நீக்கப்பட்டது', 'షాప్ తీసివేసింది', 'ಅಂಗಡಿ ತೆಗೆದುಹಾಕಿದೆ', 'Order deleted by the shop', 'കട ഇല്ലാതാക്കി') };
  if (st === 'cancelled') return { key: 'cancelled', title: loc('ஆர்டர் ரத்து', 'ఆర్డర్ రద్దు', 'ಆರ್ಡರ್ ರದ್ದು', 'Order Cancelled', 'ഓർഡർ റദ്ദാക്കി'), sub: loc('டெலிவரி நடக்கல', 'డెలివరీ జరగలేదు', 'ಡೆಲಿವರಿ ನಡೆಯಲಿಲ್ಲ', 'Delivery was unsuccessful', 'ഡെലിവറി നടന്നില്ല'), tone: 'bad' };
  if (st === 'delivered') return { key: 'delivered', title: loc('டெலிவரி ஆனது', 'డెలివరీ అయింది', 'ಡೆಲಿವರಿ ಆಯಿತು', 'Delivered', 'ഡെലിവറി കഴിഞ്ഞു'), sub: '', tone: 'good' };
  /* 📦 V79 (owner: packed status too) */
  if (st === 'packed') return { key: 'packed', title: loc('பேக் செய்யப்பட்டது — அனுப்ப தயார்', 'ప్యాక్ అయింది — పంపడానికి సిద్ధం', 'ಪ್ಯಾಕ್ ಆಗಿದೆ — ಕಳುಹಿಸಲು ಸಿದ್ಧ', 'Packed — ready to dispatch', 'പാക്ക് ചെയ്തു — അയയ്ക്കാൻ തയ്യാർ'), sub: '', tone: 'go' };
  if (st === 'shipped') return { key: 'shipped', title: loc('வழியில இருக்கு', 'దారిలో ఉంది', 'ದಾರಿಯಲ್ಲಿದೆ', 'On the way', 'വഴിയിലുണ്ട്'), sub: '', tone: 'go' };
  /* 🛵 V81 (owner: every status the admin can set must show on her page) */
  if (st === 'out_for_delivery') return { key: 'out_for_delivery', title: loc('டெலிவரிக்கு வந்துட்டது — இன்றே கிடைக்கும்', 'డెలివరీకి బయలుదేరింది — ఈరోజే వస్తుంది', 'ಡೆಲಿವರಿಗೆ ಹೊರಟಿದೆ — ಇಂದೇ ಬರುತ್ತದೆ', 'Out for delivery — arriving today', 'ഡെലിവറിക്ക് ഇറങ്ങി — ഇന്ന് ലഭിക്കും'), sub: '', tone: 'go' };
  if (st === 'processing') return { key: 'processing', title: loc('ஆர்டர் தயாராகிறது', 'ఆర్డర్ సిద్ధమవుతోంది', 'ಆರ್ಡರ್ ಸಿದ್ಧವಾಗುತ್ತಿದೆ', 'Processing — being prepared', 'ഓർഡർ തയ്യാറാകുന്നു'), sub: loc('சேலையை பேக் செய்ய தயார் செய்கிறோம்', 'చీరను ప్యాక్ చేయడానికి సిద్ధం చేస్తున్నాము', 'ಸೀರೆಯನ್ನು ಪ್ಯಾಕ್ ಮಾಡಲು ಸಿದ್ಧಪಡಿಸುತ್ತಿದ್ದೇವೆ', 'we are preparing your saree', 'സാരി പായ്ക്ക് ചെയ്യാൻ തയ്യാറാക്കുന്നു'), tone: 'go' };
  if (st === 'returned') return { key: 'returned', title: loc('திருப்பி அனுப்பப்பட்டது', 'తిరిగి పంపబడింది', 'ಹಿಂದಿರುಗಿಸಲಾಗಿದೆ', 'Returned', 'തിരികെ അയച്ചു'), sub: loc('மாற்று விதிமுறை படி return பதிவாகியுள்ளது', 'రీప్లేస్ పాలసీ ప్రకారం రిటర్న్ నమోదైంది', 'ಬದಲಿ ನೀತಿಯಂತೆ ರಿಟರ್ನ್ ದಾಖಲಾಗಿದೆ', 'return recorded under the replacement policy', 'ബദൽ പോളിസി പ്രകാരം റിറ്റൺ രേഖപ്പെടുത്തി'), tone: 'bad' };
  if (st === 'confirmed') return { key: 'confirmed', title: loc('ஆர்டர் உறுதி', 'ఆర్డర్ నిర్ధారణ', 'ಆರ್ಡರ್ ದೃಢೀಕರಣ', 'Order Confirmed', 'ഓർഡർ സ്ഥിരീകരിച്ചു'), sub: '', tone: 'go' };
  /* pending */
  if (isCod) return { key: 'pending', title: loc('கடை உறுதி செய்யணும்', 'షాప్ నిర్ధారించాలి', 'ಅಂಗಡಿ ದೃಢೀಕರಿಸಬೇಕು', 'Waiting for shop confirmation', 'കട സ്ഥിരീകരിക്കണം'), sub: loc('கூரியர் சார்ஜ் செலுத்தி ஆர்டர் பதிவாகியுள்ளது', 'కొరియర్ ఛార్జ్ చెల్లించి ఆర్డర్ నమోదైంది', 'ಕೊರಿಯರ್ ಶುಲ್ಕ ಪಾವತಿಸಿ ಆರ್ಡರ್ ದಾಖಲಾಗಿದೆ', 'courier charge paid — we will confirm shortly', 'കൊറിയർ ചാർജ് അടച്ചു — ഉടൻ സ്ഥിരീകരിക്കും'), tone: 'wait' };
  if (!paid) return { key: 'paywait', title: loc('பணம் காத்திருக்கு', 'చెల్లింపు పెండింగ్', 'ಪಾವತಿ ಬಾಕಿ', 'Payment Pending', 'പേയ്മെന്റ് ബാക്കി'), sub: loc('UPI பணம் செலுத்தி "I\'ve Paid" அழுத்துங்கள்', 'UPI చెల్లించి "I\'ve Paid" నొక్కండి', 'UPI ಪಾವತಿಸಿ "I\'ve Paid" ಒತ್ತಿ', 'pay by UPI and tap “I\'ve Paid”', 'UPI അടച്ച് "I\'ve Paid" അമർത്തൂ'), tone: 'wait' };
  return { key: 'pending', title: loc('உறுதி செய்யப்படுகிறது', 'నిర్ధారిస్తున్నాము', 'ದೃಢೀಕರಿಸುತ್ತಿದ್ದೇವೆ', 'Waiting for confirmation', 'സ്ഥിരീകരിക്കുന്നു'), sub: loc('நாங்க WhatsApp-ல் சொல்லுவோம்', 'మేము WhatsApp లో తెలియజేస్తాము', 'ನಾವು WhatsApp ನಲ್ಲಿ ತಿಳಿಸುತ್ತೇವೆ', 'we will confirm on WhatsApp', 'ഞങ്ങൾ WhatsApp-ൽ അറിയിക്കും'), tone: 'wait' };
}
function msOHero(o){
  const it = (o.items || [])[0] || {};
  const p = byId(it.id) || {};
  return p.img || it.img || img('printed-cotton.jpg');
}
function msOQty(o){ try{ return (o.items || []).reduce((s, i) => s + (+i.qty || 1), 0); }catch(e){ return 1; } }
function msOAmount(o){
  try{ return ((o.totals || {}).grand) || (o.items || []).reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0); }catch(e){ return 0; }
}
/* one row in the list */
function msOrderRow(o){
  const s = msOStatus(o);
  /* 🗑️ V79 — a shop-deleted order stays visible as an honest tombstone card */
  if (o && o.deletedByShop){
    return '<article class="msord del">' +
      '<div class="msord-img"><img src="' + esc(msOHero(o)) + '" alt="" loading="lazy" onerror="imgSafe(this)"></div>' +
      '<div class="msord-b">' +
        '<b class="msord-st bad">🗑️ ' + esc(s.title) + '</b>' +
        '<span class="msord-sub" style="font-weight:800">#' + esc(o.id) + '</span>' +
        '<span class="msord-sub">' + loc('கேள்விகள் இருந்தால் இந்த order id-உடன் WhatsApp-ல கேளுங்க.', 'ప్రశ్నలకు ఈ ఆర్డర్ id తో WhatsApp లో అడగండి.', 'ಪ್ರಶ್ನೆಗಳಿಗೆ ಈ ಆರ್ಡರ್ id ಜೊತೆ WhatsApp ನಲ್ಲಿ ಕೇಳಿ.', 'Questions? Message us this order id on WhatsApp.', 'ചോദ്യങ്ങൾക്ക് ഈ ഓർഡർ id ഉമായി WhatsApp-ൽ ചോദിക്കൂ.') + '</span>' +
      '</div>' +
    '</article>';
  }
  const when = o.deliveredAt ? msODateLong(o.deliveredAt)
    : (o.deliverBy ? msODateLong(o.deliverBy)
      : (o.status === 'shipped' || o.status === 'confirmed' ? msODateLong(o.deliverBy || o.date) : ''));
  const sub = s.sub || (s.key === 'delivered'
    ? loc('டெலிவரி ஆனது', 'డెలివరీ అయింది', 'ಡೆಲಿವರಿ ಆಯಿತು', 'Delivered', 'ഡെലിവറി കഴിഞ്ഞു') + (when ? ' · ' + when : '')
    : (when ? loc('டெலிவரி', 'డెలివరీ', 'ಡೆಲಿವರಿ', 'Delivery by', 'ഡെലിവറി') + ' ' + when : ''));
  return '<article class="msord" data-odetail="' + esc(o.id) + '">' +
    '<div class="msord-img"><img src="' + esc(msOHero(o)) + '" alt="" loading="lazy" onerror="imgSafe(this)"></div>' +
    '<div class="msord-b">' +
      '<b class="msord-st ' + s.tone + '">' + esc(s.title) + '</b>' +
      (sub ? '<span class="msord-sub">' + esc(sub) + '</span>' : '') +
      /* 🧾 V65 — the Order ID was only visible inside the detail view, so a
         customer could not copy it for WhatsApp support or the Track-by-ID box. */
      '<span class="msord-sub" style="font-weight:800;letter-spacing:.2px">#' + esc(o.id) + '</span>' +
      /* 🚚 V79 (owner: "customer tracking enable pannu with link") — the AWB
         and the carrier's own tracking page, right on the list row. */
      (o.trackingNo ? '<span class="msord-track">🚚 ' + esc(o.courierName || (((typeof courierById === 'function') ? (courierById(o.courier || '') || {}).name : '') || 'Courier')) + ' · ' + esc(o.trackingNo) +
        (((typeof courierTrackUrl === 'function') && courierTrackUrl(o.courier || '', o.trackingNo)) ? ' <a href="' + esc(courierTrackUrl(o.courier || '', o.trackingNo)) + '" target="_blank" rel="noopener">' + loc('Track செய்யுங்கள்', 'ట్రాక్ చేయండి', 'ಟ್ರ್ಯಾಕ್ ಮಾಡಿ', 'Track parcel', 'ട്രാക്ക് ചെയ്യൂ') + ' ↗</a>' : '') + '</span>' : '') +
      '<span class="msord-meta">' + loc('சைஸ்', 'సైజ్', 'ಸೈಜ್', 'Size', 'സൈസ്') + ': ' + loc('ஃப்ரீ', 'ఫ్రీ', 'ಫ್ರೀ', 'Free', 'ഫ്രീ') + ' · ' + loc('எண்', 'క్యూ', 'ಕ್ವಾ', 'Qty', 'എണ്ണം') + ': ' + msOQty(o) + '</span>' +
      /* ⭐ V69 — a delivered order asks for a real review, and once she has
         written one the button turns into a thank-you instead of nagging. */
      (s.key === 'delivered' ? (o.reviewedAt
        ? '<button type="button" class="msord-fb done" data-feedback="' + esc(o.id) + '">✅ ' + loc('நன்றி! உங்கள் கருத்து பதிவாகிவிட்டது', 'ధన్యవాదాలు! మీ రివ్యూ నమోదైంది', 'ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ರಿವ್ಯೂ ದಾಖಲಾಗಿದೆ', 'Thanks — your review is saved', 'നന്ദി! നിങ്ങളുടെ അവലോകനം ലഭിച്ചു') + '</button>'
        : '<button type="button" class="msord-fb" data-feedback="' + esc(o.id) + '">⭐ ' + loc('ரேட்டிங் கொடுங்க', 'రేటింగ్ ఇవ్వండి', 'ರೇಟಿಂಗ್ ನೀಡಿ', 'RATE YOUR SAREE', 'റേറ്റിംഗ് നൽകൂ') + '</button>') : '') +
    '</div>' +
    '<span class="msord-go">›</span>' +
  '</article>';
}
/* the 4-step tracking (real dates only) */
function msTrack(o){
  const st = String(o.status || 'pending');
  const orderD = msODate(o.date);
  const shipD = msODate(o.dispatchedAt);
  const delD = msODate(o.deliveredAt || o.deliverBy);
  const idx = st === 'delivered' ? 3 : (st === 'shipped' || st === 'out_for_delivery') ? 2 : ((st === 'confirmed' || st === 'packed' || st === 'processing') ? 1 : 0);
  const steps = [
    { ic: '✓', lb: loc('ஆர்டர்', 'ఆర్డర్', 'ಆರ್ಡರ್', 'Ordered', 'ഓർഡർ'), dt: orderD },
    { ic: '✓', lb: loc('அனுப்பியது', 'పంపినది', 'ಕಳುಹಿಸಿದ್ದು', 'Shipped', 'അയച്ചു'), dt: shipD },
    { ic: '🚚', lb: loc('வழியில்', 'దారిలో', 'ದಾರಿಯಲ್ಲಿ', 'Out for Delivery', 'വഴിയിൽ'), dt: ((st === 'delivered' || st === 'out_for_delivery') ? (msODate(o.outForDeliveryAt || o.ofdAt) || delD) : '') },
    { ic: '✓', lb: loc('டெலிவரி', 'డెలివరీ', 'ಡೆಲಿವರಿ', 'Delivery', 'ഡെലിവറി'), dt: delD }
  ];
  return '<div class="mstrack">' + steps.map((s, i) => {
    const cls = i < idx ? 'done' : i === idx ? 'now' : '';
    return '<div class="mst ' + cls + '">' +
      '<span class="mst-dot">' + (i <= idx ? s.ic : '') + '</span>' +
      (i < steps.length - 1 ? '<span class="mst-ln' + (i < idx ? ' fill' : '') + '"></span>' : '') +
      '<span class="mst-lb">' + s.lb + '</span>' +
      (s.dt ? '<span class="mst-dt">' + s.dt + '</span>' : '') +
    '</div>';
  }).join('') + '</div>';
}
/* the full ORDER DETAILS panel */
function msOrderDetail(o){
  if (!o) return '<div class="empty"><div class="e-ic">🔍</div><b>' + loc('ஆர்டர் கிடைக்கல', 'ఆర్డర్ దొరకలేదు', 'ಆರ್ಡರ್ ಸಿಗಲಿಲ್ಲ', 'Order not found', 'ഓർഡർ കണ്ടെത്തിയില്ല') + '</b></div>';
  const s = msOStatus(o);
  const t = o.totals || {};
  const it = (o.items || [])[0] || {};
  const p = byId(it.id) || {};
  const c = o.customer || {};
  const payWaiting = o.payment === 'upi' && !payIsClaimedByCustomer(o);
  const dBy = msODateLong(o.deliverBy || o.dispatchedAt || o.date);
  /* 🚚 V77 Phase D — once the owner saves an AWB, she sees it HERE: carrier,
     the number in full with a one-tap copy, and one honest link — the
     carrier's own tracking page (every Indian carrier CAPTCHA-gates deep
     links, so nothing smarter is promised). No AWB → no block at all. */
  const awbD = String(o.trackingNo || '').trim();
  const cD = (typeof courierById === 'function') ? courierById(o.courier || '') : null;
  const shipD = awbD
    ? '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0 0;padding:8px 10px;border:1px dashed var(--line,#ddd);border-radius:10px;font-size:12.5px">' +
        '<span>🚚 ' + esc(o.courierName || (cD && cD.name) || 'Courier') + ' · AWB <b style="letter-spacing:.4px">' + esc(awbD) + '</b></span>' +
        '<span style="display:flex;gap:8px;align-items:center">' +
          '<button type="button" class="py2-cp" data-copy="' + esc(awbD) + '" aria-label="Copy tracking number">⧉</button>' +
          ((typeof courierTrackUrl === 'function' && courierTrackUrl(o.courier || (cD && cD.id) || '', awbD))
            ? '<a href="' + esc(courierTrackUrl(o.courier || (cD && cD.id) || '', awbD)) + '" target="_blank" rel="noopener" style="color:var(--acc,#C1191F);font-weight:600;text-decoration:none">Track parcel ↗</a>' : '') +
        '</span></div>'
    : '';
  return '<div class="msdet">' +
    '<div class="msdet-top"><button type="button" class="msdet-back" data-close-detail aria-label="Back">‹</button>' +
      '<b>' + loc('ஆர்டர் விவரம்', 'ఆర్డర్ వివరాలు', 'ಆರ್ಡರ್ ವಿವರ', 'ORDER DETAILS', 'ഓർഡർ വിവരം') + '</b>' +
      '<a class="msdet-help" href="' + waLink('Hi SK Sarees! I need help with order ' + o.id) + '" target="_blank" rel="noopener">📞 ' + loc('உதவி', 'సహాయం', 'ಸಹಾಯ', 'HELP', 'സഹായം') + '</a></div>' +

    /* product card */
    '<div class="msdet-item">' +
      '<div class="msdet-img"><img src="' + esc(msOHero(o)) + '" alt="" onerror="imgSafe(this)" loading="lazy" decoding="async"></div>' +
      '<div class="msdet-ib">' +
        '<b>' + loc('ஆர்டர்', 'ఆర్డర్', 'ಆರ್ಡರ್', 'Order', 'ഓർഡർ') + ' #' + esc(o.id) + '</b>' +
        '<span>' + esc(String((p.name || it.name || 'Saree')).slice(0, 40)) + '</span>' +
        '<small>' + loc('ஃப்ரீ சைஸ்', 'ఫ్రీ సైజ్', 'ಫ್ರೀ ಸೈಜ್', 'Free Size', 'ഫ്രീ സൈസ്') + ' · ' + (o.payment === 'cod' ? loc('கேஷ்', 'క్యాష్', 'ನಗದು', 'Cash', 'ക്യാഷ്') : 'UPI') + ' ' + money(msOAmount(o)) + '</small>' +
        '<small class="msdet-ret">↩️ ' + loc('எந்த பிரச்சனையும் இருந்தா எளிதா மாற்றலாம்', 'ఏ సమస్య ఉన్నా సులభంగా మార్చుకోవచ్చు', 'ಏನೇ ಸಮಸ್ಯೆ ಇದ್ದರೂ ಸುಲಭವಾಗಿ ಬದಲಿಸಬಹುದು', 'All issue easy returns', 'എന്ത് പ്രശ്നവും എളുപ്പം മാറ്റാം') + '</small>' +
      '</div>' +
    '</div>' +

    /* status + tracking */
    '<div class="msdet-status">' +
      '<div class="msdet-srow"><span class="msdet-sic">' + (s.tone === 'bad' ? '✕' : s.tone === 'wait' ? '⏳' : '📦') + '</span>' +
        '<div><b>' + esc(s.title) + '</b>' + (dBy && s.key !== 'cancelled' ? '<small>' + loc('டெலிவரி', 'డెలివరీ', 'ಡೆಲಿವರಿ', 'Delivery by', 'ഡെലിവറി') + ' ' + esc(dBy) + '</small>' : '') + '</div></div>' +
      (s.key === 'cancelled' ? '' : msTrack(o)) +
      shipD +
    '</div>' +

    /* pay block for a pending UPI order */
    (payWaiting ? '<div class="msdet-pay">' + pendingPaymentHTML(o) + '</div>' : '') +

    /* order info rows */
    '<div class="msdet-rows">' +
      '<div class="msdet-row"><span>' + loc('ஆர்டர் தேதி', 'ఆర్డర్ తేదీ', 'ಆರ್ಡರ್ ದಿನಾಂಕ', 'Ordered on', 'ഓർഡർ തീയതി') + '</span><b>' + msODateLong(o.date) + '</b></div>' +
      '<div class="msdet-row"><span>' + loc('பொருட்கள்', 'వస్తువులు', 'ವಸ್ತುಗಳು', 'Items', 'ഇനങ്ങൾ') + '</span><b>' + (o.items || []).length + ' · ' + msOQty(o) + ' ' + loc('சேலை', 'చీర', 'ಸೀರೆ', 'saree', 'സാരി') + '</b></div>' +
      (t.discount > 0 ? '<div class="msdet-row"><span>🎫 Coupon</span><b>−' + money(t.discount) + '</b></div>' : '') +
      (t.online > 0 ? '<div class="msdet-row"><span>💳 ' + loc('ஆன்லைன் தள்ளுபடி', 'ఆన్‌లైన్ డిస్కౌంట్', 'ಆನ್‌ಲೈನ್ ರಿಯಾಯಿತಿ', 'Online discount', 'ഓൺലൈൻ ഡിസ്കൗണ്ട്') + '</span><b>−' + money(t.online) + '</b></div>' : '') +
      '<div class="msdet-row tot"><span>' + loc('மொத்தம்', 'మొత్తం', 'ಒಟ್ಟು', 'Order total', 'ആകെ') + '</span><b>' + money(msOAmount(o)) + '</b></div>' +
    '</div>' +

    /* note */
    '<div class="msdet-note">' + (s.key === 'shipped'
      ? loc('ஆர்டர் அனுப்பப்பட்டுவிட்டது — இனி ரத்து செய்ய முடியாது.', 'ఆర్డర్ పంపబడింది — ఇక రద్దు చేయలేరు.', 'ಆರ್ಡರ್ ಕಳುಹಿಸಲಾಗಿದೆ — ಇನ್ನು ರದ್ದು ಸಾಧ್ಯವಿಲ್ಲ.', 'Order shipped, cancel unavailable.', 'ഓർഡർ അയച്ചു — ഇനി റദ്ദാക്കാനാകില്ല.')
        : s.key === 'delivered' ? loc('ஆர்டர் டெலிவரி ஆனது. ஏதாவது பிரச்சனைனா WhatsApp-ல் சொல்லுங்க.', 'ఆర్డర్ డెలివరీ అయింది. ఏ సమస్య ఉన్నా WhatsApp లో చెప్పండి.', 'ಆರ್ಡರ್ ಡೆಲಿವರಿ ಆಯಿತು. ಸಮಸ್ಯೆ ಇದ್ದರೆ WhatsApp ನಲ್ಲಿ ಹೇಳಿ.', 'Delivered. Anything wrong? Tell us on WhatsApp.', 'ഡെലിവറി കഴിഞ്ഞു. പ്രശ്നമുണ്ടെങ്കിൽ WhatsApp-ൽ പറയൂ.')
        : loc('ரத்து செய்யணும்னா WhatsApp-ல் சொல்லுங்க.', 'రద్దు చేయాలంటే WhatsApp లో చెప్పండి.', 'ರದ್ದು ಮಾಡಬೇಕಾದರೆ WhatsApp ನಲ್ಲಿ ಹೇಳಿ.', 'Need to cancel? Tell us on WhatsApp.', 'റദ്ദാക്കണോ? WhatsApp-ൽ പറയൂ.')) + '</div>' +

    /* delivery address */
    '<div class="msdet-addr"><b>📍 ' + loc('டெலிவரி முகவரி', 'డెలివరీ చిరునామా', 'ಡೆಲಿವರಿ ವಿಳಾಸ', 'Delivery Address', 'ഡെലിവറി വിലാസം') + '</b>' +
      '<p><b>' + esc(c.name || '') + '</b>' + (c.phone ? '<br>' + esc(c.phone) : '') + '<br>' + esc(c.address || '') + (c.pincode ? ', ' + esc(c.pincode) : '') + '</p>' +
      '<div class="msdet-note">' + loc('முகவரி மாற்றம் இப்போ முடியாது — WhatsApp-ல் சொல்லுங்க.', 'చిరునామా మార్పు ఇప్పుడు సాధ్యం కాదు — WhatsApp లో చెప్పండి.', 'ವಿಳಾಸ ಬದಲಾವಣೆ ಈಗ ಸಾಧ್ಯವಿಲ್ಲ — WhatsApp ನಲ್ಲಿ ಹೇಳಿ.', 'Address change unavailable! Tell us on WhatsApp.', 'വിലാസം മാറ്റം ഇപ്പോൾ സാധ്യമല്ല — WhatsApp-ൽ പറയൂ.') + '</div>' +
    '</div>' +

    /* actions */
    '<div class="msdet-acts">' +
      '<button type="button" class="msdet-rb" data-reorder="' + esc(o.id) + '">🔁 ' + loc('மறுபடி ஆர்டர்', 'మళ్ళీ ఆర్డర్', 'ಮತ್ತೆ ಆರ್ಡರ್', 'Order Again', 'വീണ്ടും ഓർഡർ') + '</button>' +
      (payWaiting ? '<button type="button" class="msdet-pb" data-contpay="' + esc(o.id) + '">💳 ' + loc('பணம் செலுத்து', 'చెల్లించండి', 'ಪಾವತಿಸಿ', 'Pay Now', 'അടയ്ക്കൂ') + '</button>' : '') +
    '</div>' +
  '</div>';
}

function renderOrdersPage(){
  const app = document.getElementById('app'); if (!app) return;
  const q = safeParams();
  /* seed from URL payloads */
  const ordersParam = q.get('orders');
  if (ordersParam){
    try{
      const list = JSON.parse(decodeURIComponent(ordersParam));
      if (Array.isArray(list)) list.forEach(od => { if (!Store.orders.some(x => x.id === od.id)) Store.orders.unshift(od); });
      Store.saveOrders();
    }catch(e){}
  }
  const placedId = q.get('placed');
  if (placedId && q.get('data')){
    try{
      const o = JSON.parse(decodeURIComponent(q.get('data')));
      o.id = o.id || placedId;
      if (!Store.orders.some(x => x.id === o.id)) Store.orders.unshift(o);
      Store.saveOrders();
    }catch(e){}
  }
  const tid = q.get('id');
  if (tid && q.get('data')){
    try{
      const o = JSON.parse(decodeURIComponent(q.get('data')));
      o.id = o.id || tid;
      if (!Store.orders.some(x => x.id === o.id)) Store.orders.unshift(o);
      Store.saveOrders();
    }catch(e){}
  }
  app.innerHTML = '<div class="wrap page msord-page">' +
    '<div class="msord-head"><b>' + loc('எனது ஆர்டர்கள்', 'నా ఆర్డర్లు', 'ನನ್ನ ಆರ್ಡర్లు', 'MY ORDERS', 'എന്റെ ഓർഡറുകൾ') + '</b></div>' +
    '<div class="msord-search"><span>🔍</span><input id="ordSearch" type="search" placeholder="' + loc('ஆர்டர் தேடுங்கள்', 'ఆర్డర్ వెతకండి', 'ಆರ್ಡರ್ ಹುಡುಕಿ', 'Search orders', 'ഓർഡർ തിരയൂ') + '"><button type="button" class="msord-fb2" id="ordFilterBtn">≡ ' + loc('பில்டர்', 'ఫిల్టర్', 'ಫಿಲ್ಟರ್', 'Filters', 'ഫിൽട്ടർ') + '</button></div>' +
    '<div class="cat-chips" id="orderChips">' +
      '<button type="button" class="chip on" data-of="all">All</button>' +
      '<button type="button" class="chip" data-of="placed">🆕 New</button>' +
      '<button type="button" class="chip" data-of="pending">⏳ Payment Pending</button>' +
      '<button type="button" class="chip" data-of="confirmed">✅ Confirmed</button>' +
      '<button type="button" class="chip" data-of="packed">📦 Packed</button>' +
      '<button type="button" class="chip" data-of="cancelled">🚫 Cancelled</button>' +
      '<button type="button" class="chip" data-of="processing">🧵 Processing</button>' +
      '<button type="button" class="chip" data-of="shipped">🚚 Dispatched</button>' +
      '<button type="button" class="chip" data-of="out_for_delivery">🛵 Out for Delivery</button>' +
      '<button type="button" class="chip" data-of="delivered">✔ Delivered</button>' +
      '<button type="button" class="chip" data-of="returned">↩️ Returned</button>' +
    '</div>' +
    '<div id="orderList"></div>' +
    '<div style="text-align:center;margin-top:10px"><button type="button" class="btn btn-outline" id="moreOrders" style="width:auto;min-width:200px;display:none">Load More Orders ↓</button></div>' +
    '<div id="trackDetail"></div>' +
    '<div class="form-card" style="margin-top:16px"><h3>🔍 Track by Order ID</h3>' +
      '<div class="field"><input id="trackId" placeholder="e.g. SK1001"></div>' +
      '<button type="button" class="btn btn-maroon" id="trackBtn">Track Order</button></div>' +
      likedSareesHTML(4) + recentViewHTML() +
  '</div>';
  const osIn = document.getElementById('ordSearch');
  if (osIn) osIn.addEventListener('input', e => {
    msOrdSearch = e.target.value.trim().toLowerCase();
    ordersPage = 1; renderOrderList();
  });
  const ofB = document.getElementById('ordFilterBtn');
  if (ofB) ofB.addEventListener('click', () => {
    const chips = document.getElementById('orderChips');
    if (chips) chips.classList.toggle('open');
  });
  document.getElementById('orderChips').addEventListener('click', e => {
    const b = e.target.closest('[data-of]'); if (!b) return;
    orderFilter = b.dataset.of;
    ordersPage = 1;                       /* fresh page on filter change */
    openDetailId = null;                  /* close any open detail */
    const td = document.getElementById('trackDetail'); if (td) td.innerHTML = '';
    document.querySelectorAll('#orderChips .chip').forEach(x => x.classList.toggle('on', x === b));
    renderOrderList();
  });
  document.getElementById('trackBtn').addEventListener('click', () => {
    const id = document.getElementById('trackId').value.trim();
    if (id) trackById(id);                /* inline — no page reload, fast */
  });
  renderOrderList();
  if (tid) trackById(tid);
  if (placedId){
    const o = Store.orders.find(x => x.id === placedId);
    if (o) setTimeout(() => renderOrderComplete(o, q.get('wa') === '1'), 300);
  }
  /* ---- LIVE STATUS: when the ADMIN changes an order status in Firestore,
     this customer's page updates INSTANTLY (no refresh). Only this device's
     orders are merged, so isolation is preserved. ---- */
  if (FS.enabled()){
    const myDev = deviceId();
    const myPhone = String((Store.profile || {}).phone || '').replace(/\D/g, '');
    let prevStatuses = {};
    Store.orders.forEach(o => { prevStatuses[o.id] = o.status; });
    /* 🔒 READ-OPTIMIZED: listen ONLY to this customer's orders — a one-time
       query by phone + a cheap per-doc listener per known order. The old code
       subscribed to the ENTIRE orders collection here (huge reads). */
    const applyUpdates = (list) => {
      if (!list || !list.length) return;
      let changed = false;
      list.forEach(f => {
        if (!f || !f.id) return;
        const localIdx = Store.orders.findIndex(x => x.id === f.id);
        if (localIdx >= 0){
          const prev = Store.orders[localIdx].status;
          Store.orders[localIdx] = Object.assign({}, Store.orders[localIdx], {
            status: f.status || Store.orders[localIdx].status,
            updatedAt: f.updatedAt, deliverBy: f.deliverBy,
            dispatchedAt: f.dispatchedAt, deliveredAt: f.deliveredAt,
            totals: f.totals || Store.orders[localIdx].totals,
          });
          if (prev !== Store.orders[localIdx].status){
            changed = true;
            /* toast the status change to the customer */
            try{ toast('📦 Order ' + f.id + ' → ' + String(Store.orders[localIdx].status || '').replace('_',' ')); }catch(e){}
          }
        } else if (f.device === myDev && f.status){
          /* this device's cloud order not in local list yet — add it */
          Store.orders.unshift(f);
          changed = true;
        }
      });
      if (changed){
        Store.saveOrders();
        renderOrderList();
        /* refresh the open detail (if any) so its status-track updates too */
        if (openDetailId){
          const o = Store.orders.find(x => x.id === openDetailId);
          if (o) showDetail(o);
        }
      }
    };
    if (myPhone && /^[6-9]\d{9}$/.test(myPhone)){
      /* customer with a saved phone → targeted listener (their orders only) */
      FS.myOrdersSnapshot(myPhone, applyUpdates);
    } else {
      /* no phone yet → device-local orders only (no Firestore listener at all) */
    }
  }
}
function statusTrack(o){
  const st = o.status || 'placed';
  const steps = [
    ['placed',   '📝', 'Placed'],
    ['pending',  '⏳', 'Payment'],
    ['confirmed','✅', 'Confirmed'],
    ['packed',   '📦', 'Packed'],
    ['shipped',  '🚚', 'Dispatched'],
    ['delivered','🏆', 'Delivered']
  ];
  const idx = steps.findIndex(s => s[0] === st);
  /* elegant connected progress: icon circle + label + connecting line */
  return '<div class="strack">' + steps.map((s, i) => {
    const cls = i < idx ? ' done' : i === idx ? ' now' : '';
    return '<div class="st-step' + cls + '">' +
      '<span class="st-ic">' + s[1] + '</span>' +
      '<span class="st-lb">' + s[2] + '</span>' +
      (i < steps.length - 1 ? '<span class="st-ln' + (i < idx ? ' fill' : '') + '"></span>' : '') +
    '</div>';
  }).join('') + '</div>';
}
function orderCard(o){
  const st = o.status || 'placed';
  /* 💳 UPI payment waiting? (customer tapped Continue to Payment but hasn't
     marked "I've Paid") → the QR + Pay block shows INSIDE this card, so she
     can finish paying right from the Orders tab. */
  const payFailed = (o.payment === 'upi' && o.paymentRejected && !o.paidConfirmed);
  const payWaiting = (o.payment === 'upi' && !payIsClaimedByCustomer(o));
  const pill = payFailed
    ? '<span class="status-pill status-cancelled">❌ ' + loc('பணம் தோல்வி', 'చెల్లింపు విఫలం', 'ಪಾವತಿ ವಿಫಲ', 'Payment Failed', 'പേയ്മെന്റ് പരാജയം') + '</span>'
    : payWaiting
    ? '<span class="status-pill status-paywait">💳 Payment Waiting</span>'
    : (o.payment === 'upi' && payIsClaimedByCustomer(o) && st === 'pending'
        ? '<span class="status-pill status-pending">⏳ Waiting Confirmation</span>'
        : '<span class="status-pill status-' + st + '">' + esc(st.replace('_', ' ')) + '</span>');
  const t = o.totals || {};
  return '<div class="order-card oc-premium">' +
    '<div class="oc-head">' +
      '<div class="oc-id"><span class="oc-lb">Order</span><b>#' + o.id + '</b></div>' +
      pill +
    '</div>' +
    '<div class="oc-meta">' +
      '<div class="oc-m"><small>' + loc('தேதி', 'తేదీ', 'ದಿನಾಂಕ', 'Date', 'തീയതി') + '</small><b>' + fmtDT(o.date) + '</b></div>' +
      '<div class="oc-m"><small>' + loc('தொகை', 'మొత్తం', 'ಮೊತ್ತ', 'Amount', 'തുക') + '</small><b class="oc-amt">' + money(t.grand || 0) + '</b></div>' +
      '<div class="oc-m"><small>' + loc('செலுத்துதல்', 'చెల్లింపు', 'ಪಾವತಿ', 'Payment', 'പേയ്മെന്റ്') + '</small><b>' + (o.payment || '').toUpperCase() + '</b></div>' +
      '<div class="oc-m"><small>ETA</small><b>' + esc(t.eta || 'Dispatch 12–24h') + '</b></div>' +
    '</div>' +
    statusTrack(o) +
    '<div class="oc-actions">' +
    '<button type="button" class="btn btn-outline btn-sm" data-odetail="' + esc(o.id) + '">👁️ ' + (openDetailId === o.id ? 'Close' : 'View Details') + '</button>' +
    (payWaiting ? '<button type="button" class="btn btn-pay btn-sm" data-contpay="' + esc(o.id) + '">💳 ' + loc('பணம் செலுத்த தொடரவும்', 'చెల్లింపు కొనసాగించండి', 'ಪಾವತಿ ಮುಂದುವರಿಸಿ', 'Continue Payment', 'പേയ്മെന്റ് തുടരുക') + '</button>' : '') +
    (payFailed ? '<button type="button" class="btn btn-pay btn-sm" data-contpay="' + esc(o.id) + '">💳 ' + loc('மீண்டும் payment செய்ய', 'మళ్లీ చెల్లించండి', 'ಮತ್ತೆ ಪಾವತಿಸಿ', 'Retry Payment', 'വീണ്ടും പേ ചെയ്യൂ') + '</button>' : '') +
    '<button type="button" class="btn btn-maroon btn-sm" data-reorder="' + esc(o.id) + '">🔁 ' + loc('மீண்டும் ஆர்டர் செய்யுங்கள்', 'మళ్ళీ ఆర్డర్', 'ಮತ್ತೆ ಆರ್ಡರ್', 'Order Again', 'വീണ്ടും ഓർഡർ') + '</button>' +
    '</div>' +
    (payWaiting ? '<div class="oc-paywrap">' + pendingPaymentHTML(o) + '</div>' : '') +
    (payFailed ? '<div class="oc-paywrap"><p class="small" style="color:var(--red);font-weight:800;margin:0 0 6px">❌ ' +
      loc('உங்கள் payment reach ஆகல என்று shop confirm பண்ணிருக்கு. கீழே Retry அழுத்தி மீண்டும் pay பண்ணுங்க — அல்லது WhatsApp-ல கேளுங்க.', 'మీ చెల్లింపు రాలేదని షాప్ నిర్ధారించింది. క్రింద Retry నొక్కండి — లేదా WhatsApp లో అడగండి.', 'ನಿಮ್ಮ ಪಾವತಿ ತಲುಪಿಲ್ಲ ಎಂದು ಷಾಪ್ ಖಚಿತಪಡಿಸಿದೆ. ಕೆಳಗೆ Retry ಒತ್ತಿ — ಅಥವಾ WhatsApp ನಲ್ಲಿ ಕೇಳಿ.', 'The shop could not confirm your payment. Tap Retry below to pay again — or ask us on WhatsApp.', 'നിങ്ങളുടെ പേയ്മെന്റ് ലഭിച്ചില്ലെന്ന് ഷോപ്പ് സ്ഥിരീകരിച്ചു. താഴെ Retry അമർത്തി വീണ്ടും പേ ചെയ്യൂ — അല്ലെങ്കിൽ WhatsApp-ൽ ചോദിക്കൂ.') +
      '</p><a class="btn btn-outline btn-sm" style="width:auto" href="' + esc(waLink(payWaMessage())) + '" target="_blank" rel="noopener">💬 ' +
      loc('WhatsApp-ல கேளுங்க', 'WhatsApp లో అడగండి', 'WhatsApp ನಲ್ಲಿ ಕೇಳಿ', 'Ask on WhatsApp', 'WhatsApp-ൽ ചോദിക്കൂ') + '</a></div>' : '') +
    '</div>';
}
/* Full order detail — rendered inline, opens/closes instantly, no page reload */
function showDetail(o){
  const wrap = document.getElementById('trackDetail');
  if (!wrap) return;
  /* 🧾 V55: marketplace ORDER DETAILS + 4-step tracking */
  if (!o){ openDetailId = null; wrap.innerHTML = msOrderDetail(null); return; }
  openDetailId = o.id;
  wrap.innerHTML = msOrderDetail(o);
  try{ drawPendingQrs(); }catch(e){}
  try{ wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); }catch(e){ try{ wrap.scrollIntoView(); }catch(e2){} }
}
/* 🔑 V78 — the pay-link page heard the owner's verdict live (V73); her Orders
   tab never did, so a failed payment kept showing "Payment Waiting" forever.
   Every pending UPI order with a V73 token now listens to its own verdict doc;
   the card flips to ❌ Failed (or ✅) the moment the owner taps, no reload. */
const __ordWatches = {};
function ordWatchVerdicts(list){
  try{
    if (typeof FS === 'undefined' || !FS.enabled() || !FS.listenPayStatus) return;
    (list || []).forEach(o => {
      /* 📡 V80 (owner: "orders admin update show instent status") — V79's mirror
         watch was still gated to UNSETTLED UPI orders, so a confirmed UPI order
         or any COD order never heard packed/shipped/delivered live. Every order
         that carries a payToken now keeps a live ear open. */
      if (!o || o.deletedByShop) return;
      let tk = '';
      try{ tk = payTokenOf(o); }catch(e2){}
      if (!tk || __ordWatches[tk]) return;
      __ordWatches[tk] = FS.listenPayStatus(tk, st => {
        try{
          /* 📡 V79 — the doc now also carries the status mirror (st/awb/cn/del);
             a mirror-only write (paid:false) is NOT a payment verdict. */
          if (!st) return;
          if (st.paid !== true && st.rejected !== true && !st.st && !st.awb && !st.cn && st.del !== true) return;
          const mine = (Store.orders || []).find(x => { try{ return payTokenOf(x) === tk; }catch(e3){ return false; } });
          if (!mine) return;
          if (st.paid === true){ mine.paidConfirmed = true; mine.paidClaimed = true; mine.paymentRejected = false; if (String(mine.status || '') === 'pending') mine.status = 'confirmed'; }
          else if (st.rejected === true){ mine.paymentRejected = true; mine.paidConfirmed = false; if (String(mine.status || '') === 'confirmed') mine.status = 'pending'; }
          if (st.st){
            mine.status = st.st;
            const atIso = (st.at && st.at.toISOString) ? st.at.toISOString() : new Date().toISOString();
            if (st.st === 'confirmed') mine.confirmedAt = mine.confirmedAt || atIso;
            if (st.st === 'packed') mine.packedAt = mine.packedAt || atIso;
            if (st.st === 'shipped') mine.dispatchedAt = mine.dispatchedAt || atIso;
            if (st.st === 'delivered') mine.deliveredAt = mine.deliveredAt || atIso;
            if (st.st === 'cancelled') mine.cancelledAt = mine.cancelledAt || atIso;
            if (st.st === 'processing') mine.processingAt = mine.processingAt || atIso;
            if (st.st === 'out_for_delivery') mine.outForDeliveryAt = mine.outForDeliveryAt || atIso;
            if (st.st === 'returned') mine.returnedAt = mine.returnedAt || atIso;
          }
          if (st.awb) mine.trackingNo = st.awb;
          if (st.cn) mine.courierName = st.cn;
          try{ earnOnDispatch(mine); }catch(e4){}   /* ⭐ V82 — live dispatch points */
          if (st.del === true) mine.deletedByShop = true;
          try{ payRememberLocal(mine); }catch(e3){}
          try{ Store.saveOrders(); }catch(e3){}
          try{ renderOrderList(); }catch(e3){}
        }catch(e3){}
      }, () => {});
    });
  }catch(e){}
}
function renderOrderList(){
  const wrap = document.getElementById('orderList'); if (!wrap) return;
  let mine = myOrders();
  try{ mine.forEach(earnOnDispatch); }catch(e){}   /* ⭐ V82 — points at dispatch */
  try{ ordWatchVerdicts(mine); }catch(e){}
  if (msOrdSearch){
    const qq = msOrdSearch;
    mine = mine.filter(o => String((o.id || '') + ' ' + ((o.customer || {}).name || '') + ' ' + ((o.items || []).map(i => i.name).join(' '))).toLowerCase().includes(qq));
  }
  const list = orderFilter === 'all' ? mine : mine.filter(o => (o.status || 'placed') === orderFilter);
  if (!list.length){
    wrap.innerHTML = '<div class="empty"><div class="e-ic">📦</div><b>No orders yet</b>Place your first saree order and track it here!<br><br><a class="btn btn-maroon" style="max-width:240px;margin:0 auto" href="shop.html">🛍️ ' + loc('சேலைகள் வாங்குங்கள்', 'చీరలు కొనండి', 'ಸೀರೆಗಳನ್ನು ಖರೀದಿಸಿ', 'Shop Sarees', 'സാരികൾ വാങ്ങൂ') + '</a></div>';
    const mo = document.getElementById('moreOrders'); if (mo) mo.style.display = 'none';
    return;
  }
  const visible = list.slice(0, ordersPage * ORDERS_PAGE_SIZE);
  wrap.innerHTML = visible.map(msOrderRow).join('');
  try{ drawPendingQrs(); }catch(e){}   /* 💳 QR codes for payment-waiting orders */
  const mo = document.getElementById('moreOrders');
  if (mo){
    const hasMore = ordersPage * ORDERS_PAGE_SIZE < list.length;
    mo.style.display = hasMore ? 'inline-flex' : 'none';
    mo.onclick = () => { ordersPage++; renderOrderList(); };
  }
  /* keep the currently-open detail visible after any list re-render */
  if (openDetailId){
    const o = Store.orders.find(x => x.id === openDetailId);
    if (o) showDetail(o);
    else { openDetailId = null; const td = document.getElementById('trackDetail'); if (td) td.innerHTML = ''; }
  }
}
function trackById(id){
  const local = myOrders().find(o => o.id.toLowerCase() === String(id).toLowerCase());
  if (local){
    openDetailId = local.id; showDetail(local);
    /* live: if the admin updates this order's status, refresh the detail */
    if (FS.enabled()){
      FS.listenOrder(local.id, doc => {
        if (!doc) return;
        const i = Store.orders.findIndex(x => x.id === local.id);
        if (i >= 0){
          const prev = Store.orders[i].status;
          Store.orders[i] = Object.assign({}, Store.orders[i], { status: doc.status || prev, deliverBy: doc.deliverBy, dispatchedAt: doc.dispatchedAt, deliveredAt: doc.deliveredAt });
          Store.saveOrders();
          if (openDetailId === local.id) showDetail(Store.orders[i]);
          if (prev !== Store.orders[i].status){ try{ toast('📦 Order ' + local.id + ' → ' + String(Store.orders[i].status || '').replace('_',' ')); }catch(e){} }
        }
      });
    }
    return;
  }
  if (FS.enabled()){
    const wrap = document.getElementById('trackDetail'); if (wrap) wrap.innerHTML = '<div class="empty"><div class="e-ic"><div class="spinner"></div></div><b>Checking cloud…</b></div>';
    FS.getOrder(id).then(doc => { if (doc){ openDetailId = doc.id || id; showDetail(doc); } else { openDetailId = null; showDetail(null); } });
  } else showDetail(null);
}

/* ============================ PROFILE ============================ */
function notifyStatusLabel(){
  try{ if (!('Notification' in window)) return '🔕 Notifications Not Supported'; return Notification.permission === 'granted' ? '🔔 Notifications On' : '🔔 Enable Notifications'; }catch(e){ return '🔔 Enable Notifications'; }
}
function notifyStatusNote(){
  try{
    if (!('Notification' in window)) return 'This browser does not support notifications.';
    if (Notification.permission === 'granted') return 'You will get order updates, offers & cart reminders here.';
    if (Notification.permission === 'denied') return 'Notifications blocked — allow them in browser settings to get alerts.';
    return 'Needs HTTPS. Tap to allow order status & cart reminders.';
  }catch(e){ return ''; }
}
function renderProfilePage(){
  const app = document.getElementById('app'); if (!app) return;
  const p = Store.profile || {};
  app.innerHTML = '<div class="wrap page"><h1>👤 ' + (userName() ? esc(userName()) + loc(' சுயவிவரம்', ' ప్రొఫైల్', ' ಪ್ರೊಫೈಲ್', "'s Profile") : t('profile')) + '</h1>' +
    accountCardHTML() +
    personalProfileCardHTML() +
    '<div class="form-card"><h3>📋 Saved Details (auto-fills checkout)</h3>' +
      '<div class="field"><label>Full Name</label><input id="pfName" value="' + esc(p.name) + '"></div>' +
      '<div class="field"><label>WhatsApp / Mobile</label><input id="pfPhone" value="' + esc(p.phone) + '" inputmode="numeric" maxlength="10"></div>' +
      '<div class="field"><label>Address</label><textarea id="pfAddr" rows="2">' + esc(p.address) + '</textarea></div>' +
      '<div class="field"><label>PIN Code</label><input id="pfPin" value="' + esc(p.pincode) + '" inputmode="numeric" maxlength="6"></div>' +
      '<button type="button" class="btn btn-maroon" id="pfSave">💾 Save Details</button>' +
      '<p class="small muted" style="margin-top:8px">🔒 Stored only on your device.</p>' +
    '</div>' +
    '<div class="form-card"><h3>⭐ Loyalty Points</h3>' +
      '<p class="small" style="margin-bottom:6px">Earn <b>1 point per ₹50</b> spent. Redeem at checkout — <b>1 point = ₹1 off</b>.</p>' +
      '<div style="display:flex;align-items:center;gap:12px;background:var(--gold-soft);border:1.5px dashed var(--gold);border-radius:12px;padding:12px">' +
        '<span style="font-size:2rem">⭐</span><div><b style="font-size:1.4rem;color:var(--maroon)" id="ptsBal">' + pointsBalance() + '</b>' +
        '<span class="muted small" style="display:block">points = ₹' + pointsRedeemable() + ' discount ready</span></div></div></div>' +
    myShareLinkCard() +
    resellerProfileCard() +
    '<div class="form-card"><h3>📲 Install App (PWA)</h3>' +
      '<p class="small muted" style="margin-bottom:10px">Install SK Sarees as an app — one tap open, works offline-friendly, like a native app.</p>' +
      '<button type="button" class="btn btn-maroon" id="pfInstall">📲 Install App</button></div>' +
    '<div class="form-card"><h3>🔔 Push Notifications</h3>' +
      '<p class="small muted" style="margin-bottom:10px">Get notified about order status, festival offers &amp; if you leave items in your cart.</p>' +
      '<button type="button" class="btn btn-maroon" id="pfNotify">' + notifyStatusLabel() + '</button>' +
      '<p class="small muted" id="notifyNote" style="margin-top:8px">' + notifyStatusNote() + '</p></div>' +
    '<div class="form-card"><h3>❤️ ' + likedSareesTitle() + ' (' + (Store.wish || []).length + ')</h3><div class="wish-grid" id="wishGrid"></div></div>' +
    '<div class="form-card"><h3>👀 ' + viewedSareesTitle() + '</h3><div class="prow" style="margin-top:4px">' + viewedCardsHTML(8) + '</div></div>' +
    '<div class="form-card"><h3>🌐 Language / மொழி / భాష / ಭಾಷೆ</h3><select id="pfLang" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:12px">' +
      '<option value="en"' + (lang === 'en' ? ' selected' : '') + '>English</option>' +
      '<option value="ta"' + (lang === 'ta' ? ' selected' : '') + '>தமிழ்</option>' +
      '<option value="te"' + (lang === 'te' ? ' selected' : '') + '>తెలుగు</option>' +
      '<option value="kn"' + (lang === 'kn' ? ' selected' : '') + '>ಕನ್ನಡ</option></select></div>' +
    '<div class="form-card"><h3>🏠 Store Info</h3><p class="small" style="line-height:1.9">📍 2/130, Thoothanoor, Edanganasalai, Salem 637502<br>📞 <a href="tel:+917867915699" style="color:var(--maroon);font-weight:800">+91 78679 15699</a><br><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> <a href="' + waLink('Hi! I need help.') + '" target="_blank" rel="noopener" style="color:var(--wa-d);font-weight:800">Chat on WhatsApp</a><br>⏰ 9 AM – 9 PM, all days</p></div>' +
  '</div>';
  /* 🔗 share link card: copy / share + generate */
  try{
    const mslC = document.getElementById('mslCopy');
    if (mslC) mslC.addEventListener('click', () => { const v = document.getElementById('mslLink'); if (v){ copyText(v.value); toast('📋 Share link copied'); } });
    const mslG = document.getElementById('mslGen');
    if (mslG) mslG.addEventListener('click', () => {
      const nm = (document.getElementById('mslName') || {}).value || '';
      const ph = (document.getElementById('mslPhone') || {}).value || '';
      if (nm.length < 2 || !validPhone(ph)){ toast('⚠️ Enter your name & valid 10-digit mobile'); return; }
      const r = addReseller(nm, ph);
      recordLead(nm, ph, r.code);
      toast('🎉 Your code: ' + r.code + ' — share link ready!');
      renderProfilePage();
    });
    const rcU = document.getElementById('rcUpiSave');
    if (rcU) rcU.addEventListener('click', () => {
      const inp = document.getElementById('rcUpi'); if (!inp) return;
      const ok = setResellerUpi(myResellerCode(), inp.value.trim());
      toast(ok ? '💳 UPI saved — commission will be paid to ' + resellerUpiId({ upi: inp.value.trim(), phone: (Store.profile||{}).phone || '' }) : '⚠️ Could not save UPI');
    });
  }catch(e){}
  document.getElementById('pfSave').addEventListener('click', () => {
    const name = document.getElementById('pfName').value.trim();
    const phone = document.getElementById('pfPhone').value.trim();
    const address = document.getElementById('pfAddr').value.trim();
    const pincode = document.getElementById('pfPin').value.trim();
    if (!name || !validPhone(phone)){ toast('⚠️ Enter valid name & 10-digit phone'); return; }
    Store.profile = { name, phone, address, pincode };
    Store.saveProfile();
    /* 🔑 auto-account: mobile = username, pincode = password */
    try{ Auth.autoCreate(phone, pincode); }catch(e2){}
    try{ LS.set('sk_user_name', name); if (!LS.get('sk_member_since', 0)) LS.set('sk_member_since', Date.now()); }catch(e2){}   /* keep greeting name in sync */
    try{ renderHeader(); }catch(e2){}   /* "Vanakkam, {Name}" updates instantly */
    const rr = autoRegisterReseller(name, phone);   /* 🤝 auto-reseller code for this device */
    if (rr) toast('🎉 Reseller code ready: ' + rr.code + ' — your share links now earn you ' + (CONFIG.resellerMarginPct || 5) + '% per order!');
    toast('✅ Details saved');
  });
  document.getElementById('pfLang').addEventListener('change', e => setLang(e.target.value));
  /* 🤝 referral */
  try{
    const rc = document.getElementById('refCode');
    if (rc){ if (!myReferralCode()) setReferralCode(rc.value); rc.value = myReferralCode(); }
    const cp = document.getElementById('refCopy');
    if (cp) cp.addEventListener('click', () => { copyText(referralLink()); toast('✅ Referral link copied!'); });
    const rw = document.getElementById('refWa');
    const rn = document.getElementById('refNote');
    if (rw){
      const msg = '🪡 Shop sarees & get ₹50 OFF — use my code ' + myReferralCode() + '!\n\n👉 ' + referralLink() + '\n\nWe both get ₹50 off! 😍';
      rw.setAttribute('href', waLink(msg));
      rw.style.display = 'block';
    }
    if (rn) rn.textContent = 'Your referral link: ' + referralLink();
  }catch(e){}
  /* install app (PWA) */
  const inBtn = document.getElementById('pfInstall');
  if (inBtn) inBtn.addEventListener('click', () => { installApp(); });
  /* push notification opt-in */
  const nBtn = document.getElementById('pfNotify');
  if (nBtn) nBtn.addEventListener('click', async () => {
    try{
      if (!('Notification' in window)){
        toast('⚠️ Notifications not supported on this browser'); return;
      }
      const perm = await Notification.requestPermission();
      if (perm === 'granted'){
        const sub = await subscribePush();
        toast(sub ? '✅ Notifications enabled!' : '✅ Notifications enabled (offline)');
        nBtn.textContent = '🔔 Notifications On';
        const note = document.getElementById('notifyNote');
        if (note) note.textContent = 'You will get order updates, offers & cart reminders here.';
      } else {
        toast('⚠️ Please allow notifications in browser settings');
      }
    }catch(e){ toast('⚠️ Could not enable — use HTTPS or browser settings'); }
  });
  const list = Store.wish.map(byId).filter(Boolean);
  document.getElementById('wishGrid').innerHTML = list.length
    ? list.map(p => '<div class="pcard"><a class="pcard-img" href="' + productUrl(p) + '"><img src="' + esc(p.img) + '" alt="" loading="lazy" onerror="imgSafe(this)" onload="imgLoaded(this)"></a>' +
        '<div class="pcard-body"><h3>' + esc(p.name) + '</h3><div class="price-row"><b>' + money(p.price) + '</b></div>' +
        '<div class="p-actions"><button type="button" class="btn btn-outline" data-add="' + p.id + '">Add</button>' +
        '<a class="btn btn-wa" href="' + waLink(waProductMsg(p)) + '" target="_blank" rel="noopener" aria-label="Order on WhatsApp"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg></a></div></div></div>').join('')
    : '<p class="muted small">❤️ Nothing yet — tap the heart on any saree to save it here.</p>';
}

/* ============================ INSTANT PRODUCT UPDATES ============================
   When the ADMIN edits products in another tab, the user page re-renders
   instantly via the storage event (no manual refresh needed). */
window.addEventListener('storage', function(e){
  try{
    if (e.key !== 'sk_products' && e.key !== 'sk_products_cloud') return;
    if (e.key === 'sk_products'){
      const v = JSON.parse(e.newValue || '[]');
      if (Array.isArray(v)) PRODUCTS = v;
    }
    try{ if (window.REC) REC.invalidate(); }catch(e2){}
    /* re-render the current page lists */
    const page = document.body.dataset.page;
    if (page === 'home') renderHome();
    else if (page === 'shop') renderShop();
    else if (page === 'product') renderProduct();
    else if (page === 'profile') renderProfilePage();
    else if (page === 'admin' && typeof renderProducts === 'function' && adminTab === 'products') renderProducts();
  }catch(e){}
});

/* ============================ GLOBAL EVENTS ============================ */
/* Fast open/close of an order's full details — no page reload at all */
function toggleDetail(id){
  const o = Store.orders.find(x => x.id === id);
  if (!o) return;
  if (openDetailId === id){
    openDetailId = null;
    const td = document.getElementById('trackDetail'); if (td) td.innerHTML = '';
  } else {
    openDetailId = id;
    showDetail(o);
  }
  try{
    /* 🐞 V81 (owner: "order mela click panna 👁️ View Order Details varuthu,
       orders sariya kamikala") — this loop used to select EVERY [data-odetail]
       node, and the row <article> itself carries that attribute, so one click
       replaced every order row with the literal button text. Buttons only. */
    document.querySelectorAll('button[data-odetail]').forEach(b => {
      b.textContent = (openDetailId && b.dataset.odetail === openDetailId) ? '✕ Close Details' : '👁️ View Order Details';
    });
    const el = openDetailId ? document.getElementById('trackDetail') : null;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else document.querySelectorAll('[data-odetail]').forEach(b => { if (b.dataset.odetail === id) b.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  }catch(err){}
}
/* Any plain link to orders.html carries the orders list in the URL, so the
   page always shows them even where storage is blocked (preview). */
document.addEventListener('click', function(e){
  const a = e.target.closest('a[href*="orders.html"]');
  if (!a) return;
  const href = a.getAttribute('href');
  if (!href || href.includes('orders=') || href.includes('data=') || href.includes('placed=')) return;
  const mine = myOrders();
  if (!mine.length) return;
  /* build a compact list payload (only this device's orders) */
  let payload = '';
  try{
    const slim = mine.slice(0, 6).map(o => ({ id:o.id, date:o.date, items:o.items, customer:o.customer, payment:o.payment, totals:o.totals, status:o.status }));
    const json = JSON.stringify(slim);
    if (json.length <= 6000) payload = '?orders=' + encodeURIComponent(json);
  }catch(err){ payload = ''; }
  if (!payload) return;
  e.preventDefault();
  a.setAttribute('href', href + payload);
  location.href = a.getAttribute('href');
});
/* 🔑 LOGIN — username = mobile number, password = pincode.
   Same login on any device → all her data (cart, wishlist, orders, points) merges. */
function openLoginModal(){
  const a = Auth.current();
  if (a){
    openModal('<div class="np-card">' +
      '<div class="np-emoji">🔑</div>' +
      '<h3 class="np-title">' + loc('கணக்கு செய்யப்பட்டது', 'ఖాతా సిద్ధం', 'ಖಾತೆ ಸಿದ್ಧ', 'Account') + '</h3>' +
      '<p class="np-sub">📱 <b>' + esc(a.phone.slice(0, 2) + '\u2022\u2022\u2022\u2022\u2022' + a.phone.slice(-3)) + '</b><br>' +
        loc('இந்த எண்ணில் எல்லா சாதனம் ஒன்றாக ஒன்று.', 'ఈ నంబర్‌లో అన్ని పరికరాలు ఒక్కటే.', 'ಈ ಸಂಖ್ಯೆಯಲ್ಲಿ ಎಲ್ಲಾ ಸಾಧನಗಳು ಒಂದೇ.', 'Same number → same data on every device.') + '</p>' +
      '<button type="button" class="btn btn-maroon btn-xl np-save" data-logout="1">🔓 ' + loc('வெளியேறு', 'లాగ్అవుట్', 'ಲಾಗ್ಅವುಟ್', 'Logout') + '</button>' +
    '</div>');
    return;
  }
  const pr = Store.profile || {};
  openModal(
    '<div class="np-card">' +
      '<div class="np-emoji">🔑</div>' +
      '<h3 class="np-title">SK Account</h3>' +
      /* 🔑 tabs: Login | Sign Up */
      '<div class="lg-tabs">' +
        '<button type="button" class="lg-tab on" id="lgTabIn">🔓 ' + loc('உள்நுழை', 'లాగిన్', 'ಲಾಗಿನ್', 'Login') + '</button>' +
        '<button type="button" class="lg-tab" id="lgTabUp">🆕 ' + loc('புது கணக்கு', 'కొత్త ఖాతా', 'ಹೊಸ ಖಾತೆ', 'Sign Up') + '</button>' +
      '</div>' +
      '<div id="lgIn">' +
        '<input id="lgPhone" class="np-input" value="' + esc(pr.phone || '') + '" placeholder="' + loc('மொபைல் எண் (username)', 'మొబైల్ నంబర్', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', 'Mobile number (username)') + '" inputmode="numeric" maxlength="10" autocomplete="off">' +
        '<input id="lgPin" class="np-input" placeholder="' + loc('பின்கோட் (password)', 'పిన్‌కోడ్ (password)', 'ಪಿನ್‌ಕೋಡ್ (password)', 'Pincode (password)') + '" inputmode="numeric" maxlength="6" autocomplete="off">' +
        '<button type="button" class="btn btn-maroon btn-xl np-save" id="lgGo">🔓 ' + loc('உள்ளேறு', 'లాగిన్', 'ಲಾಗಿನ್', 'Login') + '</button>' +
      '</div>' +
      '<div id="lgUp" style="display:none">' +
        '<input id="suName" class="np-input" value="' + esc(pr.name || '') + '" placeholder="' + loc('உங்க பெயர்', 'మీ పేరు', 'ನಿಮ್ಮ ಹೆಸರು', 'Your name') + '" autocomplete="off">' +
        '<input id="suPhone" class="np-input" value="' + esc(pr.phone || '') + '" placeholder="' + loc('மொபைல் எண்', 'మొబైల్ నంబర్', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', 'Mobile number') + '" inputmode="numeric" maxlength="10" autocomplete="off">' +
        '<input id="suPin" class="np-input" placeholder="' + loc('பின்கோட் (password)', 'పిన్‌కోడ్ (password)', 'ಪಿನ್‌ಕೋಡ್ (password)', 'Pincode (password)') + '" inputmode="numeric" maxlength="6" autocomplete="off">' +
        '<button type="button" class="btn btn-gold btn-xl np-save" id="suGo">🚀 ' + loc('கணக்கு உருவாக்கு', 'ఖాతా సృష్టించు', 'ಖಾತೆ ಸೃಷ್ಟಿಸಿ', 'Create Account') + '</button>' +
      '</div>' +
      '<button type="button" class="np-skip" data-close>' + loc('பிறகு', 'తర్వాత', 'ನಂತర', 'Later') + '</button>' +
    '</div>');
  /* 🔑 tab switching */
  const tabIn = document.getElementById('lgTabIn'), tabUp = document.getElementById('lgTabUp');
  const paneIn = document.getElementById('lgIn'), paneUp = document.getElementById('lgUp');
  const showTab = up => {
    if (tabIn) tabIn.classList.toggle('on', !up);
    if (tabUp) tabUp.classList.toggle('on', !!up);
    if (paneIn) paneIn.style.display = up ? 'none' : '';
    if (paneUp) paneUp.style.display = up ? '' : 'none';
  };
  if (tabIn) tabIn.addEventListener('click', () => showTab(false));
  if (tabUp) tabUp.addEventListener('click', () => showTab(true));
  /* 🔓 LOGIN */
  const go = document.getElementById('lgGo');
  const doLogin = async () => {
    const ph = (document.getElementById('lgPhone') || {}).value || '';
    const pn = (document.getElementById('lgPin') || {}).value || '';
    if (go){ go.textContent = '⏳ ' + loc('சரிபார்க்குகிறது…', 'చెక్ చేస్తున్నాం…', 'ಪರಿಶೀಲಿಸುತ್ತಿದ್ದೇವೆ…', 'Checking…'); go.disabled = true; }
    const r = await Auth.login(ph, pn);
    if (r.ok){
      closeModal();
      toast('✅ ' + loc('வணக்கம், ' + ((r.name || '').split(' ')[0] || '!') + '! உங்க டேட்டா இருக்கு 🎉', 'వెల్‌కమ్! మీ డేటా ఇక్కడ ఉంది 🎉', 'ವೆಲ್‌ಕಮ್! ನಿಮ್ಮ ಡೇಟಾ ಇಲ್ಲಿದೆ 🎉', 'Welcome back! Your data is here 🎉'));
      try{ rerenderPage(); }catch(e){ try{ location.reload(); }catch(e2){} }
    } else {
      toast('⚠️ ' + (r.msg || 'Login failed'));
      if (r.needSignup){ showTab(true); const sp = document.getElementById('suPhone'); if (sp && !sp.value) sp.value = ph.replace(/\D/g, ''); }   /* no account → straight to Sign Up */
      if (go){ go.textContent = '🔓 ' + loc('உள்ளேறு', 'లాగిన్', 'ಲಾಗಿನ್', 'Login'); go.disabled = false; }
    }
  };
  if (go) go.addEventListener('click', doLogin);
  const inp = document.getElementById('lgPin');
  if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
  /* 🆕 SIGN UP (real Firestore account) */
  const su = document.getElementById('suGo');
  const doSignup = async () => {
    const nm = ((document.getElementById('suName') || {}).value || '').trim();
    const ph = ((document.getElementById('suPhone') || {}).value || '').replace(/\D/g, '');
    const pn = ((document.getElementById('suPin') || {}).value || '').trim();
    if (su){ su.textContent = '⏳ ' + loc('கணக்கு உருவாக்குகிறது…', 'ఖాతా సృష్టిస్తున్నాం…', 'ಖಾತೆ ಸೃಷ್ಟಿಸುತ್ತಿದ್ದೇವೆ…', 'Creating…'); su.disabled = true; }
    const r = await Auth.signup(nm, ph, pn);
    if (r.ok){
      closeModal();
      toast('🎉 ' + loc('கணக்கு தயார்! வணக்கம், ' + ((r.name || '').split(' ')[0] || '') + '!', 'ఖాతా సిద్ధం! వెల్‌కమ్!', 'ಖಾತೆ ಸಿದ್ಧ! ವೆಲ್‌ಕಮ್!', 'Account created! Welcome!'));
      try{ rerenderPage(); }catch(e){ try{ location.reload(); }catch(e2){} }
    } else {
      toast('⚠️ ' + (r.msg || 'Sign up failed'));
      if (su){ su.textContent = '🚀 ' + loc('கணக்கு உருவாக்கு', 'ఖాతా సృష్టించు', 'ಖಾತೆ ಸೃಷ್ಟಿಸಿ', 'Create Account'); su.disabled = false; }
    }
  };
  if (su) su.addEventListener('click', doSignup);
  const sin = document.getElementById('suPin');
  if (sin) sin.addEventListener('keydown', e => { if (e.key === 'Enter') doSignup(); });
}

/* 🔑 LOGIN / LOGOUT links — drawer, footer, profile & account card.
   (Global handler: tapping "🔑 Login" anywhere opens the login modal,
   "🔓 Sign Out" logs out and refreshes the page.) */
document.addEventListener('click', function(e){
  const lg = e.target.closest('[data-login]');
  if (lg){
    e.preventDefault();
    try{ closeDrawer(); }catch(err){}
    try{ openLoginModal(); }catch(err2){ console.warn(err2); }
    return;
  }
  const lo = e.target.closest('[data-logout]');
  if (lo){
    e.preventDefault();
    try{ Auth.logout(); }catch(err){}
    try{ closeDrawer(); }catch(err){}
    try{ closeModal(); }catch(err2){}
    toast('🔓 ' + loc('வெளியேறிவிட்டீர்கள்', 'లాగ్అవుట్ అయింది', 'ಲಾಗ್ಅವುಟ್ ಆಗಿದೆ', 'Logged out'));
    try{ rerenderPage(); }catch(err3){ try{ location.reload(); }catch(e4){} }
  }
});




/* ============================ 📸 AUTO SHARE PROMPT (product page) ============================
   20 seconds after viewing a product → "Loved this saree? Share it!"
   Uses navigator.share on mobile → WhatsApp/Insta share sheet opens.
   Once per product per session. */
function maybeProductSharePrompt(){
  try{
    if (document.body.dataset.page !== 'product') return;
    const pid = currentProductId();
    if (!pid) return;
    if (sessionStorage.getItem('sk_pshare_' + pid)) return;
    sessionStorage.setItem('sk_pshare_' + pid, '1');
    const p = byId(pid);
    if (!p) return;
    toast('💬 ' + loc('இந்த சேலை பிடிச்சிருக்கா? நண்பர்களுக்கு share பண்ணுங்க! 💜', 'ఈ చీర నచ్చిందా? మీ స్నేహితులకు షేర్ చేయండి! 💜', 'ಈ ಸೀರೆ ಇಷ್ಟವಾಯಿತಾ? ಸ್ನೇಹಿತರಿಗೆ ಹಂಚಿ! 💜', 'Loved this saree? Share with friends! 💜'), 3500);
  }catch(e){}
}
setTimeout(function(){ try{ maybeProductSharePrompt(); }catch(e){} }, 20000);

/* ============================ 🚀 AUTO VIRAL SHARE ============================
   After 40 seconds of real browsing, show a "Share & Earn" popup.
   This turns every visitor into a promoter — her WhatsApp friends see the
   saree photo + link → new visitors → more traffic → more orders.
   Shows ONCE per session (never annoying). */
/* 🚫 V62 — the 40-second "help choosing a saree" WhatsApp popup is REMOVED
   (owner request: no popups on the site), together with its timer. WhatsApp
   help is still one tap away in the drawer and on every product page, so
   nothing is lost. The function stays as a no-op so cached pages never throw. */
function maybeViralShare(){ return; }

/* ============================ 📢 WHATSAPP GROUP INVITE ============================
   After 90 seconds (deep engagement), invite her to the WhatsApp group
   for daily new saree updates. Group = repeat traffic + orders. */
function maybeWhatsAppGroupInvite(){
  try{
    if (sessionStorage.getItem('sk_group_shown')) return;
    if (!CONFIG.waGroup) return;
    sessionStorage.setItem('sk_group_shown', '1');
    toast('📢 ' + loc('புது சேலைகள் WhatsApp group-ல ஜாயின் பண்ணுங்க! 👉 Drawer-ல உள்ளே', 'కొత్త చీరల WhatsApp గ్రూప్‌లో జాయిన్ అవ్వండి!', 'ಹೊಸ ಸೀರೆಗಳು WhatsApp ಗ್ರೂಪ್‌ನಲ್ಲಿ ಸೇರಿ!', 'Join our WhatsApp group for daily new sarees!'), 4000);
  }catch(e){}
}
setTimeout(function(){ try{ maybeWhatsAppGroupInvite(); }catch(e){} }, 90000);

document.addEventListener('click', function(e){
  /* add to cart (from cards, product page, wishlist) */
  const add = e.target.closest('[data-add]');
  if (add){
    e.preventDefault();
    /* use the selected quantity on the product page (fixes "shows 1 qty only") */
    const qv = document.getElementById('qtyVal');
    const qty = qv ? Math.max(1, Math.min(10, +qv.textContent || 1)) : 1;
    let colour = '';
    const sel = document.getElementById('pdSelColour');
    if (sel && sel.value) colour = sel.value;
    if (pdSizeGate(add.dataset.add)) return;      /* 🔴 V86: pick a shirt size first */
    if (pdSleeveGate(add.dataset.add)) return;    /* 🧵 V89: …and the sleeve type */
    const slv = document.getElementById('pdSelSleeve');
    addToCart(add.dataset.add, qty, colour, (slv && slv.value) || '');
    /* 🛒 upsell "add more" on the cart page: refresh totals instantly so the
       amount shown always matches checkout */
    if (document.body.dataset.page === 'cart'){ try{ renderCartPage(); }catch(err){} }
    /* checkout add → leave buy-now mode (order now uses the full cart) + redraw */
    else if (document.body.dataset.page === 'checkout'){ co.buyOnly = null; try{ drawCo(); }catch(err){} }
    /* 🎁 smart "you may also like" popup on product/shop adds */
    else try{ maybeShowUpsell(add.dataset.add); }catch(err2){}
    return;
  }
  /* 💬 V86 — the PDP WhatsApp-order link obeys the size gate too */
  const pwa = e.target.closest('a.pd-wa-big, .pd-wa-outline');
  if (pwa && (pdSizeGate(currentProductId()) || pdSleeveGate(currentProductId()))){ e.preventDefault(); return; }
  /* 🎨 colour chip on product page */
  /* 🧵 V83 — combo size + sleeve pickers on the product page */
  const pdz = e.target.closest('[data-pdsize]');
  if (pdz){
    __pdPick.size = pdz.dataset.pdsize;
    const p0 = byId(currentProductId());
    const slot = (p0 && p0.cat === 'combo') ? 'pdSelColour' : 'pdSelSleeve';
    const hid = document.getElementById(slot); if (hid) hid.value = __pdPick.size;
    document.querySelectorAll('#pdSizes .cmb-size').forEach(b => { b.classList.toggle('on', b === pdz); b.style.borderColor = ''; b.style.color = ''; });
    pdSizeClearErr();
    return;
  }
  const psl = e.target.closest('[data-pdsleeve]');
  if (psl){
    __pdPick.sleeve = (__pdPick.sleeve === psl.dataset.pdsleeve ? '' : psl.dataset.pdsleeve);
    if (__pdPick.sleeve) pdSleeveClearErr();      /* 🧵 V89 */
    const hid = document.getElementById('pdSelSleeve'); if (hid) hid.value = __pdPick.sleeve;
    document.querySelectorAll('#pdSleeves .cmb-size').forEach(b => b.classList.toggle('on', b.dataset.pdsleeve === __pdPick.sleeve));
    return;
  }
  const csl = e.target.closest('[data-combosleeve]');
  if (csl){ comboSleeve(csl.dataset.combosleeve); return; }
  const pchip = e.target.closest('[data-colour]');
  if (pchip){
    e.preventDefault();
    if (pchip.disabled) return;
    document.querySelectorAll('#pdColours .pd-colour').forEach(b => { b.classList.toggle('on', b === pchip); });
    const hid = document.getElementById('pdSelColour');
    if (hid) hid.value = pchip.dataset.colour;
    return;
  }
  /* 📱 Buy Now (in-page + floating bar) — mobile-number popup → auto checkout */
  const pb = e.target.closest('#pdBuyBtn, [data-buynow]');
  if (pb){
    e.preventDefault();
    try{ if (pb.closest('#qvOv')) closeQuickView(); }catch(e0){}   /* V44: close the story view first */
    try{ fbqSafe('buy_now_click'); }catch(err0){}   /* 📊 tracking */
    const pBn = byId(pb.dataset.buynow || '');
    if (!pBn){ try{ location.href = 'checkout.html'; }catch(err){} return; }
    /* ⚡ V51: ONE tap = straight to checkout. No phone popup, no animation —
       the buyer never has to tap twice. */
    const c = document.getElementById('pdSelColour');
    const sl = document.getElementById('pdSelSleeve');
    if (pdSizeGate(pb.dataset.buynow)) return;    /* 🔴 V86: pick a shirt size first */
    if (pdSleeveGate(pb.dataset.buynow)) return;  /* 🧵 V89: …and the sleeve type */
    const q = document.getElementById('qtyVal');
    const qty = q ? Math.max(1, Math.min(10, +q.textContent || 1)) : Math.max(1, +pb.dataset.qty || 1);
    buyNowGo(pBn.id, qty, (c && c.value) || '', (sl && sl.value) || '');
    return;
  }
  /* cart qty (line key = id::colour so colour variants change independently) */
  const parseLK = s => { try{ const p2 = String(s).split('::'); return { id: decodeURIComponent(p2[0]), colour: p2[1] ? decodeURIComponent(p2[1]) : '' }; }catch(e){ return { id: s, colour: '' }; } };
  const cqm = e.target.closest('[data-cqm]');
  if (cqm){ const lk = parseLK(cqm.dataset.cqm); const it = Store.cart.find(i => i.id === lk.id && (i.colour || '') === lk.colour); if (it){ setCartQty(it.id, it.qty - 1, it.colour); renderCartPage(); } return; }
  const cqp = e.target.closest('[data-cqp]');
  if (cqp){ const lk = parseLK(cqp.dataset.cqp); const it = Store.cart.find(i => i.id === lk.id && (i.colour || '') === lk.colour); if (it){ setCartQty(it.id, it.qty + 1, it.colour); renderCartPage(); } return; }
  const rm = e.target.closest('[data-rm]');
  if (rm){ e.preventDefault(); const lk = parseLK(rm.dataset.rm); removeFromCart(lk.id, lk.colour); renderCartPage(); return; }
  /* ⭐ use points (cart) */
  if (e.target.id === 'usePts'){
    co.data.usePoints = e.target.checked;
    saveCoDraft();
    if (document.body.dataset.page === 'checkout'){
      try{ if (document.getElementById('coSummaryBox')) document.getElementById('coSummaryBox').innerHTML = coSummaryHTML(); }catch(e){}
    } else {
      renderCartPage();
    }
    return;
  }
  /* coupon apply (cart) */
  if (e.target.id === 'cartCouponBtn'){
    e.preventDefault();
    const v = document.getElementById('cartCoupon') ? document.getElementById('cartCoupon').value.trim() : '';
    co.data.coupon = v;
    saveCoDraft();
    const c = couponFor(v);
    if (!c){ toast('❌ Invalid, expired or fully used coupon'); }
    else if (c.min && cartTotal() < +c.min){ toast('⚠️ Use this coupon above ₹' + c.min); }
    else { toast('🎟️ Coupon ' + c.code + ' applied!' + (couponExpired(c) ? '' : (c.expiry ? ' (valid till ' + c.expiry + ')' : ''))); }
    renderCartPage();
    return;
  }
  /* checkout */
  const cont = e.target.closest('[data-cont]');
  if (cont){
    e.preventDefault();
    if (!coValid()) return;
    co.data.payment = 'upi'; co.data.pmTab = 'online';
    try{ createPendingPaymentOrder(); }catch(e2){}
    if (!goToPayPage()){ co.step = 3; drawCo(); }
    return;
  }
  /* Pay Online button (checkout) -> UPI payment step */
  /* ✏️ V28: EDIT ADDRESS — open the full pre-filled details form */
  const eab = e.target.closest('#editAddrBtn');
  if (eab){ e.preventDefault(); co.editAddr = true; try{ drawCo(); }catch(e2){} return; }
  /* 🚚 V77 — COURIER PICKER. Delegated like #editAddrBtn, so re-rendering the page
     can never attach duplicate listeners. Re-tapping the already-chosen card is a
     no-op (no redraw, no flicker). */
  const cpk = e.target.closest('[data-courier]');
  if (cpk){
    e.preventDefault();
    const id = cpk.dataset.courier;
    if (id && id !== co.data.courier){
      co.data.courier = id;
      try{ saveCoDraft(); }catch(e2){}          /* survives a reload, like the address */
      try{ drawCo(); }catch(e2){}               /* redraws step 1 so the ETA strip moves too */
    }
    return;
  }
  const pon = e.target.closest('[data-payonline]');
  if (pon){
    e.preventDefault();
    co.data.payment = 'upi'; co.data.pmTab = 'online';
    if (!coValid()) return;
    try{ createPendingPaymentOrder(); }catch(e2){}
    if (!goToPayPage()){ co.step = 3; drawCo(); }
    return;
  }
  /* 🚚 V48: COD → pay ONLY the courier charge online to book (saree amount stays cash) */
  const cpay2 = e.target.closest('[data-codpay]');
  if (cpay2){ e.preventDefault(); co.data.payment = 'cod'; if (coValid()){ createPendingPaymentOrder(); co.step = 3; drawCo(); } return; }
  /* 🚚 V48 — COD: pay the COURIER CHARGE online to book, saree amount cash at delivery */
  /* COD - Order on WhatsApp button (checkout) */
  const codwa = e.target.closest('[data-codwa]');
  if (codwa){ e.preventDefault(); co.data.payment = 'cod'; doWaOrder(); return; }
  const back = e.target.closest('[data-back]');
  if (back){ e.preventDefault(); co.step = Math.max(1, (co.step || 1) - 1); drawCo(); return; }
  const pay = e.target.closest('[data-pay]');
  if (pay){ e.preventDefault(); co.data.payment = pay.dataset.pay; drawCo(); return; }
  const place = e.target.closest('[data-place]');
  if (place){ e.preventDefault(); if (place.dataset.place === 'upi') confirmPendingPayment(); else doPlaceOrder(place.dataset.place); return; }
  const cwa = e.target.closest('[data-confirm-wa]');
  if (cwa){ e.preventDefault(); doWaOrder(); return; }
  const copy = e.target.closest('[data-copy]');
  if (copy){ e.preventDefault(); copyText(copy.dataset.copy); return; }
  const pending = e.target.closest('[data-confirm-pending]');
  if (pending){
    e.preventDefault();
    const o = Store.orders.find(x => x.id === pending.dataset.confirmPending);
    if (!o) return;
    /* 💳 V65 — a claim, not a verification (the owner confirms in the panel) */
    o.paidClaimed = true; o.paidConfirmed = false;
    o.paymentClaimedAt = new Date().toISOString();
    o.paymentMarkedAt = o.paymentClaimedAt;
    Store.saveOrders();
    if (FS.enabled()) FS.saveOrder(o).catch(() => {});
    /* 📣 V73 — the toast below used to promise "Payment confirmation sent to
       SK Sarees" while the only write was a guest order UPDATE that the rules
       refuse. Nothing had been sent. Now it really is, and the wording says
       what actually happened. */
    let __r3 = null;
    try{ __r3 = notifyOwnerClaim(o, (o.totals || {}).grand, o.upiRef || ''); }catch(e4){}
    /* 💳 refresh the list (payment block disappears) + any open detail */
    try{ renderOrderList(); }catch(e2){}
    try{ drawPendingQrs(); }catch(e3){}
    showDetail(o);
    claimToast(__r3);
    return;
  }
  /* 💳 Continue Payment (orders tab) — scroll to the QR block & flash it */
  const cpay = e.target.closest('[data-contpay]');
  if (cpay){
    e.preventDefault();
    try{
      const card = cpay.closest('.order-card');
      const box = card && card.querySelector('.oc-paywrap');
      if (box){
        box.classList.add('oc-payflash');
        setTimeout(() => box.classList.remove('oc-payflash'), 2200);
        try{ box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }catch(e4){ box.scrollIntoView(); }
      }
    }catch(e5){}
    return;
  }
  /* 🎨 try-on preview */
  const tr = e.target.closest('#tryOpen');
  if (tr){ e.preventDefault(); openTryOn(byId(currentProductId())); return; }
  /* ⚡ fast order */
  const fo = e.target.closest('#foOpen');
  if (fo){ e.preventDefault(); fastOrderModal(byId(currentProductId())); return; }
  /* 🔁 order again */
  const ro = e.target.closest('[data-reorder]');
  if (ro){ e.preventDefault(); const o = myOrders().find(x => x.id === ro.dataset.reorder) || Store.orders.find(x => x.id === ro.dataset.reorder); if (o) orderAgain(o); return; }
  /* order detail fast toggle */
  const od = e.target.closest('[data-odetail]');
  if (od){
    /* 📡 V79 — the Track-parcel link lives INSIDE the row now; a tap on it must
       open the carrier, not swallow the click into the detail toggle. */
    if (e.target.closest('a[href]')) return;
    e.preventDefault(); toggleDetail(od.dataset.odetail); return;
  }
  const cd = e.target.closest('[data-close-detail]');
  if (cd){ e.preventDefault(); if (openDetailId) toggleDetail(openDetailId); return; }
  /* ❤️ wishlist toggle (cards + product page) — must stop the card link nav */
  const wish = e.target.closest('[data-wish]');
  if (wish){ e.preventDefault(); toggleWish(wish.dataset.wish); return; }
  /* 📤 share product on WhatsApp (family/group) */
  const sw = e.target.closest('[data-share-wa]');
  if (sw){ e.preventDefault(); shareWaProduct(byId(sw.dataset.shareWa)); return; }
  /* ❤️ reel LIKE — heart burst + local count */
  /* ❤️ reel LIKE — global Firestore count (all users see it) */
  const rl = e.target.closest('[data-rplike]');
  if (rl){
    e.preventDefault();
    try{
      const pid = rl.dataset.rplike;
      const reel = rl.closest('.rp-reel');
      const liked = !!LS.get('sk_reel_liked_' + pid, 0);
      setReelLike(pid, !liked, reel);
      if (!liked) toast('❤️ ' + loc('பிடிச்சிருக்க!', 'சూಪிଂசார்வு!', 'இಷ್ட!', 'Loved it!'));
    }catch(e2){}
    return;
  }
  /* 💬 reel COMMENTS — read & post real product reviews */
  const rc = e.target.closest('[data-rpcomment]');
  if (rc){ e.preventDefault(); reelCommentModal(byId(rc.dataset.rpcomment)); return; }
  /* 🔖 reel SAVE — bookmark to wishlist */
  /* 📥 reel SAVE — downloads the saree photo + wish as a greeting card */
  const rs = e.target.closest('[data-rpsave]');
  if (rs){
    e.preventDefault();
    try{
      const reel = rs.closest('.rp-reel');
      saveReelImage(byId(rs.dataset.rpsave), reel ? reel.dataset.q : '');
    }catch(e2){}
    return;
  }
  /* 📲 reel STATUS — full 9:16 WhatsApp status photo (share or download) */
  const rst = e.target.closest('[data-rpstatus]');
  if (rst){
    e.preventDefault();
    try{
      const reel = rst.closest('.rp-reel');
      saveReelStatus(byId(rst.dataset.rpstatus), reel ? reel.dataset.q : '');
    }catch(e2){}
    return;
  }
  /* 🌐 reels LANGUAGE picker */
  const rlb = e.target.closest('[data-rplang]');
  if (rlb){ e.preventDefault(); try{ reelLangModal(); }catch(e2){} return; }
  const rls = e.target.closest('[data-rlang]');
  if (rls){
    e.preventDefault();
    try{
      localStorage.setItem('sk_reels_lang', String(rls.dataset.rlang || 'ta').trim());
      closeModal();
      toast('🌐 ' + ({ ta: 'தமிழ் வாழ்த்துக்கள்!', te: 'తెలుగు శుభాకాంక్షలు!', kn: 'ಕನ್ನಡ ಶುಭಾಶಯಗಳು!', en: 'English wishes!' }[rls.dataset.rlang] || 'Ready!'));
      renderReelsPage();
    }catch(e2){}
    return;
  }
  /* 🧵 COMBO page — pick + size + qty */
  const cpick = e.target.closest('[data-combopick]');
  if (cpick){ e.preventDefault(); comboPick(cpick.dataset.combopick); return; }
  const csize = e.target.closest('[data-combosize]');
  if (csize){ e.preventDefault(); comboSize(String(csize.dataset.combosize || '')); return; }
  const cq2 = e.target.closest('[data-comboqty]');
  if (cq2){ e.preventDefault(); comboQty(+cq2.dataset.comboqty || 1); return; }
  /* 💰 reels EARN — register / dashboard modal (share & earn) */
  const rea = e.target.closest('[data-rpearn]');
  if (rea){
    e.preventDefault();
    try{ reelEarnModal(); }catch(e2){}
    return;
  }
  /* ✍️ post comment from the reel comment box */
  const rp2 = e.target.closest('[data-rpost]');
  if (rp2){
    e.preventDefault();
    try{
      const pid = rp2.dataset.rpost;
      const nm = (document.getElementById('rcName') || {}).value || 'Anonymous';
      const tx = (document.getElementById('rcText') || {}).value || '';
      if (!tx.trim()){ toast('✍️ ' + loc('முதல் கருத்தை எழுதுங்கள்', 'మొదట కామెంట్ రాయండి', 'ಮೊದಲು ಕಾಮೆಂಟ್ ಬರೆಯಿರಿ', 'write your comment first')); return; }
      if (tx.trim().length < 4){ toast('✍️ ' + loc('கொஞ்சம் detail-ஆ எழுதுங்க', 'కొంచెం వివరంగా రాయండి', 'ಸ್ವಲ್ಪ ವಿವರವಾಗಿ ಬರೆಯಿರಿ', 'please write at least 4 characters')); return; }
      const list = LS.get('sk_reviews_' + pid, []);
      const rev = { name: nm, rating: 5, text: tx.trim(), photo: '', verified: !!(Store.profile && Store.profile.address && Store.profile.phone), date: Date.now() };
      list.push(rev); LS.set('sk_reviews_' + pid, list);
      if (FS.enabled()) FS.saveReview(pid, rev).catch(() => {});
      toast('✅ ' + loc('நன்றி! கருத்து பதிவிடப்பட்டது', 'ధన్యవాదాలు! కామెంట్ పోస్ట్ అయింది', 'ಧನ್ಯವಾದಗಳು! ಕಾಮೆಂಟ್ ಆಯಿತು', 'Thank you! Comment posted'));
      reelCommentModal(byId(pid));   /* refresh list */
    }catch(e2){}
    return;
  }
  /* 📢 reel share (photo + wish + link) + reels up/down arrows */
  const rsh = e.target.closest('[data-reelshare]');
  if (rsh){
    e.preventDefault();
    const sec = rsh.closest('.rp-reel');
    shareReel(byId(rsh.dataset.reelshare), sec ? sec.dataset.q : '');
    return;
  }
  const rnav = e.target.closest('[data-rpnav]');
  if (rnav){
    e.preventDefault();
    const wrap = document.getElementById('rpWrap');
    if (wrap){
      const h = wrap.clientHeight || 1;
      if (wrap.scrollBy) wrap.scrollBy({ top: (+rnav.dataset.rpnav) * h, behavior: 'smooth' });
      else wrap.scrollTop += (+rnav.dataset.rpnav) * h;
    }
    return;
  }
  /* 📢 share the whole website (banner image + link) */
  const sst = e.target.closest('[data-sharesite]');
  if (sst){ e.preventDefault(); shareSite(); return; }
  /* 📷 review photo → big zoom in a modal (data: URLs are blocked in new tabs) */
  const rp = e.target.closest('[data-revphoto]');
  if (rp){
    e.preventDefault();
    const im = rp.querySelector('img');
    if (im && im.src) openModal('<img src="' + im.src + '" alt="customer photo" style="width:100%;border-radius:14px;display:block" loading="lazy" decoding="async">');
    return;
  }
  /* 💰 Share & Earn button (product page secondary row) — auto-generates her link */
  const sen = e.target.closest('[data-shareearn]');
  if (sen){ e.preventDefault(); shareEarnProduct(byId(sen.dataset.shareearn)); return; }
  /* ✨ AI Style Quiz (banner + chips + AI assistant) */
  const sqz = e.target.closest('[data-quiz]');
  if (sqz){ e.preventDefault(); openStyleQuiz(); return; }
  /* 📋 lead: visitor clicks a WhatsApp order/chat link with a saved phone */
  const wao = e.target.closest('a[href*="wa.me"], a[href*="api.whatsapp.com"]');
  if (wao){
    try{
      const prof = Store.profile || {};
      if (prof.phone) recordLead(prof.name || '', prof.phone, '');
    }catch(err){}
  }
  /* 📢 viral share to WhatsApp groups */
  const vl = e.target.closest('[data-viral]');
  if (vl){ e.preventDefault(); viralShareProduct(byId(vl.dataset.viral)); return; }
  /* 📥 download saree photo */
  const dlp = e.target.closest('[data-dl-photo]');
  if (dlp){
    e.preventDefault();
    const url = dlp.dataset.dlPhoto;
    try{
      fetch(url).then(r => r.blob()).then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'sk-sarees-photo.jpg';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }).catch(() => { try{ window.open(url, '_blank'); }catch(e2){} });
    }catch(err){ try{ window.open(url, '_blank'); }catch(e2){} }
    return;
  }
  /* 📸 share saree photo on WhatsApp status */
  const ss = e.target.closest('[data-share-status]');
  if (ss){ e.preventDefault(); shareProductStatus(byId(ss.dataset.shareStatus)); return; }
  /* 📍 PIN code delivery check */
  const pcb = e.target.closest('#pinCheckBtn');
  if (pcb){
    e.preventDefault();
    const pin = (document.getElementById('pinCheck') || {}).value || '';
    if (!/^\d{6}$/.test(pin)){ const r = document.getElementById('pinResult'); if (r) r.textContent = '⚠️ Enter a valid 6-digit PIN'; return; }
    const zone = ZONES[deliveryZone(pin)];
    const eUpi = deliveryEstimate(pin, 'upi');
    const eCod = deliveryEstimate(pin, 'cod');
    const r = document.getElementById('pinResult');
    const delBy = eUpi.to ? eUpi.to.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' }) : '';
    if (r) r.innerHTML = '📍 <b>' + esc(zone.name) + '</b><br>' +
      '📦 <b>' + loc('டெலிவரி', 'డెలివరీ', 'ಡೆಲಿವರಿ', 'Delivery by', 'ഡെലിവറി') + ' ' + esc(delBy) + '</b> • ' + esc(deliveryEstimate(pin, 'upi').text || '') + '<br>' +
      '🚚 ' + loc('கூரியர்', 'కొరియర్', 'ಕೊರಿಯರ್', 'Courier', 'കൊറിയർ') + ': <b>' + loc('இலவசம்', 'ఉచితం', 'ಉಚಿತ', 'FREE', 'സൗജന്യം') + ' (₹0)</b> • ' + loc('எல்லா ஆர்டருக்கும்', 'ప్రతి ఆర్డర్‌కు', 'ಪ್ರತಿ ಆರ್ಡರ್‌ಗೆ', 'on every order', 'എല്ലാ ഓർഡറിനും') + '<br>' +
      '✅ Fulfilled by <b>SK SAREES COLLECTION</b>';
    return;
  }
  /* 🔗 copy product link */
  const clk = e.target.closest('[data-copy-link]');
  if (clk){ e.preventDefault(); copyText(clk.dataset.copyLink); return; }
  /* product gallery: tap a thumbnail → switch the big photo */
  const thumb = e.target.closest('[data-thumb]');
  if (thumb){
    e.preventDefault();
    const tImg = thumb.querySelector('img');
    if (tImg){
      const mi = document.getElementById('pdMainImg');
      if (mi) mi.src = tImg.getAttribute('src');
      try{ window.__pdGalIdx = +thumb.dataset.thumb || 0; }catch(e2){}   /* 📄 remember which photo */
      document.querySelectorAll('[data-thumb]').forEach(b => b.classList.toggle('on', b === thumb));
    }
    return;
  }
  /* 📸 tap the big product photo → FULL-SCREEN STORY VIEW (5s progress, tap L/R) */
  if (e.target.closest('#pdMain')){
    e.preventDefault();
    const gal = (window.__pdGallery || []).slice();
    const start = Math.max(0, +window.__pdGalIdx || 0);
    const pdId = currentProductId();
    if (pdId && typeof openQuickView === 'function'){ openQuickView(pdId, start, gal); return; }
    openGalleryViewer(gal, start, e.target.alt || '');
    return;
  }
  /* gallery viewer arrows */
  const gvNav = e.target.closest('[data-gnav]');
  if (gvNav){
    e.preventDefault();
    const track = document.getElementById('gvTrack');
    if (track){
      const w = track.clientWidth || 1;
      if (track.scrollBy) track.scrollBy({ left: (+gvNav.dataset.gnav) * w, behavior: 'smooth' });
      else track.scrollLeft += (+gvNav.dataset.gnav) * w;
    }
    return;
  }
  /* 🔔 Notify Me when back in stock (out-of-stock products) */
  const nt = e.target.closest('[data-notify]');
  if (nt){
    e.preventDefault();
    const p = byId(nt.dataset.notify);
    if (!p) return;
    openModal('<h2 style="font-size:1.1rem;font-weight:800;margin-bottom:8px">🔔 Notify Me — ' + esc(p.name) + '</h2>' +
      '<p class="small muted" style="margin-bottom:10px">This saree is out of stock. Give us your WhatsApp number — we will message you the moment it is back.</p>' +
      '<div class="field"><label>WhatsApp / Mobile *</label><input id="ntPhone" placeholder="10-digit mobile" inputmode="numeric" maxlength="10"></div>' +
      '<button type="button" class="btn btn-maroon" id="ntSave" style="margin-top:8px">🔔 Notify Me</button>');
    document.getElementById('ntSave').addEventListener('click', () => {
      const ph = document.getElementById('ntPhone').value.trim();
      if (!validPhone(ph)){ toast('⚠️ Enter a valid 10-digit number'); return; }
      recordLead('', ph, '');   /* 📋 lead collected */
      /* store locally + open WhatsApp to the store with the request */
      let list = [];
      try{ list = JSON.parse(localStorage.getItem('sk_notify') || '[]'); }catch(e){}
      list.push({ id: p.id, name: p.name, phone: ph, date: Date.now() });
      try{ localStorage.setItem('sk_notify', JSON.stringify(list.slice(-100))); }catch(e){}
      closeModal();
      toast('✅ We will notify you on WhatsApp!');
      try{ window.open(waLink('🔔 Please notify me when this saree is back in stock:\n\n🪡 ' + p.name + '\n(SKU: ' + p.sku + ')\n📱 My number: ' + ph + '\n\nPlease WhatsApp me when available. Thank you!'), '_blank', 'noopener'); }catch(e2){}
    });
    return;
  }
  /* close the zoom overlay */
  const zc = e.target.closest('[data-zoom-close]');
  if (zc){
    const ov = document.querySelector('.img-zoom');
    if (ov) ov.remove();
    document.body.style.overflow = '';
    try{ const gv = document.getElementById('galViewer'); if (gv) gv.remove(); }catch(e2){} return;
  }
  /* input sync for checkout */
});
document.addEventListener('input', function(e){
  if (e.target.id === 'coName') co.data.name = e.target.value;
  else if (e.target.id === 'coPhone') co.data.phone = e.target.value;
  else if (e.target.id === 'coAddr') co.data.address = e.target.value;
  else if (e.target.id === 'coPin') co.data.pincode = e.target.value;
  else if (e.target.id === 'coState') co.data.state = e.target.value;        /* 📍 V65 */
  else if (e.target.id === 'coCoupon') co.data.coupon = e.target.value.toUpperCase().trim();
  else return;
  /* 🔴 V73 — she is fixing the box, so drop its red error state immediately */
  try{ if (e.target.classList) e.target.classList.remove('co-bad'); }catch(e2){}
  /* 🔴 V78 — and give the box its normal example back once she types */
  try{ if (e.target.dataset && e.target.dataset.phOrig !== undefined) e.target.placeholder = e.target.dataset.phOrig; }catch(e2){}
  saveCoDraft();   /* remember address/name/phone/coupon as the user types */
  /* 🚚 V77 — the picker prints per-courier delivery DAYS, which depend on the PIN.
     Without this the days stay blank/stale until the next full redraw. Targeted
     re-render of #courierPick ONLY: a full drawCo() here would rebuild the address
     form and steal focus from the box she is typing in. #coPin is not inside
     #courierPick, so focus is safe. Also refreshes the summary's courier line. */
  try{
    if (e.target.id === 'coPin'){
      const cp = document.getElementById('courierPick');
      if (cp && typeof courierPickerHTML === 'function') cp.outerHTML = courierPickerHTML();
    }
  }catch(e3){}
  /* 🧾 live refresh the order summary (courier by pincode) + perks */
  try{
    if (document.body.dataset.page === 'checkout' && co.step === 1 && document.getElementById('coSummaryBox')){
      const box = document.getElementById('coSummaryBox');
      box.innerHTML = coSummaryHTML();
    }
  }catch(e){}
});

/* ═══════════ V33: home "Find Your Perfect Saree" panel → shop deep-link ═══════════ */
document.addEventListener('click', function(e){
  const b = e.target.closest && e.target.closest('.fp-b');
  if (b){
    e.preventDefault();
    document.querySelectorAll('.fp-b').forEach(x => x.classList.toggle('on', x === b));
    /* ✅ V40: tapping a budget tile searches RIGHT AWAY (no need for FIND SAREE) */
    const qs = new URLSearchParams();
    qs.set('min', b.dataset.fpmin); qs.set('max', b.dataset.fpmax);
    const fab = (document.getElementById('fpFabric') || {}).value;
    const col = (document.getElementById('fpColour') || {}).value;
    const occ = (document.getElementById('fpOcc') || {}).value;
    const av = document.getElementById('fpAvail');
    const bl = document.getElementById('fpBlouse');
    if (fab) qs.set('fabric', fab);
    if (col) qs.set('colour', col);
    if (occ) qs.set('occ', occ);
    if (av && av.checked) qs.set('avail', '1');
    if (bl && bl.checked) qs.set('blouse', '1');
    track('shop_search', { budget: b.dataset.fpmin + '-' + b.dataset.fpmax, from: 'budget_tile' });
    const fpUrl = 'shop.html?' + qs.toString();
    try{ if (window.__testNav){ window.__testNav(fpUrl); return; } }catch(e2){}
    location.href = fpUrl;
    return;
  }
  const go = e.target.closest && e.target.closest('#fpGo');
  if (go){
    e.preventDefault();
    const sel = document.querySelector('.fp-b.on');
    const qs = new URLSearchParams();
    if (sel){ qs.set('min', sel.dataset.fpmin); qs.set('max', sel.dataset.fpmax); }
    const fab = (document.getElementById('fpFabric') || {}).value;
    const col = (document.getElementById('fpColour') || {}).value;
    const occ = (document.getElementById('fpOcc') || {}).value;
    const av = document.getElementById('fpAvail');
    const bl = document.getElementById('fpBlouse');
    if (fab) qs.set('fabric', fab);
    if (col) qs.set('colour', col);
    if (occ) qs.set('occ', occ);
    if (av && av.checked) qs.set('avail', '1');
    if (bl && bl.checked) qs.set('blouse', '1');
    track('shop_search', { fabric: fab || '', colour: col || '', occ: occ || '', budget: sel ? sel.dataset.fpmin + '-' + sel.dataset.fpmax : '', blouse: !!(bl && bl.checked) });
    const fpUrl = 'shop.html' + (qs.toString() ? '?' + qs.toString() : '');
    try{ if (window.__testNav){ window.__testNav(fpUrl); return; } }catch(e2){}   /* test hook */
    location.href = fpUrl;
    return;
  }
  /* ═══ 💳 V50 — PAYMENT METHOD screen handlers ═══════════════════════ */
  /* 🛍️ V54: Sort · Category · Gender · Filters bar on the shop page */
  const msb = e.target.closest && e.target.closest('[data-msbtn]');
  if (msb){ e.preventDefault(); try{ mshopSheet(msb.dataset.msbtn); }catch(err){ } return; }
  const mss = e.target.closest && e.target.closest('[data-mssort]');
  if (mss){
    e.preventDefault();
    shopState.sort = mss.dataset.mssort; shopState.shown = 12;
    try{ closeModal(); }catch(err){}
    const sel = document.getElementById('sFilter'); if (sel) sel.value = shopState.sort;
    updateShopList();
    return;
  }
  const msc2 = e.target.closest && e.target.closest('[data-mscat]');
  if (msc2){
    e.preventDefault();
    shopState.cat = msc2.dataset.mscat || ''; shopState.shown = 12;
    try{ closeModal(); }catch(err){}
    renderShop();
    return;
  }
  /* 🛍️ V68 — filter bottom-sheet controls. Each tap applies immediately and
     repaints the sheet, so the ✓ and the live result count stay truthful;
     Apply/Reset close it. Nothing here can invent a facet value. */
  const msOne = (attr, key) => {
    const el2 = e.target.closest && e.target.closest('[data-' + attr + ']');
    if (!el2) return false;
    e.preventDefault();
    shopState[key] = el2.dataset[attr] || '';
    shopState.shown = 12;
    try{ track('filter_used', { type: 'sheet-' + key, value: shopState[key] || 'all' }); }catch(err){}
    try{ mshopSheet('filters'); }catch(err){ renderShop(); }
    return true;
  };
  if (msOne('msfab', 'fabric')) return;
  if (msOne('mscol', 'colour')) return;
  if (msOne('msocc', 'occ')) return;
  const msb2 = e.target.closest && e.target.closest('[data-msband]');
  if (msb2){
    e.preventDefault();
    const parts = String(msb2.dataset.msband || '').split('-');
    const pb = shopPriceBounds();
    shopState.min = parts[0] ? (+parts[0] || 0) : 0;
    shopState.max = parts[1] ? (+parts[1] || pb.max) : pb.max;
    shopState.shown = 12;
    try{ track('filter_used', { type: 'sheet-price', value: msb2.dataset.msband || 'all' }); }catch(err){}
    try{ mshopSheet('filters'); }catch(err){ renderShop(); }
    return;
  }
  if (e.target.closest && e.target.closest('[data-msavail]')){
    e.preventDefault();
    shopState.avail = !shopState.avail; shopState.shown = 12;
    try{ mshopSheet('filters'); }catch(err){ renderShop(); }
    return;
  }
  /* 👚 V88 — blouse piece toggle in the mobile filter sheet */
  if (e.target.closest && e.target.closest('[data-msblouse]')){
    e.preventDefault();
    shopState.blouse = !shopState.blouse; shopState.shown = 12;
    try{ track('filter_used', { type: 'sheet-blouse', value: shopState.blouse }); }catch(err){}
    try{ mshopSheet('filters'); }catch(err){ renderShop(); }
    return;
  }
  if (e.target.closest && e.target.closest('[data-msreset]')){
    e.preventDefault();
    const pb2 = shopPriceBounds();
    shopState.q = ''; shopState.fabric = ''; shopState.colour = ''; shopState.occ = '';
    shopState.avail = false; shopState.blouse = false; shopState.cat = ''; shopState.min = 0; shopState.max = pb2.max; shopState.shown = 12;
    try{ closeModal(); }catch(err){}
    try{ track('filter_used', { type: 'sheet-reset' }); }catch(err){}
    renderShop();
    return;
  }
  if (e.target.closest && e.target.closest('[data-msapply]')){
    e.preventDefault();
    try{ closeModal(); }catch(err){}
    renderShop();
    try{ const g = document.getElementById('grid'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }catch(err){}
    return;
  }
  /* ⭐ V69 — review button on a delivered order */
  const fbk = e.target.closest && e.target.closest('[data-feedback]');
  if (fbk){ e.preventDefault(); try{ orderReviewModal(fbk.dataset.feedback); }catch(e2){} return; }
  /* the modal itself: pick an item, tap a star, choose a photo */
  const orp = e.target.closest && e.target.closest('[data-orpick]');
  if (orp){ e.preventDefault(); try{ __orr.idx = +orp.dataset.orpick || 0; orderReviewDraw(); }catch(e2){} return; }
  const ors = e.target.closest && e.target.closest('[data-orstar]');
  if (ors){ e.preventDefault(); try{ __orr.stars = +ors.dataset.orstar || 5; orderReviewDraw(); }catch(e2){} return; }
  const org = e.target.closest && e.target.closest('#orGo');
  if (org){ e.preventDefault(); try{ orderReviewSubmit(); }catch(e2){} return; }
  const orw = e.target.closest && e.target.closest('#orWa');
  if (orw){
    e.preventDefault();
    try{
      const o = (Store.orders || []).find(x => x && x.id === __orr.oid) || {};
      const it = (o.items || [])[__orr.idx] || {};
      window.open(waLink('⭐ Hi ' + ((typeof CONFIG !== 'undefined' && CONFIG.storeName) || 'SK Sarees') +
        '! Feedback for order ' + (o.id || '') + ' — ' + (it.name || 'saree') + ': '), '_blank', 'noopener');
      try{ track('review_wa_open', { orderId: o.id || '' }); }catch(e3){}
    }catch(e2){}
    return;
  }
  const rvwC = e.target.closest && e.target.closest('#rvwContinue');
  if (rvwC){
    e.preventDefault();
    if (!coValid()){   /* 🔴 V78 — red placeholders say it; no popup */
      co.editAddr = true;
      /* 🔴 V78b (owner: "red color show" never showed) — drawCo() rebuilds every
         input node, which threw away the .co-bad classes + red placeholders
         coValid() had just painted on the OLD nodes. Repaint on the fresh ones. */
      try{ drawCo(); coPaintBad(coBadFields()); }catch(e2){}
      return;
    }
    co.editAddr = false;
    try{ saveCoDraft(); }catch(e2){}
    /* 💳 V58 (owner request): STEP 1 → PAY PAGE, directly.
       No payment-method screen at all — the store is UPI-only, so the customer
       reviews the order, taps Continue, and lands on pay.html with the exact
       amount. The order is saved first, so nothing is lost. */
    co.data.payment = 'upi';
    co.data.pmTab = 'online';
    try{ createPendingPaymentOrder(); }catch(e2){}
    if (!goToPayPage()){
      /* offline / blocked navigation → show the inline pay screen as a fallback */
      co.step = 3; drawCo();
    }
    return;
  }
  /* 🤝 Ask Friends to Pay — blurred QR → real QR, SHARE sends our pay link
     (checked BEFORE the card, otherwise the card swallows these taps) */
  const pmfT = e.target.closest && e.target.closest('#pmfQrToggle, #pmfQrBlur');
  if (pmfT){
    e.preventDefault();
    const blur = document.getElementById('pmfQrBlur'), box = document.getElementById('pmfQrBox');
    if (blur) blur.style.display = 'none';
    if (box) box.style.display = 'flex';
    setTimeout(() => { try{ drawFriendQR(); }catch(e2){} }, 40);
    return;
  }
  const pmfS = e.target.closest && e.target.closest('#pmfShare');
  if (pmfS){ e.preventDefault(); shareFriendPayLink(); return; }

  const pmp = e.target.closest && e.target.closest('[data-pmpick]');
  if (pmp){
    /* 🐞 V52 FIX: the GPay / PhonePe / Paytm links (and any <a>) live INSIDE the
       option card. Without this guard the card's handler ran first,
       preventDefault()ed the tap and re-drew the card — so the UPI apps never
       opened. Links and inner action buttons are now left alone. */
    if (e.target.closest('a, #pmContinue, #pmfShare, #pmfQrToggle, #pmfQrBlur, .pmx-approw')) return;
    e.preventDefault();
    const kind = pmp.dataset.pmpick;
    co.data.payment = 'upi';                       /* 🚫 V57 COD removed */
    co.data.pmTab = (kind === 'friends') ? 'friends' : 'online';
    try{ saveCoDraft(); }catch(e2){}
    drawCo();
    return;
  }
  const pdt = e.target.closest && e.target.closest('[data-pdtoggle]');
  if (pdt){
    e.preventDefault();
    const det = document.querySelector('.mh-pricedet'); if (det){ det.open = true; try{ det.scrollIntoView({ behavior: 'smooth', block: 'center' }); }catch(e2){ det.scrollIntoView(); } }
    return;
  }
  const pmc = e.target.closest && e.target.closest('#pmContinue');
  if (pmc){
    e.preventDefault();
    if (!coValid()){ try{ co.step = 1; co.editAddr = true; drawCo(); coPaintBad(coBadFields()); }catch(e2){} return; }   /* 🔴 V78 — no popup; V78b repaints the red on the redrawn step-1 form */
    if (co.data.payment === 'cod'){
      try{ doPlaceOrder('cod'); }catch(e2){ toast('⚠️ Could not place the order'); }
      return;
    }
    /* 💳 V57: the shop is UPI-only. CONTINUE opens the real PAY PAGE with this
       order's amount (the order is saved first, so the shop sees it even if the
       customer closes the app before paying). */
    try{ createPendingPaymentOrder(); }catch(e2){}
    goToPayPage();
    return;
  }
  /* 📱 V52: tapping a UPI app — if we are still on the page 1.6 s later, the app
     probably did not open. Say so and point to the QR / any-UPI link. */
  const appTap = e.target.closest && e.target.closest('.pmx-approw, .pg-appbtn, .pm-pay-cta, .py-paybtn');
  if (appTap){
    try{
      setTimeout(function(){
        try{
          if (document.hidden) return;                 /* we left → the app opened */
          if (!document.body || document.body.dataset.page !== 'checkout') return;
          if (isInAppBrowser()){
            toast('📱 Instagram/Facebook browser-ல UPI app திறக்காது — Chrome-ல திறந்து pay பண்ணுங்க அல்லது QR ஸ்கேன் பண்ணுங்க', 6000);
            return;
          }
          toast('📱 App திறக்கலையா? QR ஸ்கேன் பண்ணுங்க அல்லது "வேற எந்த UPI ஆப்பும்" அழுத்துங்கள்', 4200);
          const qr = document.getElementById('pmfQrBlur');
          if (qr && qr.style.display !== 'none'){ try{ qr.scrollIntoView({ behavior: 'smooth', block: 'center' }); }catch(e3){} }
        }catch(e2){}
      }, 1600);
    }catch(e){}
  }
  /* 📷 V41: show the UPI QR only on demand */
  const qrt = e.target.closest && e.target.closest('#pgQrToggle');
  if (qrt){
    e.preventDefault();
    const box = document.getElementById('pgQrBox');
    const blur = document.getElementById('pgQrBlur');
    if (blur) blur.style.display = 'none';
    if (box){
      box.style.display = 'flex';
      setTimeout(() => { try{ drawUpiQR(); }catch(err){} }, 60);
    }
    return;
  }
  /* 📢 V40: WhatsApp group popup */
  const wago = e.target.closest && e.target.closest('#wagOpen');
  if (wago){ e.preventDefault(); openWaGroupPopup(); return; }
  /* 🎁 V39: share-now button → real share + reward */
  const shb = e.target.closest && e.target.closest('[data-sharenow]');
  if (shb){ e.preventDefault(); shareEarnProduct(byId(shb.dataset.sharenow)); return; }
  /* 📸 V39: Wear & Earn claim */
  const wcb = e.target.closest && e.target.closest('[data-wearclaim]');
  if (wcb){ e.preventDefault(); wearClaim(wcb.dataset.wearclaim); return; }
  /* 🎬 V39: video thumbnail → swap the player */
  const vth = e.target.closest && e.target.closest('[data-vid]');
  if (vth){
    e.preventDefault();
    const fr = document.getElementById('pdVidFrame');
    if (fr){ fr.src = 'https://www.youtube.com/embed/' + vth.dataset.vid + '?rel=0&autoplay=1'; }
    document.querySelectorAll('.pd-vid-th').forEach(b => b.classList.toggle('on', b === vth));
    return;
  }

  /* 📍 V49: delivery PIN pill → ask the PIN, remember it for checkout */
  const pinBtn = e.target.closest && e.target.closest('#msPinBtn');
  if (pinBtn){
    e.preventDefault();
    openModal('<div style="text-align:center">' +
      '<div style="font-size:2rem;line-height:1">📍</div>' +
      '<h3 style="margin:8px 0 4px;font-size:1.02rem;font-weight:900;color:#241022">' + loc('எங்க டெலிவரி பண்ணணும்?', 'ఎక్కడికి డెలివరీ చేయాలి?', 'ಎಲ್ಲಿಗೆ ಡೆಲಿವರಿ ಮಾಡಬೇಕು?', 'Where should we deliver?', 'എവിടേക്ക് ഡെലിവറി?') + '</h3>' +
      '<p class="small muted" style="margin:0 0 12px">' + loc('PIN code போட்டா கூரியர் சார்ஜ் + டெலிவரி நாள் தெரியும்.', 'PIN కోడ్ ఇస్తే కొరియర్ ఛార్జ్ + డెలివరీ రోజు తెలుస్తుంది.', 'PIN ಕೋಡ್ ಹಾಕಿದರೆ ಕೊರಿಯರ್ ಶುಲ್ಕ + ಡೆಲಿವರಿ ದಿನ ತಿಳಿಯುತ್ತದೆ.', 'Enter your PIN code to see the courier charge and delivery day.', 'PIN കോഡ് നൽകിയാൽ കൊറിയർ ചാർജും ഡെലിവറി ദിവസവും അറിയാം.') + '</p>' +
      '<input id="msPinIn" inputmode="numeric" maxlength="6" value="' + esc(msPin()) + '" placeholder="637502" style="width:100%;box-sizing:border-box;border:1.5px solid #EDE4F2;border-radius:12px;padding:13px;font-size:1.1rem;letter-spacing:4px;text-align:center;outline:none">' +
      '<button type="button" class="btn btn-maroon" id="msPinSave" style="margin-top:10px;min-height:48px">' + loc('சரி', 'సరే', 'ಸರಿ', 'Confirm', 'ശരി') + '</button>' +
    '</div>');
    const sv = document.getElementById('msPinSave');
    if (sv) sv.addEventListener('click', () => {
      const v = String((document.getElementById('msPinIn') || {}).value || '').replace(/\D/g, '').slice(0, 6);
      if (!/^\d{6}$/.test(v)){ toast('⚠️ 6 இலக்க PIN code போடுங்க'); return; }
      try{
        const dft = JSON.parse(localStorage.getItem('sk_co_draft') || '{}') || {};
        dft.pincode = v; localStorage.setItem('sk_co_draft', JSON.stringify(dft));
      }catch(err){}
      closeModal();
      try{ renderHome(); }catch(err){}
      toast('✅ ' + loc('டெலிவரி PIN சேமிச்சாச்சு', 'డెలివరీ PIN సేవ్ అయింది', 'ಡೆಲಿವರಿ PIN ಉಳಿಸಲಾಗಿದೆ', 'Delivery PIN saved', 'ഡെലിവറി PIN സേവ് ചെയ്തു'));
    });
    return;
  }
  /* 💚 V48: viral kit tiles */
  const vks = e.target.closest && e.target.closest('[data-vkstatus]');
  if (vks){ e.preventDefault(); viralStatus(vks.dataset.vkstatus); return; }
  const vkf = e.target.closest && e.target.closest('[data-vkshare]');
  if (vkf){ e.preventDefault(); viralShare(vkf.dataset.vkshare); return; }
  const vkj = e.target.closest && e.target.closest('[data-vkjoin]');
  if (vkj){ e.preventDefault(); openWaGroupPopup(); return; }
  /* 💰 V45: share panel → reseller / commission box */
  const ej = e.target.closest && e.target.closest('[data-earnjoin]');
  if (ej){ e.preventDefault(); try{ reelEarnModal(); }catch(err2){} return; }
  /* 📞 call-click tracking */
  const tel = e.target.closest && e.target.closest('a[href^="tel:"]');
  if (tel){ track('call_click', {}); }
}, true);


/* 📊 whatsapp_click tracking — any WhatsApp link tap */
document.addEventListener('click', function(e){
  try{
    if (e.target && e.target.closest && e.target.closest('a[href*="wa.me"]')) fbqSafe('whatsapp_click');
  }catch(err){}
});

/* ══════════════════════════════════════════════════════════════════════════
   V47 — AUTOMATIC SUCCESS / FAILED ON THE PAY PAGE
   A UPI app never tells a website "paid" (no gateway), so the honest way is:
     • the customer taps "I've Paid"      → ⏳ Verifying
     • the shop taps "✅ Payment received" → the page flips to ✅ SUCCESS
     • the shop taps "❌ Not received"     → the page shows ❌ FAILED + Try again
   While the pay page is open it re-checks the order every 10 s (one small
   Firestore doc read, max 30 checks ≈ 5 min, stops itself when done).
   ══════════════════════════════════════════════════════════════════════════ */
function payIsRejected(o){
  try{
    if (!o) return false;
    if (o.paymentRejected === true) return true;
    return (String(o.status || '') === 'cancelled' && o.payment === 'upi' && !o.paidConfirmed);
  }catch(e){ return false; }
}
function payStateKey(o){
  try{
    return [String((o && o.status) || ''), !!(o && o.paidConfirmed), !!(o && o.paidClaimed), !!(o && o.paymentRejected)].join('|');
  }catch(e){ return ''; }
}
function payPollStop(){ try{ if (__payPollTimer){ clearTimeout(__payPollTimer); __payPollTimer = null; } }catch(e){} }
function payPollStart(){
  payPollStop();
  __payPollN = 0;
  __payNulls = 0;
  payPollTick();
}
function payPollTick(){
  payPollStop();
  try{
    if (!__payOrder || !__payOrder.id) return;
    if (payIsPaid(__payOrder) || payIsRejected(__payOrder)) return;       /* done — stop */
    if (typeof FS === 'undefined' || !FS.enabled()) return;               /* offline page — manual refresh only */
    if (__payPollN >= __payPollMax) return;                               /* ~5 min then stop (quota) */
    if (document.hidden){ __payPollTimer = setTimeout(payPollTick, __payPollMs); return; }
    __payPollN++;
    paySyncLive(__payOrder.id).then(live => {
      try{
        if (!live){
          __payNulls = (__payNulls || 0) + 1;
          if (__payNulls >= 3) return;      /* cloud not answering → stop (quota + battery) */
        } else {
          __payNulls = 0;
          const before = payStateKey(__payOrder);
          payMerge(live);
          if (payStateKey(__payOrder) !== before){        /* owner confirmed / rejected */
            try{ payRememberLocal(__payOrder); }catch(e){}
            payPaint();                                   /* ✅ SUCCESS or ❌ FAILED appears here */
          } else {
            const lab = document.getElementById('payPollLbl');
            if (lab) lab.textContent = loc('சரிபார்த்துக்கிட்டே இருக்கோம்…', 'తనిఖీ చేస్తున్నాము…', 'ಪರಿಶೀಲಿಸುತ್ತಿದ್ದೇವೆ…', 'Checking…', 'പരിശോധിക്കുന്നു…');
          }
        }
      }catch(e){}
      try{
        if (payIsPaid(__payOrder) || payIsRejected(__payOrder)){ payPollStop(); return; }   /* finished — stop */
        __payPollTimer = setTimeout(payPollTick, __payPollMs);
      }catch(e){}
    });
  }catch(e){}
}
/* manual "check now" (also used when the tab comes back to the front) */
function payCheckNow(){
  try{
    if (!__payOrder || !__payOrder.id) return;
    if (typeof FS === 'undefined' || !FS.enabled()){
      toast(loc('இந்த லிங்க் offline-ல திறந்திருக்கு — WhatsApp-ல confirm பண்ணுவோம்', 'ఆఫ్లైన్ లింక్ — WhatsApp లో నిర్ధారిస్తాము', 'ಆಫ್ಲೈನ್ ಲಿಂಕ್ — WhatsApp ನಲ್ಲಿ ದೃಢೀಕರಿಸುತ್ತೇವೆ', 'This link is offline — we will confirm on WhatsApp', 'ഓഫ്ലൈൻ ലിങ്ക് — WhatsApp-ൽ സ്ഥിരീകരിക്കും'));
      return;
    }
    const lab = document.getElementById('payPollLbl');
    if (lab) lab.textContent = loc('சரிபார்த்துக்கிட்டே இருக்கோம்…', 'తనిఖీ చేస్తున్నాము…', 'ಪರಿಶೀಲಿಸುತ್ತಿದ್ದೇವೆ…', 'Checking…', 'പരിശോധിക്കുന്നു…');
    paySyncLive(__payOrder.id).then(live => {
      if (live){
        payMerge(live);
        try{ payRememberLocal(__payOrder); }catch(e){}
        payPaint();
        if (!payIsPaid(__payOrder) && !payIsRejected(__payOrder)){
          toast(loc('⏳ இன்னும் confirm ஆகல — கொஞ்சம் நேரம் கழித்து பாருங்கள்', '⏳ ఇంకా నిర్ధారణ కాలేదు — కొంతసేపటి తర్వాత చూడండి', '⏳ ಇನ್ನೂ ದೃಢೀಕರಣವಾಗಿಲ್ಲ — ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ನೋಡಿ', '⏳ Not confirmed yet — please check again in a little while', '⏳ ഇനിയും സ്ഥിരീകരിച്ചിട്ടില്ല — കുറച്ചു കഴിഞ്ഞ് നോക്കൂ'));
        }
      } else {
        payPollTick();
      }
    });
  }catch(e){}
}

/* ══════════════════════════════════════════════════════════════════════════
   V46 — PAY PAGE (pay.html?o=ORDER&d=SNAPSHOT)
   The shop creates the order manually (WhatsApp order) in Admin → 📝 Manual
   Order and sends this link. The customer sees the exact items, courier and
   total, pays by UPI (QR / GPay / PhonePe / Paytm), then taps "I've Paid" —
   which marks the order and messages the shop on WhatsApp for verification.
   ══════════════════════════════════════════════════════════════════════════ */
var __payOrder = null;          /* the order currently on screen */
var __payPollTimer = null, __payPollN = 0, __payPollMax = 30, __payPollMs = 10000, __payForce = false;
var __payLive = false;          /* true once Firestore answered */
var __payDone = false;          /* customer already tapped "I've paid" */

/* 🔑 V73 — one unguessable token per order. Called on the order object just
   before it is saved, so the SAME token ends up in the Firestore order doc
   (which only the owner can read) and in the payment link (which the customer
   holds). Reused, never regenerated, if the order already carries one. */
function payTokenFor(o){
  try{
    if (!o) return '';
    const t0 = String(o.payToken || '');
    if (/^[A-Za-z0-9]{20,64}$/.test(t0)) return t0;
    const t = (typeof genPayToken === 'function') ? genPayToken() : '';
    if (t) o.payToken = t;
    return t || '';
  }catch(e){ return ''; }
}
/* which token does THIS pay page watch? URL first (that is the link the owner
   sent), then the order object, then this device's own saved copy — so an
   order re-opened from "My Orders" still auto-confirms. */
function payTokenOf(o){
  const okRe = /^[A-Za-z0-9]{20,64}$/;
  let t = '';
  try{ t = String(safeParams().get('t') || ''); }catch(e){}
  if (!okRe.test(t)){ try{ t = String((o && o.payToken) || ''); }catch(e){} }
  if (!okRe.test(t)){
    try{ const lc = payLocalCopy(o && o.id); t = String((lc && lc.payToken) || ''); }catch(e){}
  }
  return okRe.test(t) ? t : '';
}
var __payUnwatch = null;
var __payToken = '';
function payWatchTokenStop(){ try{ if (__payUnwatch){ __payUnwatch(); __payUnwatch = null; } }catch(e){} }
/* 🔑 V73 — the real fix behind "admin payment received click panna page
   automatic ah order success page poidanum".
   The customer's page could never see the verdict before: `orders` is
   readable by admins only (and must stay that way — order ids are guessable,
   so a public read would leak names, mobiles and addresses). This listens to
   the verdict-only doc instead, which the OWNER's tap writes.
   Note the flags below are set ONLY from that owner-writable doc — never from
   anything the customer herself did, which is the whole point of the V65
   claim/confirm split. */
function payWatchTokenStart(){
  payWatchTokenStop();
  try{
    if (typeof FS === 'undefined' || !FS.enabled() || !FS.listenPayStatus) return;
    __payToken = payTokenOf(__payOrder);
    if (!__payToken) return;              /* pre-V73 link → the old poll covers it */
    __payUnwatch = FS.listenPayStatus(__payToken, st => {
      try{
        if (!st || !__payOrder) return;
        if (st.paid === true){
          __payOrder.paidConfirmed = true;
          __payOrder.paidClaimed = true;
          __payOrder.paymentRejected = false;
          if (String(__payOrder.status || '') === 'pending') __payOrder.status = 'confirmed';
          window.__payOrder = __payOrder;
          try{ payRememberLocal(__payOrder); }catch(e){}
          payPollStop(); payWatchTokenStop();
          payPaint();                     /* ✅ SUCCESS page — no tap, no reload */
          try{ window.scrollTo({ top: 0, behavior: 'smooth' }); }catch(e){}
        } else if (st.rejected === true){
          __payOrder.paymentRejected = true;
          __payOrder.paidConfirmed = false;
          if (String(__payOrder.status || '') === 'confirmed') __payOrder.status = 'pending';
          window.__payOrder = __payOrder;
          try{ payRememberLocal(__payOrder); }catch(e){}
          payPollStop(); payWatchTokenStop();
          payPaint();                     /* ❌ FAILED + retry */
          try{ window.scrollTo({ top: 0, behavior: 'smooth' }); }catch(e){}
        }
        /* 📡 V79 — the pay-link page hears the status mirror live too */
        if (st.st || st.awb || st.del === true){
          if (st.st){
            __payOrder.status = st.st;
            const atIso = (st.at && st.at.toISOString) ? st.at.toISOString() : new Date().toISOString();
            if (st.st === 'confirmed') __payOrder.confirmedAt = __payOrder.confirmedAt || atIso;
            if (st.st === 'packed') __payOrder.packedAt = __payOrder.packedAt || atIso;
            if (st.st === 'shipped') __payOrder.dispatchedAt = __payOrder.dispatchedAt || atIso;
            if (st.st === 'delivered') __payOrder.deliveredAt = __payOrder.deliveredAt || atIso;
            if (st.st === 'cancelled') __payOrder.cancelledAt = __payOrder.cancelledAt || atIso;
          }
          if (st.awb) __payOrder.trackingNo = st.awb;
          if (st.cn) __payOrder.courierName = st.cn;
          if (st.del === true) __payOrder.deletedByShop = true;
          window.__payOrder = __payOrder;
          try{ payRememberLocal(__payOrder); }catch(e){}
          payPaint();
        }
      }catch(e){}
    }, () => { /* rules refused / offline — the poll below still runs */ });
  }catch(e){}
}
function payParseOrder(){
  try{
    const sp = safeParams();
    const oid = sp.get('o') || '';
    const snap = PayLink.dec(sp.get('d') || '');
    return PayLink.fromPayload(oid, snap);
  }catch(e){ return null; }
}
/* pull the LIVE copy (one Firestore read — free quota friendly) */
function paySyncLive(id){
  return new Promise(resolve => {
    try{
      if (!id || typeof FS === 'undefined' || !FS.enabled()) return resolve(null);
      FS.getOrder(id).then(o => resolve(o || null)).catch(() => resolve(null));
      setTimeout(() => resolve(null), 6000);      /* never let the page hang */
    }catch(e){ resolve(null); }
  });
}
function payMerge(live){
  try{
    if (!live) return;
    const base = __payOrder || {};
    const merged = Object.assign({}, base, live);
    merged.customer = Object.assign({}, base.customer || {}, live.customer || {});
    merged.totals = Object.assign({}, base.totals || {}, live.totals || {});
    if (!(merged.items && merged.items.length)) merged.items = base.items || [];
    __payOrder = merged;
    window.__payOrder = merged;
  }catch(e){}
}
function payIsPaid(o){
  try{
    const st = String((o && o.status) || '');
    return !!(o && (o.paidConfirmed === true || /confirm|packed|ship|deliver|complete/i.test(st)) && st !== 'pending' && st !== 'cancelled');
  }catch(e){ return false; }
}
function payIsClaimed(o){
  try{
    if (__payDone) return true;
    return !!(o && (o.paidClaimed === true || o.paymentClaimed === true));
  }catch(e){ return false; }
}
function renderPayPage(){
  const app = document.getElementById('app'); if (!app) return;
  let o = payParseOrder();
  if (!o || (!o.id && !(o.items || []).length)){
    app.innerHTML =
      '<div class="wrap py-wrap"><div class="py-card py-empty">' +
        '<div class="py-empty-ic">🔗</div>' +
        '<h1>' + loc('லிங்க் வேலை செய்யல', 'లింక్ పనిచేయడం లేదు', 'ಲಿಂಕ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ', 'This payment link is not valid', 'ലിങ്ക് പ്രവർത്തിക്കുന്നില്ല') + '</h1>' +
        '<p class="py-muted">' + loc('லிங்க் முழுவதையும் copy பண்ணி மறுபடியும் திறக்கவும். இல்லைனா நேரடியா WhatsApp-ல கேளுங்க.', 'లింక్ మొత్తం కాపీ చేసి మళ్ళీ తెరవండి. లేదా WhatsApp లో అడగండి.', 'ಲಿಂಕ್ ಪೂರ್ಣ ಕಾಪీ ಮಾಡಿ ಮತ್ತೆ ತೆರೆಯಿರಿ. ಅಥವಾ WhatsApp ನಲ್ಲಿ ಕೇಳಿ.', 'Please open the full link again — or just ask us on WhatsApp.', 'ലിങ്ക് മുഴുവൻ പകർത്തി വീണ്ടും തുറക്കൂ. അല്ലെങ്കിൽ WhatsApp-ൽ ചോദിക്കൂ.') + '</p>' +
        '<a class="btn btn-wa" style="width:100%;min-height:50px" href="' + waLink('Hi SK Sarees! My payment link is not opening. Please resend it. 🙏') + '" target="_blank" rel="noopener">💬 ' + loc('WhatsApp-ல் கேளுங்கள்', 'WhatsApp లో అడగండి', 'WhatsApp ನಲ್ಲಿ ಕೇಳಿ', 'Ask on WhatsApp', 'WhatsApp-ൽ ചോദിക്കൂ') + '</a>' +
      '</div></div>';
    return;
  }
  /* 💳 V67 — seed with this device's own copy, then let the cloud override it */
  try{
    const lc = payLocalCopy(o.id);
    if (lc){
      const linkCustomer = (o.customer || {});
      o = Object.assign({}, o, lc);
      o.customer = Object.assign({}, lc.customer || {}, linkCustomer);
      /* a full timestamp beats the link's YYYY-MM-DD (the expiry maths needs it) */
      if (!/T/.test(String(o.date || '')) && /T/.test(String(lc.date || ''))) o.date = lc.date;
    }
  }catch(e){}
  __payOrder = o; window.__payOrder = o;
  payPaint();
  payWatchTokenStart();                 /* 🔑 V73 — instant verdict from the owner's tap */
  payPollStart();                       /* 🔄 fallback for links with no token */
  /* live status — one read, silent, never blocks */
  paySyncLive(o.id).then(live => {
    if (!live) return;
    __payLive = true;
    payMerge(live);
    try{ payRememberLocal(__payOrder); }catch(e){}
    payPaint();
    payPollTick();
  });
}
/* keep the order on the customer's own device so "My Orders" shows it too */
/* 💳 V67 — the same customer, same device, re-opening her own payment link.
   The URL snapshot is stateless on purpose (it carries no payment flags), so
   without this she would see "PAYMENT PENDING" forever and might pay twice.
   We therefore seed the page with THIS DEVICE's own copy of the order — the
   one payRememberLocal() wrote when she claimed it — before the live
   Firestore read arrives and overrides everything.
   Safety: only this device's own flags are used, never another order's data,
   and the live copy always wins (payMerge). It can only ever move the page
   from "pay again" towards "we are checking" — it can never confirm a
   payment, because `paidConfirmed` here is only what the cloud already told
   this device on an earlier visit. */
function payLocalCopy(id){
  try{
    if (!id) return null;
    const list = (typeof Store !== 'undefined' && Store.orders) || [];
    const l = list.find(x => x && String(x.id) === String(id));
    if (!l) return null;
    const out = {};
    ['date', 'status', 'payment', 'paidClaimed', 'paidClaimedAt', 'paidClaimAmount',
     'paidConfirmed', 'paymentRejected', 'paymentRejectedAt', 'upiRef', 'totals', 'items', 'customer']
      .forEach(k => { if (l[k] !== undefined && l[k] !== null && l[k] !== '') out[k] = l[k]; });
    return Object.keys(out).length ? out : null;
  }catch(e){ return null; }
}
function payRememberLocal(o){
  try{
    if (!o || !o.id) return;
    if (!Store.orders) Store.orders = [];
    const ex = Store.orders.find(x => x && x.id === o.id);
    const copy = {
      id: o.id, date: o.date || new Date().toISOString(), items: (o.items || []).map(i => ({ id: i.id, name: i.name, price: +i.price || 0, qty: +i.qty || 1, colour: i.colour || '', sleeve: i.sleeve || '' })),
      customer: { name: (o.customer || {}).name || '', phone: (o.customer || {}).phone || '', address: (o.customer || {}).address || '', pincode: (o.customer || {}).pincode || '', city: (o.customer || {}).city || '', district: (o.customer || {}).district || '', state: (o.customer || {}).state || '' },
      courier: o.courier || '', courierName: o.courierName || '', trackingNo: o.trackingNo || '',   /* 🚚 V77 */
      payment: o.payment || 'upi', totals: o.totals || {}, status: o.status || 'pending',
      paidConfirmed: !!o.paidConfirmed, paidClaimed: !!(o.paidClaimed || __payDone),
      source: o.source || 'manual', device: deviceId()
    };
    if (ex) Object.assign(ex, copy); else Store.orders.push(copy);
    Store.saveOrders();
  }catch(e){}
}
/* ══════════════════════════════════════════════════════════════════════════
   V67 — PREMIUM UPI PAYMENT PAGE (pay.html)
   ──────────────────────────────────────────────────────────────────────────
   Complete redesign of the customer payment page: deep-emerald + gold trust
   design, five honest payment states, app-picker deep links, show/hide +
   downloadable QR, a confirmation dialog before any "I've paid" claim, an
   order-details accordion with real images and totals, a trust section and a
   sticky mobile CTA.

   NOTHING about the money changed:
     · the amount always comes from the order (URL snapshot first, then the
       LIVE Firestore copy overrides it — a tampered or stale link can never
       show a cheaper price than the shop's records);
     · "I've paid" is still only a CLAIM (`paidClaimed`). `paidConfirmed` is
       set by the owner in the admin panel after seeing the UPI credit;
     · the QR and every deep link are built from `upiLink()` / `upiAppLink()`
       with CONFIG.upiId and the order's own due amount;
     · polling (`payPollStart/Tick`), `payParseOrder`, `paySyncLive`,
       `payRememberLocal`, `payMerge` and the WhatsApp verification message
       all keep working exactly as before.
   ══════════════════════════════════════════════════════════════════════════ */
var __payClaimBusy = false;      /* one claim write at a time, ever */
var __paySnapDue = null;         /* amount the link itself carried */

function payAgeHours(o){
  try{
    const d = new Date((o && (o.date || o.createdAt)) || '');
    if (isNaN(d.getTime())) return 0;
    return (Date.now() - d.getTime()) / 36e5;
  }catch(e){ return 0; }
}
/* EXPIRED = nobody paid, nobody claimed, nobody rejected, and the link is old.
   A soft state: the customer can still continue (sales first), but they are
   told the link is old and asked to confirm with the shop. */
function payIsExpired(o){
  try{
    if (!o || payIsPaid(o) || payIsClaimed(o) || payIsRejected(o)) return false;
    return payAgeHours(o) > (+CONFIG.payExpireHours || 72);
  }catch(e){ return false; }
}
/* order of truth: the OWNER's verification always wins over anything the
   customer clicked, so `paid` is checked first and a claim can never hide a
   rejection. `__payForce` is set only by the customer's own "try again" /
   "continue anyway" button, and it only lifts a SOFT state (rejected /
   expired) — never `paid`, never the claim itself. */
function payStateOf(o){
  if (payIsPaid(o)) return 'paid';
  if (payIsClaimed(o)) return 'verifying';
  if (payIsRejected(o) && !__payForce) return 'failed';
  if (payIsExpired(o) && !__payForce) return 'expired';
  return 'pending';
}
function payQtyOf(o){ try{ return ((o && o.items) || []).reduce((s, i) => s + (+i.qty || 1), 0); }catch(e){ return 0; } }
function payDiscOf(o){
  const t = (o && o.totals) || {};
  return (+t.discount || 0) + (+t.bundle || 0) + (+t.online || 0) + (+t.pts || 0);
}
function payItemImg(i){
  try{
    if (i && i.img) return i.img;
    const p = (typeof byId === 'function') ? byId(i && i.id) : null;
    if (p && p.img) return p.img;
    /* 🖼 V91 — payment-link snapshots carry only [name, price, qty], so byId()
       misses and the pay page showed no saree photo. Match the catalogue by
       exact name (the one field the link always keeps) and borrow its photo. */
    const nm = String((i && i.name) || '').trim();
    if (nm){
      const hit = (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).find(x => String(x.name || '').trim() === nm);
      if (hit && hit.img) return hit.img;
    }
    return '';
  }catch(e){ return ''; }
}
function payMobileUa(){
  try{ return /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(navigator.userAgent || ''); }catch(e){ return false; }
}
const PY2_IC = {
  lock: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z"/></svg>',
  tick: '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="#0E9F5A" stroke-width="3"/><path d="M14 27l8 8 16-17" fill="none" stroke="#0E9F5A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cross: '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="#C1191F" stroke-width="3"/><path d="M17 17l18 18M35 17L17 35" fill="none" stroke="#C1191F" stroke-width="4" stroke-linecap="round"/></svg>',
  clock: '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24" fill="none" stroke="#B7791F" stroke-width="3"/><path d="M26 14v13l9 5" fill="none" stroke="#B7791F" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4Zm-1 15-3.5-3.5 1.41-1.41L11 13.17l4.59-4.58L17 10l-6 6Z"/></svg>',
};

/* ── QR: reveal / hide / download ─────────────────────────────────────────── */
function payRevealQr(due, note){
  /* 💳 V69 — opens the QR FULL SCREEN (sharp) instead of unfolding it inline.
     The blurred mini preview stays on the page behind the overlay. */
  try{
    const box = document.getElementById('payQrBox');
    if (!box) return;
    box.hidden = false;
    box.classList.add('show');
    try{ document.body.classList.add('py2-lock'); }catch(e){}
    setTimeout(() => { try{ drawPayQR(due, note); }catch(e){} }, 30);
    try{ track('pay_qr_open', { order: ((__payOrder || {}).id || '') }); }catch(e){}
  }catch(e){}
}
function payHideQr(){
  try{
    const box = document.getElementById('payQrBox');
    if (box){ box.hidden = true; box.classList.remove('show'); }
    try{ document.body.classList.remove('py2-lock'); }catch(e){}
  }catch(e){}
}
function payDownloadQr(){
  const box = document.getElementById('payQr');
  const svg = box && box.querySelector('svg');
  if (!svg){
    payRevealQr(PayLink.amountDue(__payOrder || {}), 'Order ' + ((__payOrder || {}).id || '') + ' SK Sarees');
    toast(loc('முதல்ல QR-ஐ காட்டுங்கள்', 'ముందు QR చూపండి', 'ಮೊದಲು QR ತೋರಿಸಿ', 'Show the QR first, then download', 'ആദ്യം QR കാണിക്കൂ'));
    return;
  }
  try{
    const xml = new XMLSerializer().serializeToString(svg);
    const url = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(xml)));
    const im = new Image();
    im.onload = () => {
      try{
        const c = document.createElement('canvas'); c.width = 680; c.height = 680;
        const x = c.getContext('2d');
        x.fillStyle = '#ffffff'; x.fillRect(0, 0, 680, 680);
        x.drawImage(im, 40, 40, 600, 600);
        const a = document.createElement('a');
        a.href = c.toDataURL('image/png');
        a.download = 'SK-Sarees-UPI-QR-' + String((__payOrder || {}).id || 'order').replace(/[^A-Za-z0-9_-]/g, '') + '.png';
        document.body.appendChild(a); a.click(); a.remove();
        toast('⬇️ ' + loc('QR download ஆகுது', 'QR డౌన్‌లోడ్ అవుతోంది', 'QR ಡನ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ', 'QR downloaded', 'QR ഡൗൺലോഡ് ആയി'));
      }catch(e){ toast('⚠️ ' + loc('QR export ஆகல', 'QR ఎగుమతి కాలేదు', 'QR ರಫ್ತು ಆಗಲಿಲ್ಲ', 'Could not export the QR', 'QR എക്സ്പോർട്ട് ആയില്ല')); }
    };
    im.onerror = () => toast('⚠️ ' + loc('QR export ஆகல', 'QR ఎగుమతి కాలేదు', 'QR ರಫ್ತು ಆಗಲಿಲ್ಲ', 'Could not export the QR', 'QR എക്സ്പോർട്ട് ആയില്ല'));
    im.src = url;
  }catch(e){ toast('⚠️ Could not export the QR'); }
}

/* ── the "I've paid" confirmation dialog ──────────────────────────────────── */
function payOpenClaim(o, due){
  if (__payClaimBusy) return;
  if (payIsClaimed(o) || __payDone){
    toast(loc('ஏற்கனவே சொல்லிட்டீங்க — நாங்க check பண்றோம் ⏳', 'ఇప్పటికే చెప్పారు — మేము చెక్ చేస్తున్నాం ⏳', 'ಈಗಾಗಲೇ ಹೇಳಿದ್ದೀರಿ — ನಾವು ಪರಿಶೀಲಿಸುತ್ತಿದ್ದೇವೆ ⏳', 'Already submitted — we are verifying ⏳', 'ഇതിനകം അറിയിച്ചു — ഞങ്ങൾ പരിശോധിക്കുന്നു ⏳'));
    payPaint();
    return;
  }
  try{
    openModal('<div class="py2-cl">' +
      '<div class="py2-cl-h">' + PY2_IC.shield + '<b>' +
        loc('பணம் செலுத்திவிட்டீர்களா?', 'చెల్లించేశారా?', 'ಪಾವತಿಸಿದ್ದೀರಾ?', 'Confirm your payment', 'പേയ്മെന്റ് സ്ഥിരീകരിക്കുക') + '</b></div>' +
      '<p class="py2-cl-amt"><small>' + loc('செலுத்திய தொகை', 'చెల్లించిన మొత్తం', 'ಪಾವತಿಸಿದ ಮೊತ್ತ', 'Amount paid', 'പേയ്മെന്റ് തുക') + '</small><b><small>₹</small>' + Math.round(+due || 0).toLocaleString('en-IN') + '</b></p>' +
      '<p class="py2-cl-oid">#' + esc(o.id || '') + '</p>' +
      '<label class="py2-cl-f"><span>' + loc('UPI / UTR reference (optional)', 'UPI / UTR రిఫరెన్స్ (ఐచ్ఛికం)', 'UPI / UTR ಉಲ್ಲೇಖ (ಐಚ್ಛಿಕ)', 'UPI / UTR reference (optional)', 'UPI / UTR റഫറൻസ് (ഐച്ഛികം)') + '</span>' +
        '<input id="py2Ref" type="text" inputmode="numeric" maxlength="22" autocomplete="off" placeholder="e.g. 4172 8839 2210"></label>' +
      '<label class="py2-cl-chk"><input type="checkbox" id="py2Chk">' +
        '<span>' + loc('என் UPI app-லிருந்து பணம் போனதை உறுதி செய்கிறேன். SK Sarees UPI credit-ஐ verify பண்ணிய பிறகே ஆர்டர் confirm ஆகும்.',
                      'నా UPI యాప్ నుంచి డబ్బు వెళ్లిందని నిర్ధారిస్తున్నాను. SK Sarees verify చేసిన తర్వాతే ఆర్డర్ కన్ఫర్మ్ అవుతుంది.',
                      'ನನ್ನ UPI ಆ್ಯಪ್‌ನಿಂದ ಹಣ ಹೋಗಿದೆ ಎಂದು ದೃಢೀಕರಿಸುತ್ತೇನೆ. SK Sarees ಪರಿಶೀಲಿಸಿದ ನಂತರವೇ ಆರ್ಡರ್ ದೃಢವಾಗುತ್ತದೆ.',
                      'I confirm the money has left my UPI app. My order is confirmed only after SK Sarees verifies the UPI credit.',
                      'എന്റെ UPI ആപ്പിൽ നിന്ന് പണം പോയെന്ന് ഞാൻ സ്ഥിരീകരിക്കുന്നു. SK Sarees പരിശോധിച്ച ശേഷം മാത്രമേ ഓർഡർ സ്ഥിരീകരിക്കൂ.') + '</span></label>' +
      '<p class="py2-cl-note">' + loc('தவறுதலா tap பண்ணிட்டீங்களா? கவலை வேண்டாம் — இந்த box-ஐ மூடிடுங்க, எதுவும் save ஆகாது.',
                                      'పొరపాటున నొక్కారా? చింత వద్దు — ఈ బాక్స్ మూసేయండి, ఏదీ సేవ్ అవదు.',
                                      'ತಪ್ಪಿ ಒತ್ತಿದಿರಾ? ಚಿಂತೆ ಬೇಡ — ಈ ಬಾಕ್ಸ್ ಮುಚ್ಚಿ, ಏನೂ ಸೇವ್ ಆಗುವುದಿಲ್ಲ.',
                                      'Tapped by mistake? Just close this box — nothing is saved until you confirm.',
                                      'തെറ്റി അമർത്തിയോ? ഈ ബോക്സ് അടയ്ക്കൂ — ഒന്നും സേവ് ആവില്ല.') + '</p>' +
      '<div class="py2-cl-b">' +
        '<button type="button" class="py2-cl-go" id="py2Go" disabled>✅ ' + loc('ஆம், pay பண்ணிட்டேன்', 'అవును, చెల్లించేశాను', 'ಹೌದು, ಪಾವತಿಸಿದ್ದೇನೆ', 'Yes, I have paid', 'അതെ, പേ ചെയ്തു') + '</button>' +
        '<button type="button" class="py2-cl-x" data-close>' + loc('இல்லை, இன்னும் pay பண்ணல', 'ఇంకా చెల్లించలేదు', 'ಇಲ್ಲ, ಇನ್ನೂ ಪಾವತಿಸಿಲ್ಲ', 'Not yet', 'ഇല്ല, ഇതുവരെ ഇല്ല') + '</button>' +
      '</div>' +
    '</div>');
    const chk = document.getElementById('py2Chk');
    const go = document.getElementById('py2Go');
    if (chk && go) chk.addEventListener('change', () => { go.disabled = !chk.checked; });
    if (go) go.addEventListener('click', () => {
      const ref = String((document.getElementById('py2Ref') || {}).value || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 22);
      payDoClaim(o, due, ref);
    });
  }catch(e){ payDoClaim(o, due, ''); }   /* modal unavailable → never strand the customer */
}
/* 📣 V73 — the ONE place an "I've Paid" tap reaches the shop.
   It does two things, because either can fail on its own:
     1. `payment_claims/{orderId}` — the write-only channel a GUEST is allowed
        to create. The admin Orders tab merges it in (amount + UTR + phone), so
        the claim survives even when the order update is refused by the rules.
     2. a pre-filled WhatsApp to the owner's own number (CONFIG.waNumber).
        WhatsApp cannot be sent silently from a website — she presses Send
        once — so the returned flag says whether the window really opened, and
        callers must not claim it was "sent" when it did not.
   `paidConfirmed` is NEVER touched here: only the owner's verdict sets that. */
function notifyOwnerClaim(o, due, ref){
  const out = { claim: false, wa: false, url: '' };
  try{
    if (!o || !o.id) return out;
    const amt = Math.round(+due || +((o.totals || {}).grand) || 0);
    try{
      if (typeof FS !== 'undefined' && FS.enabled() && FS.claimPayment){
        const pr = FS.claimPayment(o.id, {
          amount: amt, ref: ref || '',
          phone: ((o.customer || {}).phone || ''), name: ((o.customer || {}).name || '')
        });
        if (pr && pr.then) pr.then(ok => { out.claim = ok === true; }, () => {});
      }
    }catch(e){}
    const msg = (typeof TPL_PAID_CLAIM === 'function')
      ? TPL_PAID_CLAIM(o, amt, ref)
      : ('✅ Payment done — Order #' + o.id + ' — ' + money(amt));
    try{
      out.url = waLink(msg);
      const w = window.open(out.url, '_blank', 'noopener');
      out.wa = !!w;
    }catch(e){}
  }catch(e){}
  return out;
}
/* honest wording — never "sent" unless something really was */
function claimToast(r){
  try{
    if (r && r.wa) toast(loc('✅ WhatsApp திறந்துச்சு — Send அழுத்துங்க, shop verify பண்ணும்',
                             '✅ WhatsApp తెరిచింది — Send నొక్కండి',
                             '✅ WhatsApp ತೆರೆದಿದೆ — Send ಒತ್ತಿ',
                             '✅ WhatsApp opened — press Send so the shop can verify',
                             '✅ WhatsApp തുറന്നു — Send അമർത്തുക'));
    else toast(loc('⚠️ WhatsApp திறக்கல — கீழே இருக்கற 💬 button-ஐ tap பண்ணுங்க',
                   '⚠️ WhatsApp తెరవలేదు — కింద 💬 బటన్ నొక్కండి',
                   '⚠️ WhatsApp ತೆರೆಯಲಿಲ್ಲ — ಕೆಳಗಿನ 💬 ಬಟನ್ ಒತ್ತಿ',
                   '⚠️ WhatsApp did not open — tap the 💬 button below',
                   '⚠️ WhatsApp തുറന്നില്ല — താഴെയുള്ള 💬 ബട്ടൺ അമർത്തുക'));
  }catch(e){}
}
/* the ONLY place a claim is written. `paidConfirmed` is NEVER touched here. */
function payDoClaim(o, due, ref){
  if (__payClaimBusy) return;
  __payClaimBusy = true;
  const btn = document.getElementById('py2Go');
  if (btn){ btn.disabled = true; btn.textContent = '⏳ ' + loc('அனுப்புறோம்…', 'పంపుతున్నాం…', 'ಕಳುಹಿಸುತ್ತಿದ್ದೇವೆ…', 'Sending…', 'അയയ്ക്കുന്നു…'); }
  try{
    __payDone = true;
    const stamp = new Date().toISOString();
    const extra = { paidClaimed: true, paidClaimedAt: stamp, paidClaimAmount: due };
    if (ref) extra.upiRef = ref;                       /* 🧾 shows up in the admin */
    try{ if (typeof FS !== 'undefined' && FS.enabled()) FS.updateStatus(o.id, o.status || 'pending', extra).catch(() => {}); }catch(e){}
    /* 💳 V67 — the rules only let a guest CREATE an order, so the update above
       can be refused. `payment_claims/{orderId}` is the write-only channel that
       always reaches the owner's Orders tab (amount + UTR + phone + name).
       📣 V73 — folded into notifyOwnerClaim() so all three "I've Paid" buttons
       behave identically (this one already worked; the other two did not). */
    const __claim = notifyOwnerClaim(o, due, ref);
    o.paidClaimed = true; o.paidClaimedAt = stamp; if (ref) o.upiRef = ref;
    try{ payRememberLocal(Object.assign({}, o, { paidClaimed: true, upiRef: ref || o.upiRef || '' })); }catch(e){}
    /* 📣 V73 — notifyOwnerClaim() above already opened the owner-bound WhatsApp
       with this order's id, name, amount, UPI id and UTR. This function used to
       build a second, differently-worded message and open that too whenever
       window.open() returned null — which is what a blocked popup returns, so
       the "fallback" only ever fired when it could not possibly work, and the
       customer could be shown two messages for one claim.
       If the popup really was blocked, the VERIFYING screen this page paints
       next already carries two WhatsApp buttons (one with order id + amount +
       UTR), and claimToast() tells her to use them. */
    void __claim;
    try{ track('pay_claimed', { order: o.id }); }catch(e){}
    try{ fbqSafe('AddPaymentInfo', { content_ids: [o.id], value: due, currency: 'INR' }); }catch(e){}
  }catch(e){}
  __payClaimBusy = false;
  try{ closeModal(); }catch(e){}
  payPaint();
  payPollStart();          /* 🔄 now wait for the shop's confirmation */
}

/* ── the page itself ──────────────────────────────────────────────────────── */
/* 💳 V82 — PAYMENT-ABANDONED RECOVERY (owner: "pay pannama back button click
   panna payment waiting page open aganum"). Leaving the pay page with the Back
   button never loses the order: the guard re-anchors history and repaints the
   page as a Payment Pending recovery view — same order id, same amount, PAY NOW
   resumes the exact unpaid order (no duplicate), plus Continue Shopping and
   WhatsApp Support. Nothing here ever marks anything paid. */
let __payPendView = false;
let __pendGuardOn = false;
let __payPendBacks = 0;
function skGuardPendingBack(){
  if (__pendGuardOn) return; __pendGuardOn = true;
  try{ history.pushState({ skPend: 1 }, ''); }catch(e){}
  window.addEventListener('popstate', () => {
    try{
      const o = __payOrder; if (!o) return;
      if (o.paidConfirmed || payIsClaimedByCustomer(o)) return;   /* V80 owns success */
      __payPendBacks++;
      if (__payPendBacks === 1){
        /* V82 (owner): first Back without paying = the payment-waiting view */
        history.pushState({ skPend: 1 }, '');
        __payPendView = true; payPaint();
      }else{
        /* 🚪 V90 (owner: "2 time back vantha loading screen kamikuthu") — the
           second Back means she really wants out. Re-anchoring again trapped
           her on this page, and a raced double-back could even reload the
           document into the static "Loading your secure payment…" frame.
           Leave cleanly instead: replace() so Back from the shop does not
           drag her straight back into the payment screen. */
        try{ location.replace('shop.html'); }catch(e){}
      }
    }catch(e){}
  });
}
function payPendingRecoveryHTML(o){
  const it = (o.items || [])[0] || {};
  const p = (typeof byId === 'function') ? (byId(it.id) || {}) : {};
  const qty = (typeof payQtyOf === 'function') ? payQtyOf(o) : 1;
  const due = PayLink.amountDue(o);
  return '<div class="py-pend">' +
    '<span class="py-pend-badge">💳 PAYMENT PENDING</span>' +
    '<div class="py-pend-card">' +
      '<img src="' + esc(p.img || it.img || '') + '" alt="" loading="lazy" onerror="imgSafe(this)">' +
      '<div><b>' + esc(it.name || 'Your saree') + '</b>' +
      '<small>Order #' + esc(o.id) + ' · Qty ' + qty + '</small>' +
      '<b class="py-pend-amt">' + money(due) + '</b></div>' +
    '</div>' +
    '<p class="py-pend-note">' + loc('உங்க order safe-ஆ save ஆகியிருக்கு — payment முடிக்காததால் தான் pending-ல் இருக்கு. இப்போ pay பண்ணா உடனே confirm ஆகும்.', 'మీ ఆర్డర్ సేవ్ అయింది — చెల్లింపు పూర్తికాక పెండింగ్‌లో ఉంది. ఇప్పుడు చెలిస్తే వెంటనే నిర్ధారించబడుతుంది.', 'ನಿಮ್ಮ ಆರ್ಡರ್ ಸೇವ್ ಆಗಿದೆ — ಪಾವತಿ ಪೂರ್ಣಗೊಳ್ಳದೇ ಪೆಂಡಿಂಗ್‌ನಲ್ಲಿದೆ. ಈಗ ಪಾವತಿಸಿದರೆ ಕೂಡಲೇ ದೃಢೀಕರಿಸಲಾಗುತ್ತದೆ.', 'Your order is saved safely — it is pending only because payment was not finished. Pay now and it confirms instantly.', 'നിങ്ങളുടെ ഓർഡർ സുരക്ഷിതമായി സേവ് ചെയ്തിട്ടുണ്ട് — പേയ്മെന്റ് പൂർത്തിയാകാത്തതിനാൽ പെൻഡിംഗ് ആണ്. ഇപ്പോൾ പേ ചെയ്താൽ ഉടൻ സ്ഥിരീകരിക്കും.') + '</p>' +
    '<button type="button" class="btn btn-pay" id="payResumeBtn">💳 PAY NOW — ' + money(due) + '</button>' +
    '<div class="py-pend-alt">' +
      '<a class="btn btn-outline" href="shop.html">🛍️ ' + loc('ஷாப்பிங் தொடர', 'షాపింగ్ కొనసాగించండి', 'ಷಾಪಿಂಗ್ ಮುಂದುವರಿಸಿ', 'Continue Shopping', 'ഷോപ്പിംഗ് തുടരൂ') + '</a>' +
      '<a class="btn btn-outline" href="' + esc(waLink(payWaMessage())) + '" target="_blank" rel="noopener">💬 WhatsApp Support</a>' +
    '</div>' +
  '</div>';
}
function payPaint(){
  const app = document.getElementById('app'); if (!app || !__payOrder) return;
  const o = __payOrder;
  const items = (o.items || []);
  const qty = payQtyOf(o);
  const st = payStateOf(o);
  if (st === 'paid'){ __payPendView = false; skGuardBackToOrders(); }   /* ⬅️ V80 — success on the pay page too → Back = Orders */
  else skGuardPendingBack();    /* ⬅️ V82 — Back without paying = recovery view */
  if (__payPendView && st !== 'paid'){
    app.innerHTML = '<div class="wrap page">' + payPendingRecoveryHTML(o) + '</div>';
    const rb = document.getElementById('payResumeBtn');
    if (rb) rb.addEventListener('click', () => { __payPendView = false; payPaint(); });
    return;
  }
  const due = PayLink.amountDue(o);
  const grand = PayLink.grand(o);
  const balance = Math.max(0, grand - due);
  const disc = payDiscOf(o);
  const ship = +((o.totals || {}).shipping || 0);
  const sub = +((o.totals || {}).itemsTotal || 0) || items.reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0);
  const note = 'Order ' + o.id + ' SK Sarees';
  const isCod = o.payment === 'cod';
  const amt = n => '<small>₹</small>' + Math.round(+n || 0).toLocaleString('en-IN');
  const L = (ta, te, kn, en, ml) => loc(ta, te, kn, en, ml);

  /* amount honesty: the LIVE Firestore copy overrides whatever the link said */
  if (__paySnapDue === null) __paySnapDue = due;
  /* amount honesty: once the LIVE Firestore copy has answered, it overrides
     whatever the URL snapshot carried — a tampered or stale link can never
     show a cheaper price than the shop's own records */
  const amtNote = (__payLive && __paySnapDue !== null && Math.round(+__paySnapDue || 0) !== Math.round(+due || 0))
    ? '<p class="py2-fix">' + L('எங்க records-படி சரியான தொகை இதுதான்.', 'మా రికార్డుల ప్రకారం సరైన మొత్తం ఇదే.', 'ನಮ್ಮ ದಾಖಲೆಗಳ ಪ್ರಕಾರ ಸರಿಯಾದ ಮೊತ್ತ ಇದು.', 'This is the correct amount per our records.', 'ഞങ്ങളുടെ രേഖകൾ പ്രകാരം ശരിയായ തുക ഇതാണ്.') + '</p>' : '';

  const chip = {
    pending:   ['py2-c-wait',  '⏳ ' + L('பணம் pending', 'పేమెంట్ పెండింగ్', 'ಪೇಮೆಂಟ್ ಪೆಂಡಿಂಗ್', 'PAYMENT PENDING', 'പേയ്മെന്റ് പെൻഡിംഗ്')],
    verifying: ['py2-c-ver',   '🔎 ' + L('verify ஆகுது', 'ధృవీకరణలో', 'ಪರಿಶೀಲನೆಯಲ್ಲಿ', 'VERIFYING PAYMENT', 'പരിശോധിക്കുന്നു')],
    paid:      ['py2-c-ok',    '✅ ' + L('பணம் verify ஆச்சு', 'పేమెంట్ ధవీకరించబడింది', 'ಪೇಮೆಂಟ್ ದೃಢೀಕೃತ', 'PAYMENT SUCCESSFUL', 'പേയ്മെന്റ് വിജയിച്ചു')],
    failed:    ['py2-c-bad',   '❌ ' + L('பணம் வரல', 'పేమెంట్ అందలేదు', 'ಪೇಮೆಂಟ್ ತಲುಪಿಲ್ಲ', 'PAYMENT FAILED', 'പേയ്മെന്റ് പരാജയം')],
    expired:   ['py2-c-exp',   '🕰 ' + L('link காலாவதி', 'లింక్ గడువు ముగిసింది', 'ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ', 'PAYMENT LINK EXPIRED', 'ലിങ്ക് കാലഹരണപ്പെട്ടു')],
  }[st];

  const waBtn = (msg, lab) => '<a class="py2-wa" href="' + waLink(msg) + '" target="_blank" rel="noopener">💬 ' +
    (lab || L('WhatsApp-ல் பேசுங்கள்', 'WhatsApp లో మాట్లాడండి', 'WhatsApp ನಲ್ಲಿ ಮಾತನಾಡಿ', 'Talk to us on WhatsApp', 'WhatsApp-ൽ സംസാരിക്കൂ')) + '</a>';

  let body = '';

  /* ── 1. SUCCESSFUL — only ever after the OWNER verified the credit ── */
  if (st === 'paid'){
    body = '<section class="py2-state py2-s-ok">' +
      '<span class="py2-chip ' + chip[0] + '">' + chip[1] + '</span>' + PY2_IC.tick +
      '<h2>' + L('பணம் வந்துடுச்சு ✅', 'చెల్లింపు అందింది ✅', 'ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ ✅', 'Payment verified ✅', 'പേയ്മെന്റ് ലഭിച്ചു ✅') + '</h2>' +
      '<p class="py2-st-amt">' + amt(due) + '</p>' +
      '<p class="py2-st-oid">#' + esc(o.id || '') + '</p>' +
      '<div class="py2-stamp">✅ ' + L('ஆர்டர் confirm ஆகிடுச்சு', 'ఆర్డర్ నిర్ధారించబడింది', 'ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ', 'Order confirmed', 'ഓർഡർ സ്ഥിരീകരിച്ചു') + '</div>' +
      '<a class="py2-wa py2-wa-conf" href="' + waLink('Hi SK Sarees! 🎉 Order #' + esc(o.id || '') + ' payment confirmed. Please send the tracking details when it dispatches. 🙏') + '" target="_blank" rel="noopener">💬 <b>' + L('tracking-ஐ WhatsApp-ல கேளுங்க', 'ట్రాకింగ్‌ను WhatsApp లో అడగండి', 'ಟ್ರ್ಯಾಕಿಂಗ್ ಅನ್ನು WhatsApp ನಲ್ಲಿ ಕೇಳಿ', 'Ask for tracking on WhatsApp', 'ട്രാക്കിംഗ് WhatsApp-ൽ ചോദിക്കൂ') + '</b></a>' +
      '<p class="py2-st-next">' + L('டிஸ்பேட்ச் ஆனதும் tracking விவரம் WhatsApp-ல் அனுப்புவோம்.', 'డిస్పాచ్ అయిన తర్వాత ట్రాకింగ్ వివరాలు WhatsApp లో పంపుతాము.', 'ಡಿಸ್ಪಾಚ್ ಆದ ಮೇಲೆ ಟ್ರ್ಯಾಕಿಂಗ್ ವಿವರ WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸುತ್ತೇವೆ.', 'We will WhatsApp your tracking details once dispatched.', 'ഡിസ്പാച്ച് ചെയ്ത ശേഷം ട്രാക്കിംഗ് വിവരങ്ങൾ WhatsApp-ൽ അയയ്ക്കും.') + '</p>' +
      waBtn(payWaMessage()) +
    '</section>';

  /* ── 2. FAILED ── */
  }else if (st === 'failed'){
    body = '<section class="py2-state py2-s-bad">' +
      '<span class="py2-chip ' + chip[0] + '">' + chip[1] + '</span>' + PY2_IC.cross +
      '<h2>' + L('பணம் எங்களுக்கு வரல', 'చెల్లింపు మాకు చేరలేదు', 'ಪಾವತಿ ನಮಗೆ ತಲುಪಿಲ್ಲ', 'Payment not received', 'പേയ്മെന്റ് ലഭിച്ചില്ല') + '</h2>' +
      '<p class="py2-st-amt">' + amt(due) + '</p>' +
      '<p class="py2-st-oid">#' + esc(o.id || '') + '</p>' +
      '<p class="py2-st-next">' + L('உங்க account-லிருந்து பணம் போயிருந்தா கவலைப்படாதீங்க — WhatsApp-ல சொல்லுங்க, உடனே பாக்கறோம்.', 'మీ ఖాతా నుంచి డబ్బు వెళ్లి ఉంటే చింత వద్దు — WhatsApp లో చెప్పండి, వెంటనే చూస్తాము.', 'ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಹೋಗಿದ್ದರೆ ಚಿಂತೆ ಬೇಡ — WhatsApp ನಲ್ಲಿ ಹೇಳಿ, ಕೂಡಲೇ ನೋಡುತ್ತೇವೆ.', 'If money left your account, don’t worry — message us on WhatsApp and we’ll sort it out right away.', 'നിങ്ങളുടെ അക്കൗണ്ടിൽ നിന്ന് പണം പോയിട്ടുണ്ടെങ്കിൽ ചിന്തിക്കേണ്ട — WhatsApp-ൽ പറയൂ, ഉടൻ പരിഹരിക്കാം.') + '</p>' +
      '<button type="button" class="py2-again" id="payRetry">🔄 ' + L('மறுபடியும் pay பண்ணு', 'మళ్ళీ చెల్లించండి', 'ಮತ್ತೆ ಪಾವತಿಸಿ', 'Try paying again', 'വീണ്ടും പേ ചെയ്യുക') + '</button>' +
      waBtn(payFailMessage()) +
    '</section>';

  /* ── 3. VERIFYING — customer claimed, owner has not verified yet ── */
  }else if (st === 'verifying'){
    body = '<section class="py2-state py2-s-ver">' +
      '<span class="py2-chip ' + chip[0] + '">' + chip[1] + '</span>' + PY2_IC.clock +
      '<h2>' + L('நாங்க check பண்றோம் ⏳', 'మేము తనిఖీ చేస్తున్నాము ⏳', 'ನಾವು ಪರಿಶೀಲಿಸುತ್ತಿದ್ದೇವೆ ⏳', 'We are checking ⏳', 'ഞങ്ങൾ പരിശോധിക്കുന്നു ⏳') + '</h2>' +
      '<p class="py2-st-amt">' + amt(due) + '</p>' +
      '<p class="py2-st-oid">#' + esc(o.id || '') + (o.upiRef ? ' · 🧾 ' + esc(o.upiRef) : '') + '</p>' +
      '<p class="py2-st-next">' + L('SK Sarees UPI credit-ஐ verify பண்ணி WhatsApp-ல் confirm பண்ணுவாங்க (9 AM – 9 PM, பொதுவா 1 மணி நேரத்துல).', 'SK Sarees UPI క్రెడిట్‌ను ధృవీకరించి WhatsApp లో కన్ఫర్మ్ చేస్తారు (9 AM – 9 PM, సాధారణంగా 1 గంటలో).', 'SK Sarees UPI ಕ್ರೆಡಿಟ್ ಪರಿಶೀಲಿಸಿ WhatsApp ನಲ್ಲಿ ದೃಢೀಕರಿಸುತ್ತಾರೆ (9 AM – 9 PM, ಸಾಮಾನ್ಯವಾಗಿ 1 ಗಂಟೆಯಲ್ಲಿ).', 'SK Sarees verifies the UPI credit and confirms on WhatsApp (9 AM – 9 PM, usually within an hour).', 'SK Sarees UPI ക്രെഡിറ്റ് പരിശോധിച്ച് WhatsApp-ൽ സ്ഥിരീകരിക്കും (9 AM – 9 PM, സാധാരണ ഒരു മണിക്കൂറിനുള്ളിൽ).') + '</p>' +
      '<div class="py2-live"><span class="py2-spin" aria-hidden="true"></span><span id="payPollLbl">' + L('தானா check பண்ணிட்டே இருக்கோம்…', 'స్వయంగా తనిఖీ చేస్తున్నాము…', 'ಸ್ವಯಂ ಪರಿಶೀಲಿಸುತ್ತಿದ್ದೇವೆ…', 'Auto-checking your payment…', 'സ്വയം പരിശോധിക്കുന്നു…') + '</span></div>' +
      '<button type="button" class="py2-again" id="payCheck">🔄 ' + L('இப்போவே check பண்ணு', 'ఇప్పుడే తనిఖీ చేయి', 'ಈಗಲೇ ಪರಿಶೀಲಿಸಿ', 'Check now', 'ഇപ്പോൾ പരിശോധിക്കുക') + '</button>' +
      waBtn(payWaMessage()) +
      /* 💳 V69 — the customer just paid; this is the button they asked for:
         "pay pannathum WhatsApp-la order confirm panna contact pandra option" */
      '<a class="py2-wa py2-wa-conf" href="' + waLink(payConfirmWaMessage()) + '" target="_blank" rel="noopener">' +
        '<span class="py2-wa-ic" aria-hidden="true">💬</span><span><b>' +
        L('WhatsApp-ல ஆர்டரை confirm பண்ணுங்க', 'WhatsApp లో ఆర్డర్ కన్ఫర్మ్ చేయండి', 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಕನ್ಫರ್ಮ್ ಮಾಡಿ', 'Confirm my order on WhatsApp', 'WhatsApp-ൽ ഓർഡർ സ്ഥിരീകരിക്കൂ') +
        '</b><small>' + L('order id + தொகை + UTR ref தானா போகும்', 'ఆర్డర్ ఐడి + మొత్తం + UTR రెఫ్ వెళ్తుంది', 'ಆರ್ಡರ್ ಐಡಿ + ಮೊತ್ತ + UTR ರೆಫ್ ಹೋಗುತ್ತದೆ', 'sends the order id, amount and UTR ref', 'ഓർഡർ ഐഡി + തുക + UTR റെഫ് അയയ്ക്കും') + '</small></span></a>' +
      '<p class="py2-st-note">✅ ' + L('SK Sarees confirm பண்ணதும் இந்த page தானா மாறும் — நீங்க எதுவும் பண்ண வேண்டாம்.', 'SK Sarees కన్ఫర్మ్ చేసిన తర్వాత ఈ పేజీ తనంతట తాను మారుతుంది — మీరు ఏమీ చేయనవసరం లేదు.', 'SK Sarees ದೃಢೀಕರಿಸಿದ ಮೇಲೆ ಈ ಪೇಜ್ ತಾನಾಗಿಯೇ ಬದಲಾಗುತ್ತದೆ — ನೀವೇನೂ ಮಾಡಬೇಕಿಲ್ಲ.', 'This page updates by itself once SK Sarees confirms — you don’t need to do anything.', 'SK Sarees സ്ഥിരീകരിച്ചാൽ ഈ പേജ് തനിയെ മാറും — നിങ്ങൾ ഒന്നും ചെയ്യേണ്ട.') + '</p>' +
    '</section>';

  /* ── 4. EXPIRED — old link, nobody paid ── */
  }else if (st === 'expired'){
    body = '<section class="py2-state py2-s-exp">' +
      '<span class="py2-chip ' + chip[0] + '">' + chip[1] + '</span>' + PY2_IC.clock +
      '<h2>' + L('இந்த payment link காலாவதி ஆகிடுச்சு', 'ఈ పేమెంట్ లింక్ గడువు ముగిసింది', 'ಈ ಪೇಮೆಂಟ್ ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ', 'This payment link has expired', 'ഈ പേയ്മെന്റ് ലിങ്ക് കാലഹരണപ്പെട്ടു') + '</h2>' +
      '<p class="py2-st-amt">' + amt(due) + '</p>' +
      '<p class="py2-st-oid">#' + esc(o.id || '') + '</p>' +
      '<p class="py2-st-next">' + L('இந்த ஆர்டர் இன்னும் pay ஆகல. புது link வேண்டுமா? WhatsApp-ல கேளுங்க — இல்லேன்னா கீழே continue பண்ணுங்க.', 'ఈ ఆర్డర్ ఇంకా పే అవలేదు. కొత్త లింక్ కావాలా? WhatsApp లో అడగండి — లేదా క్రింద continue నొక్కండి.', 'ಈ ಆರ್ಡರ್ ಇನ್ನೂ ಪೇ ಆಗಿಲ್ಲ. ಹೊಸ ಲಿಂಕ್ ಬೇಕೇ? WhatsApp ನಲ್ಲಿ ಕೇಳಿ — ಅಥವಾ ಕೆಳಗೆ continue ಒತ್ತಿ.', 'This order hasn’t been paid yet. Ask us on WhatsApp for a fresh link — or continue below.', 'ഈ ഓർഡർ ഇതുവരെ പേ ചെയ്തിട്ടില്ല. പുതിയ ലിങ്കിന് WhatsApp-ൽ ചോദിക്കൂ — അല്ലെങ്കിൽ താഴെ continue ചെയ്യൂ.') + '</p>' +
      '<button type="button" class="py2-again" id="payContinue">➡️ ' + L('இருந்தாலும் pay பண்ணு', 'అయినా చెల్లించండి', 'ಆದರೂ ಪಾವತಿಸಿ', 'Continue to payment', 'തുടരുക') + '</button>' +
      waBtn(payWaMessage()) +
    '</section>';

  /* ── 5. PENDING — the payment screen ── */
  }else{
    /* 🎨 V99 (owner mock): the payment screen now reads like the reference —
       a "Pay Using UPI" band with RADIO-selectable app rows (tap to choose,
       PAY NOW opens the chosen app), a centred Payment-Pending panel, the
       blurred-first QR row, the UPI-ID copy row, the green "I've paid" box,
       a support + order-details strip and a 3-up trust strip. Same engine,
       same ids — only the shop window changed. */
    const appHref = k => (k === 'bhim' ? upiLink(due, note) : upiAppLink(k, due, note));
    const apps = [
      ['gpay',    'GPay',    '#1B8EFF', 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEirtiT462N1CdgkksjOm1Ha4ui9QD6j0ACNtWiyGGaMUrqYHQoJrP0NEKowXywO-FxWciY5Bn2q5hCH8na1eXaOkV_ZFmyBvsNkFwNczszZtPq0WJRLeQ3Eb-JYc6HvFlIn-5gSGWzg2Ga5cDDFn4lNrGg9uzrw8M2vMARz6wMx2BwP_2fcVI7_fXCDGwY/s320/gpay.jfif'],
      ['phonepe', 'PhonePe', '#5F259F', 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhHDjjL8EvPMyM9lvgs7chdx_GFXaMTl7yuFxfBo9ubBfgr8T8LOmaK3huoeAg1YEMjIzYXSDwv5LQPnzgXRKugIE7NXMEzQhPuzZdp6q-3YZ3yCQ0Otafa4l_RFQ0RHEx79RP07ZqCBLQM2vPkLN105brbclKr4z8uIFb8CwlwqAwMxOj67Wr-UG1bu48/s320/phonepe.png'],
      ['paytm',   'Paytm',   '#00BAF2', ''],
      ['bhim',    'BHIM & other UPI', '#0B6E4F', ''],
    ].map(([k, lab, col, logo], ix) =>
      '<a class="py2-app' + (ix === 0 ? ' on' : '') + '" role="radio" aria-checked="' + (ix === 0 ? 'true' : 'false') + '" style="--apc:' + col + '" data-pyapp="' + k + '" href="' + esc(appHref(k)) + '">' +
      (logo
        ? '<img src="' + esc(logo) + '" alt="" aria-hidden="true" loading="lazy" style="width:22px;height:22px;object-fit:contain;border-radius:6px;flex:0 0 auto" onerror="this.outerHTML=\'<span class=&quot;py2-app-d&quot; aria-hidden=&quot;true&quot;>' + lab.charAt(0) + '</span>\'">'
        : '<span class="py2-app-d" aria-hidden="true">' + lab.charAt(0) + '</span>') +
      '<span>' + lab + '</span><span class="py2-radio" aria-hidden="true"></span></a>').join('');

    const itemRows = items.map(i => {
      const price = (+i.price || 0), q = (+i.qty || 1), pic = payItemImg(i);
      return '<div class="py2-il">' +
        (pic ? '<img src="' + esc(pic) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'">'
             : '<span class="py2-il-ph" aria-hidden="true">🪷</span>') +
        '<span class="py2-il-n">' + esc(i.name || L('சேலை', 'చీర', 'ಸೀರೆ', 'Saree', 'സാരി')) +
          '<em>' + L('அளவு', 'పరిమాణం', 'ಪ್ರಮಾಣ', 'Qty', 'അളവ്') + ' ' + q + (i.colour ? ' · ' + esc(i.colour) : '') + (i.sleeve ? ' · 👕 ' + esc(i.sleeve) : '') + '</em></span>' +
        '<b>' + money(price * q) + '</b></div>';
    }).join('');

    /* 🖼 V91 snippet kept (owner loved it) — now the first row of the panel */
    const snipIt = items[0] || {};
    const snipPic = payItemImg(snipIt);
    const snip = '<div class="py2-snip">' +
      (snipPic ? '<img src="' + esc(snipPic) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'">'
               : '<span class="py2-snip-ph" aria-hidden="true">🪷</span>') +
      '<div><b>' + esc(snipIt.name || L('சேலை', 'చீర', 'ಸೀರೆ', 'Saree', 'സാരി')) + '</b>' +
      '<small>' + L('அளவு', 'పరిమాణం', 'ಪ್ರಮಾಣ', 'Qty', 'അളവ്') + ' ' + payQtyOf(o) +
        (snipIt.colour ? ' · ' + esc(snipIt.colour) : '') +
        (snipIt.sleeve ? ' · 👕 ' + esc(snipIt.sleeve) : '') +
        (items.length > 1 ? ' · +' + (items.length - 1) + ' ' + L('மேலும்', 'మరో', 'ಇನ್ನಷ್ಟು', 'more', 'കൂടുതൽ') : '') +
      '</small></div>' +
      '<b class="py2-snip-a">' + amt(due) + '</b></div>';

    const IC = {
      card:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M2 5h20v14H2zm2 3v3h16V8zm0 5v4h7v-4z"/></svg>',
      head:  '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 3a8 8 0 0 0-8 8v5a3 3 0 0 0 3 3h1v-8H6v-0a6 6 0 0 1 12 0v0h-2v8h1a3 3 0 0 0 3-3v-5a8 8 0 0 0-8-8z"/></svg>',
      truck: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3 6h11v9H3zm11 3h4l3 3v3h-7zm-8.5 9a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zm11 0a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z"/></svg>',
      ret:   '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>',
      shield:'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/></svg>',
      doc:   '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M6 2h9l5 5v15H6zm8 1.5V8h4.5z"/></svg>'
    };

    body =
    '<section class="py2-sum">' + snip +
      '<div class="py2-pend">' +
        '<span class="py2-chip ' + chip[0] + '">' + chip[1] + '</span>' +
        '<p class="py2-amt" id="payAmt">' + amt(due) + '</p>' +
        '<p class="py2-amtlab">' + (isCod
          ? L('இப்போ கூரியர் சார்ஜ் மட்டும்', 'ఇప్పుడు కొరియర్ ఛార్జ్ మాత్రమే', 'ಈಗ ಕೊರಿಯರ್ ಶುಲ್ಕ ಮಾತ್ರ', 'Courier charge due now', 'ഇപ്പോൾ കൊറിയർ ചാർജ് മാത്രം')
          : L('செலுத்த வேண்டிய தொகை', 'చెల్లించవలసిన మొత్తం', 'ಪಾವತಿಸಬೇಕಾದ ಮೊತ್ತ', 'Amount to Pay', 'അടയ്ക്കേണ്ട തുക')) + '</p>' +
        '<div class="py2-meta">' +
          '<span class="py2-oid">#<b>' + esc(o.id || '') + '</b>' +
            '<button type="button" class="py2-cp" data-copy="' + esc(o.id || '') + '" aria-label="Copy order ID">⧉</button></span>' +
          (qty ? '<span class="py2-itm">👥 ' + qty + ' ' + L('சேலை', 'చీర', 'ಸೀರೆ', qty > 1 ? 'sarees' : 'saree', qty > 1 ? 'സാരികൾ' : 'സാരി') + '</span>' : '') +
        '</div>' +
        amtNote +
        (isCod && balance > 0 ? '<p class="py2-codn">💵 ' + L('சேலை தொகை', 'సేర మొత్తం', 'ಸೀರೆ ಮೊತ್ತ', 'Saree amount', 'സാരി തുക') + ' <b>' + money(balance) + '</b> ' + L('டெலிவரியில்', 'డెలివరీలో', 'ಡೆಲಿವರಿಯಲ್ಲಿ', 'at delivery', 'ഡെലിവറിയിൽ') + '</p>' : '') +
      '</div>' +
    '</section>' +

    '<section class="py2-card py2-pay">' +
      '<h2 class="py2-band">' + IC.card + ' ' + L('UPI மூலம் pay பண்ணுங்க', 'UPI ద్వారా చెల్లించండి', 'UPI ಮೂಲಕ ಪಾವತಿಸಿ', 'Pay Using UPI', 'UPI വഴി പേ ചെയ്യൂ') + '</h2>' +
      '<div class="py2-apps" role="radiogroup" aria-label="UPI apps">' + apps + '</div>' +
      '<a class="py2-cta" id="payNowBtn" href="' + esc(upiLink(due, note)) + '">' +
        '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M17 1H7a2 2 0 0 0-2 2v18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2Zm-5 20.5a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4ZM17 17H7V4h10v13Z"/></svg>' +
        '<span>' + L('இப்போதே PAY பண்ணு', 'ఇప్పుడే PAY చేయి', 'ಈಗಲೇ PAY ಮಾಡಿ', 'PAY NOW', 'ഇപ്പോൾ PAY ചെയ്യൂ') + '</span><b>' + amt(due) + '</b></a>' +
      '<p class="py2-ctanote">' + L('GPay, PhonePe, Paytm, BHIM — தேர்ந்த app திறக்கும். திறக்கலையா? கீழே QR ஸ்கேன் பண்ணுங்க.', 'GPay, PhonePe, Paytm, BHIM — ఎంచుకున్న యాప్ తెరుచుకుంటుంది. తెరవకపోతే? క్రింద QR స్కాన్ చేయండి.', 'GPay, PhonePe, Paytm, BHIM — ಆಯ್ದ ಆ್ಯಪ್ ತೆರೆಯುತ್ತದೆ. ತೆರೆಯದಿದ್ದರೆ? ಕೆಳಗೆ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.', 'Opens GPay, PhonePe, Paytm, BHIM or any UPI app. Not opening? Scan the QR below.', 'GPay, PhonePe, Paytm, BHIM — തിരഞ്ഞെടുത്ത ആപ്പ് തുറക്കും. തുറന്നില്ലെങ്കിൽ? താഴെ QR സ്കാൻ ചെയ്യൂ.') + '</p>' +

      /* 💳 QR stays BLURRED-FIRST (owner V99 re-confirm): the teaser is a real
         QR of this order, blurred; one tap opens it full size to scan/save. */
      '<div class="py2-qr">' +
        '<button type="button" class="py2-qrmini" id="payQrToggle" aria-haspopup="dialog" aria-label="' + L('QR code-ஐ திற', 'QR కోడ్ తెరవండి', 'QR ಕೋಡ್ ತೆರೆಯಿರಿ', 'Open the QR code', 'QR കോഡ് തുറക്കൂ') + '">' +
          '<span class="py2-qrblur" id="payQrMini" aria-hidden="true"></span>' +
          '<span class="py2-qrtap"><b>👆 ' + L('QR code-ஐ திறக்க tap பண்ணுங்க', 'QR కోడ్ తెరవడానికి నొక్కండి', 'QR ಕೋಡ್ ತೆರೆಯಲು ಒತ್ತಿ', 'Tap to open the QR code', 'QR കോഡ് തുറക്കാൻ ടാപ്പ് ചെയ്യൂ') + '</b>' +
            '<small>' + L('பெருசா தெரியும் · scan பண்ணலாம் · download பண்ணலாம்', 'పెద్దగా కనిపిస్తుంది · స్కాన్ · డౌన్‌లోడ్', 'ದೊಡ್ಡದಾಗಿ ಕಾಣುತ್ತದೆ · ಸ್ಕಾನ್ · ಡೌನ್‌ಲೋಡ್', 'Shows full size · scan it · download it', 'വലുതായി കാണാം · സ്കാൻ · ഡൗൺലോഡ്') + '</small></span>' +
        '</button>' +
        '<div class="py2-qrbox" id="payQrBox" hidden role="dialog" aria-modal="true" aria-label="UPI QR code">' +
          '<div class="py2-qrfs">' +
            '<button type="button" class="py2-qrx py2-qrx-top" id="payQrHide" aria-label="Close">✕ ' + L('மூடு', 'మూసివేయి', 'ಮುಚ್ಚಿ', 'Close', 'അടയ്ക്കൂ') + '</button>' +
            '<p class="py2-qramt">' + amt(due) + '</p>' +
            '<div class="py2-qrin" id="payQr"></div>' +
            '<p class="py2-qrlab">' + esc(CONFIG.upiName || 'SK SAREES') + ' · <b>' + esc(CONFIG.upiId) + '</b></p>' +
            '<p class="py2-qroid">#' + esc(o.id || '') + '</p>' +
            '<a class="py2-qrpay" id="payQrPay" href="' + esc(upiLink(due, note)) + '">▶ ' + L('UPI app-ல திற', 'UPI యాప్‌లో తెరవండి', 'UPI ಆ್ಯಪ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ', 'Open in a UPI app', 'UPI ആപ്പിൽ തുറക്കൂ') + '</a>' +
            '<div class="py2-qrb">' +
              '<button type="button" class="py2-qrx" id="payQrDl">⬇ ' + L('QR download', 'QR డౌన్‌లోడ్', 'QR ಡೌನ್‌ಲೋಡ್', 'Download QR', 'QR ഡൗൺലോഡ്') + '</button>' +
            '</div>' +
            '<p class="py2-qrnote">🔒 ' + L('பணம் SK SAREES UPI-க்கு மட்டும் போகும். பெயரை சரிபார்த்து pay பண்ணுங்க.', 'డబ్బు SK SAREES UPI కి మాత్రమే వెళుతుంది. పేరు చెక్ చేసి చెల్లించండి.', 'ಹಣ SK SAREES UPI ಗೆ ಮಾತ್ರ ಹೋಗುತ್ತದೆ. ಹೆಸರು ಪರಿಶೀಲಿಸಿ ಪೇ ಮಾಡಿ.', 'Money goes only to the SK SAREES UPI id. Check the name before you pay.', 'പണം SK SAREES UPI-ക്ക് മാത്രം പോകും. പേര് പരിശോധിച്ച് പേ ചെയ്യൂ.') + '</p>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="py2-upi"><span class="py2-upi-lg">UPI</span><span>' + L('UPI ID', 'UPI ID', 'UPI ID', 'UPI ID', 'UPI ID') + '</span><b>' + esc(CONFIG.upiId) + '</b>' +
        '<button type="button" class="py2-cp" data-copy="' + esc(CONFIG.upiId) + '">' + L('COPY', 'COPY', 'COPY', 'COPY', 'COPY') + '</button></div>' +

      '<button type="button" class="py2-claim" id="payPaidBtn">✅ ' + L('நான் pay பண்ணிட்டேன்', 'నేను చెల్లించాను', 'ನಾನು ಪಾವತಿಸಿದ್ದೇನೆ', 'I’ve paid', 'ഞാൻ പേ ചെയ്തു') + '</button>' +
      '<p class="py2-cl-hint">' + L('Pay பண்ணதும் மேல tap பண்ணுங்க — நாங்க verify பண்ணி order confirm பண்ணுவோம்.', 'పే చేసిన తర్వాత పైన నొక్కండి — మేము verify చేసి ఆర్డర్ కన్ఫర్మ్ చేస్తాము.', 'ಪೇ ಮಾಡಿದ ಮೇಲೆ ಮೇಲೆ ಒತ್ತಿ — ನಾವು ಪರಿಶೀಲಿಸಿ ಆರ್ಡರ್ ದೃಢೀಕರಿಸುತ್ತೇವೆ.', 'After paying, tap this — we verify the credit and confirm your order.', 'പേ ചെയ്ത ശേഷം ഇത് അമർത്തൂ — ഞങ്ങൾ പരിശോധിച്ച് ഓർഡർ സ്ഥിരീകരിക്കും.') + '</p>' +
    '</section>' +

    /* support + order details in ONE smart strip, like the mock */
    (items.length || true ? '<section class="py2-card py2-srow">' +
      '<div class="py2-sup">' + IC.head +
        '<div><b>' + L('SK Sarees customer support', 'SK Sarees కస్టమర్ సపోర్ట్', 'SK Sarees ಗ್ರಾಹಕ ಬೆಂಬಲ', 'SK Sarees customer support', 'SK Sarees ഉപഭോക്തൃ പിന്തുണ') + '</b>' +
        '<small>9 AM – 9 PM · ' + waBtn(payWaMessage(), L('WhatsApp support', 'WhatsApp సపోర్ట్', 'WhatsApp ಬೆಂಬಲ', 'WhatsApp support', 'WhatsApp പിന്തുണ')) + '</small></div></div>' +
      (items.length ? '<details class="py2-od"><summary>' + IC.doc +
        '<span>' + L('ஆர்டர் விவரம்', 'ఆర్డర్ వివరాలు', 'ಆರ್ಡರ್ ವಿವರ', 'Order details', 'ഓർഡർ വിവരങ്ങൾ') + '</span><b>' + money(grand) + '</b></summary>' +
        '<div class="py2-odb">' + itemRows +
          '<div class="py2-rows">' +
            '<div><span>' + L('சப்-டோட்டல்', 'సబ్-టోటల్', 'ಸಬ್-ಟೋಟಲ್', 'Subtotal', 'സബ്‌ടോട്ടൽ') + '</span><b>' + money(sub) + '</b></div>' +
            (disc > 0 ? '<div class="ok"><span>' + L('தள்ளுபடி', 'తగ్గింపు', 'ರಿಯಾಯಿತಿ', 'Discount', 'കിഴിവ്') + '</span><b>− ' + money(disc) + '</b></div>' : '') +
            '<div><span>' + L('ஷிப்பிங்', 'షిప్పింగ್', 'ಶಿಪ್ಪಿಂಗ್', 'Shipping', 'ഷിപ്പിംഗ്') + '</span><b>' + (ship > 0 ? money(ship) : L('FREE', 'FREE', 'FREE', 'FREE', 'FREE') + ' 🎉') + '</b></div>' +
            '<div class="py2-grand"><span>' + L('செலுத்த வேண்டியது', 'చెల్లించవలసినది', 'ಪಾವತಿಸಬೇಕಾದ್ದು', 'To pay', 'അടയ്ക്കേണ്ടത്') + '</span><b>' + money(grand) + '</b></div>' +
          '</div>' +
        '</div></details>' : '') +
    '</section>' : '') +

    /* the mock's 3-up trust strip — with HONEST labels (shop policy is a
       7-day easy REPLACEMENT for damaged/wrong items; no "100%" claims) */
    '<section class="py2-trust3">' +
      '<div>' + IC.shield + '<b>' + L('Secure UPI Payments', 'సురక్షిత UPI చెల్లింపులు', 'ಸುರಕ್ಷಿತ UPI ಪಾವತಿಗಳು', 'Secure UPI Payments', 'സുരക്ഷിത UPI പേയ്മെന്റുകൾ') + '</b></div>' +
      '<div>' + IC.truck + '<b>' + L('Fast Delivery Across India', 'భారతమంతటా వేగవంతమైన డెలివరీ', 'ಭಾರತದಾದ್ಯಂತ ವೇಗದ ವಿತರಣೆ', 'Fast Delivery Across India', 'ഇന്ത്യയൊട്ടാകെ വേഗത്തിൽ ഡെലിവറി') + '</b></div>' +
      '<div>' + IC.ret + '<b>' + L('7-Day Easy Replacement', '7 రోజుల సులభ రీప్లేస్‌మెంట్', '7 ದಿನಗಳ ಸುಲಭ ಬದಲಾವಣೆ', '7-Day Easy Replacement', '7 ദിവസത്തെ എളുപ്പ റീപ്ലേസ്‌മെന്റ്') + '</b></div>' +
    '</section>' +

    '<section class="py2-trust">' +
      '<div class="py2-tr">' + IC.shield + '<b>' + L('பாதுகாப்பான UPI payment', 'సురక్షిత UPI చెల్లింపు', 'ಸುರಕ್ಷಿತ UPI ಪಾವತಿ', 'Secure UPI payment', 'സുരക്ഷിത UPI പേയ്മെന്റ്') + '</b>' +
        '<span>' + L('உங்க payment விவரங்கள் பாதுகாப்பானவை. PIN / OTP எப்போதும் யாருக்கும் சொல்லாதீங்க.', 'మీ చెల్లింపు వివరాలు సురక్షితం. PIN / OTP ఎవరికీ చెప్పకండి.', 'ನಿಮ್ಮ ಪಾವತಿ ವಿವರಗಳು ಸುರಕ್ಷಿತ. PIN / OTP ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.', 'Your payment details are protected. Never share your PIN or OTP with anyone.', 'നിങ്ങളുടെ പേയ്മെന്റ് വിവരങ്ങൾ സുരക്ഷിതം. PIN / OTP ആരുമായും പങ്കുവയ്ക്കരുത്.') + '</span></div>' +
      '<div class="py2-tr"><span class="py2-tr-ic" aria-hidden="true">💬</span><b>' + L('SK Sarees customer support', 'SK Sarees కస్టమర్ సపోర్ట్', 'SK Sarees ಗ್ರಾಹಕ ಬೆಂಬಲ', 'SK Sarees customer support', 'SK Sarees ഉപഭോക്തൃ പിന്തുണ') + '</b>' +
        '<span>9 AM – 9 PM · ' + waBtn(payWaMessage(), L('WhatsApp support', 'WhatsApp సపోర్ట్', 'WhatsApp ಬೆಂಬಲ', 'WhatsApp support', 'WhatsApp പിന്തുണ')) + '</span></div>' +
      '<div class="py2-tr"><span class="py2-tr-ic" aria-hidden="true">🌐</span><b>www.sksaree.shop</b>' +
        '<span>SK Sarees, Salem, Tamil Nadu</span></div>' +
    '</section>';
  }

  app.innerHTML =
    '<header class="py2-top">' +
      '<span class="py2-logo">' + SK_LOGOIMG + '</span>' +
      '<div class="py2-brand"><b>SK SAREES</b><span>' + L('பிரீமியம் சேலைகள் · Salem', 'ప్రీమియం చీరలు · Salem', 'ಪ್ರೀಮಿಯಂ ಸೀರೆಗಳು · Salem', 'Premium Sarees · Salem', 'പ്രീമിയം സാരികൾ · Salem') + '</span></div>' +
      '<span class="py2-secure">' + PY2_IC.lock + ' ' + L('Secure Payment', 'సురక్షిత చెల్లింపు', 'ಸುರಕ್ಷಿತ ಪಾವತಿ', 'Secure Payment', 'സുരക്ഷിത പേയ്മെന്റ്') + '</span>' +
    '</header>' +
    '<div class="wrap py2-wrap">' + body +
      '<p class="py2-safe">🔒 ' + L('SK SAREES UPI-க்கு மட்டும் — PIN / OTP யாருக்கும் சொல்லாதீங்க.', 'SK SAREES UPI కి మాత్రమే — PIN / OTP ఎవరికీ చెప్పకండి.', 'SK SAREES UPI ಗೆ ಮಾತ್ರ — PIN / OTP ಯಾರಿಗೂ ಹೇಳಬೇಡಿ.', 'SK SAREES only asks for UPI — never share your PIN or OTP.', 'SK SAREES UPI-ക്ക് മാത്രം — PIN / OTP ആരുമായും പങ്കുവയ്ക്കരുത്.') + '</p>' +
    '</div>' +
    (st === 'pending' ? '<div class="py2-sticky"><a class="py2-cta py2-cta-s" id="payStickyBtn" href="' + esc(appHrefSafe(o, due, note)) + '"><span>' + L('PAY NOW', 'PAY NOW', 'PAY NOW', 'PAY NOW', 'PAY NOW') + '</span><b>' + amt(due) + '</b> →</a></div>' : '');

  bindPayPage(o, due, note);
}

/* 💳 V69 — after she pays, one tap sends the order confirmation to the owner's
   WhatsApp with the order id, the real amount and the UTR she typed. This is a
   CONTACT path only: it never marks anything paid — `payDoClaim` is still the
   only writer of `paidClaimed`, and only the owner can set `paidConfirmed`. */
function payConfirmWaMessage(){
  try{
    const o = __payOrder || {};
    const due = PayLink.amountDue(o) || 0;
    const ref = String(o.upiRef || '').trim();
    return '✅ *PAID — PLEASE CONFIRM MY ORDER*\n\n' +
      '🧾 Order: #' + (o.id || '') +
      (o.customer && o.customer.name ? '\n👤 Name: ' + o.customer.name : '') +
      (o.customer && o.customer.phone ? '\n📞 Phone: ' + o.customer.phone : '') +
      '\n💰 Amount paid: ₹' + due +
      (ref ? '\n🔢 UPI / UTR ref: ' + ref : '') +
      '\n📅 Paid on: ' + new Date().toLocaleString('en-IN') +
      '\n\nI have paid by UPI to ' + (CONFIG.upiId || 'SK SAREES') + '. Please verify and confirm my order. 🙏';
  }catch(e){ return 'Hi SK Sarees! I have paid, please confirm my order.'; }
}
function payWaMessage(){
  try{
    const o = __payOrder || {};
    const t = o.totals || {};
    return 'Hi SK Sarees! 🙏\n\nOrder #' + (o.id || '') + (o.customer && o.customer.name ? '\nName: ' + o.customer.name : '') +
      '\nAmount: ₹' + (PayLink.grand(o) || 0) +
      '\n\nI need help with this payment.';
  }catch(e){ return 'Hi SK Sarees!'; }
}

/* 🎨 V99 — the sticky PAY NOW starts on the generic upi:// intent (same href as
   the page PAY NOW, V67 contract) and mirrors whichever UPI app is selected. */
function appHrefSafe(o, due, note){ return upiLink(due, note); }
function bindPayPage(o, due, note){
  try{
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('payQrToggle', () => payRevealQr(due, note));
    on('payQrHide', () => payHideQr());
    on('payQrDl', () => payDownloadQr());
    /* 💳 V69 — the blurred teaser is a REAL QR of this order, drawn small.
       Tapping anywhere on it (or pressing Escape / the backdrop) opens it big. */
    try{ drawPayQrMini(due, note); }catch(e){}
    try{
      const bx = document.getElementById('payQrBox');
      if (bx) bx.addEventListener('click', ev => { if (ev.target === bx) payHideQr(); });
      document.addEventListener('keydown', ev => {
        if (ev.key === 'Escape' && bx && !bx.hidden) payHideQr();
      });
    }catch(e){}
    on('payPaidBtn', () => payOpenClaim(o, due));
    on('payCheck', payCheckNow);
    on('payRetry', () => { __payForce = true; payPaint(); payPollStart(); });
    on('payContinue', () => { __payForce = true; payPaint(); payPollStart(); });
    /* desktop browsers cannot honour upi:// — show the QR instead of a dead tap */
    const smart = ev => {
      if (payMobileUa()) return;                 /* phones: let the deep link fly */
      ev.preventDefault();
      payRevealQr(due, note);
      toast(loc('Computer-ல QR-ஐ ஸ்கேன் பண்ணுங்க 📱', 'కంప్యూటర్‌లో QR స్కాన్ చేయండి 📱', 'ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ 📱', 'Scan the QR with your phone 📱', 'കമ്പ്യൂട്ടറിൽ QR സ്കാൻ ചെയ്യൂ 📱'));
    };
    on('payNowBtn', smart);
    on('payStickyBtn', smart);
    /* 🎨 V99 — the app rows are RADIOS: tapping one selects it and re-aims the
       PAY NOW buttons (page + sticky + QR "open in app"). On a desktop the
       PAY NOW tap still swaps to the QR, because upi:// is dead there. */
    try{
      document.querySelectorAll('[data-pyapp]').forEach(b => {
        b.addEventListener('click', () => {
          document.querySelectorAll('[data-pyapp]').forEach(x => {
            const on = x === b;
            x.classList.toggle('on', on);
            x.setAttribute('aria-checked', on ? 'true' : 'false');
          });
          const h = b.getAttribute('href') || '';
          ['payNowBtn', 'payStickyBtn', 'payQrPay'].forEach(id => {
            const e = document.getElementById(id);
            if (e && h) e.setAttribute('href', h);
          });
          try{ track('upi_app_pick', { app: b.dataset.pyapp }); }catch(e2){}
        });
        /* desktop browsers cannot honour the deep links — swap in the QR */
        b.addEventListener('click', smart);
      });
    }catch(e){}
  }catch(e){}
}

/* 💳 V69 — the small blurred QR teaser. Same intent, smaller cells; if the QR
   library is not there yet it shows a neutral placeholder rather than a fake
   pattern (a made-up QR would be worse than none). */
function drawPayQrMini(amount, note){
  const host = document.getElementById('payQrMini'); if (!host) return;
  try{
    const lib = (typeof qrcode !== 'undefined') ? qrcode : (window.qrcode || null);
    if (!lib){ host.innerHTML = '<span class="py2-qrph">▦</span>'; return; }
    const qr = lib(0, 'M');
    qr.addData(upiLink(amount, note));
    qr.make();
    host.innerHTML = qr.createSvgTag({ cellSize: 2, margin: 0, scalable: true });
  }catch(e){ host.innerHTML = '<span class="py2-qrph">▦</span>'; }
}
/* the QR for THIS order (never the cart) */
function drawPayQR(amount, note){
  const box = document.getElementById('payQr'); if (!box) return;
  const go = () => {
    const lib = (typeof qrcode !== 'undefined') ? qrcode : (window.qrcode || null);
    if (!lib) return false;
    try{
      const qr = lib(0, 'M');
      qr.addData(upiLink(amount, note));
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    }catch(e){ box.innerHTML = '<p class="small muted">Use the UPI buttons below or copy the UPI ID.</p>'; }
    return true;
  };
  if (go()) return;
  try{
    if (typeof ensureQrLib === 'function'){
      ensureQrLib().then(ok => { if (ok) go(); else box.innerHTML = '<p class="small muted">Use the UPI buttons below or copy the UPI ID.</p>'; });
    }
  }catch(e){}
}
function payFailMessage(){
  try{
    const o = __payOrder || {};
    return 'Hi SK Sarees! 🙏\n\nOrder #' + (o.id || '') + ' payment-la problem.\nAmount: ₹' + (PayLink.amountDue(o) || 0) +
      '\n\nPayment page says NOT RECEIVED. Please check and help me.';
  }catch(e){ return 'Hi SK Sarees!'; }
}
/* ✅ V67 — tapping "I've paid" now opens a confirmation dialog first
   (owner brief: no accidental claims). The actual write — still a CLAIM only,
   never `paidConfirmed` — lives in payDoClaim(). */
function payClaimPaid(o, due){
  payOpenClaim(o, due);
}


/* ══════════════════════════════════════════════════════════════════════════
   🔎 V69 — COLLECTION LANDING PAGES
   fancy-sarees.html · silk-sarees.html · soft-silk-sarees.html ·
   gayathri-silk-sarees.html · cotton-sarees.html · daily-wear-sarees.html ·
   office-wear-sarees.html
   One shared renderer so every page stays consistent and none of them can drift
   into invented content:
     • the grid is the REAL catalogue filtered by COLLECTIONS[slug].match
     • the count, the price range and the "from ₹" figure are computed here
     • the cards are the same V68 shop cards (Quick View / Add / Buy Now / heart)
     • ItemList JSON-LD points at the real product.html?id=… URLs
     • a collection with fewer than 1 product renders an honest empty state
   Each page keeps its own H1, intro copy and meta description (in the HTML
   shell), so they are not thin duplicates of one another.
   ══════════════════════════════════════════════════════════════════════════ */
let __collShown = 24;
function collProducts(slug){
  try{
    const c = (typeof COLLECTIONS !== 'undefined') ? COLLECTIONS[slug] : null;
    if (!c) return [];
    return (PRODUCTS || []).filter(p => p && !p.hidden && collMatch(c.match, p));
  }catch(e){ return []; }
}
function collPrices(list){
  const pr = (list || []).map(p => +p.price || 0).filter(x => x > 0).sort((a, b) => a - b);
  return pr.length ? { min: pr[0], max: pr[pr.length - 1] } : null;
}
function renderCollectionPage(){
  const app = document.getElementById('app'); if (!app) return;
  const slug = String((document.body && document.body.dataset.coll) || '');
  const c = (typeof COLLECTIONS !== 'undefined') ? COLLECTIONS[slug] : null;
  try{ bindV68Clicks(); }catch(e){}          /* Quick View / chips on the cards */
  if (!c){
    app.innerHTML = '<div class="wrap page cl-404">' +
      '<h1>' + loc('இந்த பக்கம் கிடைக்கல', 'ఈ పేజీ దొరకలేదు', 'ಈ ಪುಟ ಸಿಗಲಿಲ್ಲ', 'This collection is not available', 'ഈ കളക്ഷൻ ലഭ്യമല്ല') + '</h1>' +
      '<p>' + loc('எல்லா சேலைகளையும் இங்கே பாருங்க', 'అన్ని చీరలు ఇక్కడ చూడండి', 'ಎಲ್ಲಾ ಸೀರೆಗಳನ್ನು ಇಲ್ಲಿ ನೋಡಿ', 'Browse every saree in the shop instead.', 'എല്ലാ സാരികളും ഷോപ്പിൽ കാണൂ.') + '</p>' +
      '<a class="btn btn-maroon" href="shop.html">🛍️ ' + loc('கடைக்கு போ', 'షాప్‌కు వెళ్ళండి', 'ಅಂಗಡಿಗೆ ಹೋಗಿ', 'Go to the shop', 'ഷോപ്പിലേക്ക് പോകൂ') + '</a></div>';
    return;
  }
  const list = collProducts(slug);
  const range = collPrices(list);
  const shown = list.slice(0, __collShown);
  const waMsg = 'Hi SK Sarees! I saw the ' + c.h1 + ' collection on your website (' +
    location.origin + '/' + c.file + '). Please send me the available sarees and prices. 🙏';
  try{ track('collection_view', { slug: slug, count: list.length }); }catch(e){}

  app.innerHTML =
    '<div class="wrap page cl">' +
      '<nav class="cl-crumb" aria-label="Breadcrumb">' +
        '<a href="index.html">' + loc('முகப்பு', 'హోమ్', 'ಮುಖಪುಟ', 'Home', 'ഹോം') + '</a> › ' +
        '<a href="shop.html">' + loc('கடை', 'షాప్', 'ಅಂಗಡಿ', 'Shop', 'ഷോപ്പ്') + '</a> › ' +
        '<span>' + esc(c.h1) + '</span></nav>' +

      '<header class="cl-hd">' +
        '<h1>' + c.emoji + ' ' + esc(c.h1) + '</h1>' +
        (list.length
          ? '<p class="cl-count"><b>' + list.length + '</b> ' + loc('சேலைகள் இருப்பில்', 'చీరలు స్టాక్‌లో', 'ಸೀರೆಗಳು ಸ್ಟಾಕ್‌ನಲ್ಲಿ', 'sarees in stock', 'സാരികൾ സ്റ്റോക്കിൽ') +
            (range ? ' · ' + loc('தொடக்கம்', 'నుండి', 'ಆರಂಭ', 'from', 'തുടക്കം') + ' <b>' + money(range.min) + '</b>' +
                     (range.max > range.min ? ' – ' + money(range.max) : '') : '') + '</p>'
          : '') +
        '<p class="cl-intro">' + esc(c.intro) + '</p>' +
        '<div class="cl-cta">' +
          '<a class="btn btn-maroon" href="' + esc(c.shop) + '">⚙ ' + loc('filter பண்ணு', 'ఫిల్టర్ చేయండి', 'ಫಿಲ್ಟರ್ ಮಾಡಿ', 'Refine in the shop', 'ഫിൽട്ടർ ചെയ്യൂ') + '</a>' +
          '<a class="btn btn-wa" href="' + waLink(waMsg) + '" target="_blank" rel="noopener">💬 ' + loc('WhatsApp-ல ஆர்டர்', 'WhatsApp లో ఆర్డర్', 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್', 'Order on WhatsApp', 'WhatsApp-ൽ ഓർഡർ') + '</a>' +
        '</div>' +
        '<p class="cl-trust">🔒 Secure UPI · 🚚 FREE courier · ↩️ 7-day replacement · 🪡 ' +
          loc('சேலம் எடங்கணசாலையில் உண்மையான கடை', 'సేలంలో నిజమైన షాప్', 'ಸೇಲಲ್ಲಿ ನಿಜವಾದ ಅಂಗಡಿ', 'a real shop in Edanganasalai, Salem', 'സേലത്തുള്ള യഥാർത്ഥ കട') + '</p>' +
      '</header>' +

      (list.length
        ? '<div class="mshop-grid" id="clGrid">' + shown.map(mscCardHTML).join('') + '</div>' +
          '<div class="cl-more">' +
            (shown.length < list.length
              ? '<button type="button" class="btn btn-outline" id="clMore">' + loc('இன்னும் பாரு', 'ఇంకా చూడండి', 'ಇನ್ನಷ್ಟು ನೋಡಿ', 'Load more sarees', 'കൂടുതൽ കാണൂ') + ' ↓ <small>(' + (list.length - shown.length) + ')</small></button>'
              : '<p class="cl-eol">✅ ' + loc('இந்த collection-ல இருக்கிற எல்லா சேலையும் இதுதான்', 'ఈ కలెక్షన్‌లోని అన్ని చీరలు ఇవే', 'ಈ ಕಲೆಕ್ಷನ್‌ನ ಎಲ್ಲಾ ಸೀರೆಗಳು ಇವೇ', 'that is every saree in this collection', 'ഈ കളക്ഷനിലെ എല്ലാ സാരികളും ഇതാണ്') + '</p>') +
          '</div>'
        : '<div class="cl-empty">' +
            '<div class="cl-e-ic">🪡</div>' +
            '<b>' + loc('இப்போ இந்த collection-ல சேலை இல்ல', 'ప్రస్తుతం ఈ కలెక్షన్‌లో చీరలు లేవు', 'ಪ್ರಸ್ತುತ ಈ ಕಲೆಕ್ಷನ್‌ನಲ್ಲಿ ಸೀರೆಗಳಿಲ್ಲ', 'No sarees in this collection right now', 'ഇപ്പോൾ ഈ കളക്ഷനിൽ സാരികളില്ല') + '</b>' +
            '<p>' + loc(' புது சேலைகள் வந்துட்டே இருக்கும். எல்லா சேலைகளையும் பாருங்க, அல்லது WhatsApp-ல கேளுங்க.', 'కొత్త చీరలు వస్తూనే ఉంటాయి. అన్నీ చూడండి లేదా WhatsApp లో అడగండి.', 'ಹೊಸ ಸೀರೆಗಳು ಬರುತ್ತಿರುತ್ತವೆ. ಎಲ್ಲವನ್ನೂ ನೋಡಿ ಅಥವಾ WhatsApp ನಲ್ಲಿ ಕೇಳಿ.', ' New sarees keep arriving. Browse everything, or ask us on WhatsApp.', ' പുതിയ സാരികൾ വന്നുകൊണ്ടിരിക്കും. എല്ലാം കാണൂ അല്ലെങ്കിൽ WhatsApp-ൽ ചോദിക്കൂ.') + '</p>' +
            '<div class="cl-cta"><a class="btn btn-maroon" href="shop.html">🛍️ ' + loc('எல்லா சேலைகளும்', 'అన్ని చీరలు', 'ಎಲ್ಲಾ ಸೀರೆಗಳು', 'Explore all sarees', 'എല്ലാ സാരികളും') + '</a>' +
            '<a class="btn btn-wa" href="' + waLink(waMsg) + '" target="_blank" rel="noopener">💬 WhatsApp</a></div>' +
          '</div>') +

      /* other real collections — internal links, each with its true count */
      (function(){
        const others = Object.keys(COLLECTIONS).filter(k => k !== slug && collCount(k) >= 3);
        if (!others.length) return '';
        return '<section class="cl-rel"><h2>' + loc('வேற collection-ம் பாருங்க', 'ఇతర కలెక్షన్లు', 'ಇತರ ಕಲೆಕ್ಷನ್‌ಗಳು', 'More collections', 'മറ്റ് കളക്ഷനുകൾ') + '</h2>' +
          '<div class="cl-relrow">' + others.map(k => {
            const o = COLLECTIONS[k];
            return '<a class="cl-relc" href="' + esc(o.file) + '"><span>' + o.emoji + '</span><b>' + esc(o.h1) + '</b><small>' + collCount(k) + ' ' + loc('சேலைகள்', 'చీరలు', 'ಸೀರೆಗಳು', 'sarees', 'സാരികൾ') + '</small></a>';
          }).join('') + '</div></section>';
      })() +
    '</div>';

  /* Load more — real batches, never a duplicate, never invented products */
  const more = document.getElementById('clMore');
  if (more) more.addEventListener('click', () => {
    __collShown += 24;
    try{ renderCollectionPage(); }catch(e){}
    try{ const g = document.getElementById('clGrid'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }catch(e){}
  });
  /* ItemList structured data — only real, reachable product URLs */
  try{
    const old = document.getElementById('ld-coll'); if (old) old.remove();
    if (list.length){
      const sc = document.createElement('script');
      sc.type = 'application/ld+json'; sc.id = 'ld-coll';
      sc.textContent = JSON.stringify({
        '@context': 'https://schema.org', '@type': 'ItemList', name: c.h1,
        numberOfItems: list.length,
        itemListElement: list.slice(0, 40).map((p, i) => ({
          '@type': 'ListItem', position: i + 1,
          /* productUrl() is already absolute — prefixing the origin again used
             to produce https://host/https://host/product.html?id=… */
          url: productUrl(p),
          name: String(p.name || p.id)
        }))
      });
      document.head.appendChild(sc);
    }
  }catch(e){}
}

/* ══════════════════════════════════════════════════════════════════════════
   V45 — REELS STORY BAR (reels.html)
   ▓▓▓░░  •  5 seconds per reel → the next reel opens by itself
            •  tap the RIGHT half of the photo = next, LEFT half = previous
            •  ⏸ chip pauses it, any touch gives a fresh 5 seconds
   The photo + kavithai/thathuvam stay exactly as they are — only a thin
   progress bar and the tap zones are added.
   ══════════════════════════════════════════════════════════════════════════ */
var __rpMs = 5000, __rpTimer = null, __rpPaused = false, __rpLockUntil = 0, __rpIdx = 0, __rpAuto = 0;
var __rpAutoMax = 24;   /* after ~2 min of nobody touching the screen it pauses itself */
function rpIndex(){
  try{
    var wrap = document.getElementById('rpWrap'); if (!wrap) return 0;
    var h = wrap.clientHeight || 1;
    var n = wrap.querySelectorAll('.rp-reel').length || 1;
    return Math.max(0, Math.min(n - 1, Math.round(wrap.scrollTop / h)));
  }catch(e){ return 0; }
}
function rpPaintAt(idx){
  try{
    var segs = document.querySelectorAll('#rpBar .rp-seg');
    if (!segs.length) return;
    __rpIdx = Math.max(0, idx || 0);
    var pos = __rpIdx % segs.length;
    for (var i = 0; i < segs.length; i++){
      var sg = segs[i], bar = sg.querySelector('i'); if (!bar) continue;
      if (i < pos){ sg.className = 'rp-seg done'; bar.style.transition = 'none'; bar.style.width = '100%'; }
      else if (i === pos){
        bar.style.transition = 'none'; bar.style.width = '0';
        try{ void bar.offsetWidth; }catch(e){}
        bar.style.transition = __rpPaused ? 'none' : ('width ' + __rpMs + 'ms linear');
        bar.style.width = '100%';
        sg.className = 'rp-seg on';
      } else { sg.className = 'rp-seg'; bar.style.transition = 'none'; bar.style.width = '0'; }
    }
  }catch(e){}
}
function rpSchedule(){
  try{ if (__rpTimer){ clearTimeout(__rpTimer); __rpTimer = null; } }catch(e){}
  if (__rpPaused) return;
  if (!document.body || document.body.dataset.page !== 'reels') return;
  __rpTimer = setTimeout(function(){
    __rpTimer = null;
    try{
      if (!document.body || document.body.dataset.page !== 'reels') return;
      if (document.hidden) { rpSchedule(); return; }
      if (document.querySelector('#modalRoot .modal.show')) { rpSchedule(); return; }  /* never jump behind a popup */
      if (__rpAuto >= __rpAutoMax){                      /* idle for long → stop (no quota burn, no surprise) */
        __rpPaused = true;
        try{ var chip = document.getElementById('rpPause'); if (chip){ chip.textContent = '▶'; chip.className = 'rp-pause paused'; } }catch(e){}
        return;
      }
      __rpAuto++;
      rpGo(1);
    }catch(e){}
  }, __rpMs);
}
function rpGo(delta){
  try{
    var wrap = document.getElementById('rpWrap'); if (!wrap) return;
    var h = wrap.clientHeight || 1;
    var cur = rpIndex();
    var next = Math.max(0, cur + delta);
    __rpLockUntil = Date.now() + 700;          /* ignore the scroll events we cause */
    if (wrap.scrollTo) wrap.scrollTo({ top: next * h, behavior: 'smooth' });
    else wrap.scrollTop = next * h;
    rpPaintAt(next);
    rpSchedule();
  }catch(e){}
}
function rpStoryInit(){
  try{
    var wrap = document.getElementById('rpWrap'); if (!wrap) return;
    var bar = document.getElementById('rpBar');
    if (!bar){
      bar = document.createElement('div');
      bar.id = 'rpBar'; bar.className = 'rp-bar';
      var segs = '';
      for (var i = 0; i < 10; i++) segs += '<span class="rp-seg"><i></i></span>';
      bar.innerHTML = '<div class="rp-segs">' + segs + '</div>' +
        '<button type="button" class="rp-pause" id="rpPause" aria-label="Pause">⏸</button>';
      document.body.appendChild(bar);
      var pb = document.getElementById('rpPause');
      if (pb) pb.addEventListener('click', function(ev){
        ev.preventDefault(); ev.stopPropagation();
        __rpPaused = !__rpPaused;
        __rpAuto = 0;
        this.textContent = __rpPaused ? '▶' : '⏸';
        this.className = 'rp-pause' + (__rpPaused ? ' paused' : '');
        rpPaintAt(rpIndex());
        rpSchedule();
        try{ toast(__rpPaused ? '⏸ ' + rloc('நிறுத்தப்பட்டது', 'నిలిపివేయబడింది', 'ನಿಲ್ಲಿಸಲಾಗಿದೆ', 'Paused') : '▶ ' + rloc('தொடர்கிறது', 'కొనసాగుతోంది', 'ಮುಂದುವರಿಯುತ್ತಿದೆ', 'Resumed')); }catch(e){}
      });
    }
    if (!wrap.dataset.rpTaps){
      wrap.dataset.rpTaps = '1';
      /* 👆 tap zones — right half = next, left half = previous */
      var down = null;
      wrap.addEventListener('pointerdown', function(ev){ down = { x: ev.clientX, y: ev.clientY, t: Date.now() }; }, { passive: true });
      wrap.addEventListener('pointerup', function(ev){
        if (!down) return;
        var dx = ev.clientX - down.x, dy = ev.clientY - down.y, dt = Date.now() - down.t;
        down = null;
        if (Math.abs(dx) > 14 || Math.abs(dy) > 14 || dt > 700) return;    /* a real swipe, not a tap */
        try{ if (ev.target.closest('a,button,input,textarea,select,.rp-actions,.rp-bottom,.rp-card,.rp-lang,.rp-quote')) return; }catch(e){}
        var r = wrap.getBoundingClientRect();
        if (!r || !r.width) return;
        __rpAuto = 0;
        rpGo(ev.clientX - r.left > r.width * 0.5 ? 1 : -1);
      }, { passive: true });
      /* manual scroll → repaint + fresh 5 seconds */
      wrap.addEventListener('scroll', function(){
        if (Date.now() < __rpLockUntil) return;
        __rpAuto = 0;                     /* a real swipe = fresh start */
        rpPaintAt(rpIndex());
        rpSchedule();
      }, { passive: true });
      /* back from another tab → fresh 5 seconds */
      document.addEventListener('visibilitychange', function(){ if (!document.hidden && !__rpTimer) rpSchedule(); });
    }
    rpPaintAt(rpIndex());
    rpSchedule();
  }catch(e){}
}
/* 🔄 pay page: re-check the moment the customer returns to this tab */
try{
  document.addEventListener('visibilitychange', function(){
    try{
      if (document.hidden) return;
      if (!document.body || document.body.dataset.page !== 'pay') return;
      if (!__payOrder) return;
      if (payIsPaid(__payOrder) || payIsRejected(__payOrder)) return;
      payPollTick();
    }catch(e){}
  });
}catch(e){}

/* ═══════════════════════════════════════════════════════════════════════════
   V56 — HOME REVIEWS: genuine UGC only (owner rule: zero fake marketing)
   Renders reviews real customers submitted on product pages (Firestore
   `reviews`, status = approved). No invented names, no invented stars.
   While the store is new it shows a truthful invitation instead of praise.
   NOTE: secHead is LOCAL to renderHome(), so it is passed in as an argument. */
/* ═════════════════════════ V88 — CUSTOMER STORIES & VERIFIED REVIEWS ═════════════════════════
   Owner: replace the bare "No written reviews yet" dead-end with a proper social
   proof section — customer saree photos, city names, stars, Google Reviews.
   Honesty rule (standing): NOTHING here is invented. Cards come only from real
   Firestore reviews + this device's own saved reviews, so with zero data the
   section shows an honest invitation plus the Google Reviews / real-shop CTA.
   Painting is async (loadCustomerStories) into #custStories. */
function homeReviewsHTML(secHead){
  secHead = secHead || function(title){ return '<div class="sk-sec"><h2>' + title + '</h2>'; };
  const head = secHead('⭐ ' + loc('வாடிக்கையாளர் கதைகள் & சரிபார்க்கப்பட்ட ரிவ்யூஸ்', 'కస్టమర్ స్టోరీలు & ధృవీకరించిన రివ్యూలు', 'ಗ್ರಾಹಕರ ಕಥೆಗಳು & ಪರಿಶೀಲಿತ ವಿಮರ್ಶೆಗಳು', 'Customer Stories & Verified Reviews', 'ഉപഭോക്തൃ കഥകളും പരിശോധിച്ച അവലോകനങ്ങളും'));
  return head +
    '<div id="custStories">' + storiesEmptyHTML() + '</div>' +
    googleReviewsCardHTML() +
    '</div>';
}
/* the honest state shown before data arrives and whenever there is none yet */
function storiesEmptyHTML(){
  return '<div class="sk-rev-empty">' +
    '<div class="sk-rev-empty-ic">💬</div>' +
    '<b>' + loc('இன்னும் எழுத்துப்பூர்வ கருத்துகள் இல்லை', 'ఇంకా వ్రాసిన రివ్యూలు లేవు', 'ಇನ್ನೂ ಬರೆದ ವಿಮರ್ಶೆಗಳಿಲ್ಲ', 'No written reviews yet', 'ഇനിയും എഴുതിയ അവലോകനങ്ങൾ ഇല്ല') + '</b>' +
    '<span>' + loc('நீங்கள் வாங்கிய சேலையைப் பற்றி எழுதுங்கள், போட்டோ & உங்கள் ஊரையும் சேருங்கள் — உங்கள் கதை இங்கே வெளியாகும்.', 'మీరు కొన్న చీర గురించి రాయండి, ఫోటో & మీ ఊరు జోడించండి — మీ స్టోరీ ఇక్కడ కనిపిస్తుంది.', 'ನೀವು ಖರೀದಿಸಿದ ಸೀರೆ ಬಗ್ಗೆ ಬರೆಯಿರಿ, ಫೋಟೋ & ನಿಮ್ಮ ಊರು ಸೇರಿಸಿ — ನಿಮ್ಮ ಕಥೆ ಇಲ್ಲಿ ಕಾಣುತ್ತದೆ.', 'Bought a saree? Write about it and add a photo + your city — your story appears right here.', 'സാരി വാങ്ങിയോ? എഴുതൂ, ഫോട്ടോയും നിങ്ങളുടെ നഗരവും ചേർക്കൂ — നിങ്ങളുടെ കഥ ഇവിടെ കാണാം.') + '</span>' +
    '<div class="sk-rev-cta">' +
      '<a class="btn btn-maroon btn-sm" href="orders.html">📝 ' + loc('என் ஆர்டரில் கருத்து எழுது', 'నా ఆర్డర్లో రివ్యూ రాయండి', 'ನನ್ನ ಆರ್ಡರ್ನಲ್ಲಿ ವಿಮರ್ಶೆ ಬರೆಯಿರಿ', 'Write a review from My Orders', 'എന്റെ ഓർഡറിൽ അവലോകനം എഴുതൂ') + '</a>' +
      '<a class="btn btn-outline btn-sm" href="https://wa.me/' + esc(String(CONFIG.waNumber || '')) + '?text=' + encodeURIComponent(loc('நான் SK Sarees-ல சேலை வாங்கினேன் — என் கருத்தை பகிர விரும்புகிறேன்', 'నేను SK Sarees లో చీర కొన్నాను — నా రివ్యూ పంచుకోవాలనుకుంటున్నాను', 'ನಾನು SK Sarees ನಲ್ಲಿ ಸೀರೆ ಖರೀದಿಸಿದೆ — ನನ್ನ ವಿಮರ್ಶೆ ಹಂಚಿಕೊಳ್ಳುತ್ತೇನೆ', 'I bought a saree from SK Sarees — I want to share my review', 'ഞാൻ SK Sarees-ൽ സാരി വാങ്ങി — എന്റെ അവലോകനം പങ്കിടാം')) + '" target="_blank" rel="noopener">💬 ' + loc('WhatsApp-ல சொல்றேன்', 'WhatsApp లో చెప్తాను', 'WhatsApp ನಲ್ಲಿ ಹೇಳ್ತೀನಿ', 'Send it on WhatsApp', 'WhatsApp-ൽ അയക്കാം') + '</a>' +
    '</div>' +
  '</div>';
}
/* ⭐ Google Reviews + the real physical shop — always shown, real data only */
function googleReviewsCardHTML(){
  const gr = esc(CONFIG.googleReview || '#');
  return '<div class="gr-card">' +
    '<div class="gr-card-t">⭐ ' + loc('Google-ல எங்கள் ரிவ்யூஸ்', 'Google లో మా సమీక్షలు', 'Google ನಲ್ಲಿ ನಮ್ಮ ವಿಮರ್ಶೆಗಳು', 'Our Google Reviews', 'ഞങ്ങളുടെ Google അവലോകനങ്ങൾ') + '</div>' +
    '<p>' + loc('உண்மையான வாடிக்கையாளர்கள் Google-ல எழுதியது. நீங்களும் எழுதலாம் — 1 நிமிடம்.', 'నిజమైన కస్టమర్లు Google లో రాసింది. మీరూ రాయవచ్చు — 1 నిమిషం.', 'ನಿಜ ಗ್ರಾಹಕರು Google ನಲ್ಲಿ ಬರೆದದ್ದು. ನೀವೂ ಬರೆಯಬಹುದು — 1 ನಿಮಿಷ.', 'What real customers wrote on Google. You can write one too — takes a minute.', 'യഥാർത്ഥ ഉപഭോക്താക്കൾ Google-ൽ എഴുതിയത്. നിങ്ങൾക്കും എഴുതാം — ഒരു മിനിറ്റ്.') + '</p>' +
    '<a class="btn btn-outline btn-sm" href="' + gr + '" target="_blank" rel="noopener">⭐ ' + loc('Google ரிவ்யூஸ் பார்க்க / எழுத', 'Google సమీక్షలు చూడండి / రాయండి', 'Google ವಿಮರ್ಶೆ ನೋಡಿ / ಬರೆಯಿರಿ', 'See & write Google Reviews', 'Google അവലോകനങ്ങൾ കാണൂ / എഴുതൂ') + '</a>' +
    '<div class="gr-shop">🏪 ' + esc(String(CONFIG.address || '2/130 Thoothanoor, Edanganasalai, Salem 637502')) +
      ' · <a href="' + gr + '" target="_blank" rel="noopener">' + loc('வரைபடத்தில் பார்க்க', 'మ్యాప్‌లో చూడండి', 'ಮ್ಯಾಪ್‌ನಲ್ಲಿ ನೋಡಿ', 'Open in Maps', 'മാപ്പിൽ കാണൂ') + '</a></div>' +
  '</div>';
}
/* 📡 paint the real stories (Firestore reviews across products + this device's own) */
function loadCustomerStories(){
  try{
    const box = document.getElementById('custStories');
    if (!box) return;
    const paint = list => {
      try{
        const b = document.getElementById('custStories'); if (!b) return;
        if (!list || !list.length){ b.innerHTML = storiesEmptyHTML(); return; }
        b.innerHTML = '<div class="hc-grid cs-grid">' + list.map(storyCardHTML).join('') + '</div>';
        /* 🦥 V88 — lazy-load the story photos so the home page stays fast */
        try{ b.querySelectorAll('img').forEach(im => { im.loading = 'lazy'; im.decoding = 'async'; }); }catch(e3){}
      }catch(e2){}
    };
    /* this device's own reviews (they may not have reached the cloud yet) */
    const local = [];
    try{
      const seen = {};
      (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).forEach(pr => {
        (LS.get('sk_reviews_' + pr.id, []) || []).forEach(r => {
          if (!r || !r.text) return;
          const k = String(r.ts || r.date || '') + '|' + String(r.text).slice(0, 20);
          if (seen[k]) return; seen[k] = 1;
          local.push(Object.assign({ pid: pr.id, pname: pr.name, pimg: pr.img }, r));
        });
      });
    }catch(e4){}
    const go = (remote) => {
      const seen2 = {};
      const all = [];
      (remote || []).concat(local).forEach(r => {
        if (!r || !r.text) return;
        const k = String(r.name || '') + '|' + String(r.text).slice(0, 24);
        if (seen2[k]) return; seen2[k] = 1;
        all.push(r);
      });
      all.sort((a, b) => (+b.createdAt || +b.ts || +b.date || 0) - (+a.createdAt || +a.ts || +a.date || 0));
      paint(all.slice(0, 6));
    };
    let remoteDone = false;
    if (typeof FS !== 'undefined' && FS.enabled && FS.enabled() && FS.listAllReviews){
      FS.listAllReviews(12).then(list => { remoteDone = true; go(list || []); }).catch(() => { remoteDone = true; go([]); });
      /* never leave the placeholder hanging on a slow network */
      setTimeout(() => { if (!remoteDone) go([]); }, 6000);
    } else { go([]); }
  }catch(e){}
}
/* one Customer Story card — photos, stars, city, verified badge, saree link */
function storyCardHTML(r){
  try{
    const stars = Math.min(5, Math.max(1, +r.rating || 0));
    const nm = esc(String(r.name || 'Customer').slice(0, 30));
    const city = String(r.city || '').trim();
    const verified = !!(r.verified || r.orderId || r.purchased);
    const pid = r.pid || r.productId || '';
    const pname = String(r.pname || r.productName || '').slice(0, 34);
    const photo = r.photo ? cleanImg(r.photo) : '';
    return '<div class="sk-rev cs-card">' +
      (photo ? '<div class="cs-photo"><img src="' + esc(photo) + '" alt="' + nm + ' wearing an SK Saree" loading="lazy" decoding="async" onerror="imgSafe(this)" onload="imgLoaded(this)"></div>' : '') +
      '<div class="cs-body">' +
        '<b>' + nm + '</b>' +
        (verified ? ' <small class="cs-vf">✅ ' + loc('வாங்கியவர்', 'కొన్నవారు', 'ಖರೀದಿಸಿದವರು', 'Verified buyer', 'വാങ്ങിയത്') + '</small>' : '') +
        (city ? ' <small class="cs-city">📍 ' + esc(city) + '</small>' : '') +
        '<div class="stars">' + '★'.repeat(stars) + '☆'.repeat(5 - stars) + '</div>' +
        '<p>' + esc(String(r.text).slice(0, 220)) + '</p>' +
        (pid && pname ? '<a class="sk-rev-link" href="product.html?id=' + encodeURIComponent(pid) + '">' + esc(pname) + ' →</a>' : '') +
      '</div></div>';
  }catch(e){ return ''; }
}
function homeReviewsHTML_legacy(secHead){
  secHead = secHead || function(title){ return '<div class="sk-sec"><h2>' + title + '</h2>'; };
  const head = secHead('💬 ' + loc('வாடிக்கையாளர் கருத்துகள்', 'కస్టమర్ రివ్యూలు', 'ಗ್ರಾಹಕರ ಅಭಿಪ್ರಾಯಗಳು', 'Customer Reviews', 'ഉപഭോക്തൃ അവലോകനങ്ങൾ'));
  /* real reviews collected on this device (written by a customer who bought) */
  let list = [];
  try{
    const seen = {};
    (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).forEach(p => {
      const revs = LS.get('sk_reviews_' + p.id, []) || [];
      revs.forEach(r => {
        if (!r || !r.text) return;
        const k = String(r.ts || '') + '|' + String(r.text).slice(0, 20);
        if (seen[k]) return; seen[k] = 1;
        list.push(Object.assign({ pid: p.id, pname: p.name, pimg: p.img }, r));
      });
    });
    list.sort((a, b) => (+b.ts || 0) - (+a.ts || 0));
    list = list.slice(0, 4);
  }catch(e){ list = []; }

  if (!list.length){
    /* honest empty state — an invitation, never invented praise */
    return head +
      '<div class="sk-rev-empty">' +
        '<div class="sk-rev-empty-ic">💬</div>' +
        '<b>' + loc('இன்னும் எழுத்துப்பூர்வ கருத்துகள் இல்லை', 'ఇంకా వ్రాసిన రివ్యూలు లేవు', 'ಇನ್ನೂ ಬರೆದ ವಿಮರ್ಶೆಗಳಿಲ್ಲ', 'No written reviews yet', 'ഇനിയും എഴുതിയ അവലോകനങ്ങൾ ഇല്ല') + '</b>' +
        '<span>' + loc('நீங்கள் வாங்கிய சேலையைப் பற்றி எழுதுங்கள் — உங்கள் கருத்து இங்கே வெளியாகும்.', 'మీరు కొన్న చీర గురించి రాయండి — మీ రివ్యూ ఇక్కడ కనిపిస్తుంది.', 'ನೀವು ಖರೀದಿಸಿದ ಸೀರೆ ಬಗ್ಗೆ ಬರೆಯಿರಿ — ನಿಮ್ಮ ವಿಮರ್ಶೆ ಇಲ್ಲಿ ಕಾಣುತ್ತದೆ.', 'Bought a saree? Write about it — your words will appear here.', 'സാരി വാങ്ങിയോ? അതിനെപ്പറ്റി എഴുതൂ — നിങ്ങളുടെ അഭിപ്രായം ഇവിടെ കാണാം.') + '</span>' +
        '<a class="btn btn-outline btn-sm" style="max-width:230px;margin:10px auto 0" href="orders.html">📝 ' + loc('என் ஆர்டரில் கருத்து எழுது', 'నా ఆర్డర్లో రివ్యూ రాయండి', 'ನನ್ನ ಆರ್ಡರ್ನಲ್ಲಿ ವಿಮರ್ಶೆ ಬರೆಯಿರಿ', 'Write a review from My Orders', 'എന്റെ ഓർഡറിൽ അവലോകനം എഴുതൂ') + '</a>' +
      '</div></div>';
  }
  return head +
    '<div class="hc-grid" style="grid-template-columns:repeat(2,1fr)">' + list.map(r => {
      const stars = Math.min(5, Math.max(1, +r.rating || 0));
      return '<div class="sk-rev">' +
        '<b>' + esc(String(r.name || 'Customer').slice(0, 30)) + '</b> <small>✅ ' + loc('வாங்கியவர்', 'కొన్నవారు', 'ಖರೀದಿಸಿದವರು', 'Verified buyer', 'വാങ്ങിയത്') + '</small>' +
        '<div class="stars">' + '★'.repeat(stars) + '☆'.repeat(5 - stars) + '</div>' +
        '<p>' + esc(String(r.text).slice(0, 180)) + '</p>' +
        '<a class="sk-rev-link" href="product.html?id=' + encodeURIComponent(r.pid) + '">' + esc(String(r.pname || '').slice(0, 34)) + ' →</a>' +
        '</div>';
    }).join('') + '</div></div>';
}

/* ═══════════════════════════════════════════════════════════════════════════
   V57 — HOME TOP CATEGORY STRIP
   A compact, horizontally scrollable row of real categories (image + name +
   count) shown at the very top of the home page, above the sale banner.
   Only categories that actually have products are shown — no empty tiles.
   ═══════════════════════════════════════════════════════════════════════════ */
function homeCatStripHTML(liveCats){
  try{
    const list = (liveCats && liveCats.length ? liveCats : [])
      .filter(x => x && x.c && x.n > 0)
      .slice(0, 10);
    if (!list.length) return '';
    /* 🩹 V65 — the "All" tile has an empty slug, which produced the dead link
       shop.html?cat= (an empty filter). Empty slug → the plain shop page. */
    const tile = x =>
      '<a class="hc-cat" href="' + (x.c.slug ? 'shop.html?cat=' + encodeURIComponent(x.c.slug) : 'shop.html') + '">' +
        '<span class="hc-cat-ic">' + (x.c.emoji || '🪡') + '</span>' +
        '<b>' + esc(catName(x.c)) + '</b>' +
        '<small>' + x.n + '</small>' +
      '</a>';
    return '<div class="wrap hc-catwrap"><div class="hc-catrow">' +
      tile({ c: { slug: '', emoji: '🛍️', name: 'All' }, n: PRODUCTS.filter(p => !p.hidden).length }) +
      list.map(tile).join('') +
    '</div></div>';
  }catch(e){ return ''; }
}

/* ═══════════════════════════════════════════════════════════════════════════
   V58 — BEST SELLERS AT THE TOP OF THE HOME PAGE
   Sits directly under the language bar + category strip, so a customer sees
   the shop's best sarees before anything else. Same honest ranking the old
   (deep) section used: real badges + real review counts, never invented.
   ═══════════════════════════════════════════════════════════════════════════ */
/* 🛍️ V68 — HOMEPAGE TRUST BAR.
   The V28 trust strip was removed at the owner's request; the V68 brief asks
   for it back, but ONLY with claims we can actually stand behind:
     • UPI-only for new orders (no COD badge, no COD option)
     • the real UPI id, so she can verify the payee name before paying
     • FREE courier — that is the real courier policy
     • the photos are of the real saree (no AI / stock images)
   No order counts, no "10,000+ happy customers", no star ratings we do not
   have. If a number cannot be proven it does not appear. */
function homeTrustBarHTML(){
  try{
    /* 🚫 V88 (owner): the raw personal-looking UPI ID is no longer printed in the
       public trust badges — it stayed on the payment screen, where she actually
       needs it. The badge now carries the reassurance instead: verified merchant
       name + SSL secure checkout. */
    const tel = 'tel:+91' + String((typeof CONFIG !== 'undefined' && CONFIG.waNumber) || '').slice(2);
    const items = [
      ['🔒', loc('பாதுகாப்பான UPI செக்அவுட்', 'సురక్షిత UPI చెక్అవుట్', 'ಸುರಕ್ಷಿತ UPI ಚೆಕ್ಔಟ್', 'Secure UPI checkout', 'സുരക്ഷിത UPI ചെക്ക്ഔട്ട്'),
        loc('சரிபார்க்கப்பட்ட மெர்சன்ட் • SSL • PIN/OTP இல்லை', 'ధృవీకరించిన మర్చంట్ • SSL • PIN/OTP లేదు', 'ಪರಿಶೀಲಿತ ವರ್ತಕ • SSL • PIN/OTP ಇಲ್ಲ', 'verified merchant • SSL secure • no PIN/OTP asked', 'പരിശോധിച്ച വ്യാപാരി • SSL • PIN/OTP ഇല്ല')],
      ['🚚', loc('இலவச courier', 'ఉచిత కొరియర్', 'ಉಚಿತ ಕೊರಿಯರ್', 'FREE courier', 'സൗജന്യ കൊറിയർ'),
        loc('ஒவ்வொரு ஆர்டருக்கும்', 'ప్రతి ఆర్డర్‌కు', 'ಪ್ರತಿ ಆರ್ಡರ್‌ಗೆ', 'on every order', 'എല്ലാ ഓർഡറിനും')],
      /* 🚫 V70 (owner request): the COD-balance line is gone from the storefront. Replaced
         by a claim we can actually stand behind — the photos are of the real
         saree, and she can ask for a live video on WhatsApp before paying. */
      ['📸', loc('100% உண்மையான சேலை போட்டோ', '100% నిజమైన చీర ఫోటోలు', '100% ನಿಜವಾದ ಸೀರೆ ಫೋಟೋ', 'Real photos of the actual saree', 'യഥാർത്ഥ സാരിയുടെ ഫോട്ടോ'),
        loc('AI படம் இல்லை — WhatsApp-ல live video கேட்கலாம்', 'AI ఫోటో లేదు — WhatsApp లో లైవ్ వీడియో అడగండి', 'AI ಫೋಟೋ ಇಲ್ಲ — WhatsApp ನಲ್ಲಿ ಲೈವ್ ವೀಡಿಯೋ ಕೇಳಿ', 'no AI or stock images — ask for a live video on WhatsApp', 'AI ചിത്രമില്ല — WhatsApp-ൽ ലൈവ് വീഡിയോ ചോദിക്കൂ')],
      ['↩️', loc('7 நாள் மாற்று', '7 రోజుల రీప్లేస్‌మెంట్', '7 ದಿನ ರಿಪ್ಲೇಸ್‌ಮೆಂಟ್', '7-day replacement', '7 ദിവസം റീപ്ലേസ്‌മെന്റ്'),
        loc('சேதம் / தவறான சேலை', 'పాడైన / తప్పు చీర', 'ಹಾನಿ / ತಪ್ಪು ಸೀರೆ', 'damaged or wrong saree', 'കേടായ / തെറ്റായ സാരി')],
    ];
    return '<div class="wrap"><div class="sv-trust">' +
      items.map(i => '<div class="sv-t"><span>' + i[0] + '</span><div><b>' + i[1] + '</b><small>' + i[2] + '</small></div></div>').join('') +
      '<a class="sv-t sv-t-call" href="' + tel + '"><span>📞</span><div><b>' + loc('கடைக்கு கால்', 'షాప్‌కు కాల్', 'ಅಂಗಡಿಗೆ ಕಾಲ್', 'Call the shop', 'കടയിലേക്ക് വിളിക്കൂ') + '</b><small>' + loc('தினமும் பதில்', 'రోజూ స్పందన', 'ದಿನವೂ ಪ್ರತಿಕ್ರಿಯೆ', 'we answer daily', 'ദിവസവും മറുപടി') + '</small></div></a>' +
    '</div></div>';
  }catch(e){ return ''; }
}

/* 🛍️ V68 — SHOP BY PRICE.
   Bands come from shopFacets(), which reads the real catalogue and drops any
   band that has fewer than FACET_MIN sarees in it. A band that is empty is
   never shown, and the count printed on the chip is the count that will
   actually be on the shop page when she lands there. */
/* 🔎 V69 — homepage collection links. Only collections with at least
   FACET_MIN real products are advertised, and each tile shows its live count. */
/* ══════════════════════════════════════════════════════════════════════════
   💬 V69 — FLOATING WHATSAPP BUTTON (every customer page)
   The single fastest way this shop gets orders is a WhatsApp message, and the
   🚫 V71 (owner request): the floating button itself is REMOVED — see
   injectWaFloat() below. This message builder is kept because it is a plain,
   harmless helper and other WhatsApp links may want the same "already written
   for you" message. It invents nothing: a real wa.me link to CONFIG.waNumber,
   no chatbot behind it, no "2 agents online". */
function waFloatMessage(){
  try{
    const page = (document.body && document.body.dataset.page) || '';
    const nm = (typeof CONFIG !== 'undefined' && CONFIG.storeName) || 'SK Sarees';
    if (page === 'product'){
      const p = (typeof byId === 'function') ? byId(currentProductId()) : null;
      if (p) return 'Hi ' + nm + '! 🪡\n\nI want to ask about this saree:\n' + smartTitle(p) +
        '\nID: ' + (p.sku || p.id) + '\nPrice: ' + money(p.price) + '\n\nIs it available?';
      return 'Hi ' + nm + '! I want to ask about a saree on your website.';
    }
    if (page === 'collection'){
      const slug = String((document.body && document.body.dataset.coll) || '');
      const c = (typeof COLLECTIONS !== 'undefined') ? COLLECTIONS[slug] : null;
      return 'Hi ' + nm + '! 🪡\n\nI saw your ' + ((c && c.h1) || 'saree') +
        ' collection on the website. Please send me the available sarees and prices. 🙏';
    }
    if (page === 'cart' || page === 'checkout'){
      let n = 0, tot = 0;
      try{ (Store.cart || []).forEach(i => { n += (+i.qty || 1); tot += (+i.price || 0) * (+i.qty || 1); }); }catch(e){}
      return 'Hi ' + nm + '! 🛒\n\nI have ' + n + ' item' + (n === 1 ? '' : 's') +
        ' in my cart (about ' + money(tot) + '). Please help me complete the order. 🙏';
    }
    if (page === 'shop') return 'Hi ' + nm + '! 🛍️ I am browsing your sarees — please help me pick one.';
    if (page === 'orders') return 'Hi ' + nm + '! 📦 I have a question about my order.';
    return 'Hi ' + nm + '! 🪡 I want to buy a saree. Please send me the details.';
  }catch(e){ return 'Hi SK Sarees! I want to buy a saree.'; }
}
/* 🚫 V71 (owner request) — the floating WhatsApp button is REMOVED.
   The function is kept as a hard no-op for two reasons: older cached copies of
   data.js may still call it, and it must never come back by accident. It also
   actively deletes a stray #waFloat node (e.g. one left by a previous render)
   and drops the body hook, so nothing can paint it. */
function injectWaFloat(){
  try{
    const old = document.getElementById('waFloat');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    document.body.classList.remove('has-wafloat');
  }catch(e){}
}
function removeWaFloat(){ try{ injectWaFloat(); }catch(e){} }

/* ══════════════════════════════════════════════════════════════════════════
   ⭐ V69 — POST-DELIVERY REVIEW COLLECTION
   Real social proof is the cheapest growth lever this shop has, and until now
   nobody ever asked a customer for it after delivery: the button opened an empty
   WhatsApp chat and the words disappeared. This writes into the review pipeline
   that already exists (localStorage `sk_reviews_<pid>` + Firestore `reviews`),
   so the next shopper sees it on the product page with a genuine
   "✅ Verified customer" badge, and products that collect real reviews can
   finally carry honest aggregateRating structured data.
   Nothing is invented: the form starts empty, the stars default to 5 only as a
   starting position, the review is only saved when she writes at least four
   characters, and the order id + item she actually bought travel with it. */
let __orr = { oid: '', idx: 0, stars: 5 };

function orderReviewItems(o){
  const out = [];
  try{
    (o && o.items || []).forEach(it => {
      const pid = String((it && (it.id || it.pid)) || '').trim();
      if (pid) out.push({ pid: pid, name: (it && it.name) || pid, img: cleanImg((it && (it.img || it.image)) || ''), qty: (+it && it.qty) || 1 });
    });
  }catch(e){}
  return out;
}
function orderReviewModal(orderId){
  const o = (Store.orders || []).find(x => x && x.id === orderId);
  if (!o){ toast('⚠️ Order not found on this device'); return; }
  const its = orderReviewItems(o);
  if (!its.length){ toast('⚠️ This order has no product we can review'); return; }
  __orr = { oid: o.id, idx: Math.min(__orr.oid === o.id ? __orr.idx : 0, its.length - 1), stars: 5 };
  try{ window.__revPhoto = ''; }catch(e){}
  orderReviewDraw();
  try{ track('review_open', { orderId: o.id, items: its.length }); }catch(e){}
}
function orderReviewDraw(){
  const o = (Store.orders || []).find(x => x && x.id === __orr.oid);
  if (!o) return;
  const its = orderReviewItems(o);
  if (!its.length) return;
  const it = its[Math.min(__orr.idx, its.length - 1)] || its[0];
  const nm = String((Store.profile && (Store.profile.name || Store.profile.fullName)) || (o.customer && o.customer.name) || '');
  const stars = [1, 2, 3, 4, 5].map(n =>
    '<button type="button" class="orr-star' + (n <= __orr.stars ? ' on' : '') + '" data-orstar="' + n + '" aria-label="' + n + ' star">★</button>').join('');
  const pick = its.length > 1
    ? '<div class="orr-pick">' + its.map((x, i) =>
        '<button type="button" class="orr-pi' + (i === __orr.idx ? ' on' : '') + '" data-orpick="' + i + '">' +
        (x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy" onerror="imgSafe(this)">' : '<span class="orr-noimg">🪡</span>') +
        '<span>' + esc(x.name) + '</span></button>').join('') + '</div>'
    : '<div class="orr-one">' + (it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy" onerror="imgSafe(this)">' : '') +
      '<b>' + esc(it.name) + '</b></div>';
  openModal(
    '<div class="orr">' +
      '<b class="orr-h">⭐ ' + loc('உங்கள் சேலை எப்படி இருந்தது?', 'మీ చీర ఎలా ఉంది?', 'ನಿಮ್ಮ ಸೀರೆ ಹೇಗಿತ್ತು?', 'How was your saree?', 'നിങ്ങളുടെ സാരി എങ്ങനെയുണ്ട്?') + '</b>' +
      '<p class="orr-sub">' + loc('ஆர்டர்', 'ఆర్డర్', 'ಆರ್ಡರ್', 'Order', 'ഓർഡർ') + ' #' + esc(o.id) + ' · ' +
        loc('வாங்கியவர் மட்டும்', 'కొన్నవారు మాత్రమే', 'ಖರೀದಿಸಿದವರು ಮಾತ್ರ', 'verified buyer', 'വാങ്ങിയ ആൾ') + '</p>' +
      pick +
      '<div class="orr-stars" role="group" aria-label="rating">' + stars + '</div>' +
      '<label class="orr-lbl" for="orName">' + loc('உங்கள் பெயர்', 'మీ పేరు', 'ನಿಮ್ಮ ಹೆಸರು', 'Your name', 'നിങ്ങളുടെ പേര്') + '</label>' +
      '<input id="orName" class="orr-in" maxlength="40" value="' + esc(nm) + '" placeholder="' + loc('பெயர் (விருப்பம்)', 'పేరు', 'ಹೆಸರು', 'Name (optional)', 'പേര്') + '">' +
      '<label class="orr-lbl" for="orCity">' + loc('உங்கள் ஊர்', 'మీ ఊరు', 'ನಿಮ್ಮ ಊರು', 'Your city', 'നിങ്ങളുടെ നഗരം') + '</label>' +
      '<input id="orCity" class="orr-in" maxlength="30" placeholder="' + loc('எ.கா. Chennai / Coimbatore / Bengaluru', 'ఉదా. Chennai / Coimbatore / Bengaluru', 'ಉದಾ. Chennai / Coimbatore / Bengaluru', 'e.g. Chennai / Coimbatore / Bengaluru', 'ഉദാ. Chennai / Coimbatore / Bengaluru') + '">' +
      '<label class="orr-lbl" for="orText">' + loc('உங்கள் அனுபவம்', 'మీ అనుభవం', 'ನಿಮ್ಮ ಅನುಭವ', 'Your experience', 'നിങ്ങളുടെ അനുഭവം') + '</label>' +
      '<textarea id="orText" class="orr-in orr-ta" rows="3" maxlength="1200" placeholder="' +
        esc(loc('தரம், நிறம், டெலிவரி — எப்படி இருந்தது?', 'నాణ్యత, రంగు, డెలివరీ — ఎలా ఉంది?', 'ಗುಣಮಟ್ಟ, ಬಣ್ಣ, ಡೆಲಿವರಿ — ಹೇಗಿತ್ತು?', 'Fabric, colour, delivery — how was it?', 'ഗുണനിലവാരം, നിറം, ഡെലിവറി — എങ്ങനെയുണ്ട്?')) + '"></textarea>' +
      '<label class="rv-photo-btn orr-photo" id="rvPhotoLbl" for="rvPhoto">📷 ' +
        loc('போட்டோ சேர்க்க (விருப்பம்)', 'ఫోటో జోడించండి', 'ಫೋಟೋ ಸೇರಿಸಿ', 'Add a photo (optional)', 'ഫോട്ടോ ചേർക്കുക') + '</label>' +
      '<input id="rvPhoto" type="file" accept="image/*" style="display:none" onchange="attachReviewPhoto(this)">' +
      '<button type="button" class="btn btn-maroon orr-go" id="orGo">' + loc('ரिव्यூ பதிவு செய்', 'రివ్యూ పోస్ట్ చేయి', 'ರಿವ್ಯೂ ಪೋಸ್ಟ್ ಮಾಡಿ', 'POST MY REVIEW', 'അവലോകനം പോസ്റ്റ് ചെയ്യൂ') + '</button>' +
      '<button type="button" class="orr-wa" id="orWa">💬 ' + loc('WhatsApp-ல சொல்றேன்', 'WhatsApp లో చెప్తాను', 'WhatsApp ನಲ್ಲಿ ಹೇಳ್ತೀನಿ', 'I will say it on WhatsApp instead', 'WhatsApp-ൽ പറയാം') + '</button>' +
    '</div>');
}
function orderReviewSubmit(){
  const o = (Store.orders || []).find(x => x && x.id === __orr.oid);
  if (!o) return;
  const its = orderReviewItems(o);
  const it = its[Math.min(__orr.idx, its.length - 1)] || its[0];
  const text = String((document.getElementById('orText') || {}).value || '').trim();
  /* Firestore's validReview() rejects anything under 4 characters — V65 fixed
     the same silent failure on the product page, so say it here too. */
  if (text.length < 4){
    toast('✍️ ' + loc('கொஞ்சம் detail-ஆ எழுதுங்க (4 எழுத்துக்கு மேல)', 'కొంచెం వివరంగా రాయండి (4 అక్షరాలు)', 'ಸ್ವಲ್ಪ ವಿವರವಾಗಿ ಬರೆಯಿರಿ (4 ಅಕ್ಷರ)', 'Please write at least 4 characters', '4 അക്ഷരമെങ്കിലും എഴുതൂ'));
    return;
  }
  const rev = {
    name: String((document.getElementById('orName') || {}).value || '').trim().slice(0, 40) || 'Verified customer',
    rating: Math.min(5, Math.max(1, +__orr.stars || 5)),
    text: text.slice(0, 1200),
    city: String((document.getElementById('orCity') || {}).value || '').trim().slice(0, 30),
    photo: String(window.__revPhoto || ''),
    verified: true,          /* she bought it — this order id is the proof */
    orderId: String(o.id || ''),
    purchased: true,
    date: Date.now()
  };
  try{
    const list = LS.get('sk_reviews_' + it.pid, []);
    list.push(rev); LS.set('sk_reviews_' + it.pid, list);
  }catch(e){}
  if (typeof FS !== 'undefined' && FS.enabled()) FS.saveReview(it.pid, rev).catch(() => {});
  try{ window.__revPhoto = ''; }catch(e){}
  try{ o.reviewedAt = Date.now(); Store.saveOrders(); }catch(e){}
  try{ track('review_submitted', { orderId: o.id, pid: it.pid, rating: rev.rating }); }catch(e){}
  closeModal();
  toast('✅ ' + loc('நன்றி! உங்கள் ரिव्यூ பதிவாகிவிட்டது', 'ధన్యవాదాలు! మీ రివ్యూ నమోదైంది', 'ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ರಿವ್ಯೂ ದಾಖಲಾಗಿದೆ', 'Thank you! Your review is saved', 'നന്ദി! നിങ്ങളുടെ അവലോകനം ലഭിച്ചു'));
  try{ if (typeof renderOrdersPage === 'function') renderOrdersPage(); else if (typeof renderOrders === 'function') renderOrders(); }catch(e){}
}

function homeCollectionsHTML(){
  try{
    const keys = Object.keys(typeof COLLECTIONS !== 'undefined' ? COLLECTIONS : {})
      .filter(k => collCount(k) >= (typeof FACET_MIN !== 'undefined' ? FACET_MIN : 3));
    if (!keys.length) return '';
    return '<div class="wrap"><div class="sk-sec"><h2 class="sk-h">🪡 ' +
      loc('Collection-ஆ பாருங்க', 'కలెక్షన్‌గా చూడండి', 'ಕಲೆಕ್ಷನ್ ನೋಡಿ', 'Shop by Collection', 'കളക്ഷൻ ആയി കാണൂ') +
      ' <a class="sk-all" href="shop.html">' + loc('எல்லாம்', 'అన్నీ', 'ಎಲ್ಲಾ', 'View all', 'എല്ലാം') + ' →</a></h2>' +
      '<div class="sv-colls">' + keys.map(k => {
        const c = COLLECTIONS[k];
        return '<a class="sv-coll" href="' + esc(c.file) + '"><span>' + c.emoji + '</span><b>' + esc(c.h1) +
          '</b><small>' + collCount(k) + ' ' + loc('சேலைகள்', 'చీరలు', 'ಸೀರೆಗಳು', 'sarees', 'സാരികൾ') + '</small></a>';
      }).join('') + '</div></div></div>';
  }catch(e){ return ''; }
}
function homePriceBandsHTML(){
  try{
    const f = shopFacets();
    if (!f || !f.bands || !f.bands.length) return '';
    const live = f.bands.filter(b => b && b[2] >= FACET_MIN);
    if (!live.length) return '';
    const label = (b) => b[0] <= 0
      ? loc('₹' + b[1] + '-க்கு கீழே', '₹' + b[1] + ' లోపు', '₹' + b[1] + ' ಕೆಳಗೆ', 'Under ₹' + b[1], '₹' + b[1] + '-ൽ താഴെ')
      : '₹' + b[0] + ' – ₹' + b[1];
    const href = (b) => 'shop.html?min=' + encodeURIComponent(b[0] || 0) + '&max=' + encodeURIComponent(b[1]);
    return '<div class="wrap"><div class="sk-sec"><h2 class="sk-h">💰 ' +
      loc('விலைக்கு ஏற்ப வாங்குங்கள்', 'ధర ప్రకారం కొనండి', 'ಬೆಲೆಗೆ ತಕ್ಕಂತೆ ಖರೀದಿಸಿ', 'Shop by Price', 'വിലയ്ക്കനുസരിച്ച് വാങ്ങൂ') +
      ' <a class="sk-all" href="shop.html">' + loc('எல்லாம் பாருங்க', 'అన్నీ చూడండి', 'ಎಲ್ಲಾ ನೋಡಿ', 'View all', 'എല്ലാം കാണൂ') + ' →</a></h2>' +
      '<div class="sv-bands">' + live.map(b =>
        '<a class="sv-band" href="' + href(b) + '"><b>' + label(b) + '</b><small>' + b[2] + ' ' +
        loc('சேலைகள்', 'చీరలు', 'ಸೀರೆಗಳು', 'sarees', 'സാരികൾ') + '</small></a>').join('') + '</div></div></div>';
  }catch(e){ return ''; }
}
function homeTopBestHTML(best){
  try{
    const list = (best || []).filter(p => p && !p.hidden).slice(0, 6);
    if (!list.length) return '';
    return '<div class="wrap hb-wrap">' +
      '<div class="hb-head">' +
        '<h2>⭐ ' + (typeof t === 'function' ? t('bestSellers') : 'Best Sellers') + '</h2>' +
        '<a href="shop.html">' + (typeof t === 'function' ? t('viewAll') : 'View all') + ' ›</a>' +
      '</div>' +
      '<div class="hc-grid">' + list.map(homeCardHTML).join('') + '</div>' +
    '</div>';
  }catch(e){ return ''; }
}

/* ═══════════════════════════════════════════════════════════════════════
   ✨ V98 (owner): GEMINI SHOPPING ASSISTANT on the customer pages.
   She types in Tamil / Tanglish / English; Gemini answers from THIS shop's
   real catalogue (the digest below) and returns product ids — the cards it
   shows are the real product cards, so prices/stock can never be invented.
   Ordering still runs through the shop's own doors: Add to Cart and the
   pre-filled WhatsApp order message. No key → the bubble never appears.
   ═══════════════════════════════════════════════════════════════════════ */
function skAiAssistant(){
  const page = document.body.dataset.page;
  if (!['home', 'shop', 'product'].includes(page)) return;
  if (!skGeminiReady()) return;                       /* hidden until the key ships */
  if (document.getElementById('skAiFab')) return;     /* once per page */
  const fab = document.createElement('button');
  fab.type = 'button'; fab.id = 'skAiFab'; fab.className = 'sk-ai-fab';
  fab.setAttribute('aria-label', 'AI shopping assistant');
  fab.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg><span>AI</span>';
  document.body.appendChild(fab);
  const panel = document.createElement('div');
  panel.id = 'skAiPanel'; panel.className = 'sk-ai-panel'; panel.hidden = true;
  panel.innerHTML =
    '<div class="sk-ai-head"><b>✨ SK Sarees AI</b><small>தமிழ் / English • real catalogue • UPI orders</small>' +
      '<button type="button" class="sk-ai-x" id="skAiClose" aria-label="Close">✕</button></div>' +
    '<div class="sk-ai-msgs" id="skAiMsgs"></div>' +
    '<div class="sk-ai-chips" id="skAiChips">' +
      ['₹500–₹1000 cotton?', 'Office wear sarees', 'Wedding silk look', 'Gift under ₹800'].map(q =>
        '<button type="button" class="sk-ai-chip" data-q="' + q + '">' + q + '</button>').join('') + '</div>' +
    '<div class="sk-ai-in"><input id="skAiText" type="text" placeholder="என்ன வேணும்? கேளுங்க…" aria-label="Ask the AI assistant">' +
      '<button type="button" class="sk-ai-send" id="skAiSend" aria-label="Send">➤</button></div>';
  document.body.appendChild(panel);
  const msgs = panel.querySelector('#skAiMsgs');
  const hist = [];
  let calls = 0;
  try{ calls = +(sessionStorage.getItem('sk_ai_calls') || 0); }catch(e){}
  const bubble = (who, html) => {
    const d = document.createElement('div');
    d.className = 'sk-ai-m ' + who;
    d.innerHTML = html;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  };
  const waLink = txt => 'https://wa.me/' + CONFIG.waNumber + '?text=' + encodeURIComponent(txt);
  const cardFor = id => {
    const p = byId(id);
    if (!p || p.hidden) return '';
    const wa = waLink('Vanakkam! I want to order: ' + p.name + ' (' + p.id + ') — ₹' + p.price + '. Please share payment link.');
    return '<div class="sk-ai-card"><img src="' + esc(p.img || '') + '" alt="" loading="lazy" onerror="imgSafe(this)">' +
      '<div class="sk-ai-ct"><b>' + esc(p.name) + '</b><span>₹' + (+p.price).toLocaleString('en-IN') + (p.mrp ? ' <s>₹' + (+p.mrp).toLocaleString('en-IN') + '</s>' : '') + '</span></div>' +
      '<div class="sk-ai-cb"><button type="button" class="sk-ai-add" data-addai="' + esc(p.id) + '">🛒 Add</button>' +
      '<a class="sk-ai-wa" href="' + wa + '" target="_blank" rel="noopener">📲 Order</a></div></div>';
  };
  const digest = () => {
    const rows = (PRODUCTS || []).filter(p => p && !p.hidden).slice(0, 120).map(p =>
      [p.id, p.name, p.price, p.fabric || '', p.cat || '', (p.colors || []).slice(0, 3).join('/')].join('|'));
    return rows.join('\n');
  };
  const send = async q => {
    q = String(q || '').trim();
    if (!q) return;
    bubble('u', esc(q));
    hist.push('user: ' + q);
    if (calls >= 10){
      bubble('a', 'இன்றைய AI limit முடிஞ்சுது 🙏 — நேரா WhatsApp-ல கேளுங்க, நாங்கள் help பண்றோம்!<br><a class="sk-ai-wa" href="' + waLink('Vanakkam! I need help choosing a saree.') + '" target="_blank" rel="noopener">📲 WhatsApp order</a>');
      return;
    }
    const wait = bubble('a', '<span class="sk-ai-dots"><i></i><i></i><i></i></span>');
    const sys =
      'You are the in-shop assistant of SK Sarees (sksaree.shop), a saree store in Edanganasalai (Elampillai), Salem, Tamil Nadu. ' +
      'Facts: UPI payment only (GPay/PhonePe/Paytm), FREE courier across India, 7-day replacement, orders placed before 5 PM dispatch same day, WhatsApp ' + CONFIG.waDisplay + '. ' +
      'You may ONLY recommend products whose id appears in the catalogue block below — never invent ids, names or prices; if nothing fits, say so and ask a narrowing question. ' +
      'Answer in the SAME language the customer wrote (Tamil, Tanglish or English), warm and short (max 60 words). ' +
      'picks = up to 3 catalogue ids that best match, most relevant first. wa = one WhatsApp order sentence the customer can send (English is fine). ' +
      'CATALOGUE (id|name|price|fabric|category|colours):\n' + digest() + '\n';
    try{
      const g = await skGeminiJSON([{ text: sys + '\nHISTORY (last turns):\n' + hist.slice(-6).join('\n') + '\nNOW ANSWER.' }], {
        type: 'OBJECT',
        properties: {
          reply: { type: 'STRING' },
          picks: { type: 'ARRAY', items: { type: 'STRING' } },
          wa:    { type: 'STRING' }
        },
        required: ['reply']
      }, 0.5);
      wait.remove();
      calls++; try{ sessionStorage.setItem('sk_ai_calls', String(calls)); }catch(e){}
      let html = '<div class="sk-ai-txt">' + esc(g.reply || '').replace(/\n/g, '<br>') + '</div>';
      const ids = (Array.isArray(g.picks) ? g.picks : []).slice(0, 3);
      const cards = ids.map(cardFor).join('');
      if (cards) html += '<div class="sk-ai-cards">' + cards + '</div>';
      if (g.wa) html += '<a class="sk-ai-wa sk-ai-wabig" href="' + waLink(g.wa) + '" target="_blank" rel="noopener">📲 ' + esc(g.wa).slice(0, 90) + '</a>';
      bubble('a', html);
      hist.push('ai: ' + (g.reply || ''));
    }catch(e){
      wait.remove();
      bubble('a', '⚠️ ' + esc(skGeminiErrMsg(e && e.message)) + '<br><a class="sk-ai-wa" href="' + waLink('Vanakkam! I need help choosing a saree.') + '" target="_blank" rel="noopener">📲 WhatsApp-ல கேளுங்க</a>');
    }
  };
  fab.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    fab.classList.toggle('on', !panel.hidden);
    if (!panel.hidden){
      const inp = panel.querySelector('#skAiText');
      if (inp && !msgs.children.length) bubble('a', 'வணக்கம்! 🙏 நான் SK Sarees AI — budget, occasion, colour சொல்லுங்க, நம்ம கடையில இருக்க சேலையை காட்டுறேன். (Tamil / English இரண்டும் OK)');
      setTimeout(() => inp && inp.focus(), 60);
    }
  });
  panel.querySelector('#skAiClose').addEventListener('click', () => { panel.hidden = true; fab.classList.remove('on'); });
  panel.querySelector('#skAiSend').addEventListener('click', () => {
    const inp = panel.querySelector('#skAiText');
    const q = inp.value; inp.value = '';
    send(q);
  });
  panel.querySelector('#skAiText').addEventListener('keydown', e => {
    if (e.key === 'Enter'){ const inp = e.target; const q = inp.value; inp.value = ''; send(q); }
  });
  panel.querySelector('#skAiChips').addEventListener('click', e => {
    const c = e.target.closest('[data-q]'); if (!c) return;
    send(c.dataset.q);
  });
  /* the assistant's Add buttons use the shop's own cart */
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-addai]'); if (!b) return;
    try{ addToCart(b.dataset.addai, 1, '', ''); toast('🛒 Cart-ல சேர்ந்துடுச்சு!'); }catch(err){ toast('⚠️ Cart-ல சேர்க்க முடியலை'); }
  });
}
