/* ============================================================================
   SK SAREES — Shared data & logic (multi-page premium redesign)
   Used by: index · shop · product · cart · checkout · orders · profile
   ========================================================================== */
'use strict';

/* ============================ 1. CONFIG ============================ */
const SVG_WA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';
const CONFIG = {
  storeName : 'SK SAREES',
  /* 🔎 V69 — how customers actually search for this shop. The owner's words:
     "sk fancy saree google search panna namma webpage than open aganum".
     The visible brand stays SK SAREES; these aliases go into the structured
     data, the meta tags and the footer text so Google can connect the phrase
     to this site. Nothing here is a claim about anybody else's business. */
  aliasNames : ['SK Fancy Saree', 'SK Fancy Sarees', 'SK Fancy Saree Salem', 'SK Sarees Salem', 'SK Saree Shop'],
  waNumber  : '917867915699',
  waDisplay : '78679 15699',
  upiId     : 'sk7867915699-1@oksbi',
  upiName   : 'SK SAREES',
  codFee    : 100,                   /* legacy — kept for old order records only */
  /* 🚫 V57 (owner request, 2026-08-16): CASH ON DELIVERY IS OFF.
     The store now takes ONLINE (UPI) payments only. Set codEnabled:true below
     (plus the matching Firestore settings flag) if it should come back. */
  codEnabled: false,
  /* ✨ V98 — paste the Gemini API key ONCE here (AIza…) and ship. Leave ''
     until the key exists: both AI features stay hidden till then. The
     referrer restriction in Google Cloud is what makes shipping it safe. */
  geminiKey  : 'AQ.Ab8RN6KN9Qcyqflv2vbX9IXvRubNGWZpJj25y48GC0IU0xoSqg',   /* 🔑 V99: owner's AI Studio key (live-verified 2026-08-16) */
  geminiModel: 'gemini-3.5-flash-lite',   /* V99: gemini-2.5-flash is 404 for new keys — Google's own 404 names this model */
  codMode   : 'courier',             /* 🚚 V48: COD advance = courier charge (zone × qty) */
  /* 🚚 V65 (owner decision 2026-08-16): FREE COURIER ON EVERY ORDER — no
     threshold, no zone/quantity charge. Set a number here (e.g. 1999) if a
     minimum order value should ever come back. */
  shipFreeAbove : 0,
  /* 🚚 V65 — legacy zone/quantity rates kept ONLY so old COD orders still show
     the charge they were actually booked with. Courier is now FREE on every new
     order (shipFreeAbove = 0 short-circuits both shipping helpers). */
  shipFee       : 30,
  shipPerKg     : 30,                      /* V32: Rs 30 per kg slab */
  sareeWeight   : 800,                     /* V32: default saree weight grams */
  cartCoupon    : { code:'CARTOFFER', type:'percent', off:1, label:'Your cart is waiting — get 1% off!' },
  dispatchDays  : 7,                 // auto Delivered N days after dispatch
  /* 🛒 bundle deal: buy 2+ sarees → ₹50 off */
  bundleCount : 2, bundleOff : 50, bundleMin : 1000,   /* 🧧 V99: bundle deal needs a ₹1,000+ order */
  dispatchHours : 12,                // dispatch within 12–24h (COD: 24–48h)
  /* 💰 Reseller / Share & Earn program: 5% margin per order (GPay OR loyalty
     points) + ₹50-off promo coupon for customers */
  resellerMargin : 5,                // 5% customer share coupon
  resellerMarginPct : 5,             // 🔥 reseller earns 5% of every confirmed order (COD AND UPI both)
  resellerMinPayout : 100,           // 💵 payout only when confirmed commission reaches ₹100
  resellerCoupon : 'SHARE5',         // 5% off coupon shown on the index banner
  couponCap      : 5,                 // 🔒 ALL % coupons capped at 5% (low-profit → more buying)
  /* 🚫 V71 (owner request) — the automatic "5% off when you pay online"
     discount is REMOVED. The value stays in CONFIG as 0 rather than being
     deleted, so every existing code path (cartTotals, mscOfferPrice,
     onlinePrice) computes a zero discount instead of an undefined one, and
     orders already saved with a discount still render their own history.
     Still alive and untouched: resellerMarginPct 5%, couponCap 5%, and the
     SHARE5 / AP5 / LATE50 coupons. */
  onlineDiscount : 0,                 // 🚫 V71: was 5 — online-payment discount removed
  onlineDiscountCap : 0,              // 🚫 V71: no discount to cap
  displayMarkup : 1,                  // 🚫 V85 (owner: "firestore vida user page extra price kamikuthu") — the 10% display markup is GONE: the customer sees exactly the Firestore rate. Kept as a key (not deleted) so old cached data.js copies still parse.
  freeOnlineShipping : true,          // 🚚 V51: online (prepaid) orders carry NO courier charge
  latePromise   : 'If your saree arrives after the promised date, reply LATE with your Order ID on WhatsApp and get 5% off your next order (code LATE50).',
  /* 🏪 V88 — the real shop address, one source of truth for policy blocks,
     the reviews card and the footer (it was copy-pasted in three places). */
  address   : '2/130, Thoothanoor, Edanganasalai, Salem 637502',
  dispatchCutoffHour : 17,           /* ⏰ V88 — order before 5 PM = same-day dispatch */
  /* ⭐ V88 (owner): the old g.page/r short link is gone — point at the Google
     Maps search for the shop instead. Works everywhere, needs no place ID. */
  googleReview : 'https://www.google.com/maps/search/?api=1&query=SK%20Sarees%20Thoothanoor%20Edanganasalai%20Salem',
  /* 🎬 Video catalog (YouTube embeds on the home page) — replace IDs with your
     own store videos: e.g. { title:'My Silk Collection', id:'VIDEO_ID_11CHARS' } */
  videos : [
    { title:'The Making of Kanjeevaram Sarees', id:'OWv0uzHelqE' },
    { title:'Cotton Silk Saree Draping', id:'X8RuLsrjMm4' },
    { title:'Beginner Saree Draping Tutorial', id:'yKaY_CI-aXE' },
  ],
  waGroup   : 'https://chat.whatsapp.com/LifaKCj3msQApwxJ4N4sQ0',
  /* 📸 PRODUCT IMAGES: LOCAL-FIRST — the photos ship inside the site folder
     (images/products/) so they always show, no CDN needed. `imageBase` is kept
     for future use (e.g. if you later move photos to a CDN, set it and change
     the `img()` helper). Failed remote images (Firestore etc.) fall back to the
     local copy, then to a branded placeholder — no broken icons ever. */
  imageBase : 'https://sksaree.shop/',   /* 👉 optional CDN root for future use */
  siteUrl   : 'https://www.sksaree.shop', /* canonical site URL — used for Google feeds & schema so Google can reach the products */
  social : {
    instagram : 'https://www.instagram.com/sksarees_collection/',
    facebook  : 'https://www.facebook.com/eske.kalekcan/',
    youtube   : 'https://www.youtube.com/@sksarees_collection',
  },
};

/* ============================ 2. DELIVERY ZONES (by PIN code) ============================ */
const ZONES = {
  /* 🚚 courier by QUANTITY: [1 pc, 2 pcs, 3+ pcs] • 💵 COD booking • 🧵 combo set courier */
  tn:        { name:'Tamil Nadu',         ship: 30,  tiers:[30, 60, 90],      cod: 100, combo: 60,  days: [2, 3] },
  andra:     { name:'Andhra / Telangana', ship: 40,  tiers:[40, 80, 120],     cod: 120, combo: 80,  days: [3, 4] },
  karnataka: { name:'Karnataka',          ship: 40,  tiers:[40, 80, 120],     cod: 120, combo: 80,  days: [3, 4] },
  kerala:    { name:'Kerala',             ship: 40,  tiers:[40, 80, 120],     cod: 120, combo: 80,  days: [3, 4] },
  other:     { name:'Other states',       ship: 100, tiers:[100, 100, 100],   cod: 150, combo: 100, days: [5, 7] },
};
/* ============================ 2b. FESTIVAL CALENDAR + EARLY ACCESS ============================ */
const FESTIVALS = [
  { slug:'aadi',     emoji:'🌾', name:'Aadi Sale',        blurb:'Aadi month specials — up to 40% off' },
  { slug:'pongal',   emoji:'🌅', name:'Pongal Collection', blurb:'Harvest season silks & cottons' },
  { slug:'diwali',   emoji:'🪔', name:'Diwali Special',    blurb:'Festive lights & gold-zari sarees' },
  { slug:'wedding',  emoji:'💍', name:'Wedding Season',    blurb:'Bridal & family wedding sarees' },
];
/* Auto-detect which festival is currently live based on today's date */
function currentFestival(){
  const d = new Date();
  const m = d.getMonth() + 1, day = d.getDate();
  if ((m === 7 && day >= 17) || (m === 8 && day <= 17)) return 'aadi';          /* Aadi: ~17 Jul – 17 Aug */
  if (m === 1 && day >= 10 && day <= 20) return 'pongal';                        /* Pongal: 10–20 Jan */
  if ((m === 10 && day >= 15) || (m === 11 && day <= 15)) return 'diwali';       /* Diwali: ~15 Oct – 15 Nov */
  return 'wedding';                                                              /* default: wedding season */
}
function festivalName(slug){
  const f = FESTIVALS.find(x => x.slug === slug);
  return f ? f.name : 'Festival';
}

/* Which zone a PIN code belongs to (empty/unknown → Tamil Nadu default) */
function deliveryZone(pincode){
  const p = String(pincode || '').replace(/\D/g, '');
  if (!p) return 'tn';                        /* 🔧 unknown PIN → default Tamil Nadu (store home) so cart shows ₹30, not ₹60 */
  if (/^6[0-4]/.test(p)) return 'tn';        /* 60x–64x = Tamil Nadu */
  if (/^5[0-3]/.test(p)) return 'andra';     /* 50x–53x = Andhra/Telangana */
  if (/^5[6-9]/.test(p)) return 'karnataka'; /* 56x–59x = Karnataka */
  if (/^6[7-9]/.test(p)) return 'kerala';    /* 67x–69x = Kerala */
  return 'other';
}

/* ==================== 2c. 🚚 V77 — COURIER PARTNERS (real carriers) ====================
   A COURIER is a carrier company the customer picks at checkout. It is NOT a
   delivery zone: ZONES (2a, above) stay geographic and still drive pricing and
   the base delivery window. `deliveryZone()` is untouched.

   dayAdj = [minAdd, maxAdd] days added to the chosen zone's days[min,max].
   Every courier ships FREE — V57 made shipping always ₹0 for UPI orders and
   V77 changes no money anywhere (owner decision `diff_eta`): only the delivery
   window differs per carrier. Confirmed ETA table, 16 Aug 2026:
       professional +0/+0   st +0/+1   dtdc +1/+2   indiapost +2/+4

   LOGO WARNING (measured, not guessed): professional/dtdc/indiapost are OPAQUE
   RGB PNGs whose art sits on a WHITE background (64–76% white pixels); st is a
   PALETTE PNG that is 75% transparent. So all four MUST be rendered on their own
   white tile. Put them on a tinted or selected-colour card background and three
   of the four turn into visible white boxes while st blends in.

   TRACKING: all four carriers gate their lookup behind a CAPTCHA, so no URL can
   auto-run a search for a given AWB. The link therefore lands the customer on
   the correct official page and the AWB is displayed + copyable separately.
   `{AWB}` is substituted when present. Endpoints verified HTTP 200 on
   2026-08-16. The legacy India Post path /VAS/Pages/trackconsignment.aspx is
   DEAD (502) — the working page is /track-and-trace.                        */
const COURIERS = [
  { id:'professional', name:'Professional', full:'The Professional Couriers', tag:'Fastest — recommended',
    logo:'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEimRvw4L-1lBSXJGen28kJ72hKqkt7IznNaujKutBWP5dKVnbaH3SCCVsXpH6wtNSOvYWfmDTCR4sRzCZcXuSFqODaXkjVVxUUCUzzrDU_M0TcARfEuk0n_IW5ideBYPeAYGfxjMSWrjOxqZNR41EH6PlkIVKir7gCGIqRIbZSvSDe2r4McJ2NZLTKyYZM/s320/prof.png', dayAdj:[0, 0],
    awbRe:/^[A-Za-z]{3}[\s-]?[0-9]{7,11}$/,
    awbHint:'3-letter branch code + 7–11 digits — e.g. KNP250001196',
    trackUrl:'https://www.tpcindia.com/Default.aspx' },
  { id:'st', name:'ST', full:'ST Courier Pvt Ltd — Chennai', tag:'Strong across South India',
    logo:'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj_Z10OHqD0fB-QqkQyaqlI4WIN0nlRjMPBsu4ScLosaq12-AtlCWtgLud0Cc2mDRym_GfSwAHb7Yv-M_mvRTccBOSUaIIUIdq6ZQs0-0_iU7w4-UxyXN-wNbVVFrNsf1v3EWJH7HMMIOBluLe6vREIzRnfAhPmuMy3pPfcMWFFQ-NdyR6oxvd7NeEVMp0/s320/st.png', dayAdj:[0, 1],
    awbRe:/^[0-9]{9,13}$/,
    awbHint:'11-digit AWB — e.g. 12345678901',
    trackUrl:'https://www.stcourier.com/track/shipment' },
  { id:'dtdc', name:'DTDC', full:'DTDC Express', tag:'Pan-India network',
    logo:'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEixdArNFQxJAgPn-mlFdZdsU62XDm7a2Ck6cAyZf0AzUGjCZ_KNSkQzPw5Q4IzAVS-uJqB53rNDdSHlowWtPO9IoDkiX22PP7xc-VlEaO4gFmODaaPLhFu7OGkca8t_Y4NfoBhNF9dD7E67pg6CQYOox9FMDG_WwSyivcekgZ7eoXZQzXS8dld7QSx8G7Q/s320/dtdc%20copy.png', dayAdj:[1, 2],
    awbRe:/^[A-Za-z][0-9]{8,10}$/,
    awbHint:'1 letter + 8 digits — e.g. D16444492',
    trackUrl:'https://www.dtdc.com/track-your-shipment/?awb={AWB}' },
  { id:'indiapost', name:'India Post', full:'India Post — Speed Post / Registered', tag:'Reaches every PIN code',
    logo:'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhDoyUEwZHfGD-Ajmr9w5FPNIFC1tuE23HAhMOryOFSerLBgZ6DXa5_P5IZVe8iY9k8bEnV2o1FxTDbEz335Vshv_9nD2DxWVoNBqhn6FifmVWvuo-RtrhV691HaBs_5vBWMTpjpUQFXNWjvaHA-sIDXBd3Ftu9WuMrfTcus27QHJQKJDUXQfiuCDZ4abk/s320/indiapost%20copy.png', dayAdj:[2, 4],
    awbRe:/^[A-Za-z]{2}[0-9]{9}IN$/,
    awbHint:'13-char S10 — e.g. EE123456789IN',
    trackUrl:'https://www.indiapost.gov.in/track-and-trace' },
];
const COURIER_DEFAULT = 'professional';
/* Look a carrier up by id. Anything unknown/absent falls back to the default so a
   stored order can never render a blank courier block. */
function courierById(id){
  const c = COURIERS.find(x => x.id === id);
  return c || COURIERS.find(x => x.id === COURIER_DEFAULT) || COURIERS[0];
}
/* Official tracking page for a carrier, with {AWB} substituted when we have one.
   Never returns an empty string — the base page is always useful. */
function courierTrackUrl(id, awb){
  const c = courierById(id);
  const a = String(awb || '').trim();
  if (!c.trackUrl) return '';
  if (a) return c.trackUrl.replace('{AWB}', encodeURIComponent(a.toUpperCase()));
  /* ⚠ No AWB yet. Returning c.trackUrl unchanged would hand the customer a URL
     containing the literal text {AWB} — a broken link. Strip the placeholder and
     any query pair it leaves behind, so we fall back to the bare official page. */
  return c.trackUrl
    .replace(/([?&])[A-Za-z_]+=\{AWB\}/, '$1')
    .replace(/[?&]$/, '')
    .replace(/\{AWB\}/g, '');
}

/* ============================ 3. CATEGORIES (16) ============================ */
const CATEGORIES = [
  /* 🧵 V95 (owner): Elampillai leads every category surface — it is our own
     weaving town and the V94 landing page backs it with 40 real sarees. */
  { slug:'elampillai',  name:'Elampillai Sarees',  emoji:'🧵', cls:'c-elampillai',  blurb:'Soft silk from our town' },
  { slug:'kanchipuram', name:'Kanchipuram Sarees', emoji:'👑', cls:'c-kanchipuram', blurb:'Heritage zari silks' },
  { slug:'soft-silk',   name:'Soft Silk Sarees',   emoji:'✨', cls:'c-soft-silk',   blurb:'Feather-light silk' },
  { slug:'cotton',      name:'Cotton Sarees',      emoji:'🌿', cls:'c-cotton',      blurb:'Handloom & pure cotton' },
  { slug:'silk',        name:'Silk Sarees',        emoji:'🧵', cls:'c-silk',        blurb:'Silks & Banarasi' },
  { slug:'wedding',     name:'Wedding Collection', emoji:'👰', cls:'c-wedding',     blurb:'Bridal & occasion' },
  { slug:'party',       name:'Party Wear',         emoji:'🎉', cls:'c-party',       blurb:'Sequins & shimmer' },
  { slug:'georgette',   name:'Georgette Sarees',   emoji:'🌊', cls:'c-georgette',   blurb:'Flowy & elegant' },
  { slug:'designer',    name:'Designer Sarees',    emoji:'💎', cls:'c-designer',    blurb:'Designer finishes' },
  { slug:'printed',     name:'Printed Sarees',     emoji:'🌸', cls:'c-printed',     blurb:'Florals & prints' },
  { slug:'office',      name:'Office Wear',        emoji:'💼', cls:'c-office',      blurb:'Smart & comfortable' },
  { slug:'daily',       name:'Daily Wear',         emoji:'🌤️', cls:'c-daily',       blurb:'Easy everyday' },
  { slug:'fancy',       name:'Fancy Sarees',       emoji:'🎀', cls:'c-fancy',       blurb:'Trendy & stylish' },
  { slug:'half-saree',  name:'Half Sarees',        emoji:'🪭', cls:'c-half-saree',  blurb:'Two-piece sets' },
  { slug:'kids',        name:'Kids Collection',    emoji:'🧒', cls:'c-kids',        blurb:'For little ones' },
  { slug:'men-dhoti',   name:'Men Dhoti',          emoji:'👔', cls:'c-men-dhoti',   blurb:'Cotton veshtis' },
  { slug:'blouse',      name:'Blouse Material',    emoji:'🧵', cls:'c-blouse',      blurb:'Matching pieces' },
  { slug:'accessories', name:'Accessories',        emoji:'🪡', cls:'c-accessories', blurb:'Borders & more' },
  { slug:'bridal-sarees', name:'Bridal Sarees',    emoji:'👰', cls:'c-wedding',      blurb:'Wedding & bridal silks' },
  { slug:'gayathri-silk', name:'Gayathri Silk Sarees', emoji:'🦚', cls:'c-gayathri-silk', blurb:'Gayathri silk specials' },
  { slug:'combo',        name:'Combo Sets',       emoji:'🧵', cls:'c-wedding',      blurb:'Dhoti+shirt & saree combos' },
  { slug:'gayathri-silk', name:'Gayathri Silk',    emoji:'✨', cls:'c-soft-silk',    blurb:'Soft traditional silks' },
  { slug:'samuthrika',    name:'Samuthrika Sarees',emoji:'🌿', cls:'c-silk',         blurb:'Classic drape styles' },
];

/* ============================ 4. PRODUCTS (48) ============================ */
/* product image helper — LOCAL-FIRST: the photos ship inside the site folder
   (images/products/), so they show on any hosting and in previews with zero
   setup. Firestore products may still use their own remote URLs; the global
   error-fallback below converts any failed image → local copy → placeholder. */
/* WebP support probe (auto, once) */
let __webpOk = null;
function webpOk(){
  if (__webpOk !== null) return __webpOk;
  try{
    if (typeof window === 'undefined' || !window.Image) return false;
    const im = new Image();
    im.src = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=';
    __webpOk = im.width === 2 || im.height === 2;
    if (!__webpOk){ /* some engines resolve lazily */ setTimeout(()=>{ __webpOk = (im.width === 2 || im.height === 2); }, 300); }
  }catch(e){ __webpOk = false; }
  return __webpOk === true;
}
/* product image URL — uses .webp when the browser supports it (faster), else .jpg */
const img = file => {
  const base = 'images/products/';
  const clean = String(file || '').replace(/^.*[\/]/, '');
  if (webpOk()){ const w = base + clean.replace(/\.jpe?g$/i, '.webp'); return w; }
  return base + clean;
};
/* local fallback: try the original extension first, then the other format */
const imgLocal = file => {
  const clean = String(file || '').replace(/^.*[\/]/, '');
  if (/^[^/]*$/.test(clean)) return 'images/products/' + clean;
  return clean;
};
/* Branded placeholder — clean SK monogram ONLY (no "coming soon" text).
   Used as the final fallback so a missing photo never shows a broken icon. */
const IMG_PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#064E3B"/><stop offset="1" stop-color="#043A2C"/></linearGradient></defs>' +
  '<rect width="800" height="600" fill="url(#g)"/>' +
  '<rect x="56" y="56" width="688" height="488" rx="18" fill="none" stroke="#E3C878" stroke-width="5"/>' +
  '<text x="400" y="320" text-anchor="middle" font-family="Georgia, serif" font-size="170" font-weight="bold" fill="#E3C878">SK</text>' +
  '<text x="400" y="395" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" letter-spacing="8" fill="#fff" opacity="0.95">SAREES &#8226; SALEM</text>' +
  '</svg>');
/* ⚡ safe image fallback (inline onerror). Tries webp→jpg, then the clean SK
   placeholder. Never loops, never throws — a missing photo can't break the page. */
function imgSafe(el){
  try{
    if (!el || !el.src) return;
    const cur = String(el.src);
    if (cur === IMG_PLACEHOLDER || cur.indexOf('data:image/svg+xml') === 0) return;
    const n = +(el.dataset.fbk || 0);
    if (n >= 2){ el.src = IMG_PLACEHOLDER; el.onerror = null; return; }
    el.dataset.fbk = String(n + 1);
    if (n === 0 && cur.indexOf('.webp') !== -1){
      const m = cur.match(/\/images\/products\/([^/?#]+)\.webp/);
      if (m){ el.src = 'images/products/' + m[1] + '.jpg'; return; }
    }
    if (n === 0 && cur.indexOf('/images/products/') !== -1){
      const m = cur.match(/\/images\/products\/([^/?#]+)/);
      if (m){ el.src = imgLocal(m[1]); return; }
    }
    el.src = IMG_PLACEHOLDER;
    el.onerror = null;
  }catch(e){ try{ el.onerror = null; }catch(e2){} }
}
/* ⚡ image finished loading → fade it in & remove the progress overlay */
function imgLoaded(el){
  try{ if (el) el.classList.add('img-ok'); }catch(e){}
}
/* Extract a YouTube video ID from a URL (or pass a raw 11-char ID through) */
function ytId(u){
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : '';
}
/* Clean image value: some sources store markdown [url](url) or arrays */
function cleanImg(u){
  if (!u) return img('printed-cotton.jpg');
  let s = String(u).trim();
  if (Array.isArray(u)) s = String((u[0] || '')).trim();
  const m = s.match(/\(([^)]+)\)\s*$/);
  if (m && s.indexOf('[') === 0) s = m[1];
  return s || img('printed-cotton.jpg');
}
/* Global image fallback (fires on every page, covers index/shop/admin…):
   any <img> that fails (CDN not uploaded yet / offline preview) first tries the
   local images/products/ copy, then the branded placeholder. No broken icons. */
try{
  document.addEventListener('error', function(e){
    const el = e.target;
    if (!el || el.tagName !== 'IMG' || !el.src) return;
    const cur = String(el.src);
    if (cur === IMG_PLACEHOLDER || cur.indexOf('data:image/svg+xml') === 0) return;
    const n = +(el.dataset.fbk || 0);
    if (n >= 2){ el.src = IMG_PLACEHOLDER; return; }
    el.dataset.fbk = String(n + 1);
    /* .webp failed → try the .jpg twin, then placeholder */
    if (cur.indexOf('.webp') !== -1){
      const m = cur.match(/\/images\/products\/([^/?#]+)\.webp/);
      el.src = m ? 'images/products/' + m[1] + '.jpg' : IMG_PLACEHOLDER;
      return;
    }
    const m = cur.match(/\/images\/products\/([^/?#]+)/);
    el.src = m ? imgLocal(m[1]) : IMG_PLACEHOLDER;
  }, true);
}catch(e){}
const IMG = {
  kan: img('kanchipuram-silk.jpg'), ban: img('banarasi-silk.jpg'),
  soft: img('soft-silk.jpg'), cot: img('cotton-silk.jpg'),
  hand: img('handloom-cotton.jpg'), prn: img('printed-cotton.jpg'),
  geo: img('georgette.jpg'), party: img('party-wear.jpg'),
  org: img('organza.jpg'), lin: img('linen.jpg'),
};
const BASE = [
  { id:'kanchipuram-red', name:'Kanchipuram Pure Silk — Red & Gold Zari', cat:'kanchipuram', price:2499, mrp:3999, rating:4.8, reviews:132, badge:'Bestseller', img:IMG.kan, fabric:'Semi silk with gold zari', color:'Red / Maroon / Green', border:'Gold temple border', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:12, colors:['Red','Maroon','Green'], desc:'Semi silk with rich gold zari — heavy, glossy, the pride of Tamil Nadu weaving.' },
  { id:'banarasi-purple', name:'Banarasi Silk — Royal Purple & Gold', cat:'silk', price:1899, mrp:2999, rating:4.7, reviews:98, badge:'Sale', img:IMG.ban, fabric:'Semi silk, kadhwa weave', color:'Purple / Maroon / Teal', border:'Intricate gold border', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:8, colors:['Purple','Maroon','Teal'], desc:'Classic semi-silk weave with intricate gold paisley motifs — rich sheen for grand celebrations.' },
  { id:'soft-silk-rose', name:'Soft Silk — Rose Pink Golden Border', cat:'soft-silk', price:1499, mrp:2299, rating:4.6, reviews:64, badge:'New', img:IMG.soft, fabric:'Semi silk (light, skin-friendly)', color:'Rose Pink / Lavender / Sky Blue', border:'Delicate golden border', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:20, colors:['Rose Pink','Lavender','Sky Blue'], desc:'Feather-light soft silk that drapes beautifully — comfortable all-day wear.' },
  { id:'cotton-silk-emerald', name:'Cotton Silk — Emerald Green Temple', cat:'cotton', price:999, mrp:1599, rating:4.7, reviews:156, badge:'Bestseller', img:IMG.cot, fabric:'Cotton silk blend', color:'Emerald / Maroon / Navy', border:'Temple design border', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:30, colors:['Emerald','Maroon','Navy'], desc:'Perfect mix of cotton comfort and silk sheen with classic temple border.' },
  { id:'handloom-mustard', name:'Handloom Cotton — Mustard & Teal', cat:'cotton', price:749, mrp:1199, rating:4.8, reviews:210, badge:'Bestseller', img:IMG.hand, fabric:'100% handloom cotton', color:'Mustard / Teal / Indigo', border:'Traditional checks', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:45, colors:['Mustard','Teal','Indigo'], desc:'Our most-loved handloom weave — soft, breathable, gets softer with every wash.' },
  { id:'printed-sky', name:'Printed Cotton — Sky Blue Floral', cat:'printed', price:649, mrp:999, rating:4.5, reviews:187, badge:'', img:IMG.prn, fabric:'Pure cotton, printed', color:'Sky Blue / Pink / Mint', border:'Contrast border', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Machine wash', stock:60, colors:['Sky Blue','Pink','Mint'], desc:'Lightweight daily-wear cotton with a fresh floral print.' },
  { id:'georgette-turquoise', name:'Georgette — Turquoise Sequin Border', cat:'georgette', price:899, mrp:1499, rating:4.6, reviews:74, badge:'Sale', img:IMG.geo, fabric:'Georgette with sequin border', color:'Turquoise / Peach / Lavender', border:'Shimmering sequin border', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:18, colors:['Turquoise','Peach','Lavender'], desc:'Flow-y georgette with shimmering sequin border — drapes elegantly.' },
  { id:'party-navy', name:'Party Wear — Navy Blue Sequins', cat:'party', price:1299, mrp:2199, rating:4.7, reviews:85, badge:'Bestseller', img:IMG.party, fabric:'Georgette, sequin & zari embroidery', color:'Navy / Black / Wine', border:'All-over gold sequins', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:10, colors:['Navy','Black','Wine'], desc:'Designer party wear with all-over gold sequin embroidery.' },
  { id:'organza-lavender', name:'Organza — Lavender Pearl Accents', cat:'designer', price:1099, mrp:1799, rating:4.5, reviews:41, badge:'New', img:IMG.org, fabric:'Organza with golden threadwork', color:'Lavender / White / Peach', border:'Pearl & gold accents', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:14, colors:['Lavender','White','Peach'], desc:'Airy organza with delicate golden threadwork and pearl accents.' },
  { id:'linen-beige', name:'Linen — Beige Brown Stripe', cat:'office', price:849, mrp:1399, rating:4.6, reviews:58, badge:'', img:IMG.lin, fabric:'Pure linen', color:'Beige / Grey / Sage', border:'Subtle stripe', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Gentle machine wash', stock:22, colors:['Beige','Grey','Sage'], desc:'Breathable pure linen — crisp, minimal and effortlessly elegant.' },
  { id:'kanchipuram-peacock', name:'Kanchipuram Soft Silk — Peacock Green', cat:'kanchipuram', price:2199, mrp:3499, rating:4.7, reviews:47, badge:'New', img:IMG.kan, fabric:'Semi silk', color:'Peacock Green / Blue', border:'Gold zari contrast', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:9, colors:['Peacock Green','Blue'], desc:'Lighter Kanchipuram soft silk with striking peacock-green body.' },
  { id:'fancy-net', name:'Fancy Net — Champagne Stone Work', cat:'fancy', price:1199, mrp:1999, rating:4.5, reviews:33, badge:'Limited Stock', img:IMG.geo, fabric:'Net with stone & sequin work', color:'Champagne / Rose Gold', border:'Stone embellished', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Normal wash', stock:4, colors:['Champagne','Rose Gold'], desc:'Trendy net saree with delicate stone work — modern glam.' },
  { id:'half-saree-red', name:'Traditional Half Saree Set — Red & Gold', cat:'half-saree', price:1799, mrp:2799, rating:4.6, reviews:29, badge:'New', img:IMG.kan, fabric:'Silk blend two-piece', color:'Red / Maroon', border:'Gold zari borders', blouse:'Full set included', length:'2 pc set', weight:'approx 800 g', wash:'Normal wash', stock:7, colors:['Red','Maroon'], desc:'Traditional pavadai-davani style half saree set — a cherished Tamil tradition.' },
  { id:'kids-lehenga', name:'Kids Silk Lehenga Set — Pink & Gold', cat:'kids', price:1199, mrp:1899, rating:4.8, reviews:52, badge:'Bestseller', img:IMG.soft, fabric:'Soft silk, comfort fit', color:'Pink / Peach', border:'Gold lace', blouse:'Lehenga + blouse set', length:'Kids 4-12', weight:'approx 800 g', wash:'Normal wash', stock:16, colors:['Pink','Peach'], desc:'Adorable silk lehenga sets — soft, comfortable and party-ready.' },
  { id:'men-dhoti', name:'Pure Cotton Men Dhoti — Gold Border', cat:'men-dhoti', price:499, mrp:799, rating:4.7, reviews:121, badge:'Bestseller', img:IMG.hand, fabric:'100% pure cotton', color:'White / Cream', border:'Gold zari option', blouse:'—', length:'4 m', weight:'approx 800 g', wash:'Machine wash', stock:40, colors:['White','Cream'], desc:'Soft pure-cotton dhotis with optional gold zari border.' },
  { id:'blouse-material', name:'Designer Blouse Material — Zari Contrast', cat:'blouse', price:599, mrp:999, rating:4.6, reviews:66, badge:'', img:IMG.ban, fabric:'Matching saree fabric', color:'Multiple options', border:'Zari contrast', blouse:'1.5 m blouse piece', length:'1.5 m', weight:'approx 800 g', wash:'As per fabric', stock:50, colors:['Gold','Antique'], desc:'Premium blouse pieces matched to our saree shades.' },
  { id:'zari-border', name:'Gold Zari Border & Accessory Pack', cat:'accessories', price:299, mrp:499, rating:4.5, reviews:84, badge:'Sale', img:IMG.ban, fabric:'Zari border + pins', color:'Gold / Antique', border:'—', blouse:'—', length:'Pack of 3', weight:'approx 800 g', wash:'Store dry', stock:35, colors:['Gold','Antique'], desc:'Handy gold zari border strips and pins for quick draping.' },
  { id:'daily-printed', name:'Daily Wear Printed Cotton — Mint', cat:'daily', price:549, mrp:899, rating:4.5, reviews:143, badge:'', img:IMG.prn, fabric:'Pure cotton, printed', color:'Mint / Yellow / Blue', border:'Simple border', blouse:'Blouse piece included', length:'6.3 m + blouse', weight:'approx 800 g', wash:'Machine wash', stock:55, colors:['Mint','Yellow','Blue'], desc:'Cool and comfy everyday cotton with a cheerful print.' },
];
/* Colour variants — multiplies the catalog so infinite scroll feels endless */
const VARIANTS = [
  { color:'Emerald', off:0 }, { color:'Royal Blue', off:5 }, { color:'Wine', off:8 },
  { color:'Peacock', off:4 }, { color:'Champagne', off:10 }, { color:'Sage', off:6 },
];
/* sample/demo product id check (old demo catalog) — used to keep caches clean */
function isSampleId(id){
  try{
    if (BASE.some(b => b.id === id)) return true;
    return /-v[123]$/.test(String(id)) && BASE.some(b => id.indexOf(b.id) === 0);
  }catch(e){ return false; }
}
/* 💰 margin earned by a reseller for an order = 5% of the order total */
function resellerMarginFor(order){
  try{ return Math.round(((order && order.totals && order.totals.grand) || 0) * (CONFIG.resellerMarginPct || 5) / 100); }catch(e){ return 0; }
}
/* ⭐ convert a reseller's pending margin into LOYALTY POINTS (1 ₹ = 1 point,
   usable as ₹1 off on their own saree orders at checkout) */
function convertMarginToPoints(code){
  try{
    const list = getResellers();
    const r = list.find(x => x.code === code);
    if (!r || !(r.margin > 0)) return false;
    const amt = Math.round(r.margin || 0);
    r.margin = 0;
    r.lastConvert = new Date().toISOString();
    r.pointsConverted = (r.pointsConverted || 0) + amt;
    saveResellers(list);
    /* add to this device's loyalty points (redeemable ₹1/point at checkout) */
    try{
      const cur = +localStorage.getItem('sk_points') || 0;
      localStorage.setItem('sk_points', String(cur + amt));
      const earned = +localStorage.getItem('sk_points_earned') || 0;
      localStorage.setItem('sk_points_earned', String(earned + amt));
    }catch(e){}
    /* conversion log (reseller can see it) */
    try{
      const log = JSON.parse(localStorage.getItem('sk_reseller_convert') || '[]');
      log.push({ code, amount: amt, date: r.lastConvert });
      localStorage.setItem('sk_reseller_convert', JSON.stringify(log.slice(-100)));
    }catch(e){}
    if (FS.enabled()){
      FS._getDb().then(db => { if (db) db.collection('resellers').doc(code).set({ margin: 0, pointsConverted: r.pointsConverted, lastConvert: r.lastConvert }, { merge: true }).catch(()=>{}); }).catch(()=>{});
    }
    return true;
  }catch(e){ return false; }
}
/* 🔐 this device is the admin (logged in) → sees hidden products in Admin only */
function isAdminDevice(){
  try{ return String(LS.get('sk_admin', '0')) === '1'; }catch(e){ return false; }
}
/* 🙈 V64 — locally hidden products.
   The admin "Hide" button writes hidden:true to Firestore when it can, but the
   owner may not have Firebase write permission yet — so the id is also stored
   here. The storefront then skips it on this device straight away. */
function localHiddenIds(){
  try{ return JSON.parse(localStorage.getItem('sk_hidden_products') || '[]').map(String); }catch(e){ return []; }
}
function isLocallyHidden(id){ return localHiddenIds().indexOf(String(id)) !== -1; }

/* ══════════════════════════════════════════════════════════════════════════
   🗑 V72 — THE CLOUD SITE INDEX  (settings/site)
   { deletedIds: [...], hiddenIds: [...], updatedAt }

   A product deleted or hidden in the admin used to disappear on THAT DEVICE
   ONLY, because both lists lived in localStorage while the storefront catalogue
   is built from the static catalog.json file. This one small public-readable
   document is what makes a delete reach every visitor:

     · `settings` is `allow read: if true` in firestore.rules → one cheap doc
       read, no collection scan, no index, works for signed-out customers;
     · it is cached in localStorage and re-read at most every 30 minutes, so the
       cost per visitor is ~0 and the catalogue build stays synchronous;
     · FAIL-OPEN: if the read fails or the doc is missing, nothing is filtered.
       A saree can never vanish because of a network hiccup.
   ══════════════════════════════════════════════════════════════════════════ */
function cloudSiteIndex(){
  try{ return JSON.parse(localStorage.getItem('sk_site_index') || '{}') || {}; }catch(e){ return {}; }
}
function cloudDeletedIds(){
  try{ const a = cloudSiteIndex().deletedIds; return Array.isArray(a) ? a.map(String) : []; }catch(e){ return []; }
}
function cloudHiddenIds(){
  try{ const a = cloudSiteIndex().hiddenIds; return Array.isArray(a) ? a.map(String) : []; }catch(e){ return []; }
}
function isCloudDeleted(id){ return cloudDeletedIds().indexOf(String(id)) !== -1; }
function isCloudHidden(id){ return cloudHiddenIds().indexOf(String(id)) !== -1; }
/* splices the live catalogue in place — called once the cloud index arrives */
function applySiteIndex(){
  try{
    const del = cloudDeletedIds(), hid = cloudHiddenIds();
    if (!del.length && !hid.length) return 0;
    const admin = (typeof isAdminDevice === 'function') && isAdminDevice();
    const before = PRODUCTS.length;
    for (let i = PRODUCTS.length - 1; i >= 0; i--){
      const p = PRODUCTS[i];
      const id = String((p && p.id) || '');
      if (!id) continue;
      /* a hidden product still shows in the admin console — that is deliberate,
         so she can find it again and un-hide it. A deleted one is gone everywhere. */
      if (del.indexOf(id) !== -1 || (!admin && hid.indexOf(id) !== -1)) PRODUCTS.splice(i, 1);
    }
    return before - PRODUCTS.length;
  }catch(e){ return 0; }
}

/* 🚫 V86 (owner: "admin page-la local storage vendaam — firestore details
   mattum kaattu") — the admin console never seeds, caches or writes the
   product catalogue through localStorage: its lists come from Firestore
   alone, so what the owner edits is exactly what the console shows. */
function SK_IS_ADMIN(){
  try{ return !!(document.body && document.body.dataset && document.body.dataset.page === 'admin'); }catch(e){ return false; }
}
/* customer-visible products (hidden ones stay in Admin but never on the store) */
let PRODUCTS = (() => {
  if (SK_IS_ADMIN()) return [];      /* 🚫 V86: admin starts empty; Firestore fills it */
  /* 📦 CATALOG SOURCE: real products come from the ADMIN (sk_products) and
     FIRESTORE (sk_products_cloud cache). The demo BASE catalog in data.js is
     REMOVED — enable it only for tests with window.__KEEP_BASE = true. */
  /* SAMPLE/DEMO product ids (from the old demo catalog) are always filtered
     out of local caches so ONLY real Firestore products ever show. */
  const SAMPLE_IDS = (function(){
    const set = {};
    try{
      BASE.forEach(b => { set[b.id] = 1; });
      BASE.forEach(b => { for (let i = 1; i <= 3; i++) set[b.id + '-v' + i] = 1; });
    }catch(e){}
    return set;
  })();
  const notSample = p => p && p.id && !SAMPLE_IDS[p.id];
  /* 🗑 V72 — a product the owner deleted in the admin is gone on EVERY device,
     not just hers: the device tombstone is now backed by the cloud site index. */
  const notDeleted = p => {
    try{
      const id = String((p && p.id) || '');
      if (JSON.parse(localStorage.getItem('sk_deleted_products') || '[]').map(String).includes(id)) return false;
      return !isCloudDeleted(id);
    }catch(e){ return true; }
  };
  /* 🙈 a locally hidden product disappears on EVERY device (including the admin
     phone) so the owner can verify it at once; a Firestore `hidden` flag only
     hides it from customers — the admin device still sees it. */
  /* 🙈 V72 — same for Hide: the cloud index makes it store-wide. */
  const notHidden = p => !isLocallyHidden(p && p.id) &&
    (isAdminDevice() || (!(p && p.hidden) && !isCloudHidden(p && p.id)));
  let built = [];
  if (window.__KEEP_BASE){
    built = BASE.map(b => Object.assign({}, b));
    BASE.forEach(b => {
      VARIANTS.slice(0, 3).forEach((v, i) => {
        built.push(Object.assign({}, b, {
          id: b.id + '-v' + (i + 1),
          name: b.name.replace(/—[^-]*$/, '— ' + v.color),
          color: v.color + ' variant',
          price: Math.round(b.price * (1 - v.off / 100)),
          mrp: b.mrp,
          rating: b.rating,                 /* original rating — same saree, different colour */
          reviews: b.reviews,                /* original review count */
          stock: Math.max(2, b.stock - i * 4),
          badge: b.badge === 'Bestseller' ? '' : b.badge,
        }));
      });
    });
    /* auto-SKU for every catalog product: SK + 5 digits, sequential (SK10001…) */
    built = built.map((p, i) => Object.assign({}, p, { sku: p.sku || ('SK' + String(10000 + i + 1)) }));
  }
  /* 1. Admin edits (sk_products) override everything — sample ids removed */
  try{
    const custom = JSON.parse(localStorage.getItem('sk_products'));
    if (Array.isArray(custom) && custom.length){
      /* merge cached Firestore products into it too (silent local restore) */
      try{
        const cached = JSON.parse(localStorage.getItem('sk_products_cloud'));
        if (!(document.body && document.body.dataset && document.body.dataset.page === 'admin') && Array.isArray(cached) && cached.length){
          cached.filter(notSample).filter(notDeleted).filter(notHidden).forEach(cp => { const np = normalizeProduct(cp); if (!custom.some(x => x.id === np.id)) custom.unshift(np); });
        }
      }catch(e){}
      /* 🙈 V64 — the admin-edits cache must honour hidden products too,
         otherwise a saree hidden from the panel would still show on the site. */
      return custom.filter(notSample).filter(notDeleted).filter(notHidden);
    }
  }catch(e){}
  /* 2. Cached Firestore products merge silently — so cloud-only products
     appear instantly on every visit, no network needed (samples filtered) */
  try{
    const cached = JSON.parse(localStorage.getItem('sk_products_cloud'));
    if (Array.isArray(cached) && cached.length){
      cached.filter(notSample).filter(notDeleted).filter(notHidden).forEach(cp => {
        const np = normalizeProduct(cp);
        const i = built.findIndex(x => x.id === np.id);
        if (i >= 0) built[i] = np; else built.unshift(np);
      });
    }
  }catch(e){}
  /* ⚡ INSTANT product pages: product/<id>.html embeds its own product data
     (window.__PRODUCT_DATA) so the page renders with ZERO fetching — no
     "Loading product…" ever, even on a fresh browser. */
  try{
    if (window.__PRODUCT_DATA && window.__PRODUCT_DATA.id){
      const np = normalizeProduct(window.__PRODUCT_DATA);
      const i = built.findIndex(x => x.id === np.id);
      if (i >= 0) built[i] = np; else built.unshift(np);
    }
  }catch(e){}
  /* when tests enable __KEEP_BASE, keep the demo catalog as-is; in production
     only real (non-sample) products from admin/Firestore caches are shown */
  return window.__KEEP_BASE ? built : built.filter(notSample);
})();
function saveProducts(list){
  PRODUCTS = list;
  if (!SK_IS_ADMIN()) LS.set('sk_products', list);   /* 🚫 V86: never from the admin */
  try{ if (window.REC) REC.invalidate(); }catch(e){}   /* recompute similarity on change */
  if (FS.enabled()){ try{ Sync.pushProducts(); }catch(e){} }  /* admin edits only */
}
/* ✅ V39: collect every valid YouTube id from a product record
   (video, videoUrl, video2, video3, videos:[]) — order preserved, de-duped */
function VIDEO_IDS(raw){
  raw = raw || {};
  const out = [];
  const push = u => { const id = ytId(u); if (id && out.indexOf(id) === -1) out.push(id); };
  push(raw.video); push(raw.videoUrl);
  (Array.isArray(raw.videos) ? raw.videos : []).forEach(push);
  push(raw.video2); push(raw.video3);
  return out;
}
/* ============================ 💯 V62 — THE 10% DISPLAY MARKUP ============================
   ONE source of truth for money:

     · Firestore / catalog.json / the admin panel ALWAYS hold the REAL price —
       exactly the rate the owner sets (e.g. 1299).
     · The CUSTOMER always sees real × CONFIG.displayMarkup (1299 → ₹1,429).
       normalizeProduct() applies it once, at render time, and stamps the
       in-memory copy with `_mkUp` so it can never be applied twice.

   `_mkUp` is an in-memory flag only — it must NEVER be written to the database.
   If it ever was (older admin builds did), realPriceOf() divides it back out so
   the owner sees the true rate again and the next save repairs the document.
   ======================================================================================== */
function markupFactor(){
  try{ const f = parseFloat(CONFIG && CONFIG.displayMarkup); return Number.isFinite(f) && f >= 1 ? f : 1; }catch(e){ return 1; }
}
/* the owner's real selling price, whatever shape the record is in */
function realPriceOf(p){
  try{
    if (!p) return 0;
    if (Number.isFinite(+p.realPrice) && +p.realPrice > 0) return Math.round(+p.realPrice);
    const v = Math.round(+p.price || 0);
    /* 🏷️ V85 — parity: the customer sees the Firestore rate. The only division
       left is for LEGACY V51–V84 saves that carry _mkUp with the old ×1.1 baked
       into the stored number; those are divided back out here (and the next
       save rewrites the document at the real price). */
    return p._mkUp ? Math.round(v / 1.1) : v;
  }catch(e){ return 0; }
}
/* the owner's real MRP (0 = none, so no fake strikethrough is invented) */
function realMrpOf(p){
  try{
    if (!p) return 0;
    if (Number.isFinite(+p.realMrp) && +p.realMrp > 0) return Math.round(+p.realMrp);
    const v = Math.round(+(p.mrp != null ? p.mrp : p.op) || 0);
    return p._mkUp ? Math.round(v / 1.1) : v;   /* 🏷️ V85 legacy baked MRP */
  }catch(e){ return 0; }
}
/* what the customer sees */
function displayPriceOf(p){
  try{ return Math.round(realPriceOf(p) * markupFactor()); }catch(e){ return Math.round(+(p && p.price) || 0); }
}
/* a copy that is SAFE TO STORE: real prices, real discount, no _mkUp flag */
function toStoredProduct(p){
  const o = Object.assign({}, p || {});
  const rp = realPriceOf(p);
  let rm = realMrpOf(p);
  if (rm < rp) rm = rp;                 /* never show a negative discount */
  o.price = rp;
  o.mrp = rm;
  o.disc = rm > rp ? Math.round((1 - rp / rm) * 100) : 0;
  delete o._mkUp;
  return o;
}

function normalizeProduct(raw){
  raw = raw || {};
  /* ---- flexible field mapping: supports BOTH schemas ----
     Your Firestore: name, price, op, disc, cat, category, fab, col, len, care,
                     occ, image/images/imgs, sku, stock, desc, rat, rev, featured
     Admin-added:    name, price, mrp, cat, fabric, color, length, wash, img, ... */
  const catSlug = String(raw.cat || raw.category || 'daily').trim().toLowerCase().replace(/\s+/g, '-');
  const cat = CATEGORIES.some(c => c.slug === catSlug) ? catSlug : 'daily';
  const basePrice = Math.max(0, Math.round(+raw.price || 0));
  /* 🏷️ V51 — every product is DISPLAYED 10% above its real selling price
     (owner's marketplace rule). Applied ONCE: products that were already
     normalised (cloud cache / re-render) carry _mkUp and are left as-is, so the
     price can never grow 10% on every visit. */
  const __mk = markupFactor();        /* 🚫 V85: 1 — customer price = Firestore price */
  const __LEG = 1.1;                  /* 🏷️ the V51–V84 bake-in factor (legacy saves) */
  const __baked = !!raw._mkUp;        /* old doc: the stored number contains ×1.1 */
  const base0 = __baked ? Math.max(0, Math.round(basePrice / __LEG)) : basePrice;
  const price = Math.max(0, Math.round(base0 * __mk));
  /* MRP: prefer mrp/op; else derive from discount % (disc) */
  let mrp = Math.round(+raw.mrp || +raw.op || 0);
  if (__baked) mrp = Math.max(0, Math.round(mrp / __LEG));
  if (!(mrp > price)){
    const disc = Math.min(90, Math.max(0, +raw.disc || 0));
    if (disc > 0 && price > 0) mrp = Math.round(price * 100 / (100 - disc));
  }
  mrp = Math.max(price, mrp ? Math.round(mrp * __mk) : Math.round(price * 1.6));
  /* safe: during PRODUCTS' own initializer this binding is in TDZ and throws */
  let catCount = 0;
  try{ catCount = PRODUCTS.filter(p => p.cat === cat).length; }catch(e){ catCount = 0; }
  const imgUrl = cleanImg(raw.img || raw.image || (raw.images && raw.images[0]) || (raw.imgs && raw.imgs[0]));
  /* admin extra images (img2, img3) + any raw arrays → product gallery */
  let extraImgs = [];
  try{
    const arr = Array.isArray(raw.images) ? raw.images : Array.isArray(raw.imgs) ? raw.imgs : [];
    arr.forEach(u => { if (!u) return; const c = cleanImg(u); if (c && c !== imgUrl && extraImgs.indexOf(c) === -1) extraImgs.push(c); });
    [raw.img2, raw.img3, raw.img4].forEach(u => { if (!u) return; const c = cleanImg(u); if (c && c !== imgUrl && extraImgs.indexOf(c) === -1) extraImgs.push(c); });
  }catch(e){}
  /* badge: explicit, else from featured/discount */
  let badge = ['Bestseller','New','Sale','Limited Stock'].includes(raw.badge) ? raw.badge : '';
  if (!badge){ if (raw.featured || raw.ft) badge = 'Bestseller'; else if ((+raw.disc || 0) >= 40) badge = 'Sale'; }
  const colors = Array.isArray(raw.colors) && raw.colors.length
    ? raw.colors.map(c => String(c).trim()).filter(Boolean)
    : String(raw.col || raw.color || 'Multi').split('/').map(x => x.trim()).filter(Boolean);
  /* 🎨 colour-wise stock — e.g. {Red:3, Blue:2} (object) or "Red:3, Blue:2" (string).
     When present, each colour is sold & deducted separately (auto colour deduct). */
  let colourStock = null;
  try{
    const cs = raw.colourStock || raw.colorStock || raw.colStock;
    if (cs && typeof cs === 'object' && !Array.isArray(cs)){
      const m = {};
      Object.keys(cs).forEach(k => { const v = Math.round(+cs[k]); if (k.trim() && Number.isFinite(v)) m[String(k).trim()] = Math.max(0, v); });
      if (Object.keys(m).length) colourStock = m;
    } else if (cs && typeof cs === 'string'){
      const m = {};
      cs.split(',').forEach(part => {
        const kv = String(part).split(':');
        if (kv.length === 2){
          const k = kv[0].trim(), v = Math.round(+kv[1]);
          if (k && Number.isFinite(v)) m[k] = Math.max(0, v);
        }
      });
      if (Object.keys(m).length) colourStock = m;
    }
  }catch(e){ colourStock = null; }
  /* PRODUCT ID == SKU (same value). If only one is given, the other copies it;
     if neither, a fresh auto-increment SK+5 number is used for BOTH. */
  const pid = String(raw.id || raw.sku || genProductId(raw.name || '')).trim();
  return {
    id: pid,
    sku: String(raw.sku || pid).trim(),
    /* 🌐 multilingual product data: admin can set name_ta/name_te/name_kn/name_ml (English fallback) */
    name: String((typeof lang !== 'undefined' && lang !== 'en' && raw['name_' + lang]) || raw.name || 'Untitled Saree').trim(),
    price, mrp, cat,
    hidden: !!(raw.hidden === true || raw.hidden === 1 || raw.hidden === 'true' || raw.hidden === '1'),
    rating: 0,   /* 🚫 V56: catalogue ratings removed — real average comes from written reviews (realAvgRating) */
    weight: Math.max(50, Math.round(+raw.weight || CONFIG.sareeWeight || 800)),   /* ⚖️ grams */   /* ✅ V25: 0 = no rating (never invent 4.5) */
    reviews: Math.max(0, +raw.reviews || +raw.rev || 0),
    badge,
    img: imgUrl,
    images: extraImgs.length ? [imgUrl].concat(extraImgs) : (imgUrl ? [imgUrl] : []),
    fabric: String(raw.fabric || raw.fab || 'Premium fabric').trim(),
    color: colors.join(' / ') || 'Multi',
    border: String(raw.border || '—').trim(),
    blouse: String(raw.blouse || 'Blouse piece included').trim(),
    length: String(raw.length || raw.len || '6.3 m + blouse').trim(),
    wash: String(raw.wash || raw.care || 'Normal wash').trim(),
    stock: (function(){ const s = +raw.stock; return Number.isFinite(s) ? Math.max(0, Math.round(s)) : 10; })(),
    colors: colors.length ? colors : ['Multi'],
    colourStock,
    desc: String(raw.desc || 'Beautiful handpicked saree from our collection.').trim(),
    video: VIDEO_IDS(raw)[0] || '',        /* ✅ V39: first video (compat) */
    videos: VIDEO_IDS(raw),                /* ✅ V39: every valid video id */
    /* 🕒 V66 — `updatedAt` was silently dropped here, so the product page had
       no way to notice that the Firestore copy was newer and never refreshed
       the live stock / price it had already painted. Kept as a plain ISO string
       (Firestore hands back a Timestamp object, which must not reach
       localStorage). */
    updatedAt: (function(){
      const u = raw.updatedAt || raw.updated_at || '';
      try{ if (u && typeof u.toDate === 'function') return u.toDate().toISOString(); }catch(e){}
      return (typeof u === 'string' || typeof u === 'number') ? u : '';
    })(),
    _mkUp: __mk > 1 ? 1 : 0,               /* 🏷️ V51 guard, V85: only stamped while a markup exists */
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   ✨ V98 (owner): GEMINI AI — one shared core for BOTH features:
     · Admin  → "AI Fill" on Add New Product (photo/notes → form fields)
     · Store  → the customer-facing AI shopping assistant (chat → real
                catalogue picks → WhatsApp / cart order)
   The key lives in ONE place: CONFIG.geminiKey below (paste once, ship),
   or localStorage sk_gemini_key on the admin device for testing before the
   key is baked in. The Google-side safety net is the HTTP-referrer
   restriction (www.sksaree.shop/*) the owner sets in Google Cloud — with it,
   a lifted key is useless off-site.
   Free-tier friendly: tiny flash model, JSON-only replies, per-session cap.
   ═══════════════════════════════════════════════════════════════════════ */
function skGeminiKey(){
  try{ const ls = (localStorage.getItem('sk_gemini_key') || '').trim(); if (ls) return ls; }catch(e){}
  return String(CONFIG.geminiKey || '').trim();
}
function skGeminiReady(){ return skGeminiKey().length >= 20; }
function skGeminiModel(){ return String(CONFIG.geminiModel || 'gemini-3.5-flash-lite'); }
/* one JSON-mode generateContent call. `parts` = Gemini parts array
   ([{text}, {inline_data:{mime_type,data}}…]); `schema` = responseSchema.
   Returns the parsed object, or throws Error(msg) the UI can show. */
async function skGeminiJSON(parts, schema, temperature){
  const key = skGeminiKey();
  if (!key) throw new Error('NO_KEY');
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + skGeminiModel() + ':generateContent?key=' + encodeURIComponent(key);
  const body = {
    contents: [{ role: 'user', parts: parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: (temperature == null ? 0.4 : temperature)
    }
  };
  if (schema) body.generationConfig.responseSchema = schema;
  /* 🔄 V99 — 500/503 ("model is experiencing high demand") are transient:
     one patient retry after 1.5 s before giving up. Anything else fails fast. */
  let r;
  for (let attempt = 0; ; attempt++){
    try{
      r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    }catch(e){ throw new Error('NETWORK'); }
    if ((r.status === 500 || r.status === 503) && attempt === 0){
      await new Promise(res => setTimeout(res, 1500));
      continue;
    }
    break;
  }
  if (r.status === 400 || r.status === 403) throw new Error('BAD_KEY');
  if (r.status === 404) throw new Error('NO_MODEL');
  if (r.status === 429) throw new Error('QUOTA');
  if (!r.ok) throw new Error('HTTP_' + r.status);
  const j = await r.json().catch(() => null);
  const txt = j && j.candidates && j.candidates[0] && j.candidates[0].content &&
              j.candidates[0].content.parts && j.candidates[0].content.parts[0] &&
              j.candidates[0].content.parts[0].text;
  if (!txt) throw new Error('EMPTY');
  try{ return JSON.parse(txt); }catch(e){ throw new Error('BAD_JSON'); }
}
/* the owner-facing one-liner for any AI error code */
function skGeminiErrMsg(code){
  return ({
    NO_KEY:  'Gemini key இல்லை — key-யை paste பண்ணுங்க (README-V98).',
    BAD_KEY: 'Key வேலை ஆகலை — Google AI Studio key-ஆ என check பண்ணுங்க.',
    QUOTA:   'இன்றைய free quota முடிஞ்சுது — நாளைக்கு மீண்டும், அல்லது WhatsApp-ல order பண்ணுங்க.',
    NETWORK: 'Internet இல்லை — connection check பண்ணி மீண்டும் முயற்சிக்கவும்.',
    EMPTY:   'AI பதில் இல்லை — மீண்டும் முயற்சிக்கவும்.',
    BAD_JSON:'AI பதில் புரியலை — மீண்டும் முயற்சிக்கவும்.',
    NO_MODEL:'AI model இப்போ available இல்ல — கொஞ்ச நேரம் கழிச்சு முயற்சிக்கவும்.',
    HTTP_500:'AI server busy-ஆ இருக்கு 🙏 — ஒரு நிமிஷம் கழிச்சு மீண்டும் முயற்சிக்கவும்.',
    HTTP_503:'AI server busy-ஆ இருக்கு 🙏 — ஒரு நிமிஷம் கழிச்சு மீண்டும் முயற்சிக்கவும்.'
  })[code] || (/^HTTP_5\d\d$/.test(code)
    ? 'AI server busy-ஆ இருக்கு 🙏 — ஒரு நிமிஷம் கழிச்சு மீண்டும் முயற்சிக்கவும்.'
    : 'AI error: ' + code);
}

/* ============================ 4b. INSTANT CATALOG LOAD ============================
   Static catalog.json ships with the site (regenerate from Admin → Catalog Feed).
   catalog.json is merged into PRODUCTS on EVERY visit (before first render) so
   Firestore product pages render immediately — no "Loading product…". Firestore
   pull still refreshes the cache in the background for freshness.
   wantId (optional): when given, returns true only once that product is found,
   so the product page can render instantly from the static catalog. */
async function preloadCatalog(wantId){
  if (SK_IS_ADMIN()) return false;   /* 🚫 V86: no GitHub catalog merge on the admin */
  const have = id => { try{ return !id || PRODUCTS.some(p => String(p.id) === String(id)); }catch(e){ return false; } };
  try{ if (wantId && have(wantId)) return true; }catch(e){}
  /* ⚡ V56: a pre-rendered product page already has everything it needs in
     window.__PRODUCT_DATA — never download the 500 KB catalogue there.
     NOTE: preloadCatalog(wantId) is also called by the "product not found"
     path, so this shortcut only applies when THAT product was embedded. */
  if (wantId && window.__PRODUCT_DATA && String(window.__PRODUCT_DATA.id) === String(wantId) && have(wantId)) return true;
  /* 1) raw cloud cache (device copy of Firestore products) — silent merge */
  try{
    const raw = JSON.parse(localStorage.getItem('sk_products_cloud') || '[]');
    if (Array.isArray(raw) && raw.length){
      raw.filter(p => p && p.id && !isSampleId(p.id) && !(function(){ try{ return JSON.parse(localStorage.getItem('sk_deleted_products') || '[]').map(String).includes(String(p.id)); }catch(e){ return false; } })() && !isLocallyHidden(p.id) && (isAdminDevice() || !p.hidden)).forEach(cp => {
        try{
          const np = normalizeProduct(cp);
          if (!PRODUCTS.some(x => x.id === np.id)) PRODUCTS.push(np);
        }catch(e){}
      });
    }
  }catch(e){}
  try{ if (wantId && have(wantId)) return true; }catch(e){}
  /* 2) static catalog.json — merged ALWAYS (not only when PRODUCTS is empty),
     so an uploaded catalog fixes missing products even if other caches exist.
     Accepts both a bare array and { products: [...] }. */
  if (document.body && document.body.dataset && document.body.dataset.page === 'admin') return have(wantId);
  if (!window.__catalogLoaded){
    /* ⚡ V97 (owner): the product page must open INSTANTLY for a brand-new
       customer. `cache:'no-cache'` forced a network round-trip before the
       first paint even though <link rel=preload> had already fetched the
       file. The first pass now uses the browser cache (preload/HTTP cache =
       no network stall); freshness is restored by the no-cache pass that
       runs right after and by the Firestore pull in the background. */
    const tryLoad = async (url, cacheMode) => {
      try{
        const r = await fetch(url, cacheMode ? { cache: cacheMode } : undefined);
        if (!r.ok) return false;
        const data = await r.json();
        const list = Array.isArray(data) ? data : (data && Array.isArray(data.products) ? data.products : []);
        if (Array.isArray(list) && list.length){
          list.filter(p => p && p.id && !isSampleId(p.id) && !(function(){ try{ return JSON.parse(localStorage.getItem('sk_deleted_products') || '[]').map(String).includes(String(p.id)); }catch(e){ return false; } })() && !isLocallyHidden(p.id) && (isAdminDevice() || !p.hidden)).forEach(cp => {
            try{
              const np = normalizeProduct(cp);
              if (!PRODUCTS.some(x => x.id === np.id)) PRODUCTS.push(np);
            }catch(e){}
          });
          return true;
        }
      }catch(e){}
      return false;
    };
    /* 🚨 V93 — a truncated / half-uploaded catalog.json used to blank the whole
       shop silently (r.json() throws, nothing retries, customers see an empty
       grid). The first attempt stays FAST (never delays first paint); a
       background self-heal then retries once and falls back to a one-time
       Firestore read of `products`, re-rendering the page when it lands. */
    let __catOk = false;
    try{ __catOk = await tryLoad('catalog.json', 'force-cache'); }catch(e){}
    if (!__catOk){ try{ __catOk = await tryLoad('catalog.json', 'no-cache'); }catch(e){} }
    window.__catalogLoaded = true;
    try{ window.dispatchEvent(new Event('skcatalogready')); }catch(e){}
    if (PRODUCTS.length && !SK_IS_ADMIN()){ try{ LS.set('sk_products_cloud', PRODUCTS); }catch(e){} }
    /* 🔄 V97 — background freshness: re-read catalog.json past the cache and
       re-merge, so an updated catalogue still reaches the visitor this visit
       without ever delaying the first paint. */
    if (__catOk && !SK_IS_ADMIN()){
      setTimeout(() => { (async () => {
        try{
          const fresh = await tryLoad('catalog.json', 'no-cache');
          if (fresh && PRODUCTS.length){ try{ LS.set('sk_products_cloud', PRODUCTS); }catch(e){} }
        }catch(e){}
      })(); }, 1500);
    }
    if (!__catOk && !PRODUCTS.length && !SK_IS_ADMIN()){
      setTimeout(() => { (async () => {
        try{
          let ok2 = false;
          try{ await new Promise(r => setTimeout(r, 1200)); ok2 = await tryLoad('catalog.json', 'no-cache'); }catch(e){}
          if (!ok2 && !PRODUCTS.length){
            const fb = (typeof firebase !== 'undefined' && firebase.firestore) ? firebase.firestore() : null;
            if (fb && typeof fb.collection === 'function'){
              const snap = await fb.collection('products').limit(600).get();
              const del = (function(){ try{ return JSON.parse(localStorage.getItem('sk_deleted_products') || '[]').map(String); }catch(e){ return []; } })();
              snap.forEach(d => {
                try{
                  const row = Object.assign({ id: d.id }, d.data ? d.data() : {});
                  if (!row.id || isSampleId(row.id) || del.includes(String(row.id)) || isLocallyHidden(row.id)) return;
                  if (!isAdminDevice() && row.hidden) return;
                  const np = normalizeProduct(row);
                  if (!PRODUCTS.some(x => x.id === np.id)) PRODUCTS.push(np);
                }catch(e){}
              });
            }
          }
          if (PRODUCTS.length){
            try{ LS.set('sk_products_cloud', PRODUCTS); }catch(e){}
            try{ window.dispatchEvent(new Event('skcatalogready')); }catch(e){}
          }
        }catch(e){}
      })(); }, 250);
    }
  }
  try{ return have(wantId); }catch(e){ return false; }
}

/* ⚡ FIRST-VISIT SPEED: start fetching the static catalog as soon as this
   script parses (not waiting for DOMContentLoaded) — by the time the page
   renders, the products are usually already in memory. */
try{
  /* ⚡ V56: pre-rendered product pages embed their own product record
     (window.__PRODUCT_DATA) — no catalogue download needed there at all. */
  const __inline = !!(window.__PRODUCT_DATA && window.__PRODUCT_DATA.id);
  const __hasInline = __inline && (function(){ try{ return PRODUCTS.some(p => String(p.id) === String(window.__PRODUCT_DATA.id)); }catch(e){ return false; } })();
  if (!__hasInline && document.readyState !== 'complete'){ setTimeout(() => { try{ preloadCatalog(); }catch(e){} }, 0); }
}catch(e){}

/* ============================ 5. UTILITIES ============================ */
const money = n => '₹' + Number(n).toLocaleString('en-IN');
/* 🎨 colour name → real hex swatch (same palette the admin auto-detector uses,
   so customers see the ACTUAL colour of the saree — Google-photos style) */
const COLOUR_SWATCHES = {
  Red:'#c62828', Maroon:'#800020', Wine:'#722f37', 'Rose Pink':'#e91e63', Pink:'#f48fb1', Magenta:'#c2185b',
  Purple:'#7b1fa2', Lavender:'#9c7ac8', 'Royal Blue':'#193a94', Blue:'#1976d2', 'Sky Blue':'#4fc3f7', Navy:'#1a237e',
  Teal:'#00897b', Peacock:'#00695c', Emerald:'#046307', Green:'#2e7d32', Sage:'#8c9678',
  Gold:'#d4af37', Mustard:'#c9a227', Yellow:'#f9a825', Orange:'#ef6c00', Saffron:'#f57c00', Rust:'#b7410e', Coral:'#ff7043',
  Peach:'#ffccbc', Brown:'#6d4c41', Beige:'#c9b79c', Cream:'#f5ebdc', Champagne:'#f7e7ce', Grey:'#757575',
  Silver:'#b0bec5', Black:'#212121', White:'#f5f5f5', Multi:'#b58b5a',
};
/* 👀 recently viewed + ❤️ wishlist product ids (newest first, de-duped) — powers
   the "🤖 Recommended for You" strip and smarter suggestions */
function viewedOrWishedProductIds(){
  const ids = [];
  try{ const rv = JSON.parse(localStorage.getItem('sk_recent') || '[]'); (Array.isArray(rv) ? rv : []).forEach(id => { if (ids.indexOf(id) === -1) ids.push(id); }); }catch(e){}
  try{ (Store.wish || []).forEach(id => { if (ids.indexOf(id) === -1) ids.push(id); }); }catch(e){}
  return ids;
}
/* 💳 online-only price: 1% off for UPI payments (COD = full price) */
/* 🚫 V71 — the `|| 1` fallback was a live bug: with onlineDiscount set to 0 it
   would still have shaved 1% off. Now 0 means 0. (No caller today; kept correct
   in case an older cached app.js uses it.) */
const onlinePrice = p => Math.round((p.price || 0) * (100 - (CONFIG.onlineDiscount || 0)) / 100);
/* 👀 "X people viewing now" — deterministic from id so it's stable per product */
/* 🤝 Referral: my code → friend gets ₹50 off, I get ₹50 points */
function myReferralCode(){
  try{ return localStorage.getItem('sk_ref_code') || ''; }catch(e){ return ''; }
}
function setReferralCode(code){
  try{ localStorage.setItem('sk_ref_code', String(code).trim().toUpperCase()); }catch(e){}
}
function referralLink(){
  try{ return location.origin + '/shop.html?ref=' + encodeURIComponent(myReferralCode()); }catch(e){ return ''; }
}
/* when a friend buys with my referral → I earn 50 points */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate = iso => new Date(iso).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
/* age of an order in days (0 if unknown) */
function orderAgeDays(o){
  try{
    const d = new Date(o && (o.date || o.createdAt || 0));
    if (isNaN(d.getTime())) return 0;
    return Math.max(0, Math.floor((Date.now() - d.getTime()) / 864e5));
  }catch(e){ return 0; }
}
/* Auto-delete old orders: ADMIN keeps 30 days, USER keeps 90 days.
   Cleans sk_orders so the store never accumulates stale orders. */
function purgeOldOrders(days){
  try{
    const before = Store.orders.length;
    Store.orders = Store.orders.filter(o => orderAgeDays(o) <= days);
    if (Store.orders.length !== before) Store.saveOrders();
  }catch(e){}
}
/* Date + time with AM/PM, e.g. "6 Aug 2026, 3:05 PM" */
const fmtDT = iso => {
  const d = new Date(iso); if (isNaN(d.getTime())) return '';
  const date = d.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
  let h = d.getHours(), m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return date + ', ' + h + ':' + String(m).padStart(2, '0') + ' ' + ampm;
};
const validPhone = p => /^[6-9]\d{9}$/.test(String(p).trim());
/* Order ID = ORD-<MMDD>-<HHMMSS>-<3 random digits>  e.g. ORD-0805-104537-372
   (seconds + random + duplicate check → guaranteed unique) */
function genOrderId(){
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  for (let i = 0; i < 10; i++){
    const rnd = String(Math.floor(100 + Math.random() * 900));
    const id = 'ORD-' + mm + dd + '-' + hh + mi + ss + '-' + rnd;
    try{
      const exists = typeof Store !== 'undefined' && Store.orders && Store.orders.some(o => o && o.id === id);
      if (!exists) return id;
    }catch(e){ return id; }
  }
  return 'ORD-' + mm + dd + '-' + hh + mi + ss + '-' + String(Date.now()).slice(-3);
}

/* 🔑 V73 — PAYMENT STATUS TOKEN.
   genOrderId() is ORD-MMDD-HHMMSS-### — 900 possibilities per second, and the
   timestamp is knowable, so order ids are GUESSABLE. Fine for an id only ever
   shown to its own customer, but it must never become the key that decides who
   may read an order: a public `orders` read would hand out names, mobiles and
   home addresses to anyone brute-forcing a timestamp.
   So the pay page never reads the order. It reads `payment_status/{token}`, a
   tiny doc holding ONLY the verdict (no name, phone, address or items), keyed
   by this 22-character crypto-random token which travels inside the payment
   link itself. The doc id IS the secret — safe to make publicly readable and
   impossible to guess. */
function genPayToken(){
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const N = 22;
  const bytes = new Uint8Array(N);
  try{
    const c = (typeof crypto !== 'undefined')
      ? (crypto.getRandomValues ? crypto : (crypto.webcrypto || null)) : null;
    if (!c || !c.getRandomValues) throw new Error('no-csprng');
    c.getRandomValues(bytes);
  }catch(e){
    /* no CSPRNG (very old WebView) — still 22 chars, but stirred with a
       high-resolution timestamp as well so it is not a plain Math.random run */
    const t = Date.now().toString(36) + String(performance && performance.now ? performance.now() : '');
    for (let i = 0; i < N; i++){
      const s = t.charCodeAt(i % t.length) || 0;
      bytes[i] = (s ^ Math.floor(Math.random() * 256)) & 255;
    }
  }
  let out = '';
  for (let i = 0; i < N; i++) out += A.charAt(bytes[i] % A.length);
  return out;
}
/* Used SKU history (this browser) so random SKUs NEVER repeat, even across
   page reloads. Also checks the live catalog + Firestore cache. */
let __skuUsed = (() => {
  try{ const u = JSON.parse(localStorage.getItem('sk_sku_used') || '[]'); return Array.isArray(u) ? u : []; }catch(e){ return []; }
})();
function __saveSkuUsed(){
  try{ localStorage.setItem('sk_sku_used', JSON.stringify(__skuUsed.slice(-300))); }catch(e){}
}
function nextSku(){
  /* 🔢 SKU = SK + 4 random digits, e.g. SK7257 — never repeats.
     Checks live catalog, Firestore cache, and this browser's used-SKU history. */
  const exists = id => {
    try{
      if (__skuUsed.indexOf(id) !== -1) return true;
      if (PRODUCTS.find(p => String(p.id || p.sku) === String(id))) return true;
      const raw = JSON.parse(localStorage.getItem('sk_products_cloud') || '[]');
      if (raw.some(p => String(p.id || p.sku) === String(id))) return true;
    }catch(e){}
    return false;
  };
  for (let i = 0; i < 20; i++){
    const id = 'SK' + String(Math.floor(1000 + Math.random() * 9000));   /* SK + 4 random digits */
    if (!exists(id)){
      __skuUsed.push(id); __saveSkuUsed();
      try{ localStorage.setItem('sk_sku_seq', id); }catch(e){}
      return id;
    }
  }
  const id = 'SK' + String(Math.floor(1000 + Math.random() * 9000));
  __skuUsed.push(id); __saveSkuUsed();
  return id;
}
/* Product ID for new/admin-added products = auto-increment SK number */
function genProductId(name){ return nextSku(); }
/* Stable fallback SKU (Firestore products without sku) — SK + 5 digits from id hash */
/* Each device gets a unique ID — orders are stamped with it so the user's
   "My Orders" page can always show ONLY this device's orders. */
/* ============================ 12d. CROSS-BROWSER USER SYNC ============================
   Chrome · Facebook browser · Google app — each has its OWN localStorage, so a
   customer's cart/orders looked different per browser. Fix: a PHONE-based cloud
   identity. Once the user's phone is saved, ALL their data (profile, cart,
   wishlist, points, orders, reseller) is merged through Firestore — so the same
   number on any browser shows the same cart & orders. Silent, debounced,
   write-light (safe with the free Firestore quota). */
function cloudUid(){
  try{
    const ph = String(((Store.profile || {}).phone) || (co && co.data ? co.data.phone : '') || '').replace(/\D/g, '');
    if (/^[6-9]\d{9}$/.test(ph)) return 'u' + ph;          /* same phone → same cloud record on EVERY browser */
  }catch(e){}
  return 'd' + deviceId();                                    /* fallback: per-device (old behaviour) */
}
let __userSyncT = null;
function syncUserCloud(){
  try{
    if (!FS.enabled()) return;
    const uid = cloudUid();
    if (!uid) return;
    if (__userSyncT) clearTimeout(__userSyncT);
    __userSyncT = setTimeout(() => {
      try{
        FS._getDb().then(db => {
          if (!db) return;
          /* 🔐 device-scoped: keep a list of devices that claimed this phone.
             Only listed devices may merge the full profile (privacy = 1 mobile). */
          db.collection('users').doc(uid).get().then(doc => {
            const prev = (doc.exists && doc.data) ? (doc.data() || {}) : {};
            const devices = Array.isArray(prev.devices) ? prev.devices.slice() : [];
            const me = deviceId();
            if (devices.indexOf(me) === -1){ devices.push(me); if (devices.length > 4) devices.shift(); }
            /* 🌐 MERGE-ON-WRITE: never let an empty local cart/wish erase another
               browser's items — union by id+colour (Chrome + FB browser share). */
            const key = i => i.id + '::' + (i.colour || '');
            const mergedCart = {};
            (Array.isArray(prev.cart) ? prev.cart : []).forEach(i => { if (i && i.id) mergedCart[key(i)] = { id: i.id, qty: i.qty || 1, colour: i.colour || '' }; });
            Store.cart.forEach(i => {
              const k = key(i);
              if (!mergedCart[k]) mergedCart[k] = { id: i.id, qty: i.qty || 1, colour: i.colour || '' };
              else mergedCart[k].qty = Math.max(mergedCart[k].qty, i.qty || 1);
            });
            const wish = (Array.isArray(prev.wish) ? prev.wish.slice() : []);
            Store.wish.forEach(id => { if (wish.indexOf(id) === -1) wish.push(id); });
            /* profile: fill empty local fields from the cloud copy (keep typed values) */
            const mergedProfile = Object.assign({}, prev.profile || {});
                        ['name','phone','address','pincode'].forEach(k => {
              if ((Store.profile || {})[k]) mergedProfile[k] = Store.profile[k];
            });
            const rec = {
              profile: mergedProfile,
              cart: Object.keys(mergedCart).map(k => mergedCart[k]),
              wish,
              points: Math.max(+prev.points || 0, pointsBalance()),
              reseller: myResellerCode() || prev.reseller || '',
              devices,
              updatedAt: Date.now(),
            };
            db.collection('users').doc(uid).set(rec, { merge: true }).catch(() => {});
          }).catch(() => {});
        }).catch(() => {});
      }catch(e){}
    }, 700);
  }catch(e){}
}
/* pull the customer's cloud record + their own orders (from ANY browser) and
   merge into local — safe, id-deduped, never wipes local-only items. */
async function pullUserCloud(){
  try{
    if (!FS.enabled()) return;
    const db = await FS._getDb();
    if (!db) return;
    const uid = cloudUid();
    if (!uid) return;
    try{
      const snap = await db.collection('users').doc(uid).get();
      if (snap.exists){
        const d = snap.data() || {};
        /* 🔐 privacy: full merge (cart/wish/points/orders) ONLY for devices that
           claimed this phone (Chrome + FB browser on the SAME mobile both sync
           their deviceId, so they share; a brand-new mobile does NOT inherit). */
        const devices = Array.isArray(d.devices) ? d.devices : [deviceId()];
        const mine = devices.indexOf(deviceId()) !== -1;
        if (d.profile){
          const p = Object.assign({}, Store.profile || {});
          ['name','phone','address','pincode'].forEach(k => { if (!p[k] && d.profile[k]) p[k] = d.profile[k]; });
          Store.profile = p;
        }
        if (mine){
          if (Array.isArray(d.cart) && d.cart.length){
            const key = i => i.id + '::' + (i.colour || '');
            const have = {};
            Store.cart.forEach(i => { have[key(i)] = i.qty || 1; });
            d.cart.forEach(i => {
              const k = key(i);
              if (!(k in have) && byId(i.id)) Store.cart.push({ id: i.id, qty: i.qty || 1, colour: i.colour || '' });
            });
          }
          if (Array.isArray(d.wish)){
            d.wish.forEach(id => { if (Store.wish.indexOf(id) === -1) Store.wish.push(id); });
          }
          if (d.points && (+d.points) > pointsBalance()){ try{ localStorage.setItem('sk_points', String(+d.points)); }catch(e){} }
          if (d.reseller && !myResellerCode()){ try{ localStorage.setItem('sk_my_reseller', d.reseller); }catch(e){} }
        }
        Store.saveCart(); Store.saveWish(); Store.saveProfile();
      }
    }catch(e){}
    /* 📦 pull THIS customer's own orders from the cloud (any browser placed them) */
    try{
      const ph = String((Store.profile || {}).phone || '').replace(/\D/g, '');
      if (/^[6-9]\d{9}$/.test(ph)){
        const osnap = await db.collection('orders').where('customer.phone', '==', ph).get();
        let added = 0;
        osnap.forEach(doc => {
          try{
            const o = doc.data() || {};
            if (!o || !o.id || Store.orders.some(x => x.id === o.id)) return;
            o.device = deviceId();          /* show as "my order" on this browser */
            o.fromCloud = true;
            Store.orders.push(o); added++;
          }catch(e){}
        });
        if (added) Store.saveOrders();
      }
    }catch(e){}
  }catch(e){}
}
function deviceId(){
  try{
    let id = localStorage.getItem('sk_device_id');
    if (!id){ id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); localStorage.setItem('sk_device_id', id); }
    return id;
  }catch(e){ return 'd' + Math.random().toString(36).slice(2, 8); }
}
/* Orders that belong to THIS device: stamped with my device id, or legacy
   orders placed before stamping (no device field, but only ever local). */
function myOrders(){
  const my = deviceId();
  return Store.orders.filter(o => !o.device || o.device === my);
}
const offPct = p => p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
const byId = id => {
  if (!id) return undefined;
  const s = String(id);
  return PRODUCTS.find(p => String(p.id) === s)
      || PRODUCTS.find(p => String(p.sku) === s)
      || PRODUCTS.find(p => String(p.id).toLowerCase() === s.toLowerCase());
};
const catOf = slug => CATEGORIES.find(c => c.slug === slug);
const catImage = slug => { const p = PRODUCTS.find(x => x.cat === slug && x.img); return p ? p.img : img('kanchipuram-silk.jpg'); };
const realReviewCount = id => { try{ return (LS.get('sk_reviews_' + id, [])).length; }catch(e){ return 0; } };
/* 🚚 V65 — legacy helper kept for old orders only. Free courier on every new
   order: shippingFor()/shipForWeight() both return 0 while shipFreeAbove = 0.
   Falls back to 1 unit when no count is given. */
const cartCount = () => Store.cart.reduce((s, i) => s + (i.qty || 1), 0);
/* ⚖️ V32 WEIGHT-BASED SHIPPING — 1 saree ≈ 800 g • ₹30 per kg slab (rounded up)
   1 saree (800g) → 1kg → ₹30 • 2 (1.6kg) → 2kg → ₹60 • 3 (2.4kg) → 3kg → ₹90 */
const cartWeightGrams = () => { try{ return Store.cart.reduce((g, i) => { const p = byId(i.id); return g + (i.qty || 1) * ((p && p.weight) || CONFIG.sareeWeight || 800); }, 0); }catch(e){ return CONFIG.sareeWeight || 800; } };
const shipKg = (grams) => Math.max(1, Math.ceil(((grams || 800)) / 1000));
/* ✅ V41: courier = zone rate × quantity tier
   TN 30/60/90 · Kerala+AP+KA 40/80/120 · other states 100 */
const shipForWeight = (grams, pincode) => {
  if (!(CONFIG.shipFreeAbove > 0)) return 0;   /* 🚚 V65 free courier */
  try{
    const z = ZONES[deliveryZone(pincode)] || ZONES.tn;
    const n = Math.max(1, shipKg(grams || 800));         /* 800 g/saree → 1,2,3… */
    const tiers = z.tiers || [z.ship];
    return tiers[Math.min(n, tiers.length) - 1];
  }catch(e){ return shipKg(grams) * (CONFIG.shipPerKg || 30); }
};
const shippingFor = (total, pincode, qty) => {
  if (!(CONFIG.shipFreeAbove > 0) || total >= CONFIG.shipFreeAbove) return 0;   /* 🚚 V65 FREE courier on every order */
  const z = ZONES[deliveryZone(pincode)] || ZONES.tn;
  const n = Math.max(1, +qty || cartCount() || 1);      /* 1→tier[0], 2→tier[1], 3+→tier[2] */
  return (z.tiers || [z.ship])[Math.min(n, (z.tiers || [z.ship]).length) - 1];
};

/* Delivery estimate — zone + payment aware.
   Dispatch: 12–24h (COD: 24–48h).
   Days: TN 2–3 · Andhra/Karnataka 3–4 · others 5–7 · COD (any zone) 5–7. */
/* 🚚 V77 — optional 3rd arg `courier`. All pre-V77 call sites pass 2 args,
   which resolves to COURIER_DEFAULT whose dayAdj is [0,0], so from/to/text are
   byte-identical to before. `text` is intentionally NOT touched: four call sites
   render it verbatim. Courier detail is exposed as new keys instead. */
function deliveryEstimate(pincode, payment, courier){
  const now = new Date();
  const add = d => { const x = new Date(now); x.setDate(x.getDate() + d); return x; };
  const zone = ZONES[deliveryZone(pincode)] || ZONES.tn;
  const cod = payment === 'cod';
  const days = cod ? ZONES.other.days : zone.days;         /* COD → 5–7 everywhere */
  const dispatch = cod ? '24–48 hrs' : '12–24 hrs';
  const cr = (typeof courierById === 'function') ? courierById(courier) : null;
  const adj = (cr && Array.isArray(cr.dayAdj)) ? cr.dayAdj : [0, 0];
  const a = days[0] + (adj[0] || 0), b = days[1] + (adj[1] || 0);
  return {
    zone: zone.name,
    from: add(1 + a), to: add(1 + b),
    text: 'Dispatch in ' + dispatch + ' • Delivery ' + add(1 + a).toLocaleDateString('en-IN',{day:'numeric',month:'short'}) + ' – ' + add(1 + b).toLocaleDateString('en-IN',{day:'numeric',month:'short'}) +
      (zone.name !== 'Tamil Nadu' || cod ? ' (' + (cod ? 'COD' : zone.name) + ')' : ''),
    /* ↓ new in V77 — additive keys only, nothing above changed */
    courier: cr ? cr.id : COURIER_DEFAULT,
    courierName: cr ? cr.name : 'Professional',
    days: [a, b],
  };
}

/* Storage with fallbacks — works even where localStorage is blocked */
const LS = {
  _mem: {},
  _get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
  _set(k, v){ try{ localStorage.setItem(k, v); return true; }catch(e){ return false; } },
  _sget(k){ try{ return sessionStorage.getItem(k); }catch(e){ return null; } },
  _sset(k, v){ try{ sessionStorage.setItem(k, v); return true; }catch(e){ return false; } },
  get(k, fb){
    try{ const v = this._get(k); if (v != null) return JSON.parse(v); }catch(e){}
    try{ const v = this._sget(k); if (v != null) return JSON.parse(v); }catch(e){}
    return (k in this._mem) ? this._mem[k] : fb;
  },
  set(k, v){
    const str = JSON.stringify(v);
    this._mem[k] = v;
    if (this._set(k, str)) return;
    this._sset(k, str);
  },
};

/* ============================ 6. REVIEWS / FAQ / PROCESS ============================ */
/* 🚫 V56: the hand-written REVIEWS array was DELETED (owner's no-fake-marketing
   rule). Customer reviews now come only from real submissions — see app.js
   homeReviewsHTML() and the Firestore `reviews` collection (admin-approved). */
const FAQ = [
  { q:'How do I pay? Is UPI safe?', a:'Pay online via UPI (GPay / PhonePe / Paytm) by scanning the QR or tapping Pay Now, then tap "I have paid" — we verify the payment in our admin panel and confirm your order on WhatsApp. UPI is 100% secure — we never see your card details, and courier is FREE on every order.' },
  { q:'How long does delivery take?', a:'We dispatch within ' + (CONFIG.dispatchHours || 12) + '–' + ((CONFIG.dispatchHours || 12) * 2) + ' hours. Delivery: 2–3 days Tamil Nadu, 3–4 days Andhra & Karnataka, 5–7 days other states. Courier is FREE on every order — no minimum value, no per-kg charge. Payment: UPI only (GPay / PhonePe / Paytm / QR), which also gets you 5% off.' },
  { q:'What if my order is late?', a:'We promise on-time delivery. If your saree arrives after the promised date, message us with your Order ID and get 5% off your next order (code LATE50).' },
  { q:'Can I exchange or return?', a:'Yes — 7-day easy replacement for damaged or wrong items. Message us on WhatsApp with your order ID and a photo.' },
  { q:'Will the colour match the photo?', a:'We photograph in natural light. Colours may vary slightly with screen settings — ask us on WhatsApp for real photos before dispatch.' },
  { q:'I live near Salem — can I pick up?', a:'Yes! Local customers can collect from our store at 2/130, Thoothanoor, Edanganasalai, Salem 637502.' },
];
const PROCESS = [
  { emoji:'🧵', title:'Selecting Yarn', text:'Premium silk & cotton from trusted weavers.' },
  { emoji:'🪡', title:'Weaving', text:'Handloom weaving by Tamil Nadu artisans.' },
  { emoji:'🎨', title:'Dyeing & Zari', text:'Colour-fast dyes and traditional gold zari.' },
  { emoji:'✅', title:'Quality Check', text:'Every saree inspected stitch-by-stitch.' },
  { emoji:'📦', title:'Packaging', text:'Neat packing with invoice & care card.' },
  { emoji:'🚚', title:'Delivery', text:'Doorstep delivery with WhatsApp updates.' },
];

/* ============================ 7. CART ============================ */
const Store = {
  cart  : LS.get('sk_cart', []),
  orders: LS.get('sk_orders', []),
  wish  : LS.get('sk_wish', []),
  profile: LS.get('sk_profile', { name:'', phone:'', address:'', pincode:'' }),
  saveCart(){
    LS.set('sk_cart', this.cart);
    try{ if (this.cart.length) localStorage.setItem('sk_cart_time', String(Date.now())); else localStorage.removeItem('sk_cart_time'); }catch(e){}
    renderCartBadge(); renderCartBar(); if (FS.enabled()) Sync.pushCloud();
    try{ syncUserCloud(); }catch(e){}    /* 🌐 cross-browser cart merge */
  },
  saveOrders(){ LS.set('sk_orders', this.orders); }, /* no pushCloud here (avoids FS listener loop) */
  saveWish(){ LS.set('sk_wish', this.wish); try{ syncUserCloud(); }catch(e){} },
  saveProfile(){ LS.set('sk_profile', this.profile); try{ syncUserCloud(); }catch(e){} },
};

/* ============================ 👤 CUSTOMER NAME — personal bond ============================
   1st visit: the site politely asks her name once (app.js popup) and saves it
   on THIS device only. Every page then greets her by name ("Vanakkam, Priya!")
   and shows "{Name}'s Liked Sarees" / "{Name}'s Viewed Sarees" — the site feels
   like HER personal saree shop. No login, no server, 0 extra Firestore reads. */
function userFullName(){
  try{
    const p = (Store.profile && Store.profile.name) || '';
    return String(p || LS.get('sk_user_name', '') || '').trim();
  }catch(e){ return ''; }
}
function userName(){ try{ return userFullName().split(/\s+/)[0] || ''; }catch(e){ return ''; } }
function saveUserName(full){
  try{
    const clean = String(full || '').trim().replace(/[<>]/g, '').slice(0, 40);
    if (!clean) return false;
    LS.set('sk_user_name', clean);
    /* pre-fills checkout name too — one less field for her to type */
    if (Store.profile && !String(Store.profile.name || '').trim()){ Store.profile.name = clean; try{ Store.saveProfile(); }catch(e){} }
    if (!LS.get('sk_member_since', 0)) LS.set('sk_member_since', Date.now());
    return true;
  }catch(e){ return false; }
}
function memberSinceText(){
  try{
    const ts = +LS.get('sk_member_since', 0);
    if (!ts) return '';
    return new Date(ts).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
  }catch(e){ return ''; }
}
function cartTotal(){
  /* ✅ V45: honour the per-line ₹5-per-share discount (max ₹50 per product) */
  return Store.cart.reduce((s, i) => {
    const p = byId(i.id);
    if (!p) return s;
    const off = Math.min(SHARE_MAX, Math.max(0, +(i.off || 0)));
    return s + Math.max(1, p.price - off) * i.qty;
  }, 0);
}
/* ---- STOCK (1 psc model) ----
   Products have limited stock (often 1 psc). Stock is consumed when an order is
   placed; cart reservations (this device + other devices via Firestore) reduce
   what other customers see — one customer takes it → next sees Out of Stock. */
let _remoteReserve = null;
function remoteReservedSync(id){ try{ return _remoteReserve ? (_remoteReserve[id] || 0) : 0; }catch(e){ return 0; } }
function myCartQty(id){ const it = Store.cart.find(i => i.id === id); return it ? (it.qty || 1) : 0; }
/* fetch reservations from Firestore (once), excluding this device */
async function loadRemoteReservations(){
  try{
    if (!FS.enabled()) return;
    const db = await FS._getDb();
    if (!db) return;
    const snap = await db.collection('cart').get();
    const my = deviceId();
    const map = {};
    snap.forEach(doc => {
      if (doc.id === my) return;
      const data = doc.data() || {};
      (data.items || []).forEach(it => { if (it && it.id) map[it.id] = (map[it.id] || 0) + (+it.qty || 1); });
    });
    _remoteReserve = map;
  }catch(e){}
}
function syncCartReservation(){
  try{
    if (!FS.enabled()) return;
    FS._getDb().then(db => {
      if (!db) return;
      if (Store.cart.length) db.collection('cart').doc(deviceId()).set({ items: Store.cart, updatedAt: Date.now() }, { merge: true }).catch(() => {});
      else db.collection('cart').doc(deviceId()).delete().catch(() => {});
    }).catch(() => {});
  }catch(e){}
}
/* stock still available to THIS customer right now (optionally per colour) */
function colourStockOf(p, colour){
  if (!p) return 0;
  if (p.colourStock && colour && p.colourStock[colour] != null) return Math.max(0, +p.colourStock[colour] || 0);
  return Math.max(0, +p.stock || 0);
}
/* how many of THIS colour the visitor already holds in their cart (legacy items
   without a colour are counted under the product's default colour) */
function myColourQty(id, colour){
  const p = byId(id);
  const defCol = p && p.colors && p.colors[0] ? p.colors[0] : '';
  let n = 0;
  try{
    Store.cart.forEach(i => {
      if (i.id !== id) return;
      if ((i.colour || defCol) === colour) n += (i.qty || 1);
    });
  }catch(e){}
  return n;
}
function liveStock(p, colour){
  if (!p) return 0;
  const base = colour ? colourStockOf(p, colour) : Math.max(0, +p.stock || 0);
  const mine = colour ? myColourQty(p.id, colour) : myCartQty(p.id);
  return Math.max(0, base - remoteReservedSync(p.id) - mine);
}
/* permanently consume stock after an order (1 psc model) — also deducts the
   exact colour bought (auto colour deduct) and removes sold-out colours */
function consumeStock(items){
  (items || []).forEach(i => {
    const p = byId(i.id);
    if (!p) return;
    p.stock = Math.max(0, (+p.stock || 0) - (i.qty || 1));
    if (p.colourStock && i.colour && p.colourStock[i.colour] != null){
      p.colourStock[i.colour] = Math.max(0, (+p.colourStock[i.colour] || 0) - (i.qty || 1));
      if (p.colourStock[i.colour] <= 0){
        delete p.colourStock[i.colour];
        p.colors = (p.colors || []).filter(c => c !== i.colour);
      }
      if (p.colourStock && !Object.keys(p.colourStock).length) p.colourStock = null;
    }
  });
  if (!SK_IS_ADMIN()) { try{ LS.set('sk_products', PRODUCTS); }catch(e){} }
  try{ if (window.REC) REC.invalidate(); }catch(e){}
  /* 🔧 V66 — push ONLY the products this order touched. Before this the call
     went through the 100-product cap, so stock for most of the catalogue was
     never written to Firestore and the next customer still saw it in stock. */
  if (FS.enabled()){
    try{ Sync.pushProducts((items || []).map(i => i && i.id).filter(Boolean)); }catch(e){}
  }
}
function addToCart(id, qty = 1, colour, sleeve){
  const p = byId(id); if (!p) return;
  if (p.stock != null && p.stock <= 0){ toast('😞 Out of stock — ask us on WhatsApp'); return; }
  /* 🧵 COMBO SETS — the colour slot carries the chosen SHIRT SIZE (S36–XXL44);
     qty is capped by total stock (combos have no colour-wise stock) */
  if (p.cat === 'combo'){
    const c = String(colour || '').trim();
    const cap = Math.max(1, +p.stock || 10);
    const ex = Store.cart.find(i => i.id === id && (i.colour || '') === c);
    if (ex){ ex.qty = Math.min((ex.qty || 1) + (qty || 1), cap); if (sleeve) ex.sleeve = sleeve; }
    else Store.cart.push({ id: id, qty: Math.min(qty || 1, cap), colour: c, sleeve: sleeve || '' });
    Store.saveCart();
    syncCartReservation();
    toast('🛒 Combo added to cart' + (c ? ' — size ' + c : ''));
    fbqSafe('AddToCart', Object.assign(fbqId(id), { value: p.price * (qty || 1), currency: 'INR', quantity: qty || 1 }));
    return;
  }
  /* colour separation only when colour-wise stock is set (else single-line cart) */
  const useColours = !!(p.colourStock && Object.keys(p.colourStock).length);
  const defCol = (p.colors && p.colors[0]) || '';
  const c = useColours ? (colour || defCol) : '';
  const ex = useColours ? Store.cart.find(i => i.id === id && (i.colour || defCol) === c) : Store.cart.find(i => i.id === id);
  /* ✅ V45: carry the ₹5-per-share discount earned on the product page */
  const __shareOff = (function(){ try{ return Math.min(SHARE_MAX, Math.max(0, +ShareDisc.saved(id) || 0)); }catch(e){ return 0; } })();
  const have = ex ? (ex.qty || 1) : 0;
  const avail = liveStock(p, c);                        /* stock − remote − my cart */
  if (avail <= 0){ toast('😞 Out of stock — ask us on WhatsApp'); return; }
  if (qty > avail) qty = avail;                         /* can't take more than available */
  const cap = Math.max(1, useColours ? (colourStockOf(p, c) || 1) : (+p.stock || 1));
  if (ex){
    ex.qty = Math.min(have + qty, cap);
    if (sleeve) ex.sleeve = sleeve;   /* 🧵 V83 */
    if (!useColours && ex.colour) ex.colour = '';
    if (__shareOff > (ex.off || 0)) ex.off = __shareOff;
  } else {
    Store.cart.push({ id, qty: Math.min(qty, cap), colour: useColours ? c : '', off: __shareOff || 0, sleeve: sleeve || '' });
  }
  Store.saveCart();
  syncCartReservation();
  toast('✅ Added to cart' + (useColours && c ? ' — ' + c : ''));
  fbqSafe('AddToCart', Object.assign(fbqId(id), { value: p.price * qty, currency: 'INR', quantity: qty }));
}
/* ❤️ Like / wishlist toggle — works on product page & shop cards */
function toggleWish(id){
  const p = byId(id); if (!p) return;
  const i = Store.wish.indexOf(id);
  if (i >= 0){ Store.wish.splice(i, 1); toast('💔 Removed from wishlist'); }
  else { Store.wish.push(id); toast('❤️ Added to wishlist'); }
  Store.saveWish();
  /* update every heart button for this product without a full re-render */
  try{
    document.querySelectorAll('[data-wish="' + id + '"]').forEach(b => {
      b.textContent = Store.wish.includes(id) ? '❤️' : '🤍';
      b.classList.toggle('on', Store.wish.includes(id));
    });
  }catch(e){}
}
function setCartQty(id, qty, colour){
  const p = byId(id); if (!p) return;
  const useColours = !!(p.colourStock && Object.keys(p.colourStock).length);
  const defCol = (p.colors && p.colors[0]) || '';
  const c = useColours ? (colour || defCol) : '';
  const it = useColours
    ? (Store.cart.find(i => i.id === id && (i.colour || defCol) === c) || Store.cart.find(i => i.id === id))
    : Store.cart.find(i => i.id === id);
  if (!it) return;
  it.qty = Math.max(1, Math.min(qty, Math.max(1, useColours ? (colourStockOf(p, it.colour || c) || 1) : (+p.stock || 1))));
  Store.saveCart(); syncCartReservation();
}
function removeFromCart(id, colour){
  const p = byId(id); if (!p){ Store.cart = Store.cart.filter(i => i.id !== id); Store.saveCart(); syncCartReservation(); toast('🗑️ Removed'); return; }
  const useColours = !!(p.colourStock && Object.keys(p.colourStock).length);
  const defCol = (p.colors && p.colors[0]) || '';
  const c = useColours ? (colour || defCol) : '';
  Store.cart = useColours
    ? Store.cart.filter(i => !(i.id === id && (i.colour || defCol) === c))
    : Store.cart.filter(i => i.id !== id);
  Store.saveCart(); syncCartReservation(); toast('🗑️ Removed');
}
function renderCartBadge(){
  const b = document.getElementById('cartBadge');
  const n = Store.cart.reduce((s,i) => s + i.qty, 0);
  if (b){ b.hidden = n === 0; b.textContent = n; }
  /* 📱 Meesho-style bottom nav cart counter */
  try{
    const nb = document.getElementById('bnCartN');
    if (nb){ nb.textContent = n; nb.hidden = n === 0; }
    const nc = document.getElementById('bnCart');
    if (nc) nc.classList.toggle('has', n > 0);
  }catch(e){}
}
function renderCartBar(){ /* 🚿 floating cart bar removed by request */ }


/* ============================ 8. WHATSAPP ============================ */
function waLink(text, num = CONFIG.waNumber){
  let n = String(num).replace(/[^\d]/g,'');
  if (/^[6-9]\d{9}$/.test(n)) n = '91' + n;
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
}
/* absolute product page URL — classic format: product.html?id=SK75279 */
function repoBase(){
  /* 🔧 SITE ROOT — always '/' (www.sksaree.shop is at the domain root).
     Reading location.pathname broke links from category-folder pages
     (/kanchipuram-sarees/product.html → 404). */
  return '/';
}
function productUrl(p){
  try{ return location.origin + repoBase() + 'product.html?id=' + encodeURIComponent(p.id); }catch(e){ return 'product.html?id=' + encodeURIComponent(p.id); }
}
/* the product id for the CURRENT page — ?id= param (safeParams fixes broken
   links like ?id=SK75250?ref=SHA9088) */
function currentProductId(){
  try{
    if (window.__PRODUCT_ID) return String(window.__PRODUCT_ID).trim();
    const m = location.pathname.match(/\/([^/]+)\.html$/);
    if (m && /^SK[A-Za-z0-9_-]+$/i.test(m[1]) && !/^(product|index|shop|cart|checkout|orders|profile|reels|combo|blog|feed|admin|pay|share-earn|return-policy|diwali-sale)$/i.test(m[1])) return m[1];
  }catch(e){}
  /* ⚡ V56: pre-rendered page /product/<ID>.html embeds its own record */
  try{
    if (document.body && document.body.dataset && document.body.dataset.page === 'product'
        && window.__PRODUCT_DATA && window.__PRODUCT_DATA.id) return String(window.__PRODUCT_DATA.id);
  }catch(e){}
  return String(safeParams().get('id') || '').split('?')[0].trim();
}
function waProductMsg(p){
  /* absolute product URL so the customer can tap & see the saree;
     if the sharer is a reseller the link carries ?ref=CODE (any page) */
  const url = shareUrl(p);
  const off = offPct(p);
  const head = loc(
    'வணக்கம் SK Sarees! இந்த சேலையை ஆர்டர் செய்ய விரும்புகிறேன். Order details அனுப்புங்கள்.',
    'నమస్కారం SK Sarees! ఈ చీరను ఆర్డర్ చేయాలనుకుంటున్నాను. Order details పంపండి.',
    'ನಮಸ್ಕಾರ SK Sarees! ಈ ಸೀರೆಯನ್ನು ಆರ್ಡರ್ ಮಾಡಲು ಬಯಸುತ್ತೇನೆ. Order details ಕಳುಹಿಸಿ.',
    'Hi SK Sarees, I want to order this saree. Please send me the order details.',
    'നമസ്കാരം SK Sarees! ഈ സാരി ഓർഡർ ചെയ്യണം. Order details അയക്കൂ.');
  const lblProduct = loc('சேலை', 'చీర', 'ಸೀರೆ', 'Product', 'സാരി');
  const lblPrice = loc('விலை', 'ధర', 'ಬೆಲೆ', 'Price', 'വില');
  return `${head}\n\n🪡 ${lblProduct}: ${p.name}\n🏷️ SKU: ${p.sku || p.id}\n💰 ${lblPrice}: ₹${p.price}${off ? ' (' + off + '% OFF)' : ''}\n\n👉 ${url}`;
}
function waCartMsg(){
  let m = '🛍️ Hi! I love these sarees from SK Sarees and want to order:\n';
  Store.cart.forEach(i => { const p = byId(i.id); if (p) m += `\n✨ ${p.name} ×${i.qty} — ${money(p.price * i.qty)}\n   👉 ${location.origin}/product.html?id=${encodeURIComponent(p.id)}`; });
  const t = cartTotal();
  m += `\n\n🚚 Courier: FREE on every order\n💳 Payment: UPI only (GPay / PhonePe / Paytm)\n🧺 Sarees total: ${money(t)}\nPlease confirm availability & delivery.`;
  return m;
}
/* 💬 WhatsApp templates — fully defensive: any order (even with missing
   customer/totals/items) produces a message instead of crashing the admin list. */
const TPL_CONFIRM = o => {
  const c = (o && o.customer) || {}, t = (o && o.totals) || {};
  return `🎉 Order Confirmed!\n\nHi ${c.name || 'Customer'}, your order ${o && o.id || ''} (${money(t.grand || 0)}) has been confirmed ✅\nExpected delivery: ${t.eta || 'Dispatch 12-24h'}\nWe will update you on WhatsApp once it is dispatched.\n\nThank you for shopping with SK SAREES! 🪡`;
};
const TPL_DELIVERY = o => {
  const t = (o && o.totals) || {};
  return `🚚 Your beautiful Saree is out for delivery!\n\nExpected delivery: ${t.eta || 'Today'}\nTrack your order: ${location.origin}/orders.html?id=${(o && o.id) || ''}\n\nThank you for shopping with SK SAREES. 🪡`;
};
/* 📣 V73 — the message the CUSTOMER sends the SHOP right after tapping
   "I've Paid". Written for the owner's eyes, not the customer's: order id,
   who, how much, which UPI id the money went to, and the UTR if she typed one
   — everything needed to spot the credit in the UPI app and verify it.
   Nothing to read past.
   V75: this text lands in the CUSTOMER's WhatsApp compose box, so it must
   never carry an instruction aimed at the shop owner. */
const TPL_PAID_CLAIM = (o, due, ref) => {
  const c = (o && o.customer) || {}, t = (o && o.totals) || {};
  const amt = (due != null && due !== '') ? due : (t.grand || 0);
  const items = ((o && o.items) || []).map(i => '• ' + (i.name || 'Saree') + ' x ' + (i.qty || 1)).join('\n');
  return '\u2705 PAYMENT DONE — please verify\n\n' +
    'Order ID: ' + ((o && o.id) || '') + '\n' +
    'Name: ' + (c.name || 'Customer') + '\n' +
    'Phone: ' + (c.phone || '') + '\n' +
    'Paid: ' + money(amt) + '\n' +
    'To UPI: ' + CONFIG.upiId + '\n' +
    (ref ? 'UTR / Ref: ' + ref + '\n' : '') +
    (items ? '\n' + items + '\n' : '') +
    /* V75 (owner audit item 5) - this closing line used to be an INTERNAL
       staff instruction telling the owner which admin button to press, and it
       also promised the customer an automatic SUCCESS we cannot guarantee.
       Because this template is what the customer herself composes and sends,
       she was reading our internal note in her own WhatsApp box.
       The removed wording is deliberately NOT quoted here: data.js is publicly
       downloadable, so reproducing it would keep shipping it.
       Rule going forward - never put an admin instruction in a customer string. */
    '\nThank you! We will verify your payment and confirm your order shortly.';
};
const TPL_NOTIFY = o => {
  const c = (o && o.customer) || {}, t = (o && o.totals) || {}, items = (o && o.items) || [];
  return `🆕 New Order — please confirm!\n\nOrder ID: ${(o && o.id) || ''}\nCustomer: ${c.name || 'Customer'}\nPhone: ${c.phone || ''}\nAddress: ${c.address || ''}${[c.city, c.district, c.state].filter(x => String(x || '').trim()).map(x => ', ' + String(x).trim()).join('')}, ${c.pincode || ''}\nPayment: ${(o && o.payment) === 'upi' ? 'UPI' : 'COD (courier charge paid)'}\nTotal: ${money(t.grand || 0)}\nETA: ${t.eta || 'Dispatch 12-24h'}\n\nItems:\n${items.map(i => `• ${(i && i.name) || 'Saree'} ×${(i && i.qty) || 1} — ${money(((i && i.price) || 0) * ((i && i.qty) || 1))}`).join('\n')}`;
};

/* ============================ 9. UPI ============================ */
function upiLink(amount, note){
  return 'upi://pay?pa=' + CONFIG.upiId + '&pn=' + encodeURIComponent(CONFIG.upiName) +
    '&am=' + Number(amount).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(note || 'SK Sarees order') + '&mode=02';
}
/* Deep links that open a SPECIFIC UPI app directly (GPay / PhonePe / Paytm).
   Works on Android when the app is installed; otherwise the generic
   "Pay Now" (upi://) button and the QR code are the fallbacks. */
/* 📱 in-app browsers (Instagram / Facebook / WhatsApp) BLOCK intent:// links.
   There we must send the generic upi:// link and tell her to open Chrome. */
function isInAppBrowser(){
  try{
    const ua = navigator.userAgent || '';
    return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Twitter/i.test(ua);
  }catch(e){ return false; }
}
function upiAppLink(app, amount, note){
  const base = 'pa=' + CONFIG.upiId + '&pn=' + encodeURIComponent(CONFIG.upiName) +
    '&am=' + Number(amount).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(note || 'SK Sarees order');
  const generic = 'upi://pay?' + base + '&mode=02';
  let ios = false;
  try{ ios = /iPad|iPhone|iPod/.test(navigator.userAgent || ''); }catch(e){}
  /* 🐞 V52: inside Instagram / Facebook / WhatsApp the intent:// link is blocked
     and looks like a dead button → hand over the plain UPI link instead. */
  if (!ios && isInAppBrowser()) return generic;
  /* ✅ V45: REAL app packages so the tap actually opens the app.
     Android → intent:// with the correct package + a UPI fallback if the app
     is not installed.  iOS → the app's own scheme.  Desktop → generic UPI. */
  if (app === 'gpay'){
    if (ios) return 'tez://upi/pay?' + base;                      /* Google Pay iOS scheme */
    return 'intent://pay?' + base + '#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;S.browser_fallback_url=' + encodeURIComponent(generic) + ';end';
  }
  if (app === 'phonepe'){
    if (ios) return 'phonepe://pay?' + base;
    return 'intent://pay?' + base + '#Intent;scheme=phonepe;package=com.phonepe.app;S.browser_fallback_url=' + encodeURIComponent(generic) + ';end';
  }
  if (app === 'paytm'){
    if (ios) return 'paytmmp://pay?' + base;
    return 'intent://pay?' + base + '#Intent;scheme=paytmmp;package=net.one97.paytm;S.browser_fallback_url=' + encodeURIComponent(generic) + ';end';
  }
  return generic;
}
/* ============================ 9b. ABANDONED CART RECOVERY ============================
   If a visitor leaves items in the cart for 30+ minutes, show a gentle reminder
   banner with a discount coupon + WhatsApp / SMS buttons to bring them back. */
function abandonedCartBanner(){
  try{
    const page = (document.body && document.body.dataset.page) || '';
    if (page === 'cart' || page === 'checkout' || page === 'orders') return;
    if (!Store.cart.length) return;
    /* save the abandoned-cart record (local + Firestore) so admin can push */
    try{ saveAbandonedRecord(); }catch(e){}
    const t0 = +(localStorage.getItem('sk_cart_time') || 0);
    if (!t0 || Date.now() - t0 < 30 * 60 * 1000) return;   /* only after 30 min */
    if (localStorage.getItem('sk_cart_banner_closed')) return;
    if (document.getElementById('cartRecovery')) return;
    /* also fire a browser push/local notification */
    try{ notifyLocal('🧺 Your cart is waiting!', CONFIG.cartCoupon.label + ' Use coupon ' + CONFIG.cartCoupon.code, 'cart.html'); }catch(e){}
    const items = Store.cart.map(i => { const p = byId(i.id); return p ? '• ' + p.name + ' ×' + i.qty : ''; }).filter(Boolean).join('\n');
    const cartUrl = location.origin + '/cart.html';
    const msg = 'Hi! You left sarees in your cart 🧺\n\n' + items +
      '\n\n🎟️ Use coupon ' + CONFIG.cartCoupon.code + ' for ' + CONFIG.cartCoupon.off + '% off — offer valid today!\n\n👉 Complete your order: ' + cartUrl + '\n\nHappy shopping! 😊';
    const div = document.createElement('div');
    div.id = 'cartRecovery';
    div.className = 'cart-recovery';
    div.innerHTML = '<button type="button" class="cr-x" data-cr-close aria-label="Close">✕</button>' +
      '<b>🧺 ' + CONFIG.cartCoupon.label + '</b>' +
      '<span>Coupon <b>' + CONFIG.cartCoupon.code + '</b> = ' + CONFIG.cartCoupon.off + '% off on your next order.</span>' +
      '<div class="cr-btns">' +
        '<a class="btn btn-wa btn-sm" href="' + waLink(msg) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>WhatsApp Reminder</a>' +
        '<a class="btn btn-outline btn-sm" href="sms:+91' + CONFIG.waNumber + '?body=' + encodeURIComponent(msg) + '">📱 SMS Reminder</a>' +
        '<a class="btn btn-gold btn-sm" href="cart.html">🛒 Complete Order</a>' +
      '</div>';
    document.body.appendChild(div);
    setTimeout(() => div.classList.add('show'), 600);
  }catch(e){}
}
document.addEventListener('click', function(e){
  const c = e.target.closest('[data-cr-close]');
  if (c){ const d = document.getElementById('cartRecovery'); if (d) d.remove(); try{ localStorage.setItem('sk_cart_banner_closed','1'); }catch(e2){} }
});

/* ============================ 9c. COUPONS ============================
   Default coupons + admin-created ones (sk_coupons overrides the defaults).
   Types: flat (₹ off) or percent (% off). min = minimum cart total.
   maxUses = usage limit (per store) · expiry = YYYY-MM-DD end date (optional).
   Usage is tracked in sk_coupon_used (a map code → count). */
function defaultCoupons(){
  return [
    { code:'WELCOME50', type:'flat',   value:50, min:999, active:true, label:'First order — ₹50 off', maxUses:0, expiry:'' },
    { code:'AP5',    type:'percent', value:5,  min:0,   active:true, label:'Aadi Festival — 5% off', maxUses:0, expiry:'' },
    { code:'CARTOFFER', type:'percent', value:1, min:0, active:true, label:'Cart reminder — 1% off', maxUses:0, expiry:'' },
    { code:'LATE50', type:'percent', value:5, min:0, active:true, label:'Late delivery — 5% off', maxUses:0, expiry:'' },
    { code:'SHARE5', type:'percent', value:5, min:0, active:true, label:'Share & Earn — 5% off', maxUses:0, expiry:'' },
  ];
}
function getCoupons(){
  try{ const c = JSON.parse(localStorage.getItem('sk_coupons')); if (Array.isArray(c) && c.length) return c; }catch(e){}
  return defaultCoupons();
}
function saveCoupons(list){ try{ localStorage.setItem('sk_coupons', JSON.stringify(list || [])); }catch(e){} }
/* ═══════════ V39: EARNED COUPONS ═══════════
   Rewards create REAL one-time coupons inside the existing coupon system, so
   the cart / checkout / admin all work unchanged. maxUses:1 → one redemption. */
function earnCoupon(code, value, label, min){
  try{
    const s = String(code || '').trim().toUpperCase();
    if (!s) return null;
    const list = getCoupons();
    const ex = list.find(c => String(c.code || '').toUpperCase() === s);
    if (ex) return ex;                        /* already earned → don't re-create */
    const c = { code:s, type:'flat', value:+value || 0, min:+min || 0, active:true, label:label || s, maxUses:1, expiry:'' };
    list.push(c);
    saveCoupons(list);
    try{ const e = JSON.parse(localStorage.getItem('sk_earned') || '[]'); if (e.indexOf(s) === -1){ e.push(s); localStorage.setItem('sk_earned', JSON.stringify(e)); } }catch(e2){}
    return c;
  }catch(e){ return null; }
}
function myEarnedCoupons(){
  try{
    const codes = JSON.parse(localStorage.getItem('sk_earned') || '[]');
    return codes.map(code => couponFor(code)).filter(Boolean);
  }catch(e){ return []; }
}
/* ═══════════ V45: SHARE → ₹5 per share (max ₹50) — PER PRODUCT ═══════════
   Owner's rule (2026-10-24): every genuine WhatsApp share knocks ₹5 off THIS
   saree, up to ₹50 off (10 real shares). A different saree starts again at ₹0,
   so every product has its own ₹50 ceiling.
   Only a share the browser confirms (Web Share API resolved / WhatsApp Status
   posted) or that returns to the page after opening WhatsApp counts — never a
   bare tap. Everything is a DISCOUNT on the saree, never cash. */
const SHARE_STEP = 5;     /* ₹ off per confirmed share */
const SHARE_MAX  = 50;    /* max ₹ off per product    */
const ShareDisc = {
  KEY: 'sk_share_disc', STEP: SHARE_STEP, MAX: SHARE_MAX,
  all(){ try{ return JSON.parse(localStorage.getItem(this.KEY) || '{}') || {}; }catch(e){ return {}; } },
  saved(pid){ const a = this.all(); return Math.max(0, Math.min(SHARE_MAX, +((a[String(pid)] || 0)) || 0)); },
  priceOf(p){ try{ const s = this.saved(p && p.id); return Math.max(1, (+p.price || 0) - s); }catch(e){ return (p && p.price) || 0; } },
  add(pid){
    try{
      const a = this.all(); const k = String(pid);
      const cur = Math.max(0, Math.min(SHARE_MAX, +a[k] || 0));
      if (cur >= SHARE_MAX) return SHARE_MAX;
      a[k] = Math.min(SHARE_MAX, cur + SHARE_STEP);
      localStorage.setItem(this.KEY, JSON.stringify(a));
      return a[k];
    }catch(e){ return 0; }
  },
  clear(pid){ try{ const a = this.all(); delete a[String(pid)]; localStorage.setItem(this.KEY, JSON.stringify(a)); }catch(e){} }
};

/* ═══════════ V46: MANUAL ORDER → PAYMENT LINK ═══════════
   The shop takes an order on WhatsApp, the owner types it once in
   Admin → 📝 Manual Order, and the customer gets ONE link
   (…/pay.html?o=ORDER&d=…) that shows the exact items, courier and total with
   the UPI QR + GPay / PhonePe / Paytm buttons.
   The link carries a tiny base64 snapshot of the order, so the page opens
   instantly (0 Firestore reads) and still works if the customer is offline
   later. Firestore is then asked ONCE for the live status (paid / confirmed).
   No phone number, no address and no UPI PIN ever travels in the link. */
const PayLink = {
  /* base64url, unicode-safe (Tamil saree names survive) */
  enc(obj){
    try{
      const s = JSON.stringify(obj);
      return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }catch(e){ return ''; }
  },
  dec(str){
    try{
      let t = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
      while (t.length % 4) t += '=';
      return JSON.parse(decodeURIComponent(escape(atob(t))));
    }catch(e){ return null; }
  },
  /* compact snapshot — short keys keep the link under ~400 characters */
  payload(order){
    const t = (order && order.totals) || {};
    return {
      o: String((order && order.id) || ''),
      n: String(((order && order.customer) || {}).name || '').slice(0, 40),
      d: String((order && order.date) || '').slice(0, 10),
      p: String((order && order.payment) || 'upi'),
      it: ((order && order.items) || []).map(i => [String(i.name || '').slice(0, 60), Math.max(0, +i.price || 0), Math.max(1, +i.qty || 1)]),
      t: {
        s: Math.max(0, +t.itemsTotal || 0),
        sh: Math.max(0, +t.shipping || 0),
        f: Math.max(0, +t.codFee || 0),
        di: Math.max(0, +t.discount || 0),
        on: Math.max(0, +t.online || 0),
        g: Math.max(0, +t.grand || 0)
      }
    };
  },
  url(order){
    const base = (typeof CONFIG !== 'undefined' && CONFIG.siteUrl ? CONFIG.siteUrl : (location.origin || 'https://www.sksaree.shop'));
    let u = base.replace(/\/+$/, '') + '/pay.html?o=' + encodeURIComponent(order.id) + '&d=' + this.enc(this.payload(order));
    /* 🔑 V73 — the payment-status token rides along, so the page can watch for
       the owner's verdict without being allowed to read the order itself.
       Orders placed before V73 simply have no token and keep the old poll. */
    try{
      const t = String((order && order.payToken) || '');
      if (t.length >= 20 && /^[A-Za-z0-9]+$/.test(t)) u += '&t=' + encodeURIComponent(t);
    }catch(e){}
    return u;
  },
  /* turn the URL snapshot back into an order-shaped object */
  fromPayload(oid, p){
    if (!p && !oid) return null;
    const items = ((p && p.it) || []).map((a, i) => ({ id: 'pl' + i, name: String(a[0] || 'Saree'), price: +a[1] || 0, qty: +a[2] || 1, colour: '' }));
    const t = (p && p.t) || {};
    return {
      id: String((p && p.o) || oid || ''),
      date: (p && p.d) || '',
      payment: (p && p.p) || 'upi',
      customer: { name: (p && p.n) || '' },
      items: items,
      totals: {
        itemsTotal: +t.s || 0, shipping: +t.sh || 0, codFee: +t.f || 0,
        discount: +t.di || 0, online: +t.on || 0, grand: +t.g || 0
      },
      _fromLink: true
    };
  },
  /* what the customer has to pay RIGHT NOW
     🚚 V48 COD = COURIER CHARGE ONLY (zone × qty). The saree amount is cash at
     delivery — the same courier rate the website charges for UPI. */
  amountDue(order){
    const t = (order && order.totals) || {};
    if ((order && order.payment) === 'cod'){
      return Math.max(0, +t.shipping || 0) || Math.max(0, +t.codFee || 0);
    }
    return Math.max(0, +t.grand || 0);
  },
  /* the part paid in cash at delivery (COD only) */
  balanceDue(order){
    try{
      const t = (order && order.totals) || {};
      if ((order && order.payment) !== 'cod') return 0;
      return Math.max(0, (+t.grand || 0) - this.amountDue(order));
    }catch(e){ return 0; }
  },
  /* total the owner will collect */
  grand(order){ try{ return Math.max(0, +(((order || {}).totals || {}).grand) || 0); }catch(e){ return 0; } }
};

/* ═══════════ (legacy) tiered share engine — kept for older order data ═══════════ */
const SHARE_TIERS = [
  { n:1, code:'SHARE100', value:100, min:999,  label:'Shared a saree — ₹100 off' },
  { n:3, code:'SHARE200', value:200, min:1499, label:'Shared 3 sarees — ₹200 off' },
  { n:5, code:'SHARE300', value:300, min:1999, label:'Shared 5 sarees — ₹300 off' }
];
const ShareEarn = {
  KEY: 'sk_share_log',
  get(){ try{ return JSON.parse(localStorage.getItem(this.KEY) || '[]'); }catch(e){ return []; } },
  count(){ return this.get().length; },
  /* record a share (one per product per day, so she can't spam-tap) */
  log(pid){
    try{
      const l = this.get();
      const day = new Date().toDateString();
      const dup = l.some(x => x && x.pid === String(pid||'') && x.day === day);
      if (!dup){ l.push({ pid:String(pid||''), day:day, ts:Date.now() }); localStorage.setItem(this.KEY, JSON.stringify(l.slice(-300))); }
      return this.reward();
    }catch(e){ return null; }
  },
  /* grant the highest tier reached (all lower tiers also unlocked) */
  reward(){
    const n = this.count();
    let granted = null;
    SHARE_TIERS.forEach(t => { if (n >= t.n){ const c = earnCoupon(t.code, t.value, t.label, t.min); if (c) granted = c; } });
    return granted;
  },
  /* what the customer will get at the next tier */
  next(){
    const n = this.count();
    return SHARE_TIERS.find(t => n < t.n) || null;
  },
  best(){ const n = this.count(); let c = null; SHARE_TIERS.forEach(t => { if (n >= t.n) c = t; }); return c; }
};
/* ═══════════ B. WEAR & EARN — photo → ₹100 OFF ═══════════ */
const WearEarn = {
  KEY: 'sk_wear_claim',
  claimed(){ try{ return !!localStorage.getItem(this.KEY); }catch(e){ return false; } },
  coupon(){ try{ const c = localStorage.getItem(this.KEY); return c ? couponFor(c) : null; }catch(e){ return null; } },
  claim(photoDataUrl, phone){
    try{
      let c = couponFor('WEAR100');
      if (!c) c = earnCoupon('WEAR100', 100, 'Wear & Earn — wore our saree & sent a photo', 999);
      if (c){ localStorage.setItem(this.KEY, c.code); }
      try{
        const list = JSON.parse(localStorage.getItem('sk_wear_list') || '[]');
        list.push({ code:'WEAR100', phone:String(phone||''), photo:photoDataUrl || '', date:Date.now(), product:(localStorage.getItem('sk_wear_pid') || '') });
        localStorage.setItem('sk_wear_list', JSON.stringify(list.slice(-40)));
      }catch(e2){}
      return c;
    }catch(e){ return null; }
  }
};
function couponUsedCount(code){
  try{ const m = JSON.parse(localStorage.getItem('sk_coupon_used') || '{}'); return +m[String(code).trim().toUpperCase()] || 0; }catch(e){ return 0; }
}
function couponRemaining(c){
  if (!c) return 0;
  if (c.maxUses == null || !(+c.maxUses)) return Infinity;
  return Math.max(0, (+c.maxUses) - couponUsedCount(c.code));
}
function couponExpired(c){
  if (!c || !c.expiry) return false;
  const e = new Date(c.expiry); if (isNaN(e.getTime())) return false;
  return e < new Date(new Date().toDateString());   /* expired before today */
}
function couponFor(code){
  if (!code) return null;
  const s = String(code).trim().toUpperCase();
  const c = getCoupons().find(x => x && String(x.code).trim().toUpperCase() === s && x.active);
  if (!c) return null;
  if (couponExpired(c)) return null;               /* expired */
  if (couponRemaining(c) === 0) return null;       /* usage limit reached */
  return c;
}
function useCoupon(code){
  const s = String(code || '').trim().toUpperCase();
  if (!s) return;
  try{
    const m = JSON.parse(localStorage.getItem('sk_coupon_used') || '{}');
    m[s] = (+m[s] || 0) + 1;
    localStorage.setItem('sk_coupon_used', JSON.stringify(m));
  }catch(e){}
}
function couponDiscount(code, total){
  const c = couponFor(code); if (!c) return 0;
  if (c.min && total < +c.min) return 0;
  /* 🔒 percent coupons capped at CONFIG.couponCap (5%) — low-profit policy */
  let val = +c.value || 0;
  if (c.type === 'percent') val = Math.min(val, CONFIG.couponCap || 5);
  return c.type === 'percent' ? Math.round(total * val / 100) : val;
}

/* ============================ 9d. RESELLER / SHARE & EARN ============================
   Customers can join as resellers: they get a personal code + share link
   (?ref=CODE). Orders placed through their link record the reseller and a
   margin (₹CONFIG.resellerMargin). Admin sees name/phone/margin/orders and can
   pay the commission via GPay. Resellers are saved locally + Firestore. */
function getResellers(){
  try{ const r = JSON.parse(localStorage.getItem('sk_resellers')); if (Array.isArray(r)) return r; }catch(e){}
  return [];
}
function saveResellers(list){
  try{ localStorage.setItem('sk_resellers', JSON.stringify(list || [])); }catch(e){}
}
/* 🔗 Firestore resellers cache — makes ?ref=CODE work on every visitor device */
let __fsResellers = [];
function setFsResellers(list){
  __fsResellers = Array.isArray(list) ? list : [];
  /* merge into local storage too so orders on THIS device can credit margin */
  try{
    const loc = getResellers();
    let changed = false;
    __fsResellers.forEach(fr => {
      const i = loc.findIndex(x => x.code === fr.code);
      if (i >= 0){
        if ((fr.margin || 0) > (loc[i].margin || 0)){ loc[i].margin = fr.margin; changed = true; }
        if ((fr.orders || 0) > (loc[i].orders || 0)){ loc[i].orders = fr.orders; changed = true; }
        if (fr.views != null && (fr.views || 0) > (loc[i].views || 0)){ loc[i].views = fr.views; changed = true; }
        if (fr.upi){ loc[i].upi = fr.upi; changed = true; }
      } else { loc.push(fr); changed = true; }
    });
    if (changed) saveResellers(loc);
  }catch(e){}
}
function allResellers(){
  const list = getResellers().slice();
  __fsResellers.forEach(fr => {
    if (!fr || !fr.code) return;
    const i = list.findIndex(x => x.code === fr.code);
    if (i >= 0){
      /* 🔧 merge only DEFINED fields — an older cloud record (no views/upi)
         must never erase the local views/upi counts */
      const merged = Object.assign({}, list[i]);
      Object.keys(fr).forEach(k => { if (fr[k] !== undefined && fr[k] !== null) merged[k] = fr[k]; });
      list[i] = merged;
    } else list.push(fr);
  });
  return list;
}
function makeResellerCode(name, phone){
  const n = String(name || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'RS';
  const p = String(phone || '').replace(/\D/g, '').slice(-4);
  return n + p || ('R' + Date.now().toString(36).slice(-4));
}
function addReseller(name, phone){
  const list = getResellers();
  const ph = String(phone || '').replace(/\D/g, '');
  const ex = list.find(r => r.phone === ph);
  if (ex){ try{ localStorage.setItem('sk_my_reseller', ex.code); }catch(e){} return ex; }   /* already registered → still set this device */
  const r = { code: makeResellerCode(name, ph), name: String(name || '').trim(), phone: ph, date: Date.now(), orders: 0, margin: 0, views: 0, upi: '' };
  list.push(r);
  saveResellers(list);
  try{ localStorage.setItem('sk_my_reseller', r.code); }catch(e){}   /* this device is a reseller now */
  try{
    if (FS.enabled()){ FS._getDb().then(db => { if (db) db.collection('resellers').doc(r.code).set(r, { merge: true }).catch(()=>{}); }).catch(()=>{}); }
  }catch(e){}
  return r;
}
/* 🤝 AUTO-RESELLER — whenever a user saves their name + number (profile,
   checkout, fast order), they instantly get their own code, and EVERY share
   link on their device automatically carries ?ref=CODE (so one registered
   user sharing in family groups earns margin on all orders). */
function autoRegisterReseller(name, phone){
  try{
    const ph = String(phone || '').replace(/\D/g, '');
    if (ph.length !== 10 || !/^[6-9]/.test(ph)) return null;
    const mine = myResellerCode();
    if (mine){
      const r = resellerByCode(mine);
      if (r) return r;
    }
    return addReseller(String(name || '').trim() || 'Customer', ph);
  }catch(e){ return null; }
}
/* 💳 reseller sets their own UPI for receiving margin (profile page) */
function setResellerUpi(code, upi){
  try{
    const list = getResellers();
    const r = list.find(x => x.code === code);
    if (!r) return false;
    r.upi = String(upi || '').trim();
    saveResellers(list);
    if (FS.enabled()){ FS._getDb().then(db => { if (db) db.collection('resellers').doc(code).set({ upi: r.upi }, { merge: true }).catch(()=>{}); }).catch(()=>{}); }
    return true;
  }catch(e){ return false; }
}
function resellerByCode(code){
  if (!code) return null;
  const s = String(code).trim().toUpperCase();
  return allResellers().find(r => r && String(r.code).trim().toUpperCase() === s) || null;
}
/* the reseller's OWN code (this visitor registered as a reseller) */
function myResellerCode(){
  try{ const c = localStorage.getItem('sk_my_reseller'); return c || ''; }catch(e){ return ''; }
}
/* product share URL that carries the reseller's ?ref= on ANY page */
function shareUrl(p){
  const base = productUrl(p);
  const mine = myResellerCode();
  if (mine) return base + (base.indexOf('?') === -1 ? '?' : '&') + 'ref=' + encodeURIComponent(mine);
  return base;
}
/* 📁 category-folder URLs (short names) — drawer + footer link these
   SEO landing pages instead of shop.html?cat= */
/* 🩺 V65 — audited every folder on the live host (2026-08-16). Only the folders
   that really exist may be linked; everything else falls back to shop.html?cat=,
   which always works. Before this fix 6 links in the footer/drawer 404'd
   (/soft-silk/ /silk/ /wedding/ /party-wear/ /printed/ + /half-saree/ /kids/
   /mens-dhoti/ /blouse/ /accessories/ /samuthrika/ /combo/).
   LIVE 200: kanchipuram cotton georgette designer office-wear daily-wear fancy
             bridal gayathri-silk  (+ combo.html as a page, not a folder)      */
const CAT_FOLDERS = {
  elampillai:'elampillai-sarees.html',
  kanchipuram:'kanchipuram', cotton:'cotton', georgette:'georgette', designer:'designer',
  office:'office-wear', daily:'daily-wear', fancy:'fancy',
  'bridal-sarees':'bridal', 'gayathri-silk':'gayathri-silk', combo:'combo.html',
};
function catUrl(slug){
  const f = CAT_FOLDERS[slug];
  if (!f) return 'shop.html?cat=' + encodeURIComponent(slug);
  return String(f).indexOf('.html') !== -1 ? f : '/' + f + '/';
}

/* 🔐 safe query-param reader — tolerates MALFORMED share URLs like
   product.html?id=SK75250?ref=SHA9088 (double ?) by converting every extra ?
   into &, and strips stray ? / spaces from values. Never throws, so no page
   can hang or crash from a bad link. */
function safeParams(){
  try{
    let s = String(location.search || '');
    if (s.charAt(0) === '?') s = s.slice(1);
    if (s.indexOf('?') !== -1) s = s.replace(/\?/g, '&');   /* fix broken ?ref= links */
    const p = new URLSearchParams(s);
    const clean = {};
    p.forEach((v, k) => { clean[k] = String(v || '').split('?')[0].trim(); });
    return { get: k => (k in clean ? clean[k] : null) };
  }catch(e){ return { get: () => null }; }
}
/* capture ?ref= from the URL on any page (used by orders placed later) */
/* 👁 SHARE-LINK VIEW COUNTER — counts ONCE per device for each code and keeps
   the count in BOTH the local list and Firestore, so the admin's view count
   actually works (old code only saved to the local list, missing cloud-only
   resellers → stayed 0). */
function bumpResellerView(code){
  try{
    if (!code) return;
    if (localStorage.getItem('sk_ref_viewed_' + code)) return;   /* once per device */
    localStorage.setItem('sk_ref_viewed_' + code, '1');
    let list = getResellers();
    let i = list.findIndex(x => x.code === code);
    if (i < 0){
      /* reseller may exist only in the cloud cache → add a local copy so the count persists;
         even a totally-unknown code gets a record so the view is never lost */
      const cloud = allResellers().find(x => x.code === code);
      list.push({
        code: code,
        name: (cloud && cloud.name) || 'Reseller',
        phone: (cloud && cloud.phone) || '',
        date: (cloud && cloud.date) || Date.now(),
        orders: (cloud && cloud.orders) || 0,
        margin: (cloud && cloud.margin) || 0,
        pendingMargin: (cloud && cloud.pendingMargin) || 0,
        views: 0,
        upi: (cloud && cloud.upi) || '',
      });
      i = list.length - 1;
    }
    if (i >= 0){
      list[i].views = (list[i].views || 0) + 1;
      saveResellers(list);
    }
    /* push the incremented count to Firestore (read current, +1, write) */
    if (FS.enabled()){
      FS._getDb().then(db => {
        if (!db) return;
        db.collection('resellers').doc(code).get().then(doc => {
          const cur = (doc && doc.exists && doc.data && doc.data().views) || 0;
          db.collection('resellers').doc(code).set({ views: (+cur) + 1, updatedAt: Date.now() }, { merge: true }).catch(()=>{});
        }).catch(() => { db.collection('resellers').doc(code).set({ views: 1, updatedAt: Date.now() }, { merge: true }).catch(()=>{}); });
      }).catch(()=>{});
    }
  }catch(e){}
}
/* ═══════════ V37: AD ATTRIBUTION (UTM) ═══════════
   Captures utm_source / utm_medium / utm_campaign / utm_content / utm_term
   plus fbclid (Meta) on the FIRST landing, keeps them for 30 days, and lets
   orders carry "which ad brought this customer".
   Privacy: stored on the device only, no personal data. */
const ATTR_KEY = 'sk_attr';
function captureAttribution(){
  try{
    const p = safeParams();
    const keys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
    const found = {};
    keys.forEach(k => { const v = String(p.get(k) || '').trim(); if (v) found[k] = v.slice(0, 80); });
    const fbclid = String(p.get('fbclid') || '').trim();
    if (fbclid) found.fbclid = fbclid.slice(0, 120);
    if (!Object.keys(found).length) return null;
    /* a NEW campaign on the link always wins (last-touch for that visit) */
    found.ts = Date.now();
    found.landing = (location.pathname.split('/').pop() || 'index.html');
    try{ localStorage.setItem(ATTR_KEY, JSON.stringify(found)); }catch(e){}
    return found;
  }catch(e){ return null; }
}
function getAttribution(){
  try{
    const a = JSON.parse(localStorage.getItem(ATTR_KEY) || 'null');
    if (!a || !a.ts) return null;
    if (Date.now() - a.ts > 30 * 864e5){ try{ localStorage.removeItem(ATTR_KEY); }catch(e){} return null; }
    return a;
  }catch(e){ return null; }
}
/* short human label for the WhatsApp message */
function attributionLabel(){
  const a = getAttribution(); if (!a) return '';
  const parts = [];
  if (a.utm_source) parts.push(a.utm_source);
  if (a.utm_campaign) parts.push(a.utm_campaign);
  if (a.utm_content) parts.push(a.utm_content);
  return parts.join(' / ');
}
/* ✅ V37: capture the ad source on the FIRST page load (after the helpers exist) */
try{ captureAttribution(); }catch(e){}

function readRef(){
  try{
    const ref = safeParams().get('ref');
    if (!ref) return null;
    const code = String(ref).trim().toUpperCase();
    /* 📌 store the ref on THIS device persistently (localStorage) — so even if
       the customer leaves this page and orders later (or another page), the
       order is claimed to the referrer and they earn commission. */
    try{ localStorage.setItem('sk_ref', code); }catch(e){}
    try{ sessionStorage.setItem('sk_ref', code); }catch(e){}
    /* 👁 ALWAYS count the view when a ref code is present — even if the reseller
       record isn't in the local cache yet (Firestore loads after init). The code
       alone is enough; bumpResellerView creates a local record if needed. */
    bumpResellerView(code);
    const r = resellerByCode(code);
    if (r) return r;
    return { code };   /* code may exist in Firestore cloud — orders still carry it */
  }catch(e){}
  return null;
}
/* reseller attached to the CURRENT visitor — read from persistent localStorage
   (set by any shared ?ref= link on this device), fallback to session */
function currentReseller(){
  try{
    let code = '';
    try{ code = localStorage.getItem('sk_ref') || sessionStorage.getItem('sk_ref') || ''; }catch(e){ code = sessionStorage.getItem('sk_ref') || ''; }
    /* 🤝 V82 (owner: "own device-la my referral code work aagala") — a reseller
       never opens her OWN ?ref= link, so her own device carried no sk_ref and
       her test orders credited nobody: "works only on other devices". Her own
       device now attributes to her own code when no friend link is present. */
    if (!code) code = myResellerCode() || myReferralCode() || '';
    if (!code) return null;
    const r = resellerByCode(code);
    return r || { code: String(code).trim().toUpperCase() };
  }catch(e){ return null; }
}
/* after an order is placed: credit the reseller + persist to Firestore */
function recordResellerOrder(order){
  try{
    const r = order && order.reseller;
    if (!r || !r.code) return;
    /* 💰 commission rules: ONLY UPI orders earn margin, and the margin is
       confirmed only when the order is SHIPPED (shown as pending until then). */
    if ((order.payment || '') !== 'upi') return;
    const list = getResellers();
    /* if the code is known only from the cloud cache, add a local copy so the
       margin is credited & visible in the admin panel */
    let i = list.findIndex(x => x.code === r.code);
    if (i < 0){
      const cloud = allResellers().find(x => x.code === r.code);
      if (cloud){
        list.push({ code: cloud.code, name: cloud.name || r.name, phone: cloud.phone || r.phone, date: cloud.date || Date.now(), orders: 0, margin: 0, views: cloud.views || 0, upi: cloud.upi || '' });
        i = list.length - 1;
      } else {
        /* code totally unknown (cloud not synced yet) → still credit a record so
           the admin sees it and the margin is never lost */
        list.push({ code: r.code, name: r.name || 'Reseller', phone: r.phone || '', date: Date.now(), orders: 0, margin: 0, views: 0, upi: '' });
        i = list.length - 1;
      }
    }
    if (i >= 0){
      list[i].orders = (list[i].orders || 0) + 1;
      /* margin stored as PENDING until the order ships (order ref kept) */
      list[i].pendingMargin = (list[i].pendingMargin || 0) + (order.margin || 0);
      list[i].lastOrder = order.date || new Date().toISOString();
      if (!Array.isArray(list[i].refOrders)) list[i].refOrders = [];
      list[i].refOrders.push({ id: order.id, date: order.date, grand: (order.totals && order.totals.grand) || 0, margin: order.margin || 0, status: (order.status || 'placed') });
      list[i].refOrders = list[i].refOrders.slice(-50);
      saveResellers(list);
    }
    if (FS.enabled()){
      FS._getDb().then(db => {
        if (!db) return;
        db.collection('resellers').doc(r.code).set({ code: r.code, name: r.name, phone: r.phone, orders: (list[i] && list[i].orders) || 0, margin: (list[i] && list[i].margin) || 0, updatedAt: Date.now() }, { merge: true }).catch(()=>{});
      }).catch(()=>{});
    }
  }catch(e){}
}
/* 🚚 when an order is SHIPPED, its pending reseller margin becomes CONFIRMED
   (usable / payable). Called from the admin status update. */
function confirmMarginOnShip(orderId){
  try{
    const list = getResellers();
    let changed = false;
    list.forEach(r => {
      const o = (r.refOrders || []).find(x => x.id === orderId);
      /* confirm when the admin marks it shipped (status param also passed);
         the ref-order copy may still say 'placed/pending' — accept any non-cancelled */
      if (o && !o.confirmed && o.status !== 'cancelled'){
        o.confirmed = true; o.confirmedAt = new Date().toISOString();
        o.status = 'shipped';
        /* move from pendingMargin → margin (confirmed) */
        const amt = o.margin || 0;
        r.pendingMargin = Math.max(0, (r.pendingMargin || 0) - amt);
        r.margin = (r.margin || 0) + amt;
        changed = true;
      }
    });
    if (changed){
      saveResellers(list);
      if (FS.enabled()){
        FS._getDb().then(db => { if (db) list.forEach(r => { const rr = { margin: r.margin || 0, pendingMargin: r.pendingMargin || 0, refOrders: r.refOrders || [] }; db.collection('resellers').doc(r.code).set(rr, { merge: true }).catch(()=>{}); }); }).catch(()=>{});
      }
    }
  }catch(e){}
}
/* ❌ order CANCELLED → remove its pending margin + mark the ref order cancelled */
function cancelResellerMargin(orderId){
  try{
    const list = getResellers();
    let changed = false;
    list.forEach(r => {
      const o = (r.refOrders || []).find(x => x.id === orderId);
      if (o && !o.confirmed){
        o.status = 'cancelled';
        r.pendingMargin = Math.max(0, (r.pendingMargin || 0) - (o.margin || 0));
        changed = true;
      }
    });
    if (changed){ saveResellers(list); }
  }catch(e){}
}
/* ✅ admin marks a reseller's commission as PAID → margin resets to 0
   (paid history is kept so you can always see what was paid) */
function markResellerPaid(code){
  const list = getResellers();
  const r = list.find(x => x.code === code);
  if (!r) return false;
  const paid = +(r.margin || 0);
  r.paidTotal = (r.paidTotal || 0) + paid;
  r.lastPaid = new Date().toISOString();
  r.margin = 0;
  saveResellers(list);
  /* 💸 payment log — the reseller can see "commission received" on their profile */
  try{
    const pays = JSON.parse(localStorage.getItem('sk_reseller_payments') || '[]');
    pays.push({ code, amount: paid, date: r.lastPaid });
    localStorage.setItem('sk_reseller_payments', JSON.stringify(pays.slice(-100)));
  }catch(e){}
  if (FS.enabled()){
    FS._getDb().then(db => {
      if (!db) return;
      db.collection('resellers').doc(code).set({ code: code, paidTotal: r.paidTotal, lastPaid: r.lastPaid, margin: 0, updatedAt: Date.now() }, { merge: true }).catch(()=>{});
    }).catch(()=>{});
  }
  return true;
}
/* GPay commission link for a reseller (pay to their phone @upi) */
function resellerUpiId(r){
  /* ✅ UPI for receiving margin — prefers the reseller's own edited UPI
     (profile → 💳 UPI ID), else derives from their phone (91<10digit>@upi). */
  let u = String((r && r.upi) || '').trim();
  if (u){
    u = u.replace(/\s+/g, '');
    if (u.indexOf('@') !== -1) return u;
    if (/^\d{10,12}$/.test(u)){
      let pp = u.replace(/\D/g, '');
      if (pp.length === 12 && pp.indexOf('91') === 0) pp = pp.slice(2);
      if (pp.length === 10 && /^[6-9]/.test(pp)) pp = '91' + pp;
      return pp + '@upi';
    }
    return u + '@upi';
  }
  let p = String((r && r.phone) || '').replace(/\D/g, '');
  if (p.length === 12 && p.indexOf('91') === 0) p = p.slice(2);
  if (p.length === 10 && /^[6-9]/.test(p)) p = '91' + p;
  return p + '@upi';
}
function resellerPayLink(r, amount){
  const pa = resellerUpiId(r);
  const amt = Number(amount || CONFIG.resellerMargin || 0).toFixed(2);
  const note = encodeURIComponent('SK Sarees commission ' + (r.code || '') + ' — thank you!');
  const name = encodeURIComponent(r.name || 'Reseller');
  /* GPay deep link + web fallback (works even without the GPay app) */
  return 'intent://pay?pa=' + pa + '&pn=' + name + '&am=' + amt + '&cu=INR&tn=' + note + '#Intent;scheme=upi;package=com.google.android.apps.nfcpay;S.browser_fallback_url=' + encodeURIComponent('https://pay.google.com/gp/p/u/0/home/payments?amount=' + amt + '&currency=INR') + ';end';
}

/* ============================ 9d. WEB PUSH NOTIFICATIONS ============================
   Push notifications for customers (order status, offers, abandoned cart) and
   an admin panel to send them. Works on HTTPS only (browsers require it).
   · Customers subscribe once → their PushSubscription is saved (device-local +
     Firestore pushsubs collection) so the admin can reach them.
   · Admin "📣 Push" tab lists abandoned carts + sends push reminders using the
     Web Push protocol (VAPID-signed, E2E-encrypted) straight from the browser. */
const VAPID_PUBLIC = 'BIbNKuIOEHTqp7idmQMi7cvHUSQqhipFPP9wiaH0YnUbRiBapYGLppgH883GunMKRw0dY1q6gA9tfNFF7yN7Vds';
const VAPID_PRIVATE_DEFAULT = '1P4YzC3VLgeImxWZXqgKpniZ3mxCVtHYMTTVBuIXk5Q'; /* change in Admin → Push */

function vapidPrivate(){
  try{ return localStorage.getItem('sk_vapid_private') || VAPID_PRIVATE_DEFAULT; }catch(e){ return VAPID_PRIVATE_DEFAULT; }
}
function saveVapidPrivate(k){ try{ localStorage.setItem('sk_vapid_private', k); }catch(e){} }

/* ---- subscribe the current browser (needs HTTPS + permission) ---- */
async function subscribePush(){
  try{
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    const reg = await navigator.serviceWorker.register(repoBase() + 'sw.js');
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(VAPID_PUBLIC) });
    /* save locally + Firestore */
    try{ localStorage.setItem('sk_pushsub', JSON.stringify(sub.toJSON())); }catch(e){}
    try{
      if (FS.enabled()){
        const db = await FS._getDb();
        if (db){
          db.collection('pushsubs').doc(deviceId()).set({ device: deviceId(), sub: sub.toJSON(), phone: (Store.profile||{}).phone || '', updatedAt: Date.now() }, { merge: true }).catch(()=>{});
        }
      }
    }catch(e){}
    return sub;
  }catch(e){ return null; }
}
function urlB64ToUint8(b64){
  const pad = b64.replace(/=+$/, '');
  const raw = atob(pad.replace(/-/g, '+').replace(/_/g, '/'));
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}
/* ---- local (in-app) notification — works even without a push service ---- */
function notifyLocal(title, body, url){
  try{
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    const n = new Notification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'sk-sarees' });
    n.onclick = function(){ try{ window.focus(); if (url) location.href = url; n.close(); }catch(e){} };
  }catch(e){}
}
/* ---- Web Push sender (works from the admin page; pure browser crypto) ----
   Builds the VAPID JWT (ES256), ECDH shared secret, AES-128-GCM payload and
   POSTs it to the subscription endpoint — the Web Push protocol. */
async function webPushSend(subJson, payload){
  const sub = typeof subJson === 'string' ? JSON.parse(subJson) : subJson;
  if (!sub || !sub.endpoint || !sub.keys) throw new Error('No subscription');
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  /* 1) VAPID JWT (ES256) signed with the private key.
     🔥 UTF-8-safe base64url: plain btoa crashes on non-Latin1 text (Tamil/emoji
     and invalid-UTF8 signature bytes → U+FFFD). We always encode bytes. */
  const bytesB64url = bytes => {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  };
  const strB64url = str => bytesB64url(enc.encode(String(str)));
  const header = strB64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const now = Math.floor(Date.now() / 1000);
  const payloadB64 = strB64url(JSON.stringify({ aud: new URL(sub.endpoint).origin, exp: now + 3600, sub: 'mailto:sk7867915699@example.com' }));
  const toSign = header + '.' + payloadB64;

  const privJwk = { crv: 'P-256', kty: 'EC', x: await b64ToJwkPart(VAPID_PUBLIC, 1), y: await b64ToJwkPart(VAPID_PUBLIC, 2), d: await b64ToJwkPart(vapidPrivate(), 3) };
  const privKey = await crypto.subtle.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privKey, enc.encode(toSign));
  const sigB64 = bytesB64url(new Uint8Array(sig));   /* 🔥 signature is raw bytes — never UTF-8 decode + btoa */
  const authorization = 'vapid t=' + toSign + '.' + sigB64 + ', k=' + VAPID_PUBLIC;

  /* 2) ECDH shared secret from the subscription's p256dh */
  const p256dhJwk = { crv: 'P-256', kty: 'EC', x: await b64ToJwkPart(sub.keys.p256dh, 1), y: await b64ToJwkPart(sub.keys.p256dh, 2), ext: true };
  const pubKey = await crypto.subtle.importKey('jwk', p256dhJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ephPair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const ephPubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', ephPair.publicKey)); /* ArrayBuffer → Uint8Array */
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pubKey }, ephPair.privateKey, 256));

  /* 3) HKDF to derive the encryption key + nonce (RFC 8291) */
  const auth = await b64ToRaw(sub.keys.auth);
  const ikm = new Uint8Array(32); ikm.set(new Uint8Array(shared), 0);
  const keyInfo = new Uint8Array([...new TextEncoder().encode('WebPush: info\x00'), ...new Uint8Array(ephPubRaw), ...new Uint8Array(await b64ToRaw(sub.keys.p256dh))]);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hkdf(ikm, auth, new Uint8Array(0), 32);
  const cek = await hkdf(prk, salt, new TextEncoder().encode('Content-Encoding: aes128gcm\x00'), 16);
  const nonce = await hkdf(prk, salt, new TextEncoder().encode('Content-Encoding: nonce\x00'), 12);

  /* 4) AES-128-GCM encrypt the payload */
  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const data = enc.encode(payload);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128, additionalData: keyInfo }, aesKey, data);
  const cipherBytes = new Uint8Array(cipher);

  /* 5) Assemble aes128gcm record: header(86 bytes) + ciphertext+tag */
  const record = new Uint8Array(86 + cipherBytes.length);
  record[0] = 16;                                  /* salt length */
  record.set(salt, 1);
  record.set([0, 0], 17);                          /* rs = 0 */
  record.set([ephPubRaw.length], 19);              /* idlen = public key length (65) */
  record.set(ephPubRaw, 20);                       /* public key (65) */
  record[85] = 0;                                  /* padding len */
  record.set(cipherBytes, 86);

  /* 6) POST to the push service */
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'TTL': '86400', 'Authorization': authorization, 'Content-Encoding': 'aes128gcm' },
    body: record,
  });
  if (!res.ok && res.status !== 201 && res.status !== 202){ throw new Error('Push service error ' + res.status); }
  return true;
}
/* HKDF (RFC 5869) with WebCrypto */
async function hkdf(ikm, salt, info, len){
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8);
  return new Uint8Array(bits);
}
/* helpers to convert URL-safe base64 → JWK parts / raw bytes */
function b64urlToBytes(s){
  const pad = String(s).replace(/=+$/, '');
  const raw = atob(pad.replace(/-/g, '+').replace(/_/g, '/'));
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}
async function b64ToJwkPart(s, part){
  /* part 1 = x, 2 = y, 3 = d (private scalar). Public keys are 65-byte
     uncompressed points (0x04 + x + y) — skip the marker byte. */
  const bytes = b64urlToBytes(s);
  const off = (bytes.length === 65 && bytes[0] === 4) ? 1 : 0;
  const slice = part === 1 ? bytes.subarray(off, off + 32)
              : part === 2 ? bytes.subarray(off + 32, off + 64)
              : bytes.subarray(bytes.length - 32);
  const b64 = btoa(String.fromCharCode.apply(null, slice)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return b64;
}
async function b64ToRaw(s){ return b64urlToBytes(s); }

/* ---- abandoned-cart record (local + Firestore) so admin can push ---- */
/* 📋 LEAD COLLECTION — any visitor who shares a name + number (Fast Order,
   checkout, Notify-Me) is recorded as a lead: local list + Firestore, so the
   admin's 📋 Leads tab and 🔔 new-lead alerts work. */
function recordLead(name, phone, code){
  try{
    const ph = String(phone || '').replace(/\D/g, '');
    if (ph.length < 10) return;
    const lead = { name: String(name || '').trim() || 'Visitor', phone: ph, code: code || '', date: Date.now(), page: (document.body && document.body.dataset.page) || '' };
    try{
      const list = JSON.parse(localStorage.getItem('sk_lead_list') || '[]');
      const i = list.findIndex(x => String(x.phone || '').replace(/\D/g, '') === ph);
      if (i >= 0) list[i] = lead; else list.push(lead);
      localStorage.setItem('sk_lead_list', JSON.stringify(list.slice(-200)));
    }catch(e){}
    if (FS.enabled()){
      FS._getDb().then(db => { if (db) db.collection('leads').doc(ph).set(lead, { merge: true }).catch(()=>{}); }).catch(()=>{});
    }
  }catch(e){}
}
function saveAbandonedRecord(){
  try{
    if (!Store.cart.length) return;
    const items = Store.cart.map(i => { const p = byId(i.id); return { id: i.id, name: p ? p.name : 'Saree', qty: i.qty, price: p ? p.price : 0 }; });
    const rec = { device: deviceId(), items, total: cartTotal(), phone: (Store.profile||{}).phone || (co && co.data ? co.data.phone : '') || '', time: Date.now(), sub: (function(){ try{ return JSON.parse(localStorage.getItem('sk_pushsub') || 'null'); }catch(e){ return null; } })() };
    try{ localStorage.setItem('sk_abandoned', JSON.stringify(rec)); }catch(e){}
    try{
      if (FS.enabled()){
        FS._getDb().then(db => { if (db) db.collection('abandoned').doc(deviceId()).set(rec, { merge: true }).catch(()=>{}); }).catch(()=>{});
      }
    }catch(e){}
  }catch(e){}
}

/* ============================ 9f. VISITOR + ORDER COUNTERS ============================
   · Visitors: bumped once per device on first visit; Firestore increments a
     shared counter (counters/site) so the total grows across all devices.
   · Orders: local orders + cloud orders (best effort, updates live).
   Shown in the hero trust strip and the footer. */
const Stats = {
  visitors: 0,
  orders: 0,
  init(){
    try{ this.visitors = +(localStorage.getItem('sk_visitors') || 0); }catch(e){}
    try{
      if (!localStorage.getItem('sk_visitor_done')){
        localStorage.setItem('sk_visitor_done', '1');
        this.visitors += 1;
        try{ localStorage.setItem('sk_visitors', String(this.visitors)); }catch(e){}
        try{
          if (FS.enabled()){
            FS._getDb().then(db => {
              if (!db) return;
              db.collection('counters').doc('site').set({ visitors: window.firebase.firestore.FieldValue.increment(1), updatedAt: Date.now() }, { merge: true }).catch(() => {});
            }).catch(() => {});
          }
        }catch(e){}
      }
    }catch(e){}
    this.refreshOrders();
    /* 🔒 READ-OPTIMIZED: customer pages show LOCAL counters only — the old code
       read the FULL orders collection + attached a live orders listener on every
       page (huge reads: 143K/day). Admin gets the real totals via its own live
       listeners in app-admin.js; customers never scan Firestore here. */
  },
  refreshOrders(){
    try{ this.orders = Store.orders.length; }catch(e){}
    try{ if (typeof fsOrders !== 'undefined' && fsOrders) this.orders = fsOrders.length; }catch(e){}
  },
  text(){ return '👥 ' + (this.visitors || 0).toLocaleString('en-IN') + '+ visitors · 📦 ' + (this.orders || 0).toLocaleString('en-IN') + '+ orders'; }
};
function renderStatsText(){
  try{
    const v = document.getElementById('statV'); if (v) v.textContent = (Stats.visitors || 0).toLocaleString('en-IN');
    const o = document.getElementById('statO'); if (o) o.textContent = (Stats.orders || 0).toLocaleString('en-IN');
  }catch(e){}
}

/* ============================ 9g. BUNDLE + PRICE-DROP ALERTS ============================ */
/* 🛒 bundle deal: buy N+ sarees → ₹off (auto-applied at checkout) */
function bundleDiscount(){
  try{
    const n = cartCount();
    if (n < (CONFIG.bundleCount || 2)) return 0;
    /* 🧧 V99 (owner): the bundle deal applies ONLY on orders of ₹1,000 and
       above — a two-saree cart worth ₹700 does not get the ₹50 off. */
    let sum = 0;
    /* catalogue price wins (same honesty rule as coCartTotal) — a stale or
       tampered cart line must not unlock the discount */
    (Store.cart || []).forEach(i => {
      const p = byId(i.id);
      const price = p ? (+p.price || 0) : (+i.price || 0);
      sum += price * Math.max(1, +i.qty || 1);
    });
    if (sum >= (CONFIG.bundleMin || 1000)) return CONFIG.bundleOff || 0;
  }catch(e){}
  return 0;
}
/* 💸 wishlist price-drop alerts: remember prices, alert when a price drops */
function trackWishPrices(){
  try{
    const saved = JSON.parse(localStorage.getItem('sk_wish_prices') || '{}');
    const drops = [];
    Store.wish.forEach(id => {
      const p = byId(id); if (!p) return;
      const prev = saved[id];
      if (prev && prev > p.price && prev - p.price >= 20){
        drops.push({ id, name: p.name, from: prev, to: p.price, img: p.img });
      }
      saved[id] = p.price;
    });
    localStorage.setItem('sk_wish_prices', JSON.stringify(saved));
    return drops;
  }catch(e){ return []; }
}
/* 🔔 V69 — back-in-stock: has a saree she asked about actually returned?
   `sk_notify` is written by the product-page "Notify Me" button (phone + lead).
   Each entry is checked against the live catalogue; once we have told her, the
   entry is marked so it never nags again. No invented stock — only what the
   catalogue really says right now. */
function notifyBackInStock(){
  try{
    const list = JSON.parse(localStorage.getItem('sk_notify') || '[]');
    if (!Array.isArray(list) || !list.length) return [];
    const back = [];
    let dirty = false;
    list.forEach(n => {
      if (!n || !n.id || n.doneAt) return;
      const p = byId(n.id);
      if (!p) return;
      const stock = (p.stock == null) ? 1 : +p.stock;
      if (stock > 0){ n.doneAt = Date.now(); dirty = true; back.push({ id: n.id, name: p.name, img: p.img, price: p.price }); }
    });
    if (dirty) localStorage.setItem('sk_notify', JSON.stringify(list.slice(-100)));
    return back;
  }catch(e){ return []; }
}
/* 🔔 V69 — one honest alert modal for BOTH real events. It used to exist for
   price drops alone and was never called; now boot calls it (once a day, on
   customer pages only) and it carries a WhatsApp button so she can act on it
   straight away. Everything in it is computed from live data. */
function showPriceDrops(force){
  try{
    const page = (document.body && document.body.dataset.page) || '';
    if (/^(admin|pay)$/.test(page)) return;
    const today = new Date().toDateString();
    if (!force && localStorage.getItem('sk_alerts_day') === today) return;
    const drops = trackWishPrices();
    const back = notifyBackInStock();
    if (!drops.length && !back.length){ return; }
    localStorage.setItem('sk_alerts_day', today);
    const nm = CONFIG.storeName || 'SK Sarees';
    let list = '';
    drops.forEach(d => {
      list += '<div class="alr-row"><img src="' + esc(cleanImg(d.img)) + '" alt="" loading="lazy" onerror="imgSafe(this)">' +
        '<div class="alr-b"><b>' + esc(d.name) + '</b>' +
        '<small><s>' + money(d.from) + '</s> <em>' + money(d.to) + '</em> 🔥 ' +
        loc('விலை குறைஞ்சிருக்கு!', 'ధర తగ్గింది!', 'ಬೆಲೆ ಇಳಿದಿದೆ!', 'price dropped!', 'വില കുറഞ്ഞു!') + '</small></div>' +
        '<a class="alr-go" href="product.html?id=' + encodeURIComponent(d.id) + '">' + loc('பாருங்க', 'చూడండి', 'ನೋಡಿ', 'View', 'കാണൂ') + '</a></div>';
    });
    back.forEach(b => {
      list += '<div class="alr-row"><img src="' + esc(cleanImg(b.img)) + '" alt="" loading="lazy" onerror="imgSafe(this)">' +
        '<div class="alr-b"><b>' + esc(b.name) + '</b>' +
        '<small>✅ ' + loc('மீண்டும் இருப்பில்! நீங்க கேட்ட சேலை வந்துடுச்சு', 'తిరిగి స్టాక్‌లో! మీరు అడిగిన చీర వచ్చింది', 'ಮತ್ತೆ ಸ್ಟಾಕ್‌ನಲ್ಲಿ! ನೀವು ಕೇಳಿದ ಸೀರೆ ಬಂದಿದೆ', 'back in stock — the saree you asked about', 'വീണ്ടും സ്റ്റോക്കിൽ!') +
        ' · <em>' + money(b.price) + '</em></small></div>' +
        '<a class="alr-go" href="product.html?id=' + encodeURIComponent(b.id) + '">' + loc('பாருங்க', 'చూడండి', 'ನೋಡಿ', 'View', 'കാണൂ') + '</a></div>';
    });
    const waTxt = (drops.length && back.length)
      ? '🔔 Alert from ' + nm + ': ' + drops.length + ' wishlist price drop(s) and ' + back.length + ' saree(s) you asked about are back in stock!'
      : (drops.length
        ? '💸 Price drop alert from ' + nm + ': ' + drops.map(x => x.name + ' is now ' + money(x.to) + ' (was ' + money(x.from) + ')').join('; ') + ' — I want to order.'
        : '🔔 ' + back.map(x => x.name).join('; ') + ' — you said this is back in stock. I want to order it.');
    openModal('<div class="alr">' +
      '<b class="alr-h">' + (back.length ? '🔔 ' : '💸 ') +
        (back.length && drops.length ? loc('உங்களுக்கு ஒரு நல்ல செய்தி!', 'మీ కోసం శుభవార్త!', 'ನಿಮಗೊಂದು ಸಂತಸದ ಸುದ್ದಿ!', 'Good news for you!', 'നിങ്ങൾക്ക് ഒരു സന്തോഷവാർത്ത!')
          : (back.length ? loc('நீங்க கேட்ட சேலை வந்துடுச்சு!', 'మీరు అడిగిన చీర వచ్చింది!', 'ನೀವು ಕೇಳಿದ ಸೀರೆ ಬಂದಿದೆ!', 'The saree you asked about is back!', 'നിങ്ങൾ ചോദിച്ച സാരി തിരികെ വന്നു!')
          : loc('விலை குறைஞ்சிருக்கு!', 'ధర తగ్గింది!', 'ಬೆಲೆ ಇಳಿದಿದೆ!', 'Price drop alert!', 'വില ഇടിഞ്ഞു!'))) + '</b>' +
      '<div class="alr-list">' + list + '</div>' +
      '<a class="btn btn-maroon alr-cta" href="' + esc(waLink(waTxt)) + '" target="_blank" rel="noopener" onclick="try{track(\'alert_wa_click\')}catch(e){}">💬 ' +
        loc('WhatsApp-ல ஆர்டர் பண்ணுங்க', 'WhatsApp లో ఆర్డర్ చేయండి', 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ', 'Order it on WhatsApp', 'WhatsApp-ൽ ഓർഡർ ചെയ്യൂ') + '</a>' +
      '<button type="button" class="alr-close" data-close>' + loc('பிறகு பார்க்கிறேன்', 'తర్వాత చూస్తాను', 'ನಂತರ ನೋಡ್ತೀನಿ', 'Maybe later', 'പിന്നീട് നോക്കാം') + '</button>' +
      '</div>');
    try{ track('alerts_shown', { drops: drops.length, back: back.length }); }catch(e){}
  }catch(e){}
}

/* ============================ 9h. SKIN-TONE → SAREE COLOR (South India favorite) ============================
   Brides & family pick saree colours by skin tone. This gives instant
   recommendations per product colour. */
const SKIN_TONES = {
  fair:   { label:'Fair (சிவப்பு நிறம்)',    colors:['red','pink','purple','blue','green','gold'] },
  medium: { label:'Medium',         colors:['gold','green','maroon','teal','purple','pink'] },
  dusky:  { label:'Dusky (கருப்பு நிறம்)',    colors:['gold','orange','red','yellow','green','champagne'] },
};
function skinToneOf(colorFam){
  /* map a saree colour family to the best skin tones for it */
  const c = String(colorFam || '').toLowerCase();
  if (['gold','orange','yellow','champagne','red','green'].indexOf(c) !== -1) return 'dusky';
  if (['purple','blue','pink','maroon','teal'].indexOf(c) !== -1) return 'fair';
  if (['white','brown'].indexOf(c) !== -1) return 'medium';
  return 'medium';
}
/* ============================ 🔑 AUTH — REAL FIRESTORE LOGIN ============================
   mobile = username • pincode = password (SHA-256 hashed, never plain text)
   Account doc lives in Firestore so it works on EVERY device:
     • primary : users/acct_{phone}    (rules already allow users — cart sync uses it)
     • mirror  : accounts/{phone}      (best-effort second copy)
     • local   : sk_acct_{phone} cache (login still works offline / rules blocked)
   Account is created silently on first order / profile save, and new users
   can SIGN UP directly from the login modal (name + mobile + pincode). */
async function authHash(phone, pin){
  try{
    const enc = new TextEncoder();
    const buf = await crypto.subtle.digest('SHA-256', enc.encode(String(phone) + ':sk:' + String(pin)));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }catch(e){ return String(pin); }
}
/* 💾 local account cache — login works even if Firestore reads are blocked */
function authLocalGet(phone){
  try{ const a = JSON.parse(localStorage.getItem('sk_acct_' + phone)); return (a && a.ph === phone) ? a : null; }catch(e){ return null; }
}
function authLocalSet(phone, data){
  try{ localStorage.setItem('sk_acct_' + phone, JSON.stringify(data)); }catch(e){}
}
const Auth = {
  current(){
    try{ const a = LS.get('sk_auth', null); return (a && a.phone) ? a : null; }catch(e){ return null; }
  },
  /* 📖 read the account — users mirror first (rules allow it), then accounts */
  async _read(db, phone){
    let doc = null;
    try{ doc = await db.collection('users').doc('acct_' + phone).get(); }catch(e1){}
    if (!doc || !doc.exists){
      try{ doc = await db.collection('accounts').doc(phone).get(); }catch(e2){}
    }
    return (doc && doc.exists) ? (doc.data() || {}) : null;
  },
  /* 📝 write the account — users mirror first, accounts second (both merge) */
  async _write(db, phone, data){
    let ok = false;
    try{ await db.collection('users').doc('acct_' + phone).set(data, { merge: true }); ok = true; }catch(e1){}
    try{ await db.collection('accounts').doc(phone).set(data, { merge: true }); ok = true; }catch(e2){}
    return ok;
  },
  /* 🔧 create or refresh the account after order / profile save (silent) */
  async autoCreate(phone, pin){
    try{
      phone = String(phone || '').replace(/\D/g, '');
      pin = String(pin || '').trim();
      if (phone.length !== 10 || !/^[6-9]/.test(phone) || pin.length < 5) return false;   /* pincode = 6 digits */
      const hash = await authHash(phone, pin);
      /* 💾 ALWAYS save the local cache first — login works on this device
         even if Firestore rules block reads or she is offline */
      authLocalSet(phone, { ph: phone, hash: hash, name: ((Store.profile || {}).name) || '', savedAt: Date.now() });
      LS.set('sk_auth', { phone });
      if (!FS.enabled()) return true;                       /* local-only account for now */
      const db = await FS._getDb(); if (!db) return true;   /* local account saved anyway */
      const prev = await Auth._read(db, phone);
      if (prev && prev.hash && prev.hash !== hash){
        /* a different pin is already set in the cloud → keep the CLOUD pin
           (and fix our local cache) so login stays consistent everywhere */
        authLocalSet(phone, { ph: phone, hash: prev.hash, name: prev.name || ((Store.profile || {}).name) || '', savedAt: Date.now() });
        return prev;
      }
      const data = {
        ph: phone,
        hash,
        profile: Store.profile || {},
        cart: (Store.cart || []).map(i => ({ id: i.id, qty: i.qty || 1, colour: i.colour || '' })),
        wish: Store.wish || [],
        orders: (Store.orders || []).slice(0, 60),
        points: (typeof pointsBalance === 'function') ? pointsBalance() : 0,
        updatedAt: Date.now(),
      };
      /* merge: never erase remote orders/points */
      if (prev){
        const key = i => i.id + '::' + (i.colour || '');
        const mc = {}; ((prev.cart || []).forEach(i => { if (i && i.id) mc[key(i)] = { id: i.id, qty: i.qty || 1, colour: i.colour || '' }; }));
        (data.cart || []).forEach(i => { if (!mc[key(i)]) mc[key(i)] = i; else mc[key(i)].qty = Math.max(mc[key(i)].qty, i.qty); });
        data.cart = Object.values(mc).slice(-30);
        const w = {}; (prev.wish || []).concat(data.wish || []).forEach(id => { if (id) w[id] = 1; });
        data.wish = Object.keys(w);
        const om = {}; (prev.orders || []).concat(data.orders || []).forEach(o => { if (o && o.id) om[o.id] = o; });
        data.orders = Object.values(om).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)).slice(0, 60);
        data.points = Math.max(+prev.points || 0, data.points);
        if (prev.profile && prev.profile.phone && !String((Store.profile || {}).phone || '').trim()) data.profile = prev.profile;
      }
      await Auth._write(db, phone, data);
      return true;
    }catch(e){ return false; }
  },
  /* 🆕 SIGN UP — name + mobile + pincode → real Firestore account (2 minutes) */
  async signup(name, phone, pin){
    try{
      name = String(name || '').trim();
      phone = String(phone || '').replace(/\D/g, '');
      pin = String(pin || '').trim();
      if (!name) return { ok: false, msg: 'Enter your name' };
      if (phone.length !== 10 || !/^[6-9]/.test(phone)) return { ok: false, msg: 'Enter a valid 10-digit mobile number' };
      if (pin.length < 5) return { ok: false, msg: 'Enter your area pincode (6 digits)' };
      const hash = await authHash(phone, pin);
      /* remember her name + number on this device (prefills checkout too) */
      try{
        const pr = Store.profile || {};
        Store.profile = Object.assign({}, pr, { name: pr.name || name, phone: pr.phone || phone });
        Store.saveProfile();
      }catch(e0){}
      authLocalSet(phone, { ph: phone, hash: hash, name: name, savedAt: Date.now() });
      LS.set('sk_auth', { phone });
      let cloud = false;
      if (FS.enabled()){
        try{
          const db = await FS._getDb();
          if (db){
            const prev = await Auth._read(db, phone);
            if (prev && prev.hash && prev.hash !== hash) return { ok: false, msg: 'This number already has an account — please Login instead' };
            const data = {
              ph: phone, hash, profile: Store.profile || {},
              cart: (Store.cart || []).map(i => ({ id: i.id, qty: i.qty || 1, colour: i.colour || '' })),
              wish: Store.wish || [],
              orders: (Store.orders || []).slice(0, 60),
              points: (typeof pointsBalance === 'function') ? pointsBalance() : 0,
              createdAt: Date.now(), updatedAt: Date.now(),
            };
            await Auth._write(db, phone, data);
            cloud = true;
          }
        }catch(e1){}
      }
      try{ if (typeof autoRegisterReseller === 'function') autoRegisterReseller(name, phone); }catch(e2){}   /* 🤝 instant Share & Earn code too */
      return { ok: true, cloud: cloud, name: name };
    }catch(e){ return { ok: false, msg: 'Sign up failed — try again' }; }
  },
  /* 🔓 login: verify mobile + pincode → pull & merge HER data onto this device */
  async login(phone, pin){
    try{
      phone = String(phone || '').replace(/\D/g, '');
      pin = String(pin || '').trim();
      if (phone.length !== 10 || !/^[6-9]/.test(phone)) return { ok: false, msg: 'Enter a valid 10-digit mobile number' };
      if (!pin) return { ok: false, msg: 'Enter your pincode (password)' };
      const hash = await authHash(phone, pin);
      /* 1️⃣ Firestore — the REAL cloud account (users mirror first, then accounts) */
      let acc = null; let fromCloud = false;
      if (FS.enabled()){
        try{
          const db = await FS._getDb();
          if (db){ acc = await Auth._read(db, phone); fromCloud = !!acc; }
        }catch(e1){}
      }
      /* 2️⃣ local cache — login still works offline or if rules block reads */
      if (!acc){
        const lc = authLocalGet(phone);
        if (lc) acc = { ph: phone, hash: lc.hash, profile: { name: lc.name || '', phone: phone } };
      }
      /* 3️⃣ no account anywhere — if THIS device's saved profile matches the
            number and has a pincode, create the account from it right now */
      if (!acc){
        const pr = Store.profile || {};
        if (String(pr.phone || '').replace(/\D/g, '') === phone && String(pr.pincode || '').trim()){
          const made = await Auth.autoCreate(phone, pr.pincode);
          if (made === true) return { ok: true, name: pr.name || '', created: true };
        }
        return { ok: false, needSignup: true, msg: 'No account for this number yet — create one now (2 minutes)' };
      }
      /* ✅ verify password: SHA-256 hash, or a legacy plain-pin record */
      if (!acc.hash || (acc.hash !== hash && acc.hash !== String(pin))){
        return { ok: false, msg: 'Wrong pincode — password is your area pincode' };
      }
      /* 🔁 MERGE cloud data into this device */
      if (fromCloud){
        if (acc.profile && acc.profile.phone) Store.profile = Object.assign({}, Store.profile || {}, acc.profile);
        const key = i => i.id + '::' + (i.colour || '');
        const mc = {}; (Store.cart || []).forEach(i => { if (i && i.id) mc[key(i)] = { id: i.id, qty: i.qty || 1, colour: i.colour || '' }; });
        ((acc.cart || []).forEach(i => { if (i && i.id){ if (!mc[key(i)]) mc[key(i)] = { id: i.id, qty: i.qty || 1, colour: i.colour || '' }; else mc[key(i)].qty = Math.max(mc[key(i)].qty, i.qty || 1); } }));
        Store.cart = Object.values(mc).slice(-30);
        const w = {}; (Store.wish || []).concat(acc.wish || []).forEach(id => { if (id) w[id] = 1; });
        Store.wish = Object.keys(w).slice(-120);
        const om = {}; (Store.orders || []).concat(acc.orders || []).forEach(o => { if (o && o.id) om[o.id] = o; });
        Store.orders = Object.values(om).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
        try{ localStorage.setItem('sk_points', String(Math.max(pointsBalance(), +acc.points || 0))); }catch(e2){}
      }
      Store.saveCart(); Store.saveWish(); Store.saveOrders(); Store.saveProfile();
      LS.set('sk_auth', { phone });
      /* keep the local cache fresh with the pin that just worked */
      authLocalSet(phone, { ph: phone, hash: hash, name: ((Store.profile || {}).name) || '', savedAt: Date.now() });
      return { ok: true, name: (Store.profile || {}).name || '' };
    }catch(e){ return { ok: false, msg: 'Login failed — try again' }; }
  },
  /* 📤 push this device's latest data to the account (keeps devices in sync) */
  async push(){
    try{
      const a = this.current();
      if (!a || !FS.enabled()) return false;
      const db = await FS._getDb(); if (!db) return false;
      const prev = (await Auth._read(db, a.phone)) || {};
      const key = i => i.id + '::' + (i.colour || '');
      const mc = {}; ((prev.cart || []).forEach(i => { if (i && i.id) mc[key(i)] = { id: i.id, qty: i.qty || 1, colour: i.colour || '' }; }));
      (Store.cart || []).forEach(i => { if (i && i.id){ if (!mc[key(i)]) mc[key(i)] = { id: i.id, qty: i.qty || 1, colour: i.colour || '' }; else mc[key(i)].qty = Math.max(mc[key(i)].qty, i.qty); } });
      const w = {}; (prev.wish || []).concat(Store.wish || []).forEach(id => { if (id) w[id] = 1; });
      const om = {}; (prev.orders || []).concat(Store.orders || []).forEach(o => { if (o && o.id) om[o.id] = o; });
      await Auth._write(db, a.phone, {
        profile: Store.profile || {},
        cart: Object.values(mc).slice(-30),
        wish: Object.keys(w).slice(-120),
        orders: Object.values(om).sort((x, y) => new Date(y.date || 0) - new Date(x.date || 0)).slice(0, 60),
        points: Math.max(+prev.points || 0, (typeof pointsBalance === 'function') ? pointsBalance() : 0),
        updatedAt: Date.now(),
      });
      return true;
    }catch(e){ return false; }
  },
  /* 🔁 quiet sync on visit (only if previously logged in on this device) */
  async quietSync(){
    try{
      const a = this.current();
      if (!a) return;
      const db = FS.enabled() ? await FS._getDb() : null;
      if (!db) return;
      const acc = await Auth._read(db, a.phone);
      if (!acc) return;
      const om = {}; (Store.orders || []).concat(acc.orders || []).forEach(o => { if (o && o.id) om[o.id] = o; });
      const before = Store.orders.length;
      Store.orders = Object.values(om).sort((x, y) => new Date(y.date || 0) - new Date(x.date || 0));
      if (Store.orders.length !== before){ Store.saveOrders(); }
    }catch(e){}
  },
  logout(){
    try{ LS.set('sk_auth', null); }catch(e){}
    try{ localStorage.removeItem('sk_auth'); }catch(e){}
  },
};

/* ============================ 10. TOAST / MODAL ============================ */
let toastT;
function toast(msg){
  const t = document.getElementById('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800);
}
function copyText(txt){
  const done = () => toast('✅ Copied');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(()=>{});
  else { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); done(); }catch(e){} ta.remove(); }
}
function openModal(html){
  const root = document.getElementById('modalRoot'); if (!root) return;
  root.innerHTML = `<div class="modal show"><div class="m-back" data-close></div><div class="m-card">${html}<button class="m-close" data-close aria-label="Close">✕</button></div></div>`;
  document.body.style.overflow = 'hidden';
}
function closeModal(){
  const m = document.querySelector('#modalRoot .modal'); if (!m) return;
  m.classList.remove('show'); setTimeout(() => { m.remove(); document.body.style.overflow = ''; }, 300);
}

/* ============================ 11. LANGS (en + ta + core hi/kn/te) ============================ */
const LANGS = {
  en: { home:'Home', shop:'Shop', cart:'Your Cart', checkout:'Checkout', myOrders:'My Orders', profile:'Profile', shopAll:'Shop All Sarees', addToCart:'Add to Cart', buyNow:'Buy Now', orderOnWA:'Order on WhatsApp', viewAll:'View all →', bestSellers:'Best Sellers', newArrivals:'New Arrivals', todaysDeals:"Today's Deals", flashSale:'Flash Sale', shopByCategory:'Shop by Category', trending:'Trending Collection', joinGroup:'Join Our WhatsApp Group', language:'Language', contactUs:'Contact Us', quickLinks:'Quick Links', aboutUs:'About Us', orderDetails:'Order Details', continueShopping:'Continue Shopping', payOnline:'Pay Online (UPI)', freeShip:'Free Shipping', placeOrder:'Place Order', confirmWA:'Confirm on WhatsApp', all:'All', search:'Search sarees, fabric, colour…', sort:'Sort', filter:'Filter', price:'Max Price', loadMore:'Loading more sarees…', noResults:'No sarees found', inStock:'In stock', outStock:'Out of stock', shopSarees:'Shop Sarees', reels:'Saree Reels', offers:'Offers', trackOrder:'Track Order', contact:'Contact', blousePiece:'Blouse piece included', inStockOnly:'In stock only' },
  ta: {
    home:'முகப்பு', shop:'கடை', cart:'உங்கள் வண்டி', checkout:'செலுத்துதல்', myOrders:'எனது ஆர்டர்கள்', profile:'சுயவிவரம்',
    shopAll:'அனைத்து சேலைகள்', addToCart:'வண்டியில் சேர்', buyNow:'இப்போது வாங்க', orderOnWA:'வாட்ஸ்அப்பில் ஆர்டர்',
    viewAll:'அனைத்தும் →', bestSellers:'சிறந்த விற்பனை', newArrivals:'புதிய வரவுகள்', todaysDeals:'இன்றைய சலுகைகள்',
    flashSale:'ஃபிளாஷ் சேல்', shopByCategory:'வகைப்படி வாங்குங்கள்', trending:'டிரெண்டிங் தொகுப்பு',
    joinGroup:'வாட்ஸ்அப் குழுவில் சேர', language:'மொழி', contactUs:'தொடர்பு', quickLinks:'விரைவு இணைப்புகள்',
    aboutUs:'எங்களை பற்றி', orderDetails:'ஆர்டர் விவரம்', continueShopping:'தொடர்ந்து வாங்குங்கள்',
    payOnline:'ஆன்லைனில் செலுத்துங்கள் (UPI)', freeShip:'இலவச டெலிவரி', placeOrder:'ஆர்டர் செய்யுங்கள்',
    confirmWA:'வாட்ஸ்அப்பில் உறுதி செய்', all:'அனைத்தும்', search:'சேலைகள், துணி, நிறம் தேடுங்கள்…', sort:'வரிசை',
    filter:'வடிகட்டு', price:'அதிகபட்ச விலை', loadMore:'மேலும் சேலைகள்…', noResults:'சேலைகள் இல்லை',
    inStock:'கையிருப்பில் உள்ளது', outStock:'கையிருப்பில் இல்லை',
    shopSarees:'சேலைகள் வாங்கு', reels:'சேலை ரீல்ஸ்', offers:'ஆஃபர்கள்', trackOrder:'ஆர்டர் நிலை', contact:'தொடர்பு', blousePiece:'பிளவுஸ் பீஸ் உண்டு', inStockOnly:'ஸ்டாக்கில் உள்ளவை மட்டும்',
    /* extra UI (hero, sections, buttons) */
    heroTitle1:'அழகான சேலைகள்', heroTitle2:'உங்க வீட்டு வாசல் வரை டெலிவரி!',
    heroSub:'கஞ்சிபுரம் பட்டு, காட்டன், ஜார்ஜெட் & திருமண சேலைகள். 2 நிமிடத்துல ஆர்டர் — UPI payment, FREE courier.',
    shopBest:'சிறந்த விற்பனை சேலைகள்', newIn:'புதிய வரவுகள்', deals:'இன்றைய சலுகைகள்',
    categories:'வகைப்படி வாங்குங்கள்', whyUs:'ஏன் SK Sarees?', reviews:'வாடிக்கையாளர் கருத்துகள்',
    faq:'அடிக்கடி கேட்கப்படும் கேள்விகள்', videoCat:'வீடியோ கேட்டலாக்', festival:'பண்டிகை காலண்டர்',
    shareEarn:'பகிர்ந்து சம்பாதியுங்கள்', resellerTag:'ரீசெல்லர் திட்டம் — ஒவ்வொரு விற்பனைக்கும் ₹' ,
    googleRev:'Google மதிப்புரைகள்', whatsappGroup:'வாட்ஸ்அப் குழுவில் சேர',
    searchHero:'சேலை பெயர், SKU அல்லது நிறம் தேடுங்கள்…', search:'தேடு',
    freeShipAbove:'எல்லா ஆர்டருக்கும் இலவச டெலிவரி', cod:'காஷ் ஆன் டெலிவரி',
  },
  te: {
    home:'హోమ్', shop:'షాప్', cart:'మీ కార్ట్', checkout:'చెక్అవుట్', myOrders:'నా ఆర్డర్లు', profile:'ప్రొఫైల్',
    shopAll:'అన్ని చీరలు', addToCart:'కార్ట్‌లో చేర్చండి', buyNow:'ఇప్పుడు కొనండి', orderOnWA:'వాట్సాప్‌లో ఆర్డర్',
    viewAll:'అన్నీ →', bestSellers:'బెస్ట్ సెల్లర్స్', newArrivals:'కొత్త వస్తువులు', todaysDeals:'నేటి ఆఫర్లు',
    categories:'వర్గాల ప్రకారం కొనండి', aboutUs:'మా గురించి', quickLinks:'త్వరిత లింకులు',
    contactUs:'సంప్రదించండి', freeShip:'ఫ్రీ డెలివరీ', placeOrder:'ఆర్డర్ చేయండి',
    search:'చీరలు, ఫాబ్రిక్, రంగు వెతకండి…', all:'అన్నీ', inStock:'స్టాక్‌లో ఉంది', outStock:'స్టాక్ లేదు',
    shopSarees:'చీరలు షాప్', reels:'సారీ రీల్స్', offers:'ఆఫర్లు', trackOrder:'ఆర్డర్ ట్రాక్', contact:'సంప్రదింపు', blousePiece:'బ్లౌజ్ పీస్తో', inStockOnly:'స్టాక్‌లో ఉన్నవి మాత్రమే',
  },
  kn: {
    home:'ಮುಖಪುಟ', shop:'ಅಂಗಡಿ', cart:'ನಿಮ್ಮ ಕಾರ್ಟ್', checkout:'ಚೆಕ್ಔಟ್', myOrders:'ನನ್ನ ಆರ್ಡರ್ಗಳು', profile:'ಪ್ರೊಫೈಲ್',
    shopAll:'ಎಲ್ಲಾ ಸೀರೆಗಳು', addToCart:'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ', buyNow:'ಈಗ ಖರೀದಿಸಿ', orderOnWA:'ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಆರ್ಡರ್',
    viewAll:'ಎಲ್ಲಾ →', bestSellers:'ಅತ್ಯುತ್ತಮ ಮಾರಾಟ', newArrivals:'ಹೊಸ ಆಗಮನ', todaysDeals:'ಇಂದಿನ ಆಫರ್ಗಳು',
    categories:'ವರ್ಗಗಳ ಮೂಲಕ ಖರೀದಿಸಿ', aboutUs:'ನಮ್ಮ ಬಗ್ಗೆ', quickLinks:'ತ್ವರಿತ ಲಿಂಕ್ಗಳು',
    contactUs:'ಸಂಪರ್ಕಿಸಿ', freeShip:'ಉಚಿತ ಡೆಲಿವರಿ', placeOrder:'ಆರ್ಡರ್ ಮಾಡಿ',
    search:'ಸೀರೆಗಳು, ಫ್ಯಾಬ್ರಿಕ್, ಬಣ್ಣ ಹುಡುಕಿ…', all:'ಎಲ್ಲಾ', inStock:'ಸ್ಟಾಕ್‌ನಲ್ಲಿದೆ', outStock:'ಸ್ಟಾಕ್ ಇಲ್ಲ',
    shopSarees:'ಸೀರೆ ಖರೀದಿ', reels:'ಸಾರಿ ರೀಲ್ಸ್', offers:'ಆಫರ್‌ಗಳು', trackOrder:'ಆರ್ಡರ್ ಟ್ರ್ಯಾಕ್', contact:'ಸಂಪರ್ಕ', blousePiece:'ಬ್ಲೌಸ್ ಪೀಸ್ ಸಹಿತ', inStockOnly:'ಸ್ಟಾಕ್‌ನಲ್ಲಿರುವವು ಮಾತ್ರ',
  },
  ml: {
    home:'ഹോം', shop:'ഷോപ്പ്', cart:'നിങ്ങളുടെ കാർട്ട്', checkout:'ചെക്ക്ഔട്ട്', myOrders:'എന്റെ ഓർഡറുകൾ', profile:'പ്രൊഫൈൽ',
    shopAll:'എല്ലാ സാരികളും', addToCart:'കാർട്ടിൽ ചേർക്കുക', buyNow:'ഇപ്പോൾ വാങ്ങുക', orderOnWA:'വാട്ട്‌സ്ആപ്പിൽ ഓർഡർ',
    viewAll:'എല്ലാം →', bestSellers:'ബെസ്റ്റ് സെല്ലർമാർ', newArrivals:'പുതിയ വരവുകൾ', todaysDeals:'ഇന്നത്തെ ഓഫറുകൾ',
    categories:'വിഭാഗം അനുസരിച്ച് വാങ്ങുക', aboutUs:'ഞങ്ങളെക്കുറിച്ച്', quickLinks:'ദ്രുത ലിങ്കുകൾ',
    contactUs:'ബന്ധപ്പെടുക', freeShip:'ഫ്രീ ഡെലിവറി', placeOrder:'ഓർഡർ ചെയ്യുക', language:'ഭാഷ',
    search:'സാരികൾ, തുണി, നിറം തിരയുക…', all:'എല്ലാം', inStock:'സ്റ്റോക്കിലുണ്ട്', outStock:'സ്റ്റോക്ക് ഇല്ല',
    shopSarees:'സാരികൾ വാങ്ങുക', reels:'സാരി റീൽസ്', offers:'ഓഫറുകൾ', trackOrder:'ഓർഡർ ട്രാക്ക്', contact:'ബന്ധപ്പെടുക', blousePiece:'ബ്ലൗസ് പീസ് സഹിതം', inStockOnly:'സ്റ്റോക്കിലുള്ളവ മാത്രം',
    shopByCategory:'വിഭാഗം അനുസരിച്ച്',
  },
};
/* 🌐 LANGUAGE: English first — the site opens in English; the language changes
   ONLY when she picks one herself (Profile → Language). Her saved choice is
   always respected. */
/* 🔗 campaign links can force a language: ?lang=ta/te/kn/ml/en */
try{
  const __lp = new URLSearchParams(location.search).get('lang');
  if (__lp && ['en','ta','te','kn','ml'].indexOf(String(__lp).toLowerCase()) !== -1) LS.set('sk_lang', String(__lp).toLowerCase());
}catch(e){}
let lang = LS.get('sk_lang', '') || 'en';
if (!LANGS[lang]) lang = 'en';
/* 🙏 greeting word in the visitor's own language (ta/te/kn/en) */
function greetWord(){
  if (lang === 'ta') return 'வணக்கம்';
  if (lang === 'te') return 'నమస్కారం';
  if (lang === 'kn') return 'ನಮಸ್ಕಾರ';
  if (lang === 'ml') return 'നമസ്കാരം';
  return 'Vanakkam';
}
const t = k => (LANGS[lang] && LANGS[lang][k]) || LANGS.en[k] || k;
function setLang(l){ lang = LANGS[l] ? l : 'en'; LS.set('sk_lang', lang); location.reload(); }
/* ============================ 12. FIRESTORE (ORDERS + REVIEWS only) ============================
   Clean & simple: optional cloud sync for orders & reviews.
   - Never blocks the site — everything works locally first.
   - No probe, no reserved IDs, no scary status: badge shows 🟢 only when connected.
   - Config: project sksareesapp (change FIREBASE_CONFIG if you use another project). */
const FIREBASE_CONFIG = {
  apiKey      : 'AIzaSyC351uS2-LkxIeDNCqhScnlGzHjoJ9KkOY',
  authDomain  : 'sksareesapp.firebaseapp.com',
  projectId   : 'sksareesapp',
  storageBucket: 'sksareesapp.firebasestorage.app',
  messagingSenderId: '774983284365',
  appId       : '1:774983284365:web:e03c9b2337d041986fd4c4',
  measurementId: 'G-QGHYX73WG6',
};

function _loadScript(src){
  return new Promise((res, rej) => {
    const el = document.createElement('script');
    el.src = src; el.async = true;
    el.onload = () => res();
    el.onerror = () => rej(new Error('load failed'));
    document.head.appendChild(el);
    setTimeout(() => rej(new Error('timeout')), 15000);
  });
}

const FS = {
  status: 'off',          /* off | connecting | on | error */
  lastError: '',
  onStatus: null,
  _setStatus(st, err){
    this.status = st; this.lastError = err || '';
    try{ if (this.onStatus) this.onStatus(st, err || ''); }catch(e){}
  },
  enabled(){
    /* window.__FS_OFF = true disables cloud sync entirely (tests / debug) */
    try{ if (window.__FS_OFF) return false; }catch(e){}
    return !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
  },
  _db: null,
  _loading: null,
  _getDb(){
    if (this._db) return Promise.resolve(this._db);
    if (this._loading) return this._loading;
    this._setStatus('connecting');
    this._loading = (async () => {
      const bases = ['https://www.gstatic.com/firebasejs/10.12.2/','https://unpkg.com/firebase@10.12.2/','https://cdn.jsdelivr.net/npm/firebase@10.12.2/'];
      for (const base of bases){
        try{
          if (!(window.firebase && window.firebase.app)) await _loadScript(base + 'firebase-app-compat.js');
          if (!(window.firebase && window.firebase.firestore)) await _loadScript(base + 'firebase-firestore-compat.js');
          break;
        }catch(e){}
      }
      if (!(window.firebase && window.firebase.firestore)) throw new Error('sdk unavailable (offline / blocked)');
      if (!window.firebase.apps.length) window.firebase.initializeApp(FIREBASE_CONFIG);
      this._db = window.firebase.firestore();
      this._setStatus('on');
      return this._db;
    })().catch(e => {
      this._loading = null;
      this._setStatus('error', String((e && e.message) || e).slice(0, 150));
      return null;
    });
    return this._loading;
  },
  /* ---------- ORDERS ---------- */
  async saveOrder(order){
    const db = await this._getDb(); if (!db) return false;
    try{
      await db.collection('orders').doc(order.id).set(Object.assign({}, order, { createdAt: window.firebase.firestore.FieldValue.serverTimestamp() }), { merge: true });
      this._setStatus('on');
      return true;
    }catch(e){ this._setStatus('error', String(e.message || e).slice(0, 150)); return false; }
  },
  async updateStatus(id, status, extra){
    const db = await this._getDb(); if (!db) return false;
    try{
      await db.collection('orders').doc(String(id)).set(Object.assign({ status, updatedAt: window.firebase.firestore.FieldValue.serverTimestamp() }, extra || {}), { merge: true });
      return true;
    }catch(e){ return false; }
  },
  /* 💳 V67 — the customer's "I have paid" claim.
     Firestore rules only allow a guest to CREATE an order (update is admin
     only), so updateStatus() alone could silently fail and the owner would
     never see the claim. This writes a small, validated, write-only doc into
     `payment_claims/{orderId}` — the admin Orders tab merges it in.
     WhatsApp remains the primary channel; this is the reliable backup. */
  async claimPayment(id, claim){
    const db = await this._getDb(); if (!db) return false;
    try{
      const c = claim || {};
      const amount = Math.round(+c.amount || 0);
      if (!id || amount < 1 || amount > 200000) return false;
      await db.collection('payment_claims').doc(String(id)).set({
        orderId: String(id),
        amount: amount,
        ref: String(c.ref || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 22),
        phone: /^[6-9]\d{9}$/.test(String(c.phone || '')) ? String(c.phone) : '',
        name: String(c.name || '').slice(0, 60),
        claimedAt: window.firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      return true;
    }catch(e){ return false; }
  },
  /* admin only — the list of customer claims (rules: read = isAdmin()) */
  async listClaims(){
    const db = await this._getDb(); if (!db) return [];
    try{
      const snap = await db.collection('payment_claims').orderBy('claimedAt', 'desc').limit(200).get();
      const out = []; snap.forEach(x => out.push(Object.assign({ orderId: x.id }, x.data())));
      return out;
    }catch(e){ return []; }
  },
  /* 📡 V66 — `onErr` is optional (every existing call site still works).
     The snapshot error used to be thrown away, so the admin's Orders tab could
     silently show only this device's orders with no explanation at all. */
  listenOrders(cb, onErr){
    let un = () => {};
    this._getDb().then(db => {
      if (!db){ try{ if (onErr) onErr(new Error('no-db')); }catch(e){} return; }
      un = db.collection('orders').orderBy('date', 'desc').onSnapshot(snap => {
        const l = []; snap.forEach(x => l.push(x.data())); cb(l);
        try{ if (onErr) onErr(null); }catch(e){}
      }, err => { try{ if (onErr) onErr(err || new Error('snapshot')); }catch(e){} });
    }).catch(err => { try{ if (onErr) onErr(err || new Error('db')); }catch(e){} });
    return () => un();
  },
  /* one-time fetch (works even while connecting) */
  async getOrder(id){
    const db = await this._getDb(); if (!db) return null;
    try{
      const snap = await db.collection('orders').doc(String(id)).get();
      return snap.exists ? snap.data() : null;
    }catch(e){ return null; }
  },
  listenOrder(id, cb){
    let un = () => {};
    this._getDb().then(db => {
      if (!db) return;
      un = db.collection('orders').doc(String(id)).onSnapshot(s => cb(s.exists ? s.data() : null), () => {});
    });
    return () => un();
  },
  /* 🔑 V73 — the customer's pay page watches THIS instead of her order.
     `payment_status/{token}` carries only { paid, rejected, at }. Rules:
     anybody holding the token may read it, ONLY the owner may write it. */
  async getPayStatus(token){
    const db = await this._getDb(); if (!db || !token) return null;
    try{
      const snap = await db.collection('payment_status').doc(String(token)).get();
      return snap.exists ? snap.data() : null;
    }catch(e){ return null; }
  },
  /* onSnapshot, not polling: the SUCCESS page appears the instant the owner
     taps, and it costs one read per change instead of one every 10 seconds. */
  listenPayStatus(token, cb, onErr){
    if (!token) return () => {};
    let un = () => {};
    this._getDb().then(db => {
      if (!db) return;
      un = db.collection('payment_status').doc(String(token)).onSnapshot(
        s => { try{ cb(s.exists ? s.data() : null); }catch(e){} },
        err => { try{ if (onErr) onErr(err || new Error('snapshot')); }catch(e){} });
    }).catch(() => {});
    return () => { try{ un(); }catch(e){} };
  },
  /* owner only — fired by "✅ Payment Received" / "❌ Not Received" in the
     admin Orders tab. Returns false when the rules refuse it, so the admin UI
     can say so out loud instead of pretending the customer was told. */
  /* 📡 V79 — the customer-live status mirror. Firestore rules keep `orders`
     admin-only on purpose, so the ONLY doc a customer may read is her own
     payment_status/{token}. The admin writes a tiny mirror of every status
     change / AWB / deletion here, and her Orders page hears it instantly. */
  async mirrorOrder(token, patch){
    const db = await this._getDb(); if (!db || !token) return false;
    try{
      await db.collection('payment_status').doc(String(token)).set(
        Object.assign({}, patch || {}, { at: window.firebase.firestore.FieldValue.serverTimestamp() }), { merge: true });
      return true;
    }catch(e){ return false; }
  },
  async setPayStatus(token, paid, rejected){
    const db = await this._getDb(); if (!db || !token) return false;
    try{
      await db.collection('payment_status').doc(String(token)).set({
        paid: paid === true,
        rejected: rejected === true,
        at: window.firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      return true;
    }catch(e){ return false; }
  },
  /* 🔒 CUSTOMER ORDERS LISTENER — TARGETED (read-optimized):
     · one-time query limited to THIS customer's phone (their docs only)
     · then a cheap single-doc listener per known order id for live status
     The OLD approach listened to the ENTIRE orders collection on every
     customer's orders page → huge reads. Now it's ~their orders only. */
  myOrdersSnapshot(phone, cb){
    let un = () => {};
    const unsubs = [];
    const ph = String(phone || '').replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(ph)) return un;
    this._getDb().then(db => {
      if (!db) return;
      try{
        db.collection('orders').where('customer.phone', '==', ph).limit(50).get().then(snap => {
          const mine = [];
          snap.forEach(x => { const d = x.data() || {}; if (d && d.id) mine.push(d); });
          if (mine.length) cb(mine);
          /* live status for each of MY orders via cheap single-doc listeners */
          mine.forEach(o => {
            unsubs.push(db.collection('orders').doc(o.id).onSnapshot(s => {
              if (!s.exists) return;
              const d = s.data() || {};
              cb([d]);
            }, () => {}));
          });
        }).catch(() => {});
      }catch(e){}
    });
    un = () => { unsubs.forEach(u => { try{ u(); }catch(e){} }); };
    return un;
  },
  /* ---------- PRODUCTS (one-time fetch, used by product-page fallback) ---------- */
  /* Find one product by doc id / sku / id field. Returns null when missing. */
  async getProduct(id){
    const db = await this._getDb(); if (!db) return null;
    const s = String(id);
    const tries = [
      () => db.collection('products').doc(s).get(),
      () => db.collection('products').where('sku', '==', s).limit(1).get(),
      () => db.collection('products').where('id', '==', s).limit(1).get(),
    ];
    for (const t of tries){
      try{
        const snap = await t();
        if (snap.exists) return snap.data();
        let hit = null;
        snap.forEach(d => { if (d.exists && !hit) hit = d.data(); });
        if (hit) return hit;
      }catch(e){}
    }
    return null;
  },
  /* ---------- 👀 V66 PRODUCT VIEW COUNTER ----------
     Firestore `products` is admin-write-only, so a visitor cannot increment a
     counter on the product document. `product_views/{productId}` is a separate
     public-read collection whose rules allow ONE thing only: `views` going up
     by exactly 1. Nothing else can be written, so it cannot be abused to edit
     the catalogue. Counter writes are fire-and-forget and never block the page;
     if the rules have not been published yet the read simply returns 0 and the
     product page hides the line rather than showing a fake number. */
  async productViews(id){
    const db = await this._getDb(); if (!db) return 0;
    try{
      const snap = await db.collection('product_views').doc(String(id)).get();
      if (!snap.exists) return 0;
      const d = snap.data() || {};
      const v = Math.round(+d.views || 0);
      return Number.isFinite(v) && v > 0 ? v : 0;
    }catch(e){ return 0; }
  },
  /* 🔥 V72 — the home page "Most viewed sarees" rail needs the whole counter,
     not one document. `product_views` is public-read (rules: allow read: if true)
     and a single-field orderBy needs no composite index, so this is one cheap
     query. Returns [{id, views}] best first, and [] on any failure — the caller
     must render NOTHING rather than invent a leaderboard. */
  async listProductViews(limit){
    const db = await this._getDb(); if (!db) return [];
    try{
      const n = Math.max(1, Math.min(50, parseInt(limit, 10) || 12));
      const snap = await db.collection('product_views').orderBy('views', 'desc').limit(n).get();
      const out = [];
      snap.forEach(doc => {
        const v = Math.round(+(((doc.data && doc.data()) || {}).views) || 0);
        if (v > 0) out.push({ id: String(doc.id), views: v });
      });
      return out;
    }catch(e){ return []; }
  },
  async bumpProductView(id){
    const db = await this._getDb(); if (!db) return false;
    const ref = db.collection('product_views').doc(String(id));
    const inc = window.firebase.firestore.FieldValue.increment(1);
    try{
      /* update first (the common case); create only when the doc is new */
      await ref.update({ views: inc, updatedAt: Date.now() });
      return true;
    }catch(e){}
    try{
      await ref.set({ productId: String(id), views: 1, updatedAt: Date.now() });
      return true;
    }catch(e2){ return false; }
  },
  /* ---------- REVIEWS ---------- */
  /* 🩺 V65 (audit P0-7) — reviews never reached the database at all:
     the security rule `validReview()` demands a `status` field and the guest
     LIST rule only matches queries that filter on it, while the client wrote no
     status and queried without one. Both sides are now aligned:
       · write  → status:'approved' (a genuine customer submission; the admin
                  Reviews tab can still delete/reject any abusive one)
       · read   → .where('status','==','approved')  — two equality filters are
                  served by single-field indexes, so no composite index needed
                  and it is still ONE read per product page. */
  async saveReview(productId, review){
    const db = await this._getDb(); if (!db) return false;
    try{
      const rid = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const doc = Object.assign({}, review, {
        productId, rid,
        status: (review && review.status) || 'approved',
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
      });
      /* a customer photo is a data URI — never let it blow the 1 MiB doc limit */
      if (typeof doc.photo === 'string' && doc.photo.length > 700000) doc.photo = '';
      await db.collection('reviews').doc(rid).set(doc);
      return true;
    }catch(e){ return false; }
  },
  async getProductReviews(productId, lim){
    const db = await this._getDb(); if (!db) return [];
    const read = q => q.get().then(snap => { const l = []; snap.forEach(x => l.push(x.data())); return l; });
    try{
      return await read(db.collection('reviews')
        .where('productId', '==', productId)
        .where('status', '==', 'approved')
        .limit(lim || 50));
    }catch(e){
      /* fallback for an admin session / rules that are not published yet */
      try{
        return await read(db.collection('reviews').where('productId', '==', productId).limit(lim || 50));
      }catch(e2){ return []; }
    }
  },
  /* ⭐ V88 — Customer Stories on the home page: ONE query across all products.
     Guest LIST rules only match a status filter, so we always filter on
     status:'approved' and fall back to the unfiltered read for an admin
     session where the index/rules differ. Returns [] on any error, never
     throws — the section then shows its honest empty state. */
  async listAllReviews(lim){
    const db = await this._getDb(); if (!db) return [];
    const read = q => q.get().then(snap => { const l = []; snap.forEach(x => l.push(x.data())); return l; });
    const n = lim || 12;
    try{
      return await read(db.collection('reviews').where('status', '==', 'approved').limit(n));
    }catch(e){
      try{ return await read(db.collection('reviews').limit(n)); }catch(e2){ return []; }
    }
  },
  listenReviews(cb){
    let un = () => {};
    this._getDb().then(db => {
      if (!db) return;
      un = db.collection('reviews').orderBy('createdAt', 'desc').limit(200).onSnapshot(snap => {
        const l = []; snap.forEach(x => l.push(x.data())); cb(l);
      }, () => {});
    });
    return () => un();
  },
  /* ❤️ REEL LIKE COUNTS — GLOBAL for all users.
     One doc (reel_stats/likes) holds a map {pid: count}.
     Like/unlike = ONE write (field-path increment, no read).
     Reels page = ONE cached read per 30 min. Firestore-cheap. */
  async reelLike(pid, delta){
    const db = await this._getDb(); if (!db || !pid) return false;
    try{
      await db.collection('reel_stats').doc('likes').set({ ['c.' + pid]: window.firebase.firestore.FieldValue.increment(delta || 1) }, { merge: true });
      return true;
    }catch(e){ return false; }
  },
  async reelLikeCounts(){
    const db = await this._getDb(); if (!db) return null;
    try{
      const snap = await db.collection('reel_stats').doc('likes').get();
      /* returns the whole doc: {c: like counts, s: share counts} */
      return snap.exists ? (snap.data() || {}) : null;
    }catch(e){ return null; }
  },
  /* 📈 batched reel stats — views (v) + watch-seconds (d) maps.
     ONE write carries many increments → Firestore quota-friendly. */
  async updateReelStats(pending){
    const db = await this._getDb(); if (!db || !pending) return false;
    try{
      const upd = {};
      Object.keys(pending.v || {}).forEach(pid => { const n = +pending.v[pid] || 0; if (n) upd['v.' + pid] = window.firebase.firestore.FieldValue.increment(n); });
      Object.keys(pending.d || {}).forEach(pid => { const s = +pending.d[pid] || 0; if (s) upd['d.' + pid] = window.firebase.firestore.FieldValue.increment(s); });
      if (!Object.keys(upd).length) return true;
      await db.collection('reel_stats').doc('likes').set(upd, { merge: true });
      return true;
    }catch(e){ return false; }
  },
  async reelShare(pid){
    const db = await this._getDb(); if (!db || !pid) return false;
    try{
      await db.collection('reel_stats').doc('likes').set({ ['s.' + pid]: window.firebase.firestore.FieldValue.increment(1) }, { merge: true });
      return true;
    }catch(e){ return false; }
  },
  async deleteReview(rid){
    const db = await this._getDb(); if (!db) return false;
    try{ await db.collection('reviews').doc(rid).delete(); return true; }catch(e){ return false; }
  },
};

/* ============================ 12b. UNIFIED SYNC (localStorage + Firestore) ============================
   Every page saves to local storage (multi-tier) first, then syncs to Firestore
   with LOW write volume — so the free Firestore quota never gets burned:
   · orders are pushed ONCE (tracked in sk_orders_synced) — never re-pushed
   · products are pushed ONLY when the admin edits them (saveProducts)
   · collections are seeded ONCE per device (sk_seed_done)
   · order listeners run only on the pages that display orders (orders/admin) */
function markOrderSynced(id){
  try{
    const s = JSON.parse(localStorage.getItem('sk_orders_synced') || '[]');
    if (!s.includes(id)){ s.push(id); localStorage.setItem('sk_orders_synced', JSON.stringify(s.slice(-300))); }
  }catch(e){}
}
const Sync = {
  _pushPause: 0,   /* timestamp — back off after repeated cloud write failures */
  _fail: 0,
  /* ---- save everything to local storage (multi-tier) ---- */
  saveLocal(){
    LS.set('sk_cart', Store.cart);
    LS.set('sk_orders', Store.orders);
    LS.set('sk_wish', Store.wish);
    LS.set('sk_profile', Store.profile);
    if (!SK_IS_ADMIN()) { try{ LS.set('sk_products', PRODUCTS); }catch(e){} }
  },
  /* ---- push NEW (unsynced) orders to Firestore, once each ---- */
  pushCloud(){
    if (!FS.enabled()) return;
    if (this._pushPause && Date.now() < this._pushPause) return; /* backoff */
    let synced = [];
    try{ synced = JSON.parse(localStorage.getItem('sk_orders_synced')) || []; }catch(e){}
    const doneSet = new Set(synced);
    let pushed = 0;
    (Store.orders || []).forEach(o => {
      if (!o || !o.id || doneSet.has(o.id) || pushed >= 10) return;
      pushed++;
      FS.saveOrder(o).then(ok => {
        if (ok){
          doneSet.add(o.id); markOrderSynced(o.id);
        } else {
          this._fail = (this._fail || 0) + 1;
          if (this._fail >= 6) this._pushPause = Date.now() + 5 * 60 * 1000; /* 5-min backoff */
        }
      }).catch(() => {
        this._fail = (this._fail || 0) + 1;
        if (this._fail >= 6) this._pushPause = Date.now() + 5 * 60 * 1000;
      });
    });
  },
  /* ---- push the product catalog to Firestore (admin edits only — rare) ---- */
  /* 🔧 V66 BUGFIX — this used to push `PRODUCTS.slice(0, 100)` and nothing
     else. Two real consequences:
       (a) a stock decrement on any product sitting AFTER position 100 never
           reached Firestore, so the next customer still saw the last saree as
           available (the owner's "1 stock → out of stock" complaint), and
       (b) every single stock change re-wrote 100 documents for no reason.
     Now: `Sync.pushProducts(['SK123'])` writes ONLY those products (1 write
     each). Called with no argument it still pushes the whole catalogue, which
     is what the admin's bulk editors rely on. */
  pushProducts(only){
    if (!FS.enabled()) return;
    const ids = Array.isArray(only)
      ? only.map(x => String((x && x.id) || x || '')).filter(Boolean).slice(0, 60)
      : null;
    const list = ids
      ? (PRODUCTS || []).filter(p => p && ids.indexOf(String(p.id)) >= 0)
      : (PRODUCTS || []).slice(0, 1000);
    if (!list.length) return;
    try{
      FS._getDb().then(db => {
        if (!db) return;
        list.forEach(p => {
          /* 💯 V62 — store the REAL price (never the marked-up display price) */
          db.collection('products').doc(String(p.id)).set(Object.assign({}, toStoredProduct(p), { updatedAt: window.firebase.firestore.FieldValue.serverTimestamp() }), { merge: true }).catch(() => {});
        });
      }).catch(() => {});
    }catch(e){}
  },
  /* ---- pull cloud products → local (BOTH show; schema-flexible) ---- */
  /* 🔗 pull reseller codes from Firestore so ?ref=CODE works on EVERY device
     (not just the device where the reseller registered) */
  pullResellers(){
    if (!FS.enabled()) return;
    FS._getDb().then(db => {
      if (!db) return;
      db.collection('resellers').get().then(snap => {
        const list = [];
        snap.forEach(x => {
          const d = x.data() || {};
          if (d && d.code) list.push({ code: d.code, name: d.name || '', phone: d.phone || '', orders: +d.orders || 0, margin: +d.margin || 0, date: d.date || Date.now() });
        });
        if (list.length){ setFsResellers(list); }
      }).catch(() => {});
    }).catch(() => {});
  },
  /* 🗑 V72 — pull the site index (one document) and apply it to the catalogue.
     Cheap, cached, fail-open. Customer pages only: the admin console keeps its
     own live view of every product, hidden or not. */
  pullSiteIndex(){
    if (!FS.enabled || !FS.enabled()) return;
    try{ if (document.body && document.body.dataset.page === 'admin') return; }catch(e){}
    FS._getDb().then(db => {
      if (!db) return;
      return db.collection('settings').doc('site').get();
    }).then(snap => {
      if (!snap || !snap.exists) return;
      const data = (snap.data && snap.data()) || {};
      const norm = a => (Array.isArray(a) ? a.map(String).filter(Boolean).slice(0, 5000) : []);
      const idx = { deletedIds: norm(data.deletedIds), hiddenIds: norm(data.hiddenIds), updatedAt: Date.now() };
      try{ localStorage.setItem('sk_site_index', JSON.stringify(idx)); }catch(e){}
      /* only touch the DOM when something really has to disappear */
      const removed = applySiteIndex();
      try{ window.__siteIndexRemoved = (window.__siteIndexRemoved || 0) + removed; }catch(e){}
      if (removed > 0 && typeof rerenderPage === 'function'){
        const pg = (document.body && document.body.dataset.page) || '';
        /* never repaint the product page — that is exactly the blink V72 removed.
           A deleted product's own page is handled by its own not-found path. */
        if (pg === 'home' || pg === 'shop' || pg === 'collection' || pg === 'combo'){
          try{ rerenderPage(); }catch(e){}
        }
      }
    }).catch(() => {});
  },
  pullProducts(){
    if (!FS.enabled()) return;
    FS._getDb().then(db => {
      if (!db) return;
      db.collection('products').get().then(snap => {
        const cloud = [];
        snap.forEach(x => {
          const d = x.data() || {};
          d.id = d.id || d.sku || x.id;
          if (d.status && String(d.status).toLowerCase() !== 'active') return;
          if (isSampleId(d.id)) return;   /* never re-add demo products */
          if (isLocallyHidden(d.id)) return;                 /* 🙈 hidden from the admin = hidden everywhere */
          if (d.hidden && !isAdminDevice()) return;   /* 🚫 hidden products never re-appear for customers */
          cloud.push(d);
        });
        if (!cloud.length) return;
        const merged = PRODUCTS.slice();
        cloud.forEach(c => {
          const np = normalizeProduct(c);
          const i = merged.findIndex(x => x.id === np.id);
          if (i >= 0) merged[i] = np; else merged.unshift(np);
        });
        PRODUCTS = merged;
        try{ LS.set('sk_products_cloud', PRODUCTS); }catch(e){}
        try{
          const pg = document.body.dataset.page;
          if (pg === 'shop') renderShop();
          else if (pg === 'home') renderHome();
          else if (pg === 'product') renderProduct();
          else if (pg === 'admin' && typeof renderProdBody === 'function') renderProdBody();
        }catch(e2){}
      }).catch(() => {});
    }).catch(() => {});
  },
  _debounce: null,
  /* ---- pull cloud → local (merge; local status wins for orders) ---- */
  pullCloud(){
    if (!FS.enabled()) return;
    clearTimeout(this._debounce);
    this._debounce = setTimeout(() => {
      this._pullCloudNow();
    }, 300); /* debounce rapid snapshots → fast loading */
  },
  _pullCloudNow(){
    if (!FS.enabled()) return;
    /* NOTE: cloud ORDERS are handled ONLY by the admin page (runtime fsOrders).
       They are NEVER written into Store.orders / sk_orders, so a customer's
       "My Orders" page can only ever show orders placed on that device. */
    /* products from Firestore → merge into data.js catalog (BOTH show) */
    FS._getDb().then(db => {
      if (!db) return;
      db.collection('products').get().then(snap => {
        const cloud = [];
        snap.forEach(x => {
          const d = x.data() || {};
          d.id = d.id || d.sku || x.id;          /* use Firestore doc id as fallback */
          if (d.status && String(d.status).toLowerCase() !== 'active') return; /* only Active */
          if (isSampleId(d.id)) return;   /* never re-add demo products */
          cloud.push(d);
        });
        if (!cloud.length) return;
        const merged = PRODUCTS.slice();
        cloud.forEach(c => {
          const np = normalizeProduct(c);
          const i = merged.findIndex(x => x.id === np.id);
          if (i >= 0) merged[i] = np; else merged.unshift(np);
        });
        PRODUCTS = merged;
        try{ LS.set('sk_products_cloud', PRODUCTS); }catch(e){}
        /* re-render the current page so Firestore products appear immediately */
        try{
          const pg = document.body.dataset.page;
          if (pg === 'shop') renderShop();
          else if (pg === 'home') renderHome();
          else if (pg === 'product') renderProduct();
          else if (pg === 'admin' && typeof renderProdBody === 'function') renderProdBody();
        }catch(e2){}
      }).catch(() => {});
    }).catch(() => {});
  },
  /* ---- call on every page: save local + push new orders + pull what the
     page needs (order listeners only where orders are displayed) ---- */
  /* 🌐 cross-browser user merge (defined above; bound for Sync.run) */
  pullUserCloud(){ try{ return window.pullUserCloud(); }catch(e){} },
  /* 🔒 READ-GATED: remember when we last pulled each cloud collection, so we
     only read it once per window instead of on every page load. */
  __ttl(k, hours){
    try{
      const last = +(localStorage.getItem('sk_ttl_' + k) || 0);
      const now = Date.now();
      if (now - last < hours * 3600 * 1000) return false;   /* still fresh — skip the read */
      localStorage.setItem('sk_ttl_' + k, String(now));
      return true;
    }catch(e){ return true; }
  },
  __bump(k){ try{ localStorage.setItem('sk_ttl_' + k, String(Date.now())); }catch(e){} },
  run(){
    this.saveLocal();
    this.pushCloud();
    let pg = '';
    try{ pg = (document.body && document.body.dataset.page) || ''; }catch(e){}
    if (pg === 'admin'){
      this.pullCloud();           /* ADMIN ONLY: live orders (everyone's) + products */
      /* admin also refreshes resellers via its live listener */
    } else {
      /* 🔒 CUSTOMER pages — minimal Firestore reads:
         · products come from the static catalog.json + local cache (NO collection scan)
         · resellers pulled only where needed (share-earn / profile / checkout) + 24h TTL
         · user-cloud merge only on orders/profile/checkout pages + 6h TTL */
      /* 🗑 V72 — one document, cached 30 min: keeps deletes/hides store-wide */
      if (this.__ttl('siteindex', 0.5)){
        try{ this.pullSiteIndex(); }catch(e){}
      }
      if ((pg === 'share-earn' || pg === 'profile' || pg === 'checkout') && this.__ttl('resellers', 24)){
        try{ this.pullResellers(); }catch(e){}
      }
      if ((pg === 'orders' || pg === 'profile' || pg === 'checkout') && this.__ttl('usercloud', 6)){
        try{ this.pullUserCloud(); }catch(e){}
      }
    }
  },
};

/* Manual refresh helper (used by a shop-page button) */
window.refreshCloudProducts = function(){ try{ Sync.pullProducts(); }catch(e){} };

/* ============================ 12c. FIRESTORE COLLECTIONS SETUP ============================
   Creates the full database structure in your Firestore project:
   admins · cart · categories · customers · inventory · orders · products ·
   promos · reviews · settings
   Each collection gets a seed document so it exists (and your rules apply). */
const FS_COLLECTIONS = ['accounts','admins','cart','categories','counters','customers','inventory','leads','orders','products','promos','reel_stats','reviews','settings','users'];
function seedFirestoreCollections(){
  if (!FS.enabled()) return;
  if (window.__seedDone) return;       /* in-page guard (prevents write loops) */
  window.__seedDone = true;
  try{ if (localStorage.getItem('sk_seed_done') === '1') return; }catch(e){} /* once per device */
  FS._getDb().then(db => {
    if (!db) return;
    try{ localStorage.setItem('sk_seed_done', '1'); }catch(e){}
    const now = window.firebase.firestore.FieldValue.serverTimestamp();
    /* settings: store details */
    db.collection('settings').doc('store').set({
      name: CONFIG.storeName, whatsapp: CONFIG.waNumber, upi: CONFIG.upiId,
      address: '2/130, Thoothanoor, Edanganasalai, Salem 637502',
      codFee: CONFIG.codFee, shipFreeAbove: CONFIG.shipFreeAbove, shipFee: CONFIG.shipFee,
      updatedAt: now,
    }, { merge: true }).catch(() => {});
    /* counters: visitors + orders */
    db.collection('counters').doc('site').set({ visitors: 1, orders: 0, updatedAt: now }, { merge: true }).catch(() => {});
    /* admins: seed admin */
    db.collection('admins').doc('owner').set({
      name: 'Shanmugam', phone: '7867915699', role: 'owner', updatedAt: now,
    }, { merge: true }).catch(() => {});
    /* categories: seed all categories */
    CATEGORIES.forEach(c => {
      db.collection('categories').doc(c.slug).set({
        slug: c.slug, name: c.name, emoji: c.emoji, blurb: c.blurb, updatedAt: now,
      }, { merge: true }).catch(() => {});
    });
    /* promos: seed default */
    db.collection('promos').doc('aadi-sale').set({
      code: 'AADI10', title: 'Aadi Festival Sale', discount: 10, active: true, updatedAt: now,
    }, { merge: true }).catch(() => {});
    /* inventory: ensure a doc exists (touched by product sync) */
    db.collection('inventory').doc('_meta').set({ note: 'Inventory mirrors products collection. Sync via Products tab.', updatedAt: now }, { merge: true }).catch(() => {});
    /* customers: placeholder */
    db.collection('customers').doc('_meta').set({ note: 'Customer profiles stored here. Add on signup.', updatedAt: now }, { merge: true }).catch(() => {});
    /* cart: placeholder */
    db.collection('cart').doc('_meta').set({ note: 'Carts sync here for logged-in users.', updatedAt: now }, { merge: true }).catch(() => {});
    console.log('[SK Sarees] Firestore collections ensured:', FS_COLLECTIONS.join(', '));
  }).catch(() => {});
}
window.seedFirestoreCollections = seedFirestoreCollections;

/* ============================ 12. AUTO-DELIVER ============================ */
function dispatchOrder(o){
  if (!o || o.status !== 'shipped') return;
  if (!o.deliverBy){ o.dispatchedAt = o.dispatchedAt || new Date().toISOString(); o.deliverBy = new Date(Date.now() + CONFIG.dispatchDays * 864e5).toISOString(); }
}
function maybeAutoDeliver(){
  let changed = false;
  Store.orders.forEach(o => {
    if (o.status === 'shipped' && o.deliverBy && Date.now() >= new Date(o.deliverBy).getTime()){
      o.status = 'delivered'; changed = true;
    }
  });
  if (changed) Store.saveOrders();
}

/* ============================ 14. HEADER / FOOTER ============================ */
const NAV = [
  ['index.html', 'home'], ['shop.html', 'shop'], ['cart.html', 'cart'], ['orders.html', 'orders'], ['profile.html', 'profile'],
];
const SK_LOGOSVG = '<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="18" rx="4" fill="#E3C878"/><text x="12" y="16.8" text-anchor="middle" font-size="9.5" font-weight="800" fill="#B0144D" font-family="Arial, sans-serif">SK</text></svg>';
/* 📡 V79 (owner: blogger logo jpg, "use all header small round logo") — the
   real round logo image, with the old SVG monogram as an offline fallback. */
const SK_LOGOIMG_URL = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhoxg9IueQIIa7BVPK0f2iLwnef2SqzyUQVmQO50Ob2ciT8W4ARwspI9A95gVVpTZbkHFVh1XResrLUtpikLkNcVdEPMnZqZYj2eYEE3JQTUNqFjM8tZ_jfF90m5r_FtSA5upDKBs4jKh2mr14M-WSjg5ULUY1VKW73D57NXtfra-BsA_6lMO9hBqaZ0Gg/s320/logo.jpg';
const SK_LOGOIMG = '<img class="logo-img" src="' + SK_LOGOIMG_URL + '" alt="SK Sarees" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'\'"><span class="logo-badge" style="display:none">' + SK_LOGOSVG + '</span>';
/* 🎬 reels drawer label — auto language (device) for te/kn users */
function reelsDrawerLabel(){
  try{
    let L = '';
    try{ if (typeof lang !== 'undefined' && (lang === 'te' || lang === 'kn' || lang === 'ta')) L = lang; }catch(e){}
    if (!L){
      const tags = ((navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || '']).join(',').toLowerCase().split(',');
      for (const tg of tags){ const p = String(tg).split('-')[0].trim(); if (p === 'te' || p === 'kn' || p === 'ta'){ L = p; break; } }
    }
    if (L === 'te') return '🎬 ଚீர ரீல்ஸ் — କவிதலு & ஶு஭ாகாஂக்ஷலு';
    if (L === 'kn') return '🎬 ஸீரெ ரீல்ஸ் — கவந஗ளு & ஶுಭாஶய஗ளு';
    if (L === 'ta') return '🎬 சேலை ரீல்ஸ் — கவிதை & வாழ்த்துக்கள்';
    return '🎬 Saree Reels — Quotes & Wishes';
  }catch(e){ return '🎬 Saree Reels — Quotes & Wishes'; }
}
function renderHeader(){
  const h = document.getElementById('siteHeader'); if (!h) return;
  const page = document.body.dataset.page || 'home';
  h.innerHTML = `
  <div class="topbar">
    <div class="wrap topbar-in">
      <button class="burger" id="btnMenu" aria-label="Menu"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
      <a class="logo" href="index.html">${SK_LOGOIMG}<span>${CONFIG.storeName}<small>Premium Sarees • Salem</small></span></a>
      <nav class="desk-nav">
        <a href="index.html" class="${page==='home'?'on':''}">${t('home')}</a>
        <a href="shop.html" class="${page==='shop'?'on':''}">${t('shopSarees')}</a>
        <a href="reels.html" class="${page==='reels'?'on':''}">${t('reels')}</a>
        <a href="shop.html?off=1" class="${page==='offers'?'on':''}">${t('offers')}</a>
        <a href="orders.html" class="${page==='orders'?'on':''}">${t('trackOrder')}</a>
        <a href="https://wa.me/${CONFIG.waNumber}?text=${encodeURIComponent('Hi SK Sarees! I need help with a saree.')}" target="_blank" rel="noopener">${t('contact')}</a>
      </nav>
      <div class="top-actions">
        <a class="icon-btn" href="shop.html" aria-label="Search"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg></a>
        <a class="icon-btn ic-profile" href="profile.html" aria-label="Profile"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></a>
        <a class="icon-btn" href="cart.html" aria-label="Cart"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1.6"/><circle cx="19" cy="21" r="1.6"/><path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L22 7H6"/></svg><span class="cart-badge" id="cartBadge" hidden>0</span></a>
      </div>
    </div>
  </div>
  <div class="lang-bar" id="langBar" aria-label="Language / மொழி / భాష / ಭಾಷೆ / ഭാഷ">
    ${[['en','English'],['ta','தமிழ்'],['te','తెలుగు'],['kn','ಕನ್ನಡ'],['ml','മലയാളം']].map(x => '<button type="button" class="lb-btn' + (lang === x[0] ? ' on' : '') + '" data-setlang="' + x[0] + '">' + x[1] + '</button>').join('')}
  </div>
  <div class="overlay" id="overlay"></div>
  <aside class="drawer" id="drawer">
    <div class="drawer-head">${SK_LOGOIMG}<div><b>${CONFIG.storeName}</b><br><small style="opacity:.85;font-size:.72rem">2/130, Thoothanoor, Edanganasalai, Salem 637502</small></div></div>
    <nav class="drawer-nav" id="drawerNav">
      <a href="index.html">🏠 ${t('home')}</a>
      <a href="shop.html">🛍️ ${t('shopSarees')}</a>
      <a href="reels.html">🎬 ${t('reels')}</a>
      <a href="shop.html?off=1">🏷️ ${t('offers')}</a>
      <a href="orders.html">📦 ${t('trackOrder')}</a>
      <a href="https://wa.me/${CONFIG.waNumber}?text=${encodeURIComponent('Hi SK Sarees! I need help with a saree.')}" target="_blank" rel="noopener">💬 ${t('contact')}</a>
      <a href="#" data-login="1" data-authhide="1">🔑 Login</a>
      <a href="#" data-logout="1" data-authonly="1">🔓 Sign Out</a>
      <div class="sub">${t('shopByCategory')}</div>
      <span id="drawerCats">${(() => { try{
        /* 🧺 V95 (owner): the drawer must never advertise an empty category.
           Elampillai first, then every category that has ≥1 live product. */
        const cnt = s => (typeof PRODUCTS !== 'undefined' ? PRODUCTS : [])
          .filter(p => p && !p.hidden && (s === 'elampillai' ? /elampillai/i.test(String(p.name || '')) : p.cat === s)).length;
        const seen = {}; const out = [];
        CATEGORIES.forEach(c => { if (!seen[c.slug] && cnt(c.slug) >= 1){ seen[c.slug] = 1; out.push(c); } });
        return out.slice(0, 10).map(c => `<a href="${catUrl(c.slug)}">${c.emoji} ${catName(c)}</a>`).join('');
      }catch(e){ return CATEGORIES.slice(0, 8).map(c => `<a href="${catUrl(c.slug)}">${c.emoji} ${catName(c)}</a>`).join(''); } })()}</span>
      <div class="sub">Help</div>
      <a href="share-earn.html">💰 Share &amp; Earn</a>
      <a href="blog.html">📖 Blog</a>
      <a href="return-policy.html">↩️ Return Policy</a>
      <a href="#" data-faq>❓ FAQ</a>
    </nav>
  </aside>`;
  document.getElementById('btnMenu').addEventListener('click', openDrawer);
  document.getElementById('overlay').addEventListener('click', closeDrawer);
  document.getElementById('drawerNav').addEventListener('click', e => { const a = e.target.closest('a'); if (a){ if (a.dataset.faq){ e.preventDefault(); closeDrawer(); if (typeof window.scrollToFaq === 'function') window.scrollToFaq(); } else closeDrawer(); } });
  /* 🔑 logged in? → hide Login links, show Sign Out only */
  try{
    const au = (typeof Auth !== 'undefined') ? Auth.current() : null;
    h.querySelectorAll('[data-authonly]').forEach(el => { el.style.display = au ? 'flex' : 'none'; });
    h.querySelectorAll('[data-authhide]').forEach(el => { el.style.display = au ? 'none' : 'flex'; });
  }catch(e){}
  renderCartBadge();
}
/* 🦶 footer — ONLY on the index page (user request 2026-10-06) */
function renderFooter(){
  const f = document.getElementById('siteFooter'); if (!f) return;
  /* 🦶 footer shows ONLY on the index page (user request) */
  if ((document.body.dataset.page || '') !== 'home'){ f.innerHTML = ''; f.style.display = 'none'; return; }
  f.innerHTML = `
  <footer class="sk-footer">
    <div class="f-brand">
      ${SK_LOGOIMG}
      <div><b>${CONFIG.storeName}</b><small>Premium Sarees • Salem</small></div>
    </div>
    <p class="f-alias">${CONFIG.storeName} is also searched as <b>SK Fancy Saree</b> / <b>SK Fancy Sarees</b>, Salem ·
      2/130 Thoothanoor, Edanganasalai, Salem 637502 · <a href="https://wa.me/917867915699" target="_blank" rel="noopener">WhatsApp 7867915699</a></p>
    <div class="f-cta-row" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-bottom:18px">
      <a class="btn btn-wa btn-xl" style="width:auto;min-width:220px" href="${CONFIG.waGroup}" target="_blank" rel="noopener">📢 Join WhatsApp Group</a>
      <a class="btn btn-gold btn-xl" style="width:auto;min-width:200px" href="share-earn.html">💰 Share &amp; Earn 5% — Every Order!</a>
    </div>
    <div class="f-grid">
      <div>
        <h4>Saree Collections</h4>
        <a href="fancy-sarees.html">💫 Fancy Sarees</a>
        <a href="silk-sarees.html">👑 Silk Sarees</a>
        <a href="soft-silk-sarees.html">✨ Soft Silk Sarees</a>
        <a href="gayathri-silk-sarees.html">🦚 Gayathri Silk Sarees</a>
        <a href="cotton-sarees.html">🌿 Cotton Sarees</a>
        <a href="daily-wear-sarees.html">🌤️ Daily Wear Sarees</a>
        <a href="office-wear-sarees.html">💼 Office Wear Sarees</a>
        <a href="combo.html">🧵 Couple Combo (Dhoti + Shirt + Saree)</a>
        <a href="shop.html?q=bridal">👰 Bridal Sarees</a>
        <a href="shop.html?cat=half-saree">🎀 Half Sarees</a>
      </div>
      <div>
        <h4>Shop</h4>
        <a href="index.html">🏠 ${t('home')}</a>
        <a href="shop.html">🛍️ ${t('shopAll')}</a>
        <a href="reels.html">🎬 Saree Reels</a>
        <a href="cart.html">🛒 ${t('cart')}</a>
        <a href="orders.html">📦 ${t('myOrders')}</a>
        <a href="profile.html">👤 ${t('profile')}</a>
      </div>
      <div>
        <h4>Offers</h4>
        <a href="share-earn.html">💰 Share &amp; Earn</a>
        <a href="#" data-i18n-faq>❓ FAQ</a>
        <a href="return-policy.html">↩️ Return Policy</a>
        <a href="blog.html">📖 Blog</a>
      </div>
      <div>
        <h4>Contact</h4>
        <a href="tel:+917867915699">📞 +91 78679 15699</a>
        <a href="${CONFIG.waGroup}" target="_blank" rel="noopener">💬 WhatsApp Group</a>
        <a href="${CONFIG.googleReview}" target="_blank" rel="noopener">⭐ Google Reviews</a>
        <a href="#" data-login="1" data-authhide="1">🔑 Login</a>
      </div>
      <div>
        <h4>Store</h4>
        <a href="https://maps.google.com/?q=SK+Sarees+Edanganasalai+Salem" target="_blank" rel="noopener">📍 Edanganasalai, Salem 637502</a>
        <a href="#">⏰ 9 AM – 9 PM, all days</a>
        <a href="#">🚀 Shipping all over India</a>
        <a href="#">📱 UPI • GPay • PhonePe • Paytm</a>
      </div>
    </div>
    <div class="f-social">
      <a href="${CONFIG.social.instagram}" target="_blank" rel="noopener" aria-label="Instagram">📸</a>
      <a href="${CONFIG.social.facebook}" target="_blank" rel="noopener" aria-label="Facebook">👍</a>
      <a href="${CONFIG.social.youtube}" target="_blank" rel="noopener" aria-label="YouTube">▶️</a>
      <a href="${CONFIG.waGroup}" target="_blank" rel="noopener" aria-label="WhatsApp">💬</a>
      <a href="${CONFIG.googleReview}" target="_blank" rel="noopener" aria-label="Review us">⭐</a>
    </div>
    <div class="f-langs">
      <button type="button" data-setlang="en">English</button><span>|</span><button type="button" data-setlang="ta">தமிழ்</button><span>|</span><button type="button" data-setlang="te">తెలుగు</button><span>|</span><button type="button" data-setlang="kn">ಕನ್ನಡ</button><span>|</span><button type="button" data-setlang="ml">മലയാളം</button>
    </div>
    <div class="f-bottom">© ${new Date().getFullYear()} ${CONFIG.storeName} • Premium sarees from Salem, Tamil Nadu • 🚚 Shipping Across India<br>
      💳 UPI-only payments (GPay / PhonePe / Paytm) — 5% OFF + FREE courier • 🚫 No pay-on-delivery, no part-payment • ⏰ Order before 5 PM for same-day dispatch • 🔄 7-day replacement<br>
      🏪 2/130 Thoothanoor, Edanganasalai, Salem 637502 • <a href="${CONFIG.googleReview}" target="_blank" rel="noopener" style="font-weight:800">⭐ Google Reviews</a><br>Made with ❤️ for saree lovers</div>
  </footer>`;
  try{
    const au = (typeof Auth !== 'undefined') ? Auth.current() : null;
    f.querySelectorAll('[data-authonly]').forEach(el => { el.style.display = au ? 'flex' : 'none'; });
    f.querySelectorAll('[data-authhide]').forEach(el => { el.style.display = au ? 'none' : 'flex'; });
  }catch(e){}
}
/* 🧺 V95 — drawer category list: only categories with live products,
   Elampillai first. Re-filled when the catalogue lands (header renders
   before the fetch resolves on a cold cache). */
function fillDrawerCats(){
  try{
    const host = document.getElementById('drawerCats'); if (!host) return;
    const cnt = s => (typeof PRODUCTS !== 'undefined' ? PRODUCTS : [])
      .filter(p => p && !p.hidden && (s === 'elampillai' ? /elampillai/i.test(String(p.name || '')) : p.cat === s)).length;
    const seen = {}; const out = [];
    CATEGORIES.forEach(c => { if (!seen[c.slug] && cnt(c.slug) >= 1){ seen[c.slug] = 1; out.push(c); } });
    if (!out.length) return;   /* cold cache: keep the server-rendered list */
    host.innerHTML = out.slice(0, 10).map(c => `<a href="${catUrl(c.slug)}">${c.emoji} ${catName(c)}</a>`).join('');
  }catch(e){}
}
try{ window.addEventListener('skcatalogready', fillDrawerCats); }catch(e){}
function openDrawer(){ document.getElementById('drawer').classList.add('show'); document.getElementById('overlay').classList.add('show'); }
function closeDrawer(){ document.getElementById('drawer').classList.remove('show'); document.getElementById('overlay').classList.remove('show'); }
/* ============================ MICROSOFT CLARITY ============================
   Session recordings + heatmaps. Loads once on every page. */
(function(){
  try{
    if (window.__clarityDone) return;
    window.__clarityDone = true;
    /* defensive: only load in real browsers (Clarity needs MessageChannel;
       test runners like jsdom don't have it and would crash) */
    if (typeof window.MessageChannel === 'undefined') return;
    (function(c,l,a,r,i,t,y){
      c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
      t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
      y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "xuykvctr73");
  }catch(e){}
})();

/* ============================ GOOGLE TAG (gtag.js / GA4) ============================
   Loads on EVERY page. Analytics ID: G-J1W5VVY48L
   Replace the ID below if your GA4 property changes. */
(function(){
  try{
    if (window.__gtagDone) return;
    window.__gtagDone = true;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=G-J1W5VVY48L';
    (document.head || document.documentElement).appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', 'G-J1W5VVY48L');
  }catch(e){}
})();
/* ============================ META PIXEL (Facebook Ads) ============================
   Loads on EVERY page. Standard events fire automatically:
   PageView (each page) · AddToCart · InitiateCheckout · Purchase
   Replace the Pixel ID below (1017916097675955) with your own if it changes. */
(function(){
  try{
    if (window.__metaPixelDone) return;
    window.__metaPixelDone = true;
    /* load the fbevents script */
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    (document.head || document.documentElement).appendChild(s);
    /* init */
    window.fbq = window.fbq || function(){ (window.fbq.q = window.fbq.q || []).push(arguments); };
    window.fbq('init', '1017916097675955');
    window.fbq('track', 'PageView');
    /* noscript fallback */
    const img = document.createElement('img');
    img.height = 1; img.width = 1; img.style.display = 'none';
    img.src = 'https://www.facebook.com/tr?id=1017916097675955&ev=PageView&noscript=1';
    (document.body || document.documentElement).appendChild(img);
  }catch(e){}
})();
function fbqSafe(ev, data){
  try{ if (window.fbq) window.fbq('track', ev, data || {}); }catch(e){}
}
function fbqId(id){
  try{
    const p = byId(id);
    return { content_ids: [String(id)], content_name: p ? p.name : id, content_category: p ? (p.cat || '') : '', content_type: 'product' };
  }catch(e){ return { content_ids: [String(id)], content_type: 'product' }; }
}

/* ============================ 15. SEO — JSON-LD schema ============================
   Injects structured data on every page (LocalBusiness), product pages
   (Product), and the home page (FAQ + WebSite). Helps Google show rich results. */
/* 🔎 V69 — REAL COLLECTION LANDING PAGES.
   Each entry must be backed by actual catalogue products: the count, the price
   range and the grid are all computed at render time, and a collection that has
   nothing in it renders an honest empty state instead of a thin page.
   These replace nine /folder/ URLs (kanchipuram, cotton, georgette, designer,
   office-wear, daily-wear, fancy, bridal, gayathri-silk) that the old sitemap
   and footer linked to — none of those folders exist on GitHub Pages, so
   Google was handed 404s and customers hit dead ends.
   match: cat / cats / fabric / name — combined with OR, all substring-safe. */
const COLLECTIONS = {
  'fancy-sarees': {
    file: 'fancy-sarees.html', emoji: '💫', h1: 'Fancy Sarees',
    match: { fabric: 'fancy' },
    title: 'Fancy Sarees Online — SK Fancy Sarees, Salem | SK Sarees',
    desc: 'Shop fancy sarees online from SK Fancy Sarees (SK Sarees), Edanganasalai, Salem. Heavy borders, sequin and zari work, festive colours — real photos of the actual saree in stock, FREE courier, secure UPI payment.',
    intro: 'Fancy sarees are the styles our Salem shop is known for — heavy borders, sequin and zari work, and festive colours. Every saree below is a real photo of the actual piece in our stock, with its own product ID, so you can ask for exactly that one on WhatsApp.',
    shop: 'shop.html?fabric=fancy'
  },
  'silk-sarees': {
    file: 'silk-sarees.html', emoji: '👑', h1: 'Silk Sarees',
    match: { cat: 'silk' },
    title: 'Silk Sarees Online — Art Silk, Semi Silk & Embossed Silk | SK Sarees Salem',
    desc: 'Buy silk sarees online from Salem: 3D embossed art silk, semi silk and silk-blend sarees with real stock photos, product IDs, MRP and discount. FREE courier on every order, secure UPI payment.',
    intro: 'Our silk range is honest about what it is: 3D embossed art silk, semi silk and silk-blend weaves — the festive-look sarees that drape well and travel well. We do not sell them as pure Kanchipuram silk, and we do not price them like it either.',
    shop: 'shop.html?cat=silk'
  },
  'soft-silk-sarees': {
    file: 'soft-silk-sarees.html', emoji: '✨', h1: 'Soft Silk Sarees',
    match: { cat: 'soft-silk' },
    title: 'Soft Silk Sarees Online — Lightweight & Easy to Drape | SK Sarees Salem',
    desc: 'Soft silk sarees from Salem: lightweight, easy to drape, comfortable for long functions. Real photos, product ID, MRP and discount on every saree. FREE courier, secure UPI payment.',
    intro: 'Soft silk sarees are the ones customers come back for: light on the body, easy to pleat, and comfortable through a long function. Each listing shows the real saree, its product ID and its price.',
    shop: 'shop.html?cat=soft-silk'
  },
  'elampillai-sarees': {
    file: 'elampillai-sarees.html', emoji: '🧵', h1: 'Elampillai Sarees',
    match: { name: 'elampillai' },
    title: 'Elampillai (Ilampillai) Sarees Online — Soft Silk & Silk Cotton | SK Sarees Salem',
    desc: 'Buy original Elampillai sarees online direct from our Edanganasalai (Elampillai), Salem shop: soft silk & silk-cotton sarees with real stock photos, product IDs, MRP and discount. FREE courier, secure UPI, 7-day replacement.',
    intro: 'We ARE from Elampillai: our shop SK Sarees Collection sits in Edanganasalai, right in the Elampillai weaving belt of Salem district — the town famous across Tamil Nadu for soft silk and silk-cotton sarees that look festive but feel light. Every saree below is a real photo of the actual piece in our stock, sold at mill-town prices with no middlemen.',
    shop: 'shop.html?q=Elampillai'
  },
  'gayathri-silk-sarees': {
    file: 'gayathri-silk-sarees.html', emoji: '🦚', h1: 'Gayathri Silk Sarees',
    match: { cat: 'gayathri-silk' },
    title: 'Gayathri Silk Sarees Online — Best Price from Salem | SK Sarees (SK Fancy Sarees)',
    desc: 'Gayathri silk sarees at the best price from SK Sarees (SK Fancy Sarees), Edanganasalai, Salem. Real stock photos and product IDs, FREE courier, secure UPI payment, 7-day replacement.',
    intro: 'Gayathri silk sarees are our most-asked-for budget silk: a festive sheen, a soft fall, and a price that works for gifting and for buying in twos and threes. Every saree here is a real photo of the piece we have in stock.',
    shop: 'shop.html?cat=gayathri-silk'
  },
  'cotton-sarees': {
    file: 'cotton-sarees.html', emoji: '🌿', h1: 'Cotton Sarees',
    match: { cat: 'cotton', fabric: 'cotton' },
    title: 'Cotton Sarees Online — Kalyani Cotton & Checked Cotton | SK Sarees Salem',
    desc: 'Buy cotton sarees online from Salem: Kalyani cotton, checked cotton and everyday cotton sarees that breathe in South Indian heat. Real photos, product IDs, FREE courier, UPI payment.',
    intro: 'Cotton sarees for the way South India actually dresses: Kalyani cotton, checks, and everyday weaves that breathe in the heat and wash without drama. Filter by price or colour and order on WhatsApp if you prefer.',
    shop: 'shop.html?fabric=cotton'
  },
  'daily-wear-sarees': {
    file: 'daily-wear-sarees.html', emoji: '🌤️', h1: 'Daily Wear Sarees',
    match: { cat: 'daily' },
    title: 'Daily Wear Sarees Online — Comfortable Everyday Sarees | SK Sarees Salem',
    desc: 'Daily wear sarees online from Salem — comfortable, easy-care sarees for college, work and home functions. Real photos and product IDs, FREE courier, secure UPI payment.',
    intro: 'Our biggest collection: sarees made for everyday wear — easy to drape, easy to wash, and priced so you can buy more than one. Each card shows the real saree, its product ID, price and MRP.',
    shop: 'shop.html?cat=daily'
  },
  'office-wear-sarees': {
    file: 'office-wear-sarees.html', emoji: '💼', h1: 'Office Wear Sarees',
    match: { cat: 'office' },
    title: 'Office Wear Sarees Online — Formal & Elegant Sarees for Work | SK Sarees Salem',
    desc: 'Office wear sarees online from Salem — crisp checks, muted colours and elegant borders for work. Real stock photos, product IDs, FREE courier, secure UPI payment.',
    intro: 'Office wear sarees that look sharp on a Monday and still feel fine at 6 PM: crisp checks, muted colours, and borders that read as elegant rather than loud. Every listing is a real photo with its product ID.',
    shop: 'shop.html?cat=office'
  },
};
/* how many real products back a collection — used by the homepage rail, the
   footer and the sitemap so a dead collection is never advertised */
function collCount(slug){
  try{
    const c = (typeof COLLECTIONS !== 'undefined') ? COLLECTIONS[slug] : null;
    if (!c) return 0;
    return (PRODUCTS || []).filter(p => p && !p.hidden && collMatch(c.match, p)).length;
  }catch(e){ return 0; }
}
function collMatch(m, p){
  try{
    if (!m || !p) return false;
    const hay = (String(p.name || '') + ' ' + String(p.desc || '')).toLowerCase();
    const fab = String(p.fabric || '').toLowerCase();
    if (m.cat && String(p.cat || '') === m.cat) return true;
    if (m.cats && m.cats.indexOf(String(p.cat || '')) >= 0) return true;
    if (m.fabric && fab.indexOf(String(m.fabric).toLowerCase()) >= 0) return true;
    if (m.name && hay.indexOf(String(m.name).toLowerCase()) >= 0) return true;
    return false;
  }catch(e){ return false; }
}
function seoInject(){
  try{
    if (document.getElementById('ld-seo')) return;
    const page = (document.body && document.body.dataset.page) || '';
    const base = location.origin + '/';
    const ld = [];
    /* 🌐 Open Graph + Twitter meta (social sharing cards — makes sharing famous) */
    try{
      const ogTitle = document.title || CONFIG.storeName;
      const ogDesc = (document.querySelector('meta[name="description"]') || {}).content || 'Buy sarees online from Salem, Tamil Nadu — semi silk, cotton & Kanchipuram styles.';
      const ogImg = base + 'share-banner.jpg';   /* WhatsApp/Facebook link-preview image (premium banner) */
      const addMeta = (prop, content, isProp) => {
        if (document.querySelector('meta[' + (isProp ? 'property' : 'name') + '="' + prop + '"]')) return;
        const m = document.createElement('meta');
        if (isProp) m.setAttribute('property', prop); else m.setAttribute('name', prop);
        m.setAttribute('content', content);
        document.head.appendChild(m);
      };
      addMeta('og:title', ogTitle, true);
      addMeta('og:description', ogDesc, true);
      addMeta('og:type', 'website', true);
      addMeta('og:url', location.href, true);
      addMeta('og:image', ogImg, true);
      addMeta('og:site_name', CONFIG.storeName, true);
      addMeta('twitter:card', 'summary_large_image', false);
      addMeta('twitter:title', ogTitle, false);
      addMeta('twitter:description', ogDesc, false);
      addMeta('twitter:image', ogImg, false);
    }catch(e){}
    /* LocalBusiness (all pages) */
    ld.push({
      '@context':'https://schema.org','@type':'LocalBusiness','@id': base + '#business',
      name:'SK Sarees', alternateName: (CONFIG.aliasNames || []).slice(), image: base + 'images/hero-banner.jpg',
      url: location.origin + '/', telephone:'+917867915699',
      address:{ '@type':'PostalAddress', streetAddress:'2/130, Thoothanoor, Edanganasalai', addressLocality:'Salem', addressRegion:'Tamil Nadu', postalCode:'637502', addressCountry:'IN' },
      geo:{ '@type':'GeoCoordinates', latitude:11.6694, longitude:78.1408 },
      openingHours:'Mo-Su 09:00-21:00', priceRange:'₹₹',
      sameAs:[ CONFIG.social.instagram, CONFIG.social.facebook, CONFIG.social.youtube, CONFIG.waGroup ],
    });
    /* WebSite + FAQ (home) */
    if (page === 'home'){
      ld.push({ '@context':'https://schema.org','@type':'WebSite', name:CONFIG.storeName, url:location.origin + '/', potentialAction:{ '@type':'SearchAction', target: base + 'shop.html?cat={search_term_string}', 'query-input':'required name=search_term_string' } });
      ld.push({ '@context':'https://schema.org','@type':'FAQPage', mainEntity: FAQ.map(f => ({ '@type':'Question', name:f.q, acceptedAnswer:{ '@type':'Answer', text:f.a } })) });
    }
    /* Product (product pages) */
    if (page === 'product'){
      const id = safeParams().get('id');
      const p = byId(id);
      if (p){
        ld.push({ '@context':'https://schema.org','@type':'Product', name:p.name, image:p.img, sku:p.sku || p.id, brand:{ '@type':'Brand', name:CONFIG.storeName },
          offers:{ '@type':'Offer', priceCurrency:'INR', price:p.price, availability: (p.stock != null && p.stock <= 0) ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock', url: location.href, itemCondition:'https://schema.org/NewCondition' },
          /* ✅ V69 HONESTY — never build a rating out of the catalogue fields.
             `p.rating` / `p.reviews` are unchecked admin numbers (they are 0 for
             almost the whole catalogue) and Google treats a fabricated
             aggregateRating as a structured-data violation. Only reviews that
             customers actually wrote count, exactly like the live PDP schema. */
          aggregateRating: (function(){
            try{
              const n = realReviewCount(p.id);
              if (!(n > 0)) return undefined;
              const avg = (typeof realAvgRating === 'function') ? realAvgRating(p) : 0;
              return (avg > 0) ? { '@type':'AggregateRating', ratingValue: avg, reviewCount: n, bestRating: 5 } : undefined;
            }catch(e){ return undefined; }
          })() });
        /* Breadcrumb */
        const cat = catOf(p.cat);
        ld.push({ '@context':'https://schema.org','@type':'BreadcrumbList', itemListElement:[
          { '@type':'ListItem', position:1, name:'Home', item: location.origin + '/' },
          { '@type':'ListItem', position:2, name: cat ? cat.name : 'Sarees', item: location.origin + '/shop.html' },
          { '@type':'ListItem', position:3, name: p.name, item: location.href },
        ]});
        /* product og:image */
        try{
          const ogi = document.querySelector('meta[property="og:image"]');
          if (ogi && /^https?:/.test(p.img)) ogi.setAttribute('content', p.img);
          else if (ogi) ogi.setAttribute('content', location.origin + '/' + p.img.replace(/^\.?\//, ''));
        }catch(e){}
      }
    }
    const sc = document.createElement('script');
    sc.type = 'application/ld+json'; sc.id = 'ld-seo';
    sc.textContent = JSON.stringify(ld.filter(Boolean));
    document.head.appendChild(sc);
  }catch(e){}
}

/* 📲 PWA install — capture the beforeinstallprompt and show an Install button */
let deferredPrompt = null;
function installApp(){
  try{
    if (deferredPrompt){ deferredPrompt.prompt(); deferredPrompt.userChoice.then(() => { deferredPrompt = null; }); return; }
    toast('📲 Chrome: ⋮ menu → Add to Home screen · Safari: Share → Add to Home Screen');
  }catch(e){}
}
function showInstallBanner(){
  try{
    /* 🖥️ V27: mobile only — the install banner must never float on desktop */
    try{
      const desk = window.matchMedia ? !window.matchMedia('(max-width: 900px)').matches : ((window.innerWidth || 1024) > 900);
      if (desk) return;
    }catch(e2){}
    if (document.getElementById('installBanner')) return;
    const el = document.createElement('div');
    el.id = 'installBanner';
    el.className = 'install-banner';
    el.innerHTML = '<div><b>📲 Install SK Sarees App</b><span class="small muted">Open in one tap, like a native app!</span></div>' +
      '<button type="button" class="btn btn-maroon btn-sm" id="installBtn" style="width:auto;min-width:110px">Install</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="installX" style="width:auto;min-width:40px">✕</button>';
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('show'), 800);
    document.getElementById('installBtn').addEventListener('click', () => { installApp(); });
    document.getElementById('installX').addEventListener('click', () => { el.remove(); try{ localStorage.setItem('sk_install_closed','1'); }catch(e){} });
  }catch(e){}
}

/* 📱 V49 — MEESHO-STYLE BOTTOM NAV (mobile only)
   Home · Shop · Reels · Orders · Cart — the app shell a marketplace customer
   already knows. Desktop keeps the normal header nav. */
function injectBottomNav(){
  try{
    if (document.getElementById('botNav')) return;
    const page = (document.body && document.body.dataset.page) || 'home';
    /* 🚫 V54: no bottom bar on home / shop (owner request), nor on the pages
       that already have their own sticky bar */
    if (/^(admin|pay|reels|checkout|product|home|shop)$/.test(page)) return;
    const n = (typeof Store !== 'undefined' && Store.cart) ? Store.cart.reduce((a, i) => a + (i.qty || 1), 0) : 0;
    const el = document.createElement('nav');
    el.id = 'botNav'; el.className = 'bot-nav';
    el.setAttribute('aria-label', 'Main');
    const item = (href, ic, label, on, extra) =>
      '<a class="bn-i' + (on ? ' on' : '') + '" href="' + href + '" aria-label="' + label + '" title="' + label + '"' + (extra || '') + '>' +
        '<span class="bn-ic">' + ic + '</span></a>';
    /* 🎯 V80 (owner: "home shop reels orders cart text remove use only logo") —
       icons only; the words go away, aria-label/title keep it accessible. The
       V79 "simple" profile variant is gone with them. */
    el.innerHTML =
      item('index.html', '🏠', 'Home', page === 'home') +
      item('shop.html', '🛍️', 'Shop', page === 'shop') +
      item('reels.html', '🎬', 'Reels', page === 'reels') +
      item('orders.html', '📦', 'Orders', page === 'orders') +
      '<a class="bn-i' + (page === 'cart' ? ' on' : '') + '" id="bnCart" href="cart.html" aria-label="Cart" title="Cart">' +
        '<span class="bn-ic">🛒<b class="bn-n" id="bnCartN"' + (n ? '' : ' hidden') + '>' + n + '</b></span></a>';
    document.body.appendChild(el);
    document.body.classList.add('has-botnav');
  }catch(e){}
}
function injectChrome(){
  try{ seoInject(); }catch(e){}
  try{ Stats.init(); renderStatsText(); }catch(e){}
  /* PWA install: capture prompt + show banner once */
  try{
    /* ⚡ show the Install banner ONLY on devices that fire beforeinstallprompt
       (i.e. truly PWA-install-capable: Android Chrome / desktop). iOS/Safari and
       unsupported browsers never get it. */
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredPrompt = e;
      try{ if (!localStorage.getItem('sk_install_closed')) showInstallBanner(); }catch(e2){}
    });
    /* iOS Safari can't fire beforeinstallprompt but CAN add to home screen —
       show a tiny hint there instead of the big banner */
    try{
      const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
      if (isIOS && !window.matchMedia('(display-mode: standalone)').matches && !localStorage.getItem('sk_install_closed')){
        setTimeout(() => {
          if (deferredPrompt || document.getElementById('installBanner')) return;
          showInstallBanner();
        }, 6000);
      }
    }catch(e2){}
  }catch(e){}
  /* register the push service worker (HTTPS only; harmless fallback otherwise) */
  try{
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(repoBase() + 'sw.js').catch(()=>{});
  }catch(e){}
  /* 💳 V69 — THE PAYMENT PAGE IS DELIBERATELY BARE.
     Owner: "pay page-la 2 header varuthu, onnu remove pannu." The page used to
     get the full site chrome (topbar + language bar + festival promo strip +
     footer + bottom nav) ON TOP OF its own "SK SAREES · Secure Payment" header,
     so a customer paying ₹1,500 saw two headers and a sale banner. A payment
     page has one job: take the money. No navigation away, no offers, no noise.
     #toast and #modalRoot are still injected (the claim dialog needs them). */
  const __barePage = ((document.body && document.body.dataset.page) === 'pay') ||
                     (document.body && document.body.dataset.bare === '1');
  if (!__barePage){
    if (!document.getElementById('siteHeader')){
      const h = document.createElement('div'); h.id = 'siteHeader';
      document.body.insertBefore(h, document.getElementById('app') || document.body.firstChild);
    }
    if (!document.getElementById('siteFooter')){
      const f = document.createElement('div'); f.id = 'siteFooter';
      document.body.appendChild(f);
    }
    /* 🔥 festival banner auto-updates with the season (Aadi/Pongal/Diwali/Wedding) */
    if ((document.body.dataset.page||'') !== 'checkout') document.body.insertAdjacentHTML('afterbegin', `<div class="promo-strip"><span><a href="shop.html" style="color:inherit;text-decoration:none">🪔 ${festivalName(currentFestival())} Sale — <b style="text-decoration:underline">50% வரை தள்ளுபடி →</b></a> &nbsp;•&nbsp; 🆕 Code WELCOME50 — ₹50 OFF First Order &nbsp;•&nbsp; 🔒 UPI — GPay / PhonePe / Paytm &nbsp;•&nbsp; 🚚 எல்லா order-க்கும் FREE courier + UPI-ல 5% OFF</span></div>`);
    renderHeader(); renderFooter();
  }
  /* 🌐 any [data-setlang] button switches the whole site language */
  document.addEventListener('click', function(e){
    const b = e.target.closest('[data-setlang]');
    if (b){ try{ setLang(b.dataset.setlang); }catch(err){} }
  });
  try{
    const so = document.querySelector('[data-authonly]');
    if (so){ const a = (typeof Auth !== 'undefined') ? Auth.current() : null; so.style.display = a ? 'flex' : 'none'; }
  }catch(e){}
  try{ renderStatsText(); }catch(e){}   /* fill footer stats after chrome renders */
  /* 💳 V69 — idempotent: pay.html (and a few other shells) already ship their
     own #toast / #modalRoot, and a second copy just left dead nodes in the DOM. */
  if (!document.getElementById('toast')) document.body.insertAdjacentHTML('beforeend', '<div class="toast" id="toast"></div>');
  if (!document.getElementById('modalRoot')) document.body.insertAdjacentHTML('beforeend', '<div id="modalRoot"></div>');
  if (!__barePage){ try{ abandonedCartBanner(); }catch(e){} }
  try{ injectBottomNav(); }catch(e){}
  /* 💬 V71 (owner request) — the floating WhatsApp button is REMOVED.
     injectChrome() no longer injects it on any page. Every other WhatsApp
     entry point is untouched: the PDP "Order on WhatsApp" button, the shop
     bottom WhatsApp bar, the trust-section CTA, the pay page confirm button
     and the header call/chat links all still work. */

  document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) closeModal(); });
}

/* ═══════════════════════════════════════════════════════════════════════════
   V56 — EMBEDDED PRODUCT BOOTSTRAP
   The PRODUCTS initializer runs before some constants exist, so its own
   __PRODUCT_DATA merge can be a no-op. Here — at the very end of the file,
   when everything is initialised — the pre-rendered product is added for real,
   so /product/<ID>.html renders instantly with ZERO network requests.
   ═══════════════════════════════════════════════════════════════════════════ */
try{
  if (window.__PRODUCT_DATA && window.__PRODUCT_DATA.id){
    const __np = normalizeProduct(window.__PRODUCT_DATA);
    if (!PRODUCTS.some(p => String(p.id) === String(__np.id))) PRODUCTS.unshift(__np);
  }
}catch(e){}
