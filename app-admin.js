/* ============================================================================
   SK SAREES — admin.js (FRESH CLEAN REWRITE)
   PIN login · Orders (local + Firestore) · Products (add/bulk) ·
   Reviews (delete) · Dashboard
   ========================================================================== */
'use strict';
/* 🔐 V74 — ADMIN LOGIN: USERNAME + PASSWORD (owner's decision, 2026-08-16)
   V77 — THE LOCAL PASSWORD GATE NO LONGER EXISTS.

   V74 kept TWO doors: a local username+password hash that opened the panel, and
   Firebase Auth that opened the DATA. The owner therefore typed credentials
   twice ("login 1 thadava mattumthan kekkanum"), and rotating the password meant
   editing a hash into this publicly-downloadable file and re-uploading it.

   V77 leaves exactly ONE door: Firebase Auth. It persists its session, so a
   returning owner is asked nothing at all and a first visit is asked once.
   The real lock on the data was always server-side and is unchanged:
     · firebase/firestore.rules — orders/*, products/* and settings/* writes need
       isAdmin(); reads of /orders are admin-only.
     · isAdmin() = the signed-in uid is in ownerUids().
   Removed with the gate: ADMIN_USER, ADMIN_PW_HASH, LOGIN_KEY, LOGIN_DAYS,
   LOGIN_MAX_TRIES, LOGIN_LOCK_MS, credHash(), normUser(), ADMIN_GATE, the
   PIN_GATE alias and SK_ADMIN.newHash(). The retired credentials are
   deliberately NOT written down here — this file is publicly downloadable. */

/* ── Firebase Auth (compat SDK, loaded only on /admin.html) ─────────────── */
/* ==================== 🔑 V77 — FIREBASE IS THE ONLY DOOR ====================
   Nothing to rotate in this file any more: the password lives in Firebase Auth
   and the owner resets it in Firebase Console → Authentication → Users, or via
   ADMIN_AUTH.changePassword() from the phone.

   The session key of the removed V74 gate is cleared once on boot (see
   LOGIN_KEY_LEGACY in adminInit) so no stale "logged in" hint survives. */
const LOGIN_KEY_LEGACY = 'sk_admin_login_v74';   /* V74 session, cleared once on boot */

const ADMIN_AUTH = {
  _mod: null,
  _uid: '',
  /* 🔌 V66 BUGFIX — this loader tried ONE CDN (gstatic) with a 4-second cap
     while its own comment promised 6s. On a slow mobile connection, or on any
     network that throttles gstatic, the auth SDK simply never arrived — and the
     Products tab then reported "⚠️ Firebase SDK load ஆகல / CDN block
     ஆகிருக்கலாம்", sending the owner chasing an internet problem that did not
     exist. It now uses the SAME three CDNs data.js already trusts for Firestore,
     gives each script 9s, and shares ONE in-flight promise so several callers
     never start parallel downloads. `_errs` keeps the real reason for the UI. */
  _errs: [],
  _p: null,
  ready(){
    if (this._mod) return Promise.resolve(this._mod);
    if (this._p) return this._p;
    this._p = this._load().then(m => { this._p = null; return m; }, () => { this._p = null; return null; });
    return this._p;
  },
  async _load(){
    if (typeof FIREBASE_CONFIG === 'undefined'){
      this._errs = ['FIREBASE_CONFIG missing — data.js not loaded'];
      this._failed = true; return null;
    }
    if (window.firebase && window.firebase.auth){
      try{ if (!window.firebase.apps.length) window.firebase.initializeApp(FIREBASE_CONFIG); }catch(e){}
      this._failed = false; this._mod = window.firebase; return this._mod;
    }
    const bases = [
      'https://www.gstatic.com/firebasejs/10.12.2/',
      'https://unpkg.com/firebase@10.12.2/',
      'https://cdn.jsdelivr.net/npm/firebase@10.12.2/',
    ];
    const host = s => { try{ return s.split('/')[2]; }catch(e){ return s; } };
    const load = src => new Promise((res, rej) => {
      const t = document.createElement('script');
      const timer = setTimeout(() => { try{ t.remove(); }catch(e){} rej(new Error('timeout 9s — ' + host(src))); }, 9000);
      t.src = src; t.async = true;
      t.onload = () => { clearTimeout(timer); res(); };
      t.onerror = () => { clearTimeout(timer); try{ t.remove(); }catch(e){} rej(new Error('blocked — ' + host(src))); };
      document.head.appendChild(t);
    });
    this._errs = [];
    for (const b of bases){
      try{
        if (!(window.firebase && window.firebase.app)) await load(b + 'firebase-app-compat.js');
        if (!(window.firebase && window.firebase.auth)) await load(b + 'firebase-auth-compat.js');
        if (window.firebase && window.firebase.auth) break;
      }catch(e){ this._errs.push(String((e && e.message) || e).slice(0, 90)); }
    }
    if (!(window.firebase && window.firebase.auth)){
      if (!this._errs.length) this._errs.push('no CDN returned firebase-auth-compat.js');
      this._failed = true; return null;
    }
    try{ if (!window.firebase.apps.length) window.firebase.initializeApp(FIREBASE_CONFIG); }catch(e){}
    this._failed = false;
    this._mod = window.firebase;
    return this._mod;
  },
  /* 🩺 set by signIn() when the e-mail+password was CORRECT but the account is
     missing the `admin: true` claim — the login screen shows a help panel for it */
  _lastReason: '',
  async signIn(email, pass){
    const fb = await this.ready();
    if (!fb) throw new Error('Auth SDK unavailable — check your internet.');
    const cred = await fb.auth().signInWithEmailAndPassword(email, pass);
    const tok = await cred.user.getIdTokenResult(true);   /* force a fresh token — a claim granted 1 min ago may still be cached */
    if (tok.claims && tok.claims.admin === true){ this._lastReason = ''; return cred.user; }
    await fb.auth().signOut();
    this._lastReason = 'no-claim';
    this._uid = (cred.user && cred.user.uid) || '';
    throw new Error('This account is not an admin.');
  },
  async signOut(){ try{ const fb = await this.ready(); if (fb) await fb.auth().signOut(); }catch(e){} },
  /* 🔑 change the admin password from the phone — no Firebase Console needed.
     Firebase asks for a recent login; if the session is old we re-authenticate
     with the current password first and then retry automatically. */
  async changePassword(currentPass, newPass){
    const fb = await this.ready();
    if (!fb) throw new Error('Login service unavailable — check your internet.');
    const auth = fb.auth();
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error('Please sign in again.');
    if (String(newPass || '').length < 8) throw new Error('New password must be at least 8 characters.');
    if (newPass === currentPass) throw new Error('The new password must be different.');
    try{
      await user.updatePassword(newPass);
      return true;
    }catch(e){
      if (e && e.code === 'auth/requires-recent-login'){
        const cred = fb.auth.EmailAuthProvider.credential(user.email, currentPass);
        await user.reauthenticateWithCredential(cred);
        await user.updatePassword(newPass);
        return true;
      }
      throw e;
    }
  },
  async current(){
    const fb = await this.ready();
    if (!fb) return null;
    return new Promise(res => {
      const un = fb.auth().onAuthStateChanged(async u => {
        un();
        if (!u) return res(null);
        try{ const t = await u.getIdTokenResult(); res((t.claims && t.claims.admin === true) ? u : null); }
        catch(e){ res(null); }
      });
    });
  },
};

/* ══════════════════════════════════════════════════════════════════════════
   ☁️ V72 — ONE SHARED CLOUD SESSION FOR THE WHOLE ADMIN CONSOLE
   Owner report: "admin la orders load agala, missing or insufficient permission
   nu kamikuthu" and "product delete work agave matenguthu".

   Both have the same cause. Firestore decides with isAdmin(), which needs a
   SIGNED-IN uid that the rules allow. Until now only the Products tab ever asked
   for a sign-in (admin-products.js `connect()`), so:
     · the Orders tab read `orders` with request.auth == null  → refused
     · product delete fired from a device that had never connected → refused
       and the old toast blamed the rules, which were ALSO wrong (see
       firestore.rules: `orders get,list` was `if false` for everybody).

   ADMIN_CONNECT is that one session, shared by every tab. Firebase Auth is a
   singleton, so admin-products.js's own `currentUser()` sees the same user —
   connecting once in either place connects the console.

   Deliberately NOT using ADMIN_AUTH.signIn(): that one demands the `admin:true`
   custom claim and SIGNS YOU OUT without it. The owner's path is ownerUids()
   in the rules, which needs no Cloud Function and no service account, so this
   signs in with e-mail + password and then reports the uid + the exact rule.
   ══════════════════════════════════════════════════════════════════════════ */
const ADMIN_CONNECT = {
  _busy: false,
  _unsubOrders: null,
  _listenersStarted: false,
  /* the signed-in Firebase user, or null */
  user(){
    try{
      const fb = (window.firebase && window.firebase.auth) ? window.firebase : null;
      if (!fb) return null;
      return fb.auth().currentUser || null;
    }catch(e){ return null; }
  },
  uid(){ const u = this.user(); return u ? String(u.uid || '') : ''; },
  email(){ const u = this.user(); return u ? String(u.email || '') : ''; },
  connected(){ return !!this.user(); },
  /* the exact two functions the owner pastes into Console → Firestore → Rules */
  rulesSnippet(){
    const uid = this.uid() || 'PASTE-YOUR-UID';
    return "function ownerUids() { return ['" + uid + "']; }\n" +
           "function isAdmin() {\n" +
           "  return request.auth != null &&\n" +
           "    (request.auth.token.admin == true ||\n" +
           "     ownerUids().hasAny([request.auth.uid]));\n" +
           "}";
  },
  /* Sign in. Returns Promise<user|null>. Opens a dialog only when needed. */
  ensure(force){
    if (!force && this.connected()) return Promise.resolve(this.user());
    if (this._busy) return Promise.resolve(null);
    this._busy = true;
    const finish = u => { this._busy = false; return u; };
    return (typeof ADMIN_AUTH !== 'undefined' && ADMIN_AUTH && ADMIN_AUTH.ready
              ? ADMIN_AUTH.ready() : Promise.resolve(null))
      .then(fb => {
        if (!(fb && fb.auth)) { finish(null); adminCloudDialog('sdk'); return null; }
        if (!force && this.connected()){ finish(null); return this.user(); }
        return new Promise(res => {
          adminCloudDialog('login', (email, pass, say) => {
            fb.auth().signInWithEmailAndPassword(email, pass).then(cred => {
              const u = cred && cred.user;
              try{ closeModal(); }catch(e){}
              finish(u);
              try{ adminCloudConnected(); }catch(e){}
              res(u);
            }).catch(err => {
              const code = String((err && err.code) || '');
              say(String((err && err.message) || 'Sign-in failed') + (code ? '  (' + code + ')' : ''), true);
            });
          });
        });
      })
      .catch(() => { finish(null); return null; });
  },
  signOut(){
    try{
      if (window.firebase && window.firebase.auth) window.firebase.auth().signOut();
    }catch(e){}
  },
};

/* the dialog itself — plain admin markup, works one-handed on a phone */
function adminCloudDialog(kind, onGo){
  const uid = ADMIN_CONNECT.uid(), email = ADMIN_CONNECT.email();
  let body = '';
  if (kind === 'sdk'){
    body = '<div class="ac-card"><h3>⚠️ Firebase Auth SDK load ஆகல</h3>' +
      '<p class="ac-mut">Orders / Products cloud-க்கு sign-in ஆக முடியல. Internet இல்லாம இருக்கலாம், அல்லது CDN block ஆகியிருக்கலாம்.</p>' +
      '<button type="button" class="btn btn-maroon ac-btn" data-acclose>மூடு</button></div>';
  } else if (kind === 'rules'){
    body = '<div class="ac-card"><h3>🔑 உங்க uid — rules-ல paste பண்ணுங்க</h3>' +
      '<p class="ac-mut">Sign-in ஆகிடுச்சு. இப்போ Firestore rules-ல இந்த uid-ஐ சேர்த்தா தான் Orders படிக்கவும் Products delete/save பண்ணவும் முடியும்.</p>' +
      (email ? '<p class="ac-kv"><b>Account</b><span>' + esc(email) + '</span></p>' : '') +
      '<p class="ac-kv"><b>UID</b><span class="ac-uid" id="acUid">' + esc(uid || '—') + '</span></p>' +
      '<ol class="ac-steps">' +
        '<li>Firebase Console → <b>Firestore Database → Rules</b></li>' +
        '<li>இருக்கற <code>function ownerUids()</code> + <code>function isAdmin()</code> ரெண்டையும் கீழ இருக்கறதால மாத்துங்க</li>' +
        '<li><b>Publish</b> அழுத்துங்க</li>' +
        '<li>இங்க திரும்பி <b>🔄 Retry</b> அழுத்துங்க</li>' +
      '</ol>' +
      '<pre class="ac-pre" id="acRule">' + esc(ADMIN_CONNECT.rulesSnippet()) + '</pre>' +
      '<button type="button" class="btn btn-maroon ac-btn" id="acCopy">📋 Copy this rule</button>' +
      '<button type="button" class="btn btn-outline ac-btn" data-acclose>மூடு</button></div>';
  } else {
    body = '<div class="ac-card"><h3>☁️ Connect to Firebase <span class="ac-tag">one time</span></h3>' +
      '<p class="ac-mut">Orders-ஐ Firestore-ல இருந்து படிக்கவும், products-ஐ save/delete பண்ணவும் உங்க admin account வேணும். இந்த device-ல ஒரு தடவை மட்டும்.</p>' +
      '<label class="ac-lab">Admin e-mail</label>' +
      '<input id="acEmail" type="email" autocomplete="username" inputmode="email" placeholder="you@gmail.com">' +
      '<label class="ac-lab">Password</label>' +
      '<input id="acPass" type="password" autocomplete="current-password" placeholder="password">' +
      '<p class="ac-msg" id="acMsg"></p>' +
      '<button type="button" class="btn btn-maroon ac-btn" id="acGo">Connect</button>' +
      '<button type="button" class="btn btn-ghost ac-btn" data-acclose>இப்போ வேணாம்</button>' +
      '<p class="ac-mut ac-small">Admin page PIN வேற — இது Firestore permission-க்கு மட்டும். Firebase Console → Authentication → Users-ல இந்த e-mail create பண்ணியிருக்கணும்.</p></div>';
  }
  try{ openModal(body); }catch(e){ return; }
  const root = document.getElementById('modalRoot') || document.body;
  const closeBtns = root.querySelectorAll('[data-acclose]');
  Array.prototype.forEach.call(closeBtns, b => b.addEventListener('click', () => { try{ closeModal(); }catch(e){} }));
  const cp = root.querySelector('#acCopy');
  if (cp) cp.addEventListener('click', () => {
    const pre = root.querySelector('#acRule');
    const txt = pre ? pre.textContent : ADMIN_CONNECT.rulesSnippet();
    try{ copyText(txt); }catch(e){}
    try{
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).catch(() => {});
    }catch(e){}
    cp.textContent = '✅ Copied!';
    setTimeout(() => { try{ cp.textContent = '📋 Copy this rule'; }catch(e){} }, 2200);
  });
  const go = root.querySelector('#acGo');
  if (go && typeof onGo === 'function'){
    const msg = root.querySelector('#acMsg');
    const say = (t, bad) => { if (msg){ msg.textContent = t || ''; msg.style.color = bad ? '#b3261e' : '#0e7d46'; } };
    const fire = () => {
      const em = root.querySelector('#acEmail'), pw = root.querySelector('#acPass');
      const email = String((em && em.value) || '').trim(), pass = String((pw && pw.value) || '');
      if (!email || !pass) return say('E-mail + password ரெண்டும் வேணும்.', true);
      go.disabled = true; go.textContent = 'Connecting…';
      onGo(email, pass, (t, bad) => { go.disabled = false; go.textContent = 'Connect'; say(t, bad); });
    };
    go.addEventListener('click', fire);
    const pw = root.querySelector('#acPass');
    if (pw) pw.addEventListener('keydown', e => { if (e.key === 'Enter') fire(); });
  }
}

/* called right after a successful sign-in: restart the cloud listeners so the
   Orders tab fills in without a page reload */
function adminCloudConnected(){
  try{ adminStartCloud(); }catch(e){}
  try{
    if (typeof window.SKPM !== 'undefined' && window.SKPM && window.SKPM.reload) window.SKPM.reload(true);
  }catch(e){}
  try{ toast('☁️ Connected as ' + (ADMIN_CONNECT.email() || ADMIN_CONNECT.uid().slice(0, 8))); }catch(e){}
  /* the rules still have to allow this uid — tell him immediately, not later */
  try{ setTimeout(() => { if (ADMIN_CONNECT.connected()) adminCloudDialog('rules'); }, 700); }catch(e){}
}

/* ============================ 🔔 NEW-ORDER ALERTS ============================
   When a NEW order (or lead) arrives on the admin page, show a browser
   notification + toast + beep — so the owner never misses an order. */
let __seenOrders = (() => { try{ return JSON.parse(localStorage.getItem('sk_admin_seen_orders') || '[]'); }catch(e){ return []; } })();
let __seenLeads = (() => { try{ return JSON.parse(localStorage.getItem('sk_admin_seen_leads') || '[]'); }catch(e){ return []; } })();
function __saveSeenOrders(){ try{ localStorage.setItem('sk_admin_seen_orders', JSON.stringify(__seenOrders.slice(-200))); }catch(e){} }
function __saveSeenLeads(){ try{ localStorage.setItem('sk_admin_seen_leads', JSON.stringify(__seenLeads.slice(-200))); }catch(e){} }
function __beep(){
  try{
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    [880, 1174].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.4);
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 0.45);
    });
  }catch(e){}
}
function notifyAdmin(title, body, tag){
  /* browser notification (if allowed) */
  try{
    if ('Notification' in window && Notification.permission === 'granted'){
      new Notification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
    }
  }catch(e){}
  /* in-page toast + beep so it is never missed */
  try{ toast('🔔 ' + title + (body ? ' — ' + body : '')); }catch(e){}
  try{ __beep(); }catch(e){}
}
function enableAdminAlerts(){
  if (!('Notification' in window)){ toast('⚠️ This browser does not support notifications'); return; }
  Notification.requestPermission().then(p => {
    toast(p === 'granted' ? '🔔 Order alerts ON — new orders will notify you!' : '⚠️ Notifications blocked — enable in browser settings');
  }).catch(() => {});
}
function watchNewOrders(list){
  try{
    (list || []).forEach(o => {
      const id = o && o.id;
      if (!id || __seenOrders.indexOf(id) !== -1) return;
      __seenOrders.push(id);
      const c = o.customer || {};
      const t = o.totals || {};
      const items = (o.items || []).map(i => i.name).join(', ');
      notifyAdmin('🛒 New Order! ' + (o.id || ''), (c.name || '') + ' • ' + money(t.grand || 0) + (c.phone ? ' • ' + c.phone : '') + (items ? ' • ' + items : ''), 'new-order');
    });
    __saveSeenOrders();
  }catch(e){}
}
function watchNewLeads(list){
  try{
    (list || []).forEach(l => {
      const key = (l && (l.lid || (l.phone + '|' + (l.date || '')))) || '';
      if (!key || __seenLeads.indexOf(key) !== -1) return;
      __seenLeads.push(key);
      notifyAdmin('📋 New Lead!', (l.name || '') + ' • ' + (l.phone || '') + (l.code ? ' • ' + l.code : ''), 'new-lead');
    });
    __saveSeenLeads();
  }catch(e){}
}
/* 🧾 COURIER LABEL — print/download a shipping label for an order:
   From: SK Sarees (store) • To: customer address • product details. */
function printOrderLabel(id){
  try{
    const o = adminAllOrders().find(x => x.id === id);
    if (!o){ toast('⚠️ Order not found'); return; }
    const c = o.customer || {};
    /* 🧾 SIMPLE COURIER LABEL — from-address → to-address ONLY
       (order details removed on request 2026-09-06) */
    const label = '<!doctype html><html><head><meta charset="utf-8"><title>Courier Label ' + esc(o.id) + '</title>' +
      '<style>' +
      'body{font-family:Arial,sans-serif;margin:0;padding:18px;color:#000}' +
      '.label{border:2px solid #000;border-radius:10px;padding:16px;max-width:760px;margin:0 auto}' +
      'h2{margin:0 0 12px;font-size:1.3rem}' +
      '.box{border:1px solid #999;border-radius:8px;padding:14px;margin-bottom:14px}' +
      '.box b{font-size:1.1rem;display:block;margin-bottom:6px}' +
      '.box p{margin:3px 0;font-size:1.02rem;line-height:1.6}' +
      '.from{background:#f0f0f0}' +
      '.to{background:#fff8e1;border:2px solid #000;text-align:center}' +
      '.to .box, .to p{text-align:center}' +
      '.to-h{font-size:1rem;letter-spacing:1px}' +
      '.to-name{font-weight:bold;font-size:1.35rem;margin:4px 0}' +
      '.to-addr{font-weight:normal;font-size:1.05rem;line-height:1.6;margin:4px 0}' +
      '.to-pin{font-weight:bold;font-size:1.2rem;margin:6px 0 2px}' +
      '.to-phone{font-weight:bold;font-size:1.2rem;margin:2px 0}' +
      '.foot{margin-top:12px;font-size:.8rem;text-align:center;color:#444}' +
      '@media print{body{padding:0}.label{border-radius:0}}' +
      '</style></head><body><div class="label">' +
      '<h2>📦 SK Sarees — Courier Label</h2>' +
      '<div class="box from"><b>FROM — SK SAREES</b>' +
        '<p>2/130, Thoothanoor, Edanganasalai, Salem, Tamil Nadu 637502</p>' +
        '<p>📞 +91 78679 15699</p></div>' +
      '<div class="box to"><b class="to-h">To:</b>' +
        '<p class="to-name">' + esc(c.name || '') + '</p>' +
        '<p class="to-addr">' + esc(c.address || '') + '</p>' +
        '<p class="to-pin">PIN: ' + esc(c.pincode || '') + '</p>' +
        '<p class="to-phone">📞 ' + esc(c.phone || '') + '</p></div>' +
      '<p class="foot">Order: ' + esc(o.id) + ' • SK Sarees • www.sksaree.shop</p>' +
      '</div><script>window.onload = function(){ setTimeout(function(){ window.print(); }, 400); };<\/script></body></html>';
    const win = window.open('', '_blank', 'width=820,height=900');
    if (win){ win.document.write(label); win.document.close(); }
    else { toast('⚠️ Pop-up blocked — allow pop-ups for this site'); }
  }catch(e){ toast('⚠️ Could not open label'); }
}
/* 🔄 24-HR LIVE SYNC — any edit in the admin (this tab, another tab, or another
   device via Firestore) reflects immediately: storage events, focus, and a
   periodic refresh keep orders + products + resellers + leads live. */
function enableLiveSync(){
  try{
    window.addEventListener('storage', () => { if (document.visibilityState === 'visible') refreshAdminTab(); });
    window.addEventListener('focus', () => { refreshAdminTab(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAdminTab(); });
    setInterval(() => { try{ if (document.visibilityState === 'visible') refreshAdminTab(); }catch(e){} }, 60000);
  }catch(e){}
}
function refreshAdminTab(){
  try{
    /* ⌨️ V66 — the 60-second live refresh rebuilds the whole tab. When the owner
       is mid-word in the Orders search box (or picking a date) that stole the
       focus and wiped the typing, so skip this tick and let the next one in. */
    if (adminTab === 'orders'){
      const ae = document.activeElement;
      if (ae && ae.closest && ae.closest('.oo-tools')) return;
    }
    if (adminTab === 'manual'){ try{ moPaintRecent(); }catch(e){} return; }   /* V46: keep the link card visible */
    if (adminTab === 'orders'){ renderFilters(); renderOrderList(); }
    else if (adminTab === 'products') renderProducts();
    else if (adminTab === 'resellers') renderResellers();
    else if (adminTab === 'leads') renderLeads();
    else if (adminTab === 'push') renderPush();
    else if (adminTab === 'coupons') renderCoupons();
    else if (adminTab === 'feed') renderFeed();
  }catch(e){}
}
async function adminInit(){
  /* 🔧 standalone admin: openModal needs #modalRoot + close wiring */
  try{
    if (!document.getElementById('modalRoot')) document.body.insertAdjacentHTML('beforeend', '<div id="modalRoot"></div><div class="toast" id="toast"></div>');
    document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  }catch(e){}
  /* Standalone admin: do not inject customer website header/footer. */
  try{ renderCartBadge(); }catch(e){}
  try{ Store.orders.forEach(dispatchOrder); Store.saveOrders(); }catch(e){}
  try{ purgeOldOrders(30); }catch(e){}   /* auto-delete orders older than 30 days */
  try{ Sync.run(); }catch(e){}
  /* Admin Products: Firestore is the only source. Never merge GitHub catalog or local product cache. */
  if (document.body && document.body.dataset.page === 'admin'){ try{ PRODUCTS = []; localStorage.removeItem('sk_products'); localStorage.removeItem('sk_products_cloud'); Sync.pullProducts(); }catch(e){} }
  /* 🔑 V77 — ONE LOGIN, EVER. The V74 local gate is gone; Firebase Auth is the
     only door. It restores a saved session on every visit, so a returning owner
     is asked nothing and a first visit is asked exactly once.

     We must WAIT for the session to restore: `currentUser` is null until
     onAuthStateChanged fires — which is precisely why a synchronous local gate
     existed before; deciding on the synchronous value would re-ask every visit.
     So: show a neutral boot shell now; on the FIRST auth event WITH a user enter
     the panel; on an event with NO user show the single sign-in form; and if a
     slow restore delivers a user AFTER the form appeared, the same listener
     still enters the panel, so a slow network can never strand him. */
  try{ localStorage.removeItem('sk_admin_pin_v60'); }catch(e){}   /* dead V60 PIN */
  try{ localStorage.removeItem(LOGIN_KEY_LEGACY); }catch(e){}     /* dead V74 session */
  try{ renderAdminBoot(); }catch(e){}
  try{
    ADMIN_AUTH.ready().then(fb => {
      if (!fb || !fb.auth){ renderAdminLogin('Sign-in service could not load. Check the internet connection and reload.'); return; }
      let loginShown = false;
      const un = fb.auth().onAuthStateChanged(u => {
        if (u){ try{ un(); }catch(e){} adminEnter(u); return; }
        if (!loginShown){ loginShown = true; renderAdminLogin(''); }
      });
    }).catch(() => { try{ renderAdminLogin('Sign-in service could not load. Check the internet connection and reload.'); }catch(e2){} });
  }catch(e){
    try{ renderAdminLogin('Sign-in service could not load. Check the internet connection and reload.'); }catch(e2){}
  }
}document.addEventListener('DOMContentLoaded', adminInit);


/* ============================ 🩺 LOGIN HELP PANEL ============================
   Same words as the real cause, so the owner never has to guess:
     · wrong password        → reset in Firebase Console
     · not an admin          → claim missing; the panel prints the DONE-FOR-YOU
                               copy button with the exact commands + the uid,
                               and the one-click fix if the callable function
                               `setAdminClaim` is deployed.
     · too many attempts     → wait                                             */
function showAdminHelp(e){
  const box = document.getElementById('admHelp');
  if (!box) return;
  const code = (e && e.code) || '';
  const reason = ADMIN_AUTH._lastReason || '';
  const mail = ADMIN_AUTH._lastEmail || String((document.getElementById('admEmail')||{}).value || '').trim();
  const uid = ADMIN_AUTH._uid || '<uid>';
  if (!code && !reason){ box.style.display = 'none'; return; }
  const card = (title, body) =>
    '<div style="text-align:left;margin-top:12px;padding:12px;border:1.5px solid var(--line);border-radius:12px;background:#fff8f0">' +
      '<b style="font-size:.95rem">' + title + '</b><div class="muted small" style="margin-top:6px">' + body + '</div></div>';

  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/invalid-login-credentials'){
    box.innerHTML = card('❌ E-mail அல்லது password தவறு', 'Firebase Console → <b>Authentication → Users</b> → account → <b>Reset password</b>. (Password யாருக்கும் தெரியலைனா இதுதான் வழி.)');
  } else if (code === 'auth/too-many-requests'){
    box.innerHTML = card('⏳ நிறைய தடவை முயற்சி', '10–15 நிமிடம் காத்திருந்து மறுபடி try பண்ணுங்க.');
  } else if (code === 'auth/network-request-failed'){
    box.innerHTML = card('📶 Network', 'Internet check பண்ணி மறுபடி try பண்ணுங்க.');
  } else if (reason === 'no-claim'){
    box.innerHTML = card('⚠️ Password சரி — ஆனா இந்த account-க்கு admin உரிமை இல்லை',
      'Firebase-ல <b>admin: true</b> claim ஒரு தடவை மட்டும் கொடுக்கணும் (couple minutes). ' +
      'உங்க uid: <code style="background:#fff;padding:1px 5px;border-radius:5px">' + uid + '</code>' +
      '<div style="margin-top:8px">' +
        '<button type="button" class="btn btn-maroon" id="admClaimTry" style="font-size:.85rem;padding:9px 14px">⚡ Auto fix try பண்ணு</button> ' +
        '<button type="button" class="btn" id="admCopyCmd" style="font-size:.85rem;padding:9px 14px">📋 Laptop command copy</button>' +
      '</div>' +
      '<p id="admClaimMsg" class="muted small" style="margin-top:8px"></p>');
    const c1 = document.getElementById('admCopyCmd');
    if (c1) c1.addEventListener('click', async () => {
      const cmd = 'cd firebase/functions && npm install && GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json node scripts/grant-admin.js ' + (mail || 'you@example.com');
      try{ await navigator.clipboard.writeText(cmd); c1.textContent = '✅ copied'; }
      catch(_){ c1.textContent = cmd; }
      setTimeout(() => { c1.textContent = '📋 Laptop command copy'; }, 2500);
    });
    const c2 = document.getElementById('admClaimTry');
    if (c2) c2.addEventListener('click', async () => {
      const msg = document.getElementById('admClaimMsg');
      c2.disabled = true; c2.textContent = 'Trying…';
      try{
        const fb = await ADMIN_AUTH.ready();
        if (!fb.functions) throw new Error('functions-not-loaded');
        const fn = fb.app().functions('asia-south1').httpsCallable('setAdminClaim');
        const r = await fn({});
        if (msg) msg.textContent = '✅ Admin உரிமை கிடைச்சது! மறுபடி sign in பண்ணுங்க (10 sec).';
        c2.textContent = '✅ Done';
      }catch(err){
        const m = (err && err.message) || '';
        if (msg) msg.textContent = (/not/i.test(m) && /function|internal|unavailable/i.test(m))
          ? '⚙️ Auto-fix server இன்னும் deploy ஆகல — கீழே "📋 Laptop command" use பண்ணுங்க (one time).'
          : '⚙️ Auto-fix இப்போ இல்லை — "📋 Laptop command" வழி ஒரு தடவை ஓட்டுங்க.';
        c2.disabled = false; c2.textContent = '⚡ Auto fix try பண்ணு';
      }
    });
  } else {
    box.style.display = 'none';
  }
  if (box.innerHTML) box.style.display = 'block';
}

/* ═══════════════════════ 🚪 V77 — THE ONE AND ONLY DOOR ═══════════════════════
   Three pieces replace the old local login AND the old "Step 2 of 2 — connect
   your Google account" banner:
     renderAdminBoot()   neutral shell while the Firebase session restores
     adminEnter(user)    the single post-login path (panel + watchers), guarded
     renderAdminLogin()  the only credential prompt in the whole console

   Deliberately NOT used: ADMIN_AUTH.signIn(). It demands the `admin: true`
   custom claim and SIGNS THE OWNER OUT when it is absent. The owner's working
   path is ownerUids() in firestore.rules — no Cloud Function, no service
   account — so this signs in with plain e-mail + password, exactly like
   ADMIN_CONNECT.ensure() already does.                                     */
let __adminEntered = false;
function renderAdminBoot(){
  const app = document.getElementById('adminApp'); if (!app) return;
  app.innerHTML = '<div class="adml-wrap"><div class="adml-spin" aria-hidden="true"></div>' +
    '<p class="adml-note">Restoring your session…</p></div>';
}
function adminEnter(u){
  if (__adminEntered){ try{ renderAdmin(); }catch(e){} return; }   /* never double the watchers */
  __adminEntered = true;
  try{ LS.set('sk_admin', '1'); }catch(e){}   /* device hint only — never the gate */
  try{ window.__adminUser = { email: (u && u.email) || ADMIN_CONNECT.email() || '', login: true }; }catch(e){}
  renderAdmin();
  try{ seedFirestoreCollections(); }catch(e){}
  /* 🚚 auto-delivery watcher (every 30s) */
  try{ setTimeout(adminAutoDeliver, 4000); setInterval(adminAutoDeliver, 30000); }catch(e){}
  /* 🔄 24-hr live sync */
  try{ enableLiveSync(); }catch(e){}
}
function renderAdminLogin(msg){
  const app = document.getElementById('adminApp'); if (!app) return;
  app.innerHTML = '<div class="adml-wrap">' +
    '<div class="adml-mark">🔐</div>' +
    '<h1 class="adml-h">Store Admin</h1>' +
    '<p class="adml-sub">Sign in once — this device stays signed in.</p>' +
    '<form id="admlForm" autocomplete="on" novalidate>' +
      '<label class="adml-l" for="admlEmail">Email</label>' +
      '<input id="admlEmail" name="username" type="email" inputmode="email" autocapitalize="none" ' +
        'autocorrect="off" spellcheck="false" autocomplete="username" placeholder="name@example.com">' +
      '<label class="adml-l" for="admlPw">Password</label>' +
      '<input id="admlPw" name="password" type="password" autocomplete="current-password" placeholder="••••••••">' +
      '<p class="adml-err" id="admlErr" role="alert"></p>' +
      '<button type="submit" class="adml-go" id="admlGo">Sign in</button>' +
    '</form>' +
    '<p class="adml-help">Forgot it? Reset in Firebase Console → Authentication → Users.</p>' +
    '</div>';
  const err = m => { const el = document.getElementById('admlErr'); if (el) el.textContent = m || ''; };
  if (msg) err(msg);
  const eIn = document.getElementById('admlEmail');
  const pIn = document.getElementById('admlPw');
  const btn = document.getElementById('admlGo');
  let tries = 0, lockedUntil = 0;
  /* Firebase rate-limits repeated failures server-side; this small client cooldown
     only stops the owner hammering his own lockout on a mis-set keyboard. */
  const fail = m => {
    tries++;
    if (tries >= 5){
      lockedUntil = Date.now() + 60000; tries = 0;
      if (btn) btn.disabled = true;
      err('🔒 60 second lock — too many attempts.');
      setTimeout(() => { if (btn) btn.disabled = false; err(''); }, 60000);
      if (pIn) pIn.value = '';
      return;
    }
    err('❌ ' + (m || 'Sign-in failed.') + '  (' + tries + '/5)');
    if (pIn){ pIn.value = ''; try{ pIn.focus(); }catch(e){} }
  };
  const go = ev => {
    if (ev) ev.preventDefault();
    if (Date.now() < lockedUntil) return;
    const em = String((eIn && eIn.value) || '').trim();
    const pw = String((pIn && pIn.value) || '');
    if (!em){ err('Email needed.'); if (eIn) try{ eIn.focus(); }catch(e){} return; }
    if (!pw){ err('Password needed.'); if (pIn) try{ pIn.focus(); }catch(e){} return; }
    if (btn){ btn.disabled = true; btn.textContent = 'Signing in…'; }
    ADMIN_AUTH.ready().then(fb => {
      if (!fb || !fb.auth){ fail('Sign-in service could not load. Check the internet connection.'); return; }
      return fb.auth().signInWithEmailAndPassword(em, pw).then(cred => {
        /* onAuthStateChanged calls adminEnter too; calling it here as well means a
           listener hiccup can never leave the owner on the form after a good sign-in.
           adminEnter() is guarded, so the double call is harmless. */
        adminEnter(cred && cred.user);
      }).catch(e2 => {
        if (btn){ btn.disabled = false; btn.textContent = 'Sign in'; }
        fail(String((e2 && e2.message) || 'Sign-in failed.'));
      });
    }).catch(() => { if (btn){ btn.disabled = false; btn.textContent = 'Sign in'; } fail('Sign-in service could not load.'); });
  };
  /* ONE submit listener: the native form path gives Enter-to-submit and lets
     password managers recognise the flow. Click/keydown listeners would double-fire. */
  const form = document.getElementById('admlForm');
  if (form) form.addEventListener('submit', go);
  setTimeout(() => { try{ eIn.focus(); }catch(e){} }, 120);
}

let adminTab = 'orders';
/* ── V66 Orders tab state ───────────────────────────────────────────────── */
let orderFilter = 'all';        /* 'all' | 'k:<group>' | a status key          */
let orderPage = 1;              /* load-more pagination                        */
let orderSearch = '';           /* order id / customer name / mobile / SKU     */
let orderPay = 'all';           /* all | upi | cod | paid | unpaid             */
let orderFrom = '';             /* yyyy-mm-dd, inclusive                       */
let orderTo = '';               /* yyyy-mm-dd, inclusive                       */
let orderSort = 'newest';       /* newest | oldest | high | low                */
let ordersCloudErr = '';        /* honest Firestore failure text ('' = healthy)*/
let ordersLoaded = false;       /* the first cloud snapshot has arrived        */
let ooFocusSearch = false;      /* restore focus after a toolbar rebuild       */
const statusBusy = new Set();   /* ⏳ duplicate status-write guard (per order) */
const ORDER_PAGE_SIZE = 10;
let prodSearch = '';         /* Products tab: search query */
let prodPage = 1;            /* Products tab: pagination */
let prodCategory = 'all';     /* Products category filter */
let prodMin = '';             /* V30: price filter — min ₹ */
let prodMax = '';             /* V30: price filter — max ₹ */
const PROD_PAGE_SIZE = 1000; /* show all Firestore products in admin */
let revPage = 1;             /* Reviews tab: pagination */
const REV_PAGE_SIZE = 10;

/* ☁️ V72 — lifted out of renderAdmin() so it can be RE-RUN after a sign-in.
   Firestore refuses an anonymous orders listener (rules: orders get,list =
   isAdmin()), so the first pass normally ends in ordersCloudErr and the tab
   shows only this device's orders. Once ADMIN_CONNECT.ensure() resolves with a
   real user this runs again and the cloud orders appear with no page reload.
   The previous orders listener is unsubscribed first, so re-running never
   stacks two snapshots. */
function adminStartCloud(){
  if (!FS.enabled()) return;
  try{
    if (ADMIN_CONNECT._unsubOrders){ ADMIN_CONNECT._unsubOrders(); ADMIN_CONNECT._unsubOrders = null; }
  }catch(e){}
    const pill = document.getElementById('cloudPill');
    /* 👀 V71 — the pill now also reports the product-view counter, because the
       owner needs to see whether views are reaching Firestore at all. If any
       write was refused on this device it says so and names the fix. */
    const viewPillText = () => {
      let fails = 0, err = '';
      try{ fails = parseInt(localStorage.getItem('sk_view_fails') || '0', 10) || 0; }catch(e){}
      try{ err = localStorage.getItem('sk_view_last_err') || ''; }catch(e){}
      return fails > 0
        ? ' · 👁 views NOT saved (' + (fails > 999 ? '999+' : fails) + ' refused' +
          (err ? ': ' + String(err).slice(0, 40) : '') + ' — publish firebase/firestore.rules)'
        : '';
    };
    FS.onStatus = (st) => {
      if (pill) pill.textContent = (st === 'on' ? '🟢 Cloud sync on' : '💾 Saved on device') + viewPillText();
    };
    try{ if (pill) pill.textContent = pill.textContent + viewPillText(); }catch(e){}
    /* Cloud orders stay in a RUNTIME list (fsOrders) — they are NEVER written
       into Store.orders / sk_orders, so the admin device's own "My Orders"
       page still shows only this device's orders. Admin view merges both. */
    /* 📡 V66 — the second argument is the honest error channel: if Firestore
       refuses or the network drops, the Orders tab says so (and shows only this
       device's orders) instead of silently pretending everything is fine. */
    ADMIN_CONNECT._unsubOrders = FS.listenOrders(list => {
      fsOrders = (list && list.length ? list : []).filter(o => !adminDeletedOrder(o && o.id));
      fsOrders.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      ooMergeClaims(fsOrders, fsClaims);   /* 💳 V67 */
      ordersLoaded = true; ordersCloudErr = '';
      watchNewOrders(fsOrders);                    /* 🔔 new order alert */
      if (adminTab === 'orders'){ renderFilters(); renderOrderList(); }
    }, err => {
      if (!err){ ordersLoaded = true; ordersCloudErr = ''; return; }
      ordersCloudErr = String((err && err.message) || err).slice(0, 140);
      ordersLoaded = true;
      if (adminTab === 'orders'){ renderFilters(); renderOrderList(); }
    });
    /* 💳 V67 — customer payment claims, fetched once (no extra listener) */
    try{ FS.listClaims().then(l => { fsClaims = l || []; ooMergeClaims(fsOrders, fsClaims); if (adminTab === 'orders'){ renderFilters(); renderOrderList(); } }).catch(() => {}); }catch(e){}
    /* local device orders also trigger the alert */
    try{
      Store.orders.forEach(o => { if (o && o.id && __seenOrders.indexOf(o.id) === -1){ __seenOrders.push(o.id); notifyAdmin('🛒 New Order! ' + o.id, ((o.customer||{}).name||'') + ' • ' + money((o.totals||{}).grand||0), 'new-order'); } });
      __saveSeenOrders();
    }catch(e){}
    FS.listenReviews(list => { fsReviews = list || []; if (adminTab === 'reviews') renderReviews(); });
    FS._getDb().then(db => {
      if (!db) return;
      db.collection('abandoned').onSnapshot(snap => {
        const l = []; snap.forEach(x => l.push(Object.assign({}, x.data(), { device: x.id })));
        fsAbandoned = l; if (adminTab === 'push') renderPush();
      }, () => {});
      db.collection('resellers').onSnapshot(snap => {
        const l = []; snap.forEach(x => l.push(Object.assign({}, x.data(), { code: x.id })));
        fsResellers = l; if (adminTab === 'resellers') renderResellers();
      }, () => {});
      db.collection('leads').onSnapshot(snap => {
        const l = []; snap.forEach(x => l.push(Object.assign({}, x.data(), { lid: x.id })));
        fsLeads = l; watchNewLeads(l);             /* 🔔 new lead alert */
        if (adminTab === 'leads') renderLeads();
      }, () => {});
    }).catch(() => {});
    FS._getDb().catch(() => {});
}

/* ☁️ V75 (owner audit, root cause #3) — "STEP 2 OF 2".
   The password gate unlocks the interface; it does NOT sign anybody into
   Firebase. Firestore authorisation comes from a separate Google sign-in
   (ADMIN_CONNECT.ensure -> isAdmin() in firestore.rules). Without it the
   Orders tab is empty and the console looks broken even though nothing is.
   This banner is the missing instruction. It renders once, at the top of the
   whole console (outside #tabBody, so switching tabs cannot hide it), and
   adminCloudConnected() removes it the moment the sign-in succeeds.
   Deliberately NOT dismissible: an empty Orders list with a hidden reason is
   exactly the failure the owner just reported. */
/* ☁️ V77 — the "Step 2 of 2 — connect your Google account" banner is GONE. With a
   single Firebase door, signing in IS connecting; there is no second step to nag
   about and no device can be "in the panel but not connected" any more. Kept as a
   function returning '' because older builds referenced it, and an empty string
   leaves the layout exactly as a connected owner always saw it. */
function adminConnectBanner(){ return ''; }

function renderAdmin(){
  const app = document.getElementById('adminApp'); if (!app) return;
  /* 🚚 V77 — NEW SHELL. Three groups, THIRTEEN facilities. The previous bar had
     nine buttons while switchTab() understood thirteen: Leads, Push, Meta Ads and
     Status Posts were complete features with NO way to reach them — no button and
     no overflow menu, and leads/push were even re-rendered on data arrival for a
     screen nobody could open. The rebuild brief ("already iruka ella vasathiyum
     venum") makes exposing all thirteen the acceptance test.

     ids are unchanged (tabOrders … tabResellers) and the four orphans gain
     tabLeads / tabPush / tabMetaads / tabStatus, so every existing binding, test
     and switchTab() call still resolves. Navigation is ONE delegated listener on
     #admNav, so re-rendering the shell can never leak duplicate handlers.      */
  const GROUPS = [
    ['Sales',     [['orders','📋','Orders'], ['dashboard','📊','Dashboard'], ['manual','📝','Manual Order'], ['coupons','🎟️','Coupons'], ['resellers','💰','Resellers']]],
    ['Catalogue', [['products','🛍️','Products'], ['bulk','📥','Bulk Edit'], ['feed','📦','Catalog'], ['reviews','⭐','Reviews']]],
    ['Marketing', [['leads','🧲','Leads'], ['push','🔔','Push'], ['metaads','📣','Meta Ads'], ['status','📲','Status Posts']]]
  ];
  const TABID = { orders:'tabOrders', dashboard:'tabDashboard', manual:'tabManual', coupons:'tabCoupons',
                  resellers:'tabResellers', products:'tabProducts', bulk:'tabBulk', feed:'tabFeed',
                  reviews:'tabReviews', leads:'tabLeads', push:'tabPush', metaads:'tabMetaads', status:'tabStatus' };
  const nav = GROUPS.map(g =>
    '<div class="adm-grp"><span class="adm-grp-h">' + g[0] + '</span><div class="adm-grp-b">' +
    g[1].map(t =>
      '<button type="button" class="admin-tab' + (adminTab === t[0] ? ' on' : '') + '" id="' + TABID[t[0]] +
      '" data-admtab="' + t[0] + '"><span class="at-ic">' + t[1] + '</span><span class="at-tx">' + t[2] + '</span></button>'
    ).join('') + '</div></div>').join('');
  /* header shows WHO is signed in — with one door there is no second identity
     to reconcile, so the e-mail IS the Firebase account. Escaped: it is data. */
  const who = String(ADMIN_CONNECT.email() || 'signed in').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  app.innerHTML =
    '<div class="admin-top"><div><span class="admin-eyebrow">SK SAREES • STORE CONTROL</span><h1>Store Admin</h1>' +
      '<p class="admin-sub">One login, every tool — orders, catalogue and marketing.</p></div>' +
    '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-outline btn-sm" id="btnAlerts" style="width:auto;min-width:0;padding:5px 10px;font-size:.72rem">🔔 Alerts</button>' +
      /* ☁️ the cloud-sync status pill adminStartCloud() writes into (:689).
         It shipped in every build since V66; the V77 shell must not drop it. */
      '<span class="sync-pill online" id="cloudPill">💾 Saved on device</span>' +
      '<button type="button" class="btn btn-outline btn-sm" id="logoutBtn" style="width:auto;min-width:0;padding:5px 10px;font-size:.72rem">Logout · ' + who + '</button>' +
    /* ⚠️ that </div> closes .admin-top itself. The banner is
       position:relative + overflow:hidden in style.css, so if the nav and the tab
       body end up INSIDE it, the banner covers them and eats every tap. */
    '</div></div>' +
    '<nav class="adm-nav" id="admNav" aria-label="Admin sections">' + nav + '</nav>' +
    '<div id="tabBody"></div>';
  /* Pull custom Firestore categories once for the admin category manager. */
  try{ if(FS.enabled()) FS._getDb().then(db=>{ if(!db)return; db.collection('categories').get().then(q=>{ q.forEach(d=>{const c=d.data()||{}; if(c.slug && !CATEGORIES.some(x=>x.slug===c.slug)) CATEGORIES.push(c); }); }); }).catch(()=>{}); }catch(e){}
  const navEl = document.getElementById('admNav');
  if (navEl) navEl.addEventListener('click', e => {
    const b = e.target.closest('[data-admtab]');
    if (b){ e.preventDefault(); switchTab(b.getAttribute('data-admtab')); }
  });
  /* 🔑 V77 — logout ends the FIREBASE session, which is now the only session.
     The V74 local cookie had nothing left to clear. */
  document.getElementById('logoutBtn').addEventListener('click', () => {
    const lb = document.getElementById('logoutBtn');
    if (lb){ lb.disabled = true; lb.textContent = 'Signing out\u2026'; }
    __adminEntered = false;
    try{ LS.set('sk_admin', '0'); }catch(e){}
    /* ⚠️ ADMIN_CONNECT.signOut() does NOT return its promise, and reloading
       straight after it races Firebase's own persistence write — the owner could
       be signed back in instantly. Await the real thing, capped at 2.5s so an
       offline/hung SDK can never leave him staring at a dead button. */
    let done = false;
    const finish = () => { if (done) return; done = true; try{ location.reload(); }catch(e){} };
    setTimeout(finish, 2500);
    try{
      const fb = window.firebase;
      const p = (fb && fb.auth) ? fb.auth().signOut() : null;
      if (p && p.then) p.then(finish, finish); else finish();
    }catch(e){ finish(); }
  });
  const ab = document.getElementById('btnAlerts');
  if (ab) ab.addEventListener('click', () => enableAdminAlerts());
  /* Firestore: quiet status + live orders/reviews */
  ordersLoaded = !FS.enabled();   /* 💾 device-only mode has nothing to wait for */
  adminStartCloud();   /* ☁️ V72 — restartable cloud listeners */
  const seedBtn = document.getElementById('seedDb');
  if (seedBtn) seedBtn.addEventListener('click', () => {
    seedFirestoreCollections();
    const sm = document.getElementById('seedMsg');
    if (sm) sm.innerHTML = '<b style="color:var(--green)">✅ Database synced — collections created/updated.</b>';
    toast('🗄️ Firestore collections synced');
  });
  switchTab('orders');
}

function switchTab(t){
  adminTab = t;
  ['tabOrders','tabManual','tabProducts','tabBulk','tabReviews','tabResellers','tabFeed','tabCoupons','tabDashboard','tabLeads','tabPush','tabMetaads','tabStatus'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('on', id === 'tab' + t[0].toUpperCase() + t.slice(1));
  });
  const body = document.getElementById('tabBody'); if (!body) return;
  try{
    if (t === 'orders'){ renderFilters(); renderOrderList(); }
    else if (t === 'manual'){ renderManualOrder(); }
    else if (t === 'products') renderProducts();
    else if (t === 'bulk') renderBulkManager();
    else if (t === 'reviews') renderReviews();
    else if (t === 'coupons') renderCoupons();
    else if (t === 'resellers') renderResellers();
    else if (t === 'feed') renderFeed();
    else if (t === 'leads') renderLeads();
    else if (t === 'push') renderPush();
    else if (t === 'metaads') renderMetaAds();
    else if (t === 'status') renderStatusPosts();
    else if (t === 'dashboard') renderDashboard();
  }catch(e){ body.innerHTML = '<div class="empty"><div class="e-ic">⚠️</div><b>Could not load</b></div>'; }
}

function renderDashboard(){
  const all = adminAllOrders();
  const o = all;
  const sales = o.reduce((s2, x) => s2 + ((x.totals || {}).grand || 0), 0);
  const dayMap = {}; const weekMap = {};
  o.forEach(x => {
    const d = new Date(x.date || x.createdAt || 0);
    if (isNaN(d.getTime())) return;
    const dayKey = d.toISOString().slice(0, 10);
    dayMap[dayKey] = (dayMap[dayKey] || 0) + ((x.totals || {}).grand || 0);
    const wk = new Date(d.getFullYear(), 0, 1);
    const weekNo = Math.ceil((((d - wk) / 864e5) + wk.getDay() + 1) / 7);
    const wkKey = d.getFullYear() + '-W' + String(weekNo).padStart(2, '0');
    weekMap[wkKey] = (weekMap[wkKey] || 0) + ((x.totals || {}).grand || 0);
  });
  const dayKeys = Object.keys(dayMap).sort().slice(-14);
  const weekKeys = Object.keys(weekMap).sort().slice(-8);
  const barChart = (keys, map) => {
    const vals = keys.map(k => map[k] || 0);
    const max = Math.max.apply(null, vals.concat([1]));
    return '<div style="display:flex;align-items:flex-end;gap:6px;height:130px;padding-top:8px">' + keys.map((k, i) => {
      const h = Math.max(3, Math.round((vals[i] / max) * 110));
      return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0"><div style="width:100%;background:linear-gradient(180deg,var(--maroon),var(--maroon-d));border-radius:6px 6px 0 0;height:' + h + 'px" title="' + esc(k) + ': ' + money(vals[i]) + '"></div><span style="font-size:.58rem;color:var(--muted);white-space:nowrap;overflow:hidden;max-width:100%">' + esc(k.slice(5)) + '</span></div>';
    }).join('') + '</div>';
  };
  const prodMap = {};
  o.forEach(x => (x.items || []).forEach(i => {
    prodMap[i.id] = prodMap[i.id] || { name: i.name, qty: 0, rev: 0 };
    prodMap[i.id].qty += (i.qty || 1);
    prodMap[i.id].rev += ((i.price || 0) * (i.qty || 1));
  }));
  const topProds = Object.values(prodMap).sort((a, b) => b.rev - a.rev).slice(0, 8);
  const rsMap = {};
  o.forEach(x => { if (x.reseller && x.reseller.code){ rsMap[x.reseller.code] = rsMap[x.reseller.code] || { name: x.reseller.name, phone: x.reseller.phone, orders: 0, margin: 0 }; rsMap[x.reseller.code].orders += 1; rsMap[x.reseller.code].margin += (x.margin || 0); } });
  const topRs = Object.values(rsMap).sort((a, b) => b.margin - a.margin).slice(0, 8);
  document.getElementById('tabBody').innerHTML =
    '<div class="stat-row">' +
      '<div class="stat-chip"><b>' + o.length + '</b><small>Orders</small></div>' +
      '<div class="stat-chip"><b>₹' + sales.toLocaleString('en-IN') + '</b><small>Sales</small></div>' +
      '<div class="stat-chip"><b>' + o.filter(x => (x.status || 'placed') === 'placed').length + '</b><small>New</small></div>' +
      '<div class="stat-chip"><b>' + o.filter(x => (x.status || 'placed') === 'pending').length + '</b><small>Pending</small></div>' +
      '<div class="stat-chip"><b>' + o.filter(x => (x.status || 'placed') === 'confirmed').length + '</b><small>Confirmed</small></div>' +
      '<div class="stat-chip"><b>' + o.filter(x => (x.status || 'placed') === 'shipped').length + '</b><small>Shipped</small></div>' +
      '<div class="stat-chip"><b>' + o.filter(x => (x.status || 'placed') === 'delivered').length + '</b><small>Delivered</small></div>' +
    '</div>' +
    '<div class="form-card" style="margin-top:14px"><h3>📈 Revenue — last 14 days</h3>' + barChart(dayKeys, dayMap) + '</div>' +
    '<div class="form-card" style="margin-top:14px"><h3>📊 Revenue — last 8 weeks</h3>' + barChart(weekKeys, weekMap) + '</div>' +
    '<div style="display:grid;gap:14px;grid-template-columns:1fr;margin-top:14px">' +
      '<div class="form-card"><h3>📊 Saree Engagement Rankings — Likes • Views • Time Spent</h3><div id="rankBox"><p class="muted small">Loading rankings…</p></div></div>' +
      '<div class="form-card"><h3>🏆 Top Products</h3>' + (topProds.length
        ? topProds.map((p, i) => '<div style="display:flex;justify-content:space-between;gap:8px;font-size:.82rem;padding:7px 0;border-bottom:1px dashed var(--line)"><span><b>' + (i + 1) + '.</b> ' + esc(p.name) + ' <span class="muted">×' + p.qty + '</span></span><b>' + money(p.rev) + '</b></div>').join('')
        : '<p class="small muted">No sales yet.</p>') + '</div>' +
      '<div class="form-card"><h3>💰 Best Resellers</h3>' + (topRs.length
        ? topRs.map((r, i) => '<div style="display:flex;justify-content:space-between;gap:8px;font-size:.82rem;padding:7px 0;border-bottom:1px dashed var(--line)"><span><b>' + (i + 1) + '.</b> ' + esc(r.name) + ' <span class="muted">' + esc(r.phone) + ' • ' + r.orders + ' orders</span></span><b style="color:var(--green)">' + money(r.margin) + '</b></div>').join('')
        : '<p class="small muted">No reseller sales yet.</p>') + '</div>' +
    '</div>' +
    '<div class="form-card" style="margin-top:14px"><h3>🗄️ Firestore Collections</h3>' +
      '<p class="small muted">Collections in your project: <b>admins • cart • categories • counters • customers • inventory • orders • products • promos • reviews • resellers • settings</b></p>' +
      '<button type="button" class="btn btn-outline btn-sm" id="seedDb" style="width:auto;min-width:200px;margin-top:8px">🛠️ Setup / Sync Database</button>' +
      '<p class="small" id="seedMsg" style="margin-top:6px"></p></div>' +
    '<div class="form-card" style="margin-top:14px"><h3>ℹ️ How to run the store</h3>' +
      '<p class="small muted">1. Orders placed on this device appear here instantly (local + Firestore sync).<br>' +
      '2. Update status → WhatsApp the customer confirmation / delivery reminder.<br>' +
      '3. When shipped, dispatch date + ETA (7 days) auto-capture; auto-Delivered after ETA.<br>' +
      '4. Manage products (add / bulk / XML feed), coupons, resellers &amp; reviews.</p></div>';
  try{ renderEngagementRankings(); }catch(e){}
}

/* 🚚 AUTO-DELIVERY (admin): any shipped order whose 7-day window has passed is
   auto-marked delivered (local + Firestore) — the owner never has to remember. */

/* ============================ 📊 ENGAGEMENT RANKINGS ============================
   Top sarees by ❤️ likes, 👀 views and ⏱ time spent — collected from every
   visitor on the reels page (Firestore: reel_stats/likes → c=likes, v=views,
   d=watch-seconds). Rendered on the Dashboard. */
async function renderEngagementRankings(){
  const box = document.getElementById('rankBox');
  if (!box) return;
  try{
    if (!FS.enabled()){ box.innerHTML = '<p class="muted small">Firestore not connected.</p>'; return; }
    const db = await FS._getDb();
    if (!db){ box.innerHTML = '<p class="muted small">Firestore not connected.</p>'; return; }
    const snap = await db.collection('reel_stats').doc('likes').get();
    const data = snap.exists ? (snap.data() || {}) : {};
    const likes = data.c || {}, views = data.v || {}, dwell = data.d || {};
    const nameOf = (pid) => {
      const p = (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).find(x => String(x.id) === String(pid));
      return p ? p.name : pid;
    };
    const imgOf = (pid) => {
      const p = (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).find(x => String(x.id) === String(pid));
      return p ? p.img : '';
    };
    const topList = (map, unit, emoji) => {
      const rows = Object.keys(map)
        .map(pid => ({ pid, n: +map[pid] || 0 }))
        .filter(x => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .slice(0, 10);
      if (!rows.length) return '<p class="muted small">No data yet — rankings fill as customers watch & like reels. 🎞️</p>';
      const max = rows[0].n || 1;
      return rows.map((r, i) => {
        const im = imgOf(r.pid);
        return '<div style="display:flex;align-items:center;gap:9px;padding:7px 0;border-bottom:1px dashed var(--line)">' +
          '<b style="flex:0 0 22px;color:var(--maroon)">' + (i + 1) + '.</b>' +
          (im ? '<img src="' + esc(im) + '" alt="" style="width:38px;height:38px;object-fit:cover;border-radius:8px" onerror="this.style.display=\'none\'">' : '') +
          '<span style="flex:1;min-width:0;font-size:.8rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(String(nameOf(r.pid)).slice(0, 44)) + '</span>' +
          '<span style="flex:0 0 40%;max-width:150px;height:7px;background:var(--bg);border-radius:99px;overflow:hidden"><i style="display:block;height:100%;width:' + Math.max(4, Math.round((r.n / max) * 100)) + '%;background:linear-gradient(90deg,var(--gold-l),var(--gold));border-radius:99px"></i></span>' +
          '<b style="flex:0 0 auto;color:var(--maroon);font-size:.8rem">' + emoji + ' ' + (unit === 's' ? Math.round(r.n / 60) + 'm ' + (r.n % 60) + 's' : r.n.toLocaleString('en-IN')) + '</b>' +
        '</div>';
      }).join('');
    };
    box.innerHTML =
      '<p class="small muted" style="margin:0 0 8px">🎞️ Collected live from the reels page — every visitor\'s likes, views & watch time.</p>' +
      '<div style="display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">' +
        '<div><b style="font-size:.85rem">❤️ Most Liked</b>' + topList(likes, '', '❤️') + '</div>' +
        '<div><b style="font-size:.85rem">👀 Most Viewed</b>' + topList(views, '', '👀') + '</div>' +
        '<div><b style="font-size:.85rem">⏱️ Most Time Spent</b>' + topList(dwell, 's', '⏱️') + '</div>' +
      '</div>';
  }catch(e){
    box.innerHTML = '<p class="muted small">Could not load rankings.</p>';
  }
}

function adminAutoDeliver(){
  try{
    let changed = 0;
    adminAllOrders().forEach(o => {
      if (o.status !== 'shipped') return;
      const by = o.deliverBy || (o.dispatchedAt ? new Date(new Date(o.dispatchedAt).getTime() + 7 * 864e5).toISOString() : '');
      if (!by || Date.now() < new Date(by).getTime()) return;
      o.status = 'delivered';
      o.deliveredAt = o.deliveredAt || new Date().toISOString();
      const fi = (fsOrders || []).findIndex(x => x.id === o.id);
      if (fi >= 0) fsOrders[fi] = o;
      else Store.saveOrders();
      if (FS.enabled()) FS.updateStatus(o.id, 'delivered', { deliveredAt: o.deliveredAt }).catch(() => {});
      changed++;
      notifyAdmin('🚚 Auto-Delivered', o.id + ' — 7-day window passed', 'auto-deliver');
    });
    if (changed && adminTab === 'orders'){ renderFilters(); renderOrderList(); }
  }catch(e){}
}
function adminDeletedOrder(id){ try{ return JSON.parse(localStorage.getItem('sk_deleted_orders') || '[]').map(String).includes(String(id)); }catch(e){ return false; } }
function rememberAdminDeletedOrder(id){ try{ const a=JSON.parse(localStorage.getItem('sk_deleted_orders') || '[]'); if(!a.map(String).includes(String(id))) a.push(String(id)); localStorage.setItem('sk_deleted_orders',JSON.stringify(a.slice(-1000))); }catch(e){} }
function adminAllOrders(){
  /* 🔎 V66 — 30 days is the DEFAULT window, but a date-range filter must be
     able to reach older orders, so orderAgeCap() widens it to whatever the
     owner actually asked for (and never beyond 3 years). */
  const ageCap = orderAgeCap();
  const localMap = {};
  try{ Store.orders.forEach(o => { if (o && o.id && !adminDeletedOrder(o.id)) localMap[o.id] = o; }); }catch(e){}
  const merged = [];
  try{
    (fsOrders || []).forEach(f => {
      try{ if (f && f.id && !adminDeletedOrder(f.id) && orderAgeDays(f) <= ageCap) merged.push(Object.assign({}, f, localMap[f.id] || {})); }catch(e){}
    });
    try{
      Store.orders.forEach(o => {
        if (o && o.id && !adminDeletedOrder(o.id) && orderAgeDays(o) <= ageCap && !merged.some(x => x.id === o.id)) merged.push(o);
      });
    }catch(e){}
  }catch(e){}
  merged.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return merged;
}
/* ============================ 🧾 V66 — ORDERS COMMAND CENTER ============================
   Complete redesign of the admin Orders tab (owner brief, 2026-08-16).

   WHAT DID NOT CHANGE — deliberately:
     · the order objects themselves (Firestore `fsOrders` merged with this
       device's `Store.orders`), their ids, items, customer, totals, payment
       fields and every timestamp;
     · how an order is created (checkout / pay page / manual order are untouched);
     · `updateStatus()`'s side effects: V47 payment sync, the ONE real Purchase
       fire (V37 `__purchaseTracked` guard), `dispatchOrder()`, the +7-day
       auto-deliver window, reseller margin confirm/cancel, `FS.updateStatus()`
       and the auto WhatsApp follow-up.

   WHAT IS NEW: KPI counts, search + date-range + payment + status filters,
   sorting, a 10-status workflow with a progress timeline, order details, an
   editable order, a real printable/downloadable invoice, skeletons, an honest
   cloud-error strip and a duplicate-write guard.

   Accent #3B82F6 is scoped to this tab only — the rest of the admin console
   keeps the V63 teal (owner decision, 2026-08-16).
   ======================================================================================== */
const ORDER_STATUSES = [
  ['placed',           'New',              '🆕', 1],
  ['pending',          'Payment Pending',  '⏳', 1],
  ['confirmed',        'Confirmed',        '✅', 2],
  ['processing',       'Processing',       '🧵', 3],
  ['packed',           'Packed',           '📦', 4],
  ['shipped',          'Shipped',          '🚚', 5],
  ['out_for_delivery', 'Out for Delivery', '🛵', 6],
  ['delivered',        'Delivered',        '✔️', 7],
  ['cancelled',        'Cancelled',        '❌', 0],
  ['returned',         'Returned',         '↩️', 0],
];
/* the happy path a parcel walks; used for the progress timeline */
const ORDER_FLOW = ['placed', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
/* which timestamp proves each step really happened */
const ORDER_WHEN = {
  placed: o => o.date || o.createdAt,
  confirmed: o => o.confirmedAt || o.paidAt,
  processing: o => o.processingAt,
  packed: o => o.packedAt,
  shipped: o => o.dispatchedAt,
  out_for_delivery: o => o.outForDeliveryAt || o.ofdAt,
  delivered: o => o.deliveredAt,
  cancelled: o => o.cancelledAt,
  returned: o => o.returnedAt,
};
/* header tiles. `keys` null = "everything"; otherwise the statuses it counts. */
/* KPI groups are prefixed `k:` so they can never collide with a status key
   ('shipped' as a TILE means shipped + out-for-delivery; 'shipped' as a CHIP
   means shipped only — two different filters, two different values). */
const ORDER_KPI = [
  ['all',          'Total',      '📦', null],
  ['k:awaiting',   'Pending',    '⏳', ['placed', 'pending']],
  ['k:working',    'Processing', '🧵', ['confirmed', 'processing', 'packed']],
  ['k:shipped',    'Shipped',    '🚚', ['shipped', 'out_for_delivery']],
  ['k:delivered',  'Delivered',  '✔️', ['delivered']],
  ['k:cancelled',  'Cancelled',  '❌', ['cancelled', 'returned']],
];

function ooSt(k){
  const s = String(k || 'placed');
  const hit = ORDER_STATUSES.find(x => x[0] === s);
  /* an unknown legacy value is never silently rewritten — it keeps its own key
     so saving the form cannot corrupt an order we do not recognise */
  if (hit) return { k: hit[0], n: hit[1], ic: hit[2], step: hit[3] };
  return { k: s, n: s.replace(/_/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase()), ic: '📦', step: 1 };
}
function ooStatusKey(o){ return ooSt((o && o.status) || 'placed').k; }
function ooLabel(k){ return ooSt(k).n; }
function ooIcon(k){ return ooSt(k).ic; }
function ooStep(k){ return ooSt(k).step; }
function ooQty(o){ try{ return (o.items || []).reduce((s, i) => s + (+i.qty || 1), 0); }catch(e){ return 0; } }
function ooGrand(o){ try{ return +((o.totals || {}).grand || 0); }catch(e){ return 0; } }
function ooDay(o){
  const raw = (o && (o.date || o.createdAt)) || '';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function ooAgo(o){
  const raw = (o && (o.date || o.createdAt)) || '';
  const d = new Date(raw); if (isNaN(d.getTime())) return '';
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + ' min ago';
  const h = Math.round(mins / 60);
  if (h < 24) return h + ' hr ago';
  const dd = Math.round(h / 24);
  return dd + (dd === 1 ? ' day ago' : ' days ago');
}
/* payment badge — the V65 contract is untouched: paidClaimed is only the
   customer's word, paidConfirmed is set by the owner. */
/* 💳 V67 — the UPI / UTR reference the customer typed on the pay page.
   It is proof-of-payment metadata for the owner, never a verification. */
function ooUpiRef(o){
  try{
    const r = String((o && (o.upiRef || o.utr || o.upiReference || o.paymentRef)) || '').trim();
    return r ? r : '';
  }catch(e){ return ''; }
}
function ooPayState(o){
  const upi = String((o && o.payment) || '') === 'upi';
  if (!upi) return { k: 'cod', cls: 'oo-p-cod', txt: '💵 COD (legacy)' };
  if (o.paidConfirmed) return { k: 'paid', cls: 'oo-p-paid', txt: '✅ Paid — verified' };
  if (o.paymentRejected) return { k: 'unpaid', cls: 'oo-p-bad', txt: '❌ Payment failed' };
  if (o.paidClaimed || o.paymentClaimed) return { k: 'unpaid', cls: 'oo-p-claim', txt: '🔔 Customer says paid — VERIFY' };
  return { k: 'unpaid', cls: 'oo-p-wait', txt: '💳 Payment not done' };
}
function ooFullAddress(c){
  c = c || {};
  const tail = [c.city, c.district, c.state].filter(x => String(x || '').trim()).map(x => String(x).trim());
  return [String(c.address || '').trim()].concat(tail).filter(Boolean).join(', ') +
    (c.pincode ? ' — ' + String(c.pincode).trim() : '');
}
function ooPhone(c){ return String(((c || {}).phone || '')).replace(/\D/g, ''); }

/* ────────────────────────── filtering + sorting pipeline ────────────────────────── */
function ooKpiCounts(all){
  const c = {};
  ORDER_STATUSES.forEach(s => { c[s[0]] = 0; });
  let other = 0, paid = 0, unpaid = 0, revenue = 0;
  (all || []).forEach(o => {
    const k = ooStatusKey(o);
    if (c[k] === undefined){ c[k] = 1; other++; } else c[k]++;
    const ps = ooPayState(o);
    if (ps.k === 'paid') paid++; else unpaid++;
    if (o.paidConfirmed && k !== 'cancelled' && k !== 'returned') revenue += ooGrand(o);
  });
  return { byStatus: c, other: other, paid: paid, unpaid: unpaid, revenue: Math.round(revenue) };
}
function ooMatches(o){
  /* status / KPI group */
  const k = ooStatusKey(o);
  if (orderFilter !== 'all'){
    if (String(orderFilter).indexOf('k:') === 0){
      const grp = ORDER_KPI.find(x => x[0] === orderFilter);
      if (!grp || !grp[3] || grp[3].indexOf(k) < 0) return false;
    } else if (k !== orderFilter) return false;
  }
  /* payment */
  if (orderPay !== 'all'){
    const ps = ooPayState(o);
    if (orderPay === 'upi' || orderPay === 'cod'){ if (String(o.payment || '') !== orderPay) return false; }
    else if (orderPay === 'paid'){ if (ps.k !== 'paid') return false; }
    else if (orderPay === 'unpaid'){ if (ps.k === 'paid') return false; }
  }
  /* date range (inclusive, device-local days) */
  if (orderFrom || orderTo){
    const day = ooDay(o);
    if (!day) return false;
    if (orderFrom && day < orderFrom) return false;
    if (orderTo && day > orderTo) return false;
  }
  /* search: order id / customer name / mobile (also matches the tail of a number) */
  const q = String(orderSearch || '').trim().toLowerCase();
  if (q){
    const c = o.customer || {};
    const hay = [o.id, c.name, c.phone, c.city, c.pincode, (c.address || '')]
      .concat((o.items || []).map(i => (i.name || '') + ' ' + (i.id || '') + ' ' + (i.sku || '')))
      .join(' ').toLowerCase();
    if (hay.indexOf(q) < 0) return false;
  }
  return true;
}
function ooSort(list){
  const arr = (list || []).slice();
  if (orderSort === 'oldest') arr.sort((a, b) => String(a.date || a.createdAt || '').localeCompare(String(b.date || b.createdAt || '')));
  else if (orderSort === 'high') arr.sort((a, b) => ooGrand(b) - ooGrand(a) || String(b.date || '').localeCompare(String(a.date || '')));
  else if (orderSort === 'low') arr.sort((a, b) => ooGrand(a) - ooGrand(b) || String(b.date || '').localeCompare(String(a.date || '')));
  else arr.sort((a, b) => String(b.date || b.createdAt || '').localeCompare(String(a.date || a.createdAt || '')));
  return arr;
}
function ooFiltered(all){ return ooSort((all || adminAllOrders()).filter(ooMatches)); }
function ooActiveFilterCount(){
  return (orderSearch ? 1 : 0) + (orderFilter !== 'all' ? 1 : 0) + (orderPay !== 'all' ? 1 : 0) +
    (orderFrom ? 1 : 0) + (orderTo ? 1 : 0) + (orderSort !== 'newest' ? 1 : 0);
}
function ooResetFilters(){
  orderSearch = ''; orderFilter = 'all'; orderPay = 'all'; orderFrom = ''; orderTo = ''; orderSort = 'newest'; orderPage = 1;
  renderFilters(); renderOrderList();
}
/* a date-range filter must be able to reach older orders, so the 30-day window
   widens to cover whatever the owner actually asked for (default stays 30). */
function orderAgeCap(){
  let cap = 30;
  try{
    if (orderFrom){ const d = new Date(orderFrom + 'T00:00:00'); if (!isNaN(d.getTime())) cap = Math.max(cap, Math.ceil((Date.now() - d.getTime()) / 864e5) + 1); }
    if (orderTo){ const d = new Date(orderTo + 'T00:00:00'); if (!isNaN(d.getTime())) cap = Math.max(cap, Math.ceil((Date.now() - d.getTime()) / 864e5) + 1); }
  }catch(e){}
  return Math.min(1095, cap);
}

/* ────────────────────────── skeletons / empty / error ────────────────────────── */
function ooSkeleton(n){
  let out = '';
  for (let i = 0; i < (n || 3); i++){
    out += '<div class="order-card oo-card oo-sk" aria-hidden="true">' +
      '<div class="oo-sk-l oo-sk-hd"></div>' +
      '<div class="oo-sk-row"><span class="oo-sk-l" style="width:38%"></span><span class="oo-sk-l" style="width:22%"></span></div>' +
      '<div class="oo-sk-row"><span class="oo-sk-l" style="width:70%"></span></div>' +
      '<div class="oo-sk-row"><span class="oo-sk-l" style="width:52%"></span><span class="oo-sk-l" style="width:26%"></span></div>' +
    '</div>';
  }
  return out;
}
function ooEmpty(){
  const filtered = ooActiveFilterCount() > 0;
  return '<div class="empty oo-empty">' +
    '<div class="e-ic">' + (filtered ? '🔍' : '📭') + '</div>' +
    '<b>' + (filtered ? 'No orders match these filters' : 'No orders here yet') + '</b>' +
    '<span class="muted small">' + (filtered
      ? 'Search / date range / status / payment — ஏதாவது ஒண்ணு தான் இதுக்கு காரணம்.'
      : 'A new order will appear here the moment a customer checks out.') + '</span>' +
    (filtered ? '<button type="button" class="btn btn-outline btn-sm" id="ooClear" style="width:auto;margin-top:10px">✖ Clear all filters</button>' : '') +
  '</div>';
}
function ooCloudStrip(){
  /* ☁️ V72 — "missing or insufficient permissions" on the Orders tab had two
     causes and neither was visible: the tab never opened a Firebase Auth
     session, and firestore.rules read `orders: allow get, list: if false`
     (nobody, not even the owner). The rules are fixed; this banner is the
     other half — it tells the owner which of the three states he is in and
     gives the one-tap fix instead of a bare error string. */
  const denied = /permission[-_ ]?denied|PERMISSION_DENIED|Missing or insufficient/i.test(String(ordersCloudErr || ''));
  if (!ADMIN_CONNECT.connected()){
    return '<div class="oo-conn" role="status">' +
      '<b>☁️ Cloud orders-க்கு ஒரு தடவை connect ஆகணும்</b>' +
      '<span>Firestore orders-ஐ யாராலயும் படிக்க முடியாது — admin sign-in வேணும். ' +
        'கீழ இருக்கற button-ஐ அழுத்தி Firebase admin e-mail + password கொடுங்க (இந்த device-ல ஒரு தடவை மட்டும்).</span>' +
      (ordersCloudErr ? '<small>' + esc(ordersCloudErr) + '</small>' : '') +
      '<div class="oo-conn-b"><button type="button" class="oo-err-b oo-conn-go" id="ooConnect">☁️ Connect</button>' +
      '<button type="button" class="oo-err-b oo-conn-alt" id="ooRetry">🔄 Retry</button></div>' +
    '</div>';
  }
  if (denied){
    return '<div class="oo-conn oo-conn-key" role="status">' +
      '<b>🔑 Rules-ல உங்க uid இல்ல</b>' +
      '<span>Sign-in ஆகிடுச்சு (' + esc(ADMIN_CONNECT.email() || 'admin') + '), ஆனா Firestore இந்த uid-ஐ அனுமதிக்கல. ' +
        'உங்க uid-ஐ rules-ல சேர்த்தா Orders உடனே load ஆகும்.</span>' +
      '<code class="oo-conn-uid">' + esc(ADMIN_CONNECT.uid()) + '</code>' +
      /* ☁️ V72 — never swallow the raw Firestore error. Explaining the cause is
         not a licence to hide the evidence; both belong on screen. */
      (ordersCloudErr ? '<small>' + esc(ordersCloudErr) + '</small>' : '') +
      '<div class="oo-conn-b"><button type="button" class="oo-err-b oo-conn-go" id="ooRules">🔑 Fix rules</button>' +
      '<button type="button" class="oo-err-b oo-conn-alt" id="ooRetry">🔄 Retry</button></div>' +
    '</div>';
  }
  if (!ordersCloudErr) return '';
  return '<div class="oo-err" role="status">' +
    '<b>☁️ Firestore orders வரல</b>' +
    '<span>' + esc(ordersCloudErr) + '</span>' +
    '<small>இந்த device-ல save ஆன orders மட்டும் தான் இப்போ தெரியுது. Internet / rules சரியா இருந்தா தானா சரி ஆகும்.</small>' +
    '<button type="button" class="oo-err-b" id="ooRetry">🔄 Retry</button>' +
  '</div>';
}

/* ────────────────────────── the tab chrome (header + tools) ────────────────────────── */
function renderFilters(){
  const body = document.getElementById('tabBody'); if (!body) return;
  const all = adminAllOrders();
  const c = ooKpiCounts(all);
  const kpis = ORDER_KPI.map(([key, label, icon, keys]) => {
    const n = keys ? keys.reduce((s, k) => s + (c.byStatus[k] || 0), 0) : all.length;
    return '<button type="button" class="oo-kpi' + (orderFilter === key ? ' on' : '') + '" data-of="' + key + '" title="Show only ' + label + '">' +
      '<span class="oo-kpi-ic" aria-hidden="true">' + icon + '</span>' +
      '<span class="oo-kpi-n">' + n + '</span>' +
      '<span class="oo-kpi-l">' + label + '</span>' +
    '</button>';
  }).join('');

  const chips = [['all', '📦 All (' + all.length + ')']].concat(
    ORDER_STATUSES.map(s => [s[0], s[2] + ' ' + s[1] + ' (' + (c.byStatus[s[0]] || 0) + ')'])
  ).map(([k, l]) => '<button type="button" class="filter-chip oo-chip' + (orderFilter === k ? ' on' : '') + '" data-of="' + k + '">' + l + '</button>').join('');

  const presets = [['', 'All time'], ['0', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']].map(([d, l]) =>
    '<button type="button" class="oo-pre" data-oodays="' + d + '">' + l + '</button>').join('');

  body.innerHTML =
  '<section class="oo">' +
    '<header class="oo-head">' +
      '<div class="oo-head-t">' +
        '<h2 class="oo-title">Orders</h2>' +
        '<p class="oo-sub">' + all.length + ' orders in view · ' + c.paid + ' paid &amp; verified · ' + c.unpaid + ' awaiting payment · collected <b>' + money(c.revenue) + '</b></p>' +
      '</div>' +
      '<div class="oo-head-a">' +
        '<span class="oo-sync' + (FS.enabled() ? (ordersCloudErr ? ' bad' : ' ok') : ' off') + '">' +
          (FS.enabled() ? (ordersCloudErr ? '☁️ Cloud error' : (ordersLoaded ? '🟢 Live' : '🟡 Connecting…')) : '💾 Device only') +
        '</span>' +
        '<button type="button" class="oo-icobtn" id="ooRefresh" title="Refresh orders" aria-label="Refresh orders">⟳</button>' +
      '</div>' +
    '</header>' +
    '<div class="oo-kpis" role="group" aria-label="Order counts">' + kpis + '</div>' +
    '<div class="oo-tools">' +
      '<div class="oo-search">' +
        '<span class="oo-s-ic" aria-hidden="true">🔍</span>' +
        '<input id="orderSearch" type="search" placeholder="Search order ID, customer name or mobile…" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(orderSearch) + '" aria-label="Search orders">' +
        (orderSearch ? '<button type="button" class="oo-s-x" id="ooSearchX" aria-label="Clear search">✕</button>' : '') +
      '</div>' +
      '<div class="oo-row">' +
        '<label class="oo-fld"><span>From</span><input type="date" id="ooFrom" value="' + esc(orderFrom) + '" max="' + esc(orderTo || '') + '"></label>' +
        '<label class="oo-fld"><span>To</span><input type="date" id="ooTo" value="' + esc(orderTo) + '" min="' + esc(orderFrom || '') + '"></label>' +
        '<label class="oo-fld"><span>Payment</span><select id="ooPay">' +
          ['all:All payments', 'upi:UPI', 'cod:COD (legacy)', 'paid:Paid ✅', 'unpaid:Not paid'].map(x => {
            const [v, l] = x.split(':');
            return '<option value="' + v + '"' + (orderPay === v ? ' selected' : '') + '>' + l + '</option>';
          }).join('') +
        '</select></label>' +
        '<label class="oo-fld"><span>Sort</span><select id="ooSort">' +
          ['newest:Newest first', 'oldest:Oldest first', 'high:Amount — high to low', 'low:Amount — low to high'].map(x => {
            const [v, l] = x.split(':');
            return '<option value="' + v + '"' + (orderSort === v ? ' selected' : '') + '>' + l + '</option>';
          }).join('') +
        '</select></label>' +
      '</div>' +
      '<div class="oo-row oo-pres">' + presets +
        (ooActiveFilterCount() ? '<button type="button" class="oo-pre oo-pre-x" id="ooClear2">✖ Clear (' + ooActiveFilterCount() + ')</button>' : '') +
      '</div>' +
      '<div class="filter-chips oo-chips" role="group" aria-label="Filter by status">' + chips + '</div>' +
    '</div>' +
    ooCloudStrip() +
    '<div id="orderList" class="oo-list" aria-live="polite"></div>' +
    '<div class="oo-foot"><button type="button" class="btn btn-outline" id="moreOrders">Load more orders ↓</button>' +
      '<span class="oo-count" id="ooShown"></span></div>' +
  '</section>';

  /* ── wiring (the DOM is rebuilt on every render, so listeners die with it) ── */
  const si = document.getElementById('orderSearch');
  if (si){
    si.addEventListener('input', e => { orderSearch = e.target.value; orderPage = 1; renderOrderList(); });
    si.addEventListener('keydown', e => { if (e.key === 'Escape'){ orderSearch = ''; renderFilters(); renderOrderList(); } });
    if (ooFocusSearch){ try{ si.focus(); si.setSelectionRange(si.value.length, si.value.length); }catch(e){} ooFocusSearch = false; }
  }
  const sx = document.getElementById('ooSearchX');
  if (sx) sx.addEventListener('click', () => { orderSearch = ''; orderPage = 1; renderFilters(); renderOrderList(); });
  document.querySelectorAll('[data-of]').forEach(b => b.addEventListener('click', () => {
    orderFilter = b.dataset.of; orderPage = 1;
    document.querySelectorAll('[data-of]').forEach(x => x.classList.toggle('on', x === b || x.dataset.of === orderFilter));
    renderOrderList();
  }));
  const bind = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
  bind('ooFrom', 'change', e => { orderFrom = e.target.value; if (orderFrom && orderTo && orderFrom > orderTo) orderTo = orderFrom; orderPage = 1; renderFilters(); renderOrderList(); });
  bind('ooTo', 'change', e => { orderTo = e.target.value; if (orderFrom && orderTo && orderTo < orderFrom) orderFrom = orderTo; orderPage = 1; renderFilters(); renderOrderList(); });
  bind('ooPay', 'change', e => { orderPay = e.target.value; orderPage = 1; renderOrderList(); });
  bind('ooSort', 'change', e => { orderSort = e.target.value; orderPage = 1; renderOrderList(); });
  bind('ooRefresh', 'click', () => {
    ordersLoaded = false; ordersCloudErr = '';
    try{ if (FS.enabled()) FS._getDb(); }catch(e){}
    renderFilters(); renderOrderList();
    toast('⟳ Refreshing orders…');
  });
  /* ☁️ V72 — one shared cloud session for the whole console */
  bind('ooConnect', 'click', () => {
    /* ☁️ V77 — ONE door: a signed-in owner is by definition connected, so the old
       ensure(TRUE) here would re-open the Google account chooser for no reason.
       ensure(false) restores a genuinely-lost session and is a no-op otherwise;
       the cloud error itself is what restarting the listeners fixes. */
    try{
      const p = ADMIN_CONNECT.ensure(false);
      if (p && p.then) p.then(() => {
        ordersCloudErr = ''; ordersLoaded = false;
        try{ if (FS.enabled()){ FS._db = null; FS._loading = null; FS._getDb(); } }catch(e2){}
        try{ adminStartCloud(); }catch(e2){}
        renderFilters(); renderOrderList();
      });
    }catch(e){ toast('⚠️ Connect failed: ' + String((e && e.message) || e).slice(0, 60)); }
  });
  bind('ooRules', 'click', () => { try{ adminCloudDialog('rules'); }catch(e){} });
  bind('ooRetry', 'click', () => {
    ordersCloudErr = ''; ordersLoaded = false;
    try{ if (FS.enabled()){ FS._db = null; FS._loading = null; FS._getDb(); } }catch(e){}
    /* ☁️ V72 — restart the real listener; re-painting alone could never pick up
       cloud orders after a sign-in. */
    try{ adminStartCloud(); }catch(e){}
    renderFilters(); renderOrderList();
  });
  bind('ooClear', 'click', ooResetFilters);
  bind('ooClear2', 'click', ooResetFilters);
  document.querySelectorAll('[data-oodays]').forEach(b => b.addEventListener('click', () => {
    const d = b.dataset.oodays;
    if (d === ''){ orderFrom = ''; orderTo = ''; }
    else {
      const to = new Date(); const from = new Date(Date.now() - (+d) * 864e5);
      const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
      orderFrom = iso(from); orderTo = iso(to);
    }
    orderPage = 1; renderFilters(); renderOrderList();
  }));
  renderOrderList(all);
}

/* ────────────────────────── the list ────────────────────────── */
function renderOrderList(pre){
  const wrap = document.getElementById('orderList'); if (!wrap) return;
  const all = pre || adminAllOrders();
  if (!ordersLoaded && FS.enabled() && !all.length){
    wrap.innerHTML = ooSkeleton(3);
    const sh = document.getElementById('ooShown'); if (sh) sh.textContent = 'Loading orders from Firestore…';
    const mo = document.getElementById('moreOrders'); if (mo) mo.style.display = 'none';
    return;
  }
  const list = ooFiltered(all);
  if (!list.length){
    wrap.innerHTML = ooEmpty();
    const sh0 = document.getElementById('ooShown'); if (sh0) sh0.textContent = '0 orders';
    const mo0 = document.getElementById('moreOrders'); if (mo0) mo0.style.display = 'none';
    const cl = document.getElementById('ooClear'); if (cl) cl.addEventListener('click', ooResetFilters);
    return;
  }
  const size = ORDER_PAGE_SIZE;
  const visible = list.slice(0, orderPage * size);
  const html = [];
  visible.forEach(o => {
    try{ html.push(orderCard(o)); }catch(e){ /* one corrupt order must never blank the list */ }
  });
  wrap.innerHTML = html.join('') || ooEmpty();
  const hasMore = orderPage * size < list.length;
  const mo = document.getElementById('moreOrders');
  if (mo){
    mo.style.display = hasMore ? 'inline-flex' : 'none';
    mo.textContent = 'Load more orders ↓  (' + Math.min(size, list.length - visible.length) + ' more)';
    mo.onclick = () => { orderPage++; renderOrderList(); };
    mo.disabled = false;
  }
  const sh = document.getElementById('ooShown');
  if (sh) sh.textContent = 'Showing ' + visible.length + ' of ' + list.length + (list.length !== all.length ? ' (filtered from ' + all.length + ')' : '');
  /* ⏳ re-apply the per-order write guard: a select stays locked while its own
     status update is still in flight, so a double tap cannot write twice */
  try{
    statusBusy.forEach(id => {
      const s = wrap.querySelector('select[data-status="' + id + '"]');
      if (s){ s.disabled = true; s.closest('.oo-card').classList.add('oo-busy'); }
    });
  }catch(e){}
  /* 📱 V69 — reshape for a thumb (a no-op above 640 px, see the CSS) */
  try{ ooMobileize(); }catch(e){}
}

/* ══════════════════════════════════════════════════════════════════════════
   📱 V69 — ADMIN ORDERS ON A PHONE
   The desktop card is a full page per order: status badges, payment alert,
   customer, address, items, totals, status select, print, download, view.
   On a 360 px screen the owner had to scroll past four screens before the
   second order appeared, and the filters pushed the list even further down.
   This reshapes the SAME data for a thumb:
     • one glance line  → 👤 name · 📞 mobile · ₹ amount
     • three big actions → 💬 WhatsApp · 📞 Call · ▾ Details
     • everything else folds behind "Details" (and stays folded per card)
     • the filter/date/sort block folds behind one sticky ⚙ button
   Desktop is untouched: `.oo-fold` is `display:contents` above 640 px, and the
   mobile-only nodes are `display:none` there. No order data is read or written
   beyond what the card already contained. */
let ooToolsOpen = false;
const ooOpenCards = new Set();

function ooMobileBindings(){
  if (window.__ooMobBound) return;
  window.__ooMobBound = true;
  document.addEventListener('click', e => {
    const f = e.target.closest && e.target.closest('[data-oofold]');
    if (f){
      const card = f.closest('.oo-card');
      if (card){
        const open = card.classList.toggle('oo-open');
        const id = card.dataset.oid || '';
        if (open) ooOpenCards.add(id); else ooOpenCards.delete(id);
        f.setAttribute('aria-expanded', open ? 'true' : 'false');
        f.innerHTML = open ? '▴ Hide' : '▾ Details';
      }
      return;
    }
    const t = e.target.closest && e.target.closest('#ooToolsBtn');
    if (t){
      ooToolsOpen = !ooToolsOpen;
      const tools = t.closest('.oo-tools');
      if (tools) tools.classList.toggle('oo-open', ooToolsOpen);
      t.setAttribute('aria-expanded', ooToolsOpen ? 'true' : 'false');
    }
  });
}

/* 📱 V73 — the ONE next action for an order, as a single thumb tap.
   Reads the status the card is already wearing (oo-s-<status>) so this needs
   no extra order lookup and can never disagree with the card in front of him.
   Returns null when there is nothing sensible to offer (cancelled, returned,
   already delivered) — the row then simply shows no primary button rather than
   a dead one. */
function ooNextStep(card, id){
  try{
    const cls = String((card && card.className) || '');
    const m = cls.match(/\boo-s-([a-z_]+)/);
    const st = m ? m[1] : '';
    const upiUnpaid = /\boo-p-(claim|none|pending)\b/.test(cls) ||
      !!card.querySelector('[data-markpaid]');
    /* money first: an unverified UPI order is worth more than any status move */
    if (upiUnpaid && st !== 'cancelled' && st !== 'returned' && st !== 'delivered')
      return { act: 'paid', label: '✅ Received', status: '' };
    const i = ORDER_FLOW.indexOf(st);
    if (i < 0 || i >= ORDER_FLOW.length - 1) return null;
    const next = ORDER_FLOW[i + 1];
    const meta = (ORDER_STATUSES.find(x => x[0] === next) || ['', next, '▸']);
    return { act: 'status', label: meta[2] + ' ' + meta[1], status: next };
  }catch(e){ return null; }
}
function ooMobileize(){
  try{
    ooMobileBindings();
    /* ── 1) every order card ───────────────────────────────────────────── */
    document.querySelectorAll('#orderList .oo-card').forEach(card => {
      if (card.dataset.ooMob === '1') return;
      card.dataset.ooMob = '1';
      const id = card.dataset.oid || '';
      const secs = ['.oo-cust', '.oo-items', '.oo-sum', '.oo-act']
        .map(sel => card.querySelector(sel)).filter(Boolean);
      if (!secs.length) return;
      /* fold the long sections into one wrapper (display:contents on desktop) */
      const fold = document.createElement('div');
      fold.className = 'oo-fold';
      secs[0].parentNode.insertBefore(fold, secs[0]);
      secs.forEach(s => fold.appendChild(s));
      /* the glance line — built from what the card ALREADY says */
      const nameEl = card.querySelector('.oo-cust-n b');
      const phoneEl = card.querySelector('.oo-cust-p');
      const amtEl = card.querySelector('.oo-sum-t b');
      const name = (nameEl && nameEl.textContent || '—').trim();
      const digits = String((phoneEl && phoneEl.textContent) || '').replace(/[^\d]/g, '').slice(-10);
      const amt = String((amtEl && amtEl.textContent) || '').trim();
      /* 📱 V73 — status + age join the glance line. Without them every card
         looked the same until opened, so triaging ten orders meant ten taps. */
      const pillEl = card.querySelector('.oo-hd-r .oo-badge');
      const agoEl = card.querySelector('.oo-ago');
      const pill = (pillEl && pillEl.textContent || '').trim();
      const ago = (agoEl && agoEl.textContent || '').trim();
      const mob = document.createElement('div');
      mob.className = 'oo-mob';
      mob.innerHTML = (pill ? '<span class="oo-mob-s">' + esc(pill) + '</span>' : '') +
        '<span class="oo-mob-n">👤 ' + esc(name) + '</span>' +
        (digits ? '<span class="oo-mob-p">📞 ' + esc(digits) + '</span>' : '') +
        (amt ? '<span class="oo-mob-a">' + esc(amt) + '</span>' : '') +
        (ago ? '<span class="oo-mob-w">🕒 ' + esc(ago) + '</span>' : '');
      const alertBox = card.querySelector('.oo-alert');
      (alertBox || fold).parentNode.insertBefore(mob, alertBox || fold);
      /* the three thumb actions — real links the card already had */
      const wa = card.querySelector('.oo-mini.wa');
      const call = card.querySelector('.oo-mini.call');
      const quick = document.createElement('div');
      quick.className = 'oo-quick';
      /* 📱 V73 — the next action leads the row, because it is the tap he
         actually wants. It deliberately duplicates the button inside the
         amber alert strip: that strip explains WHY, this one is the thumb
         target, and losing either would cost him a trip into the fold. */
      const nx = ooNextStep(card, id);
      const nxBtn = !nx ? '' : (nx.act === 'paid'
        ? '<button type="button" class="oo-q oo-q-go" data-markpaid="' + esc(id) + '"' + (statusBusy.has(String(id)) ? ' disabled' : '') + '>' + esc(nx.label) + '</button>'
        : '<button type="button" class="oo-q oo-q-go" data-oonext="' + esc(id) + '|' + esc(nx.status) + '"' + (statusBusy.has(String(id)) ? ' disabled' : '') + '>' + esc(nx.label) + '</button>');
      quick.innerHTML = nxBtn +
        (wa && wa.getAttribute('href') ? '<a class="oo-q oo-q-wa" href="' + esc(wa.getAttribute('href')) + '" target="_blank" rel="noopener">💬 WhatsApp</a>' : '') +
        (call && call.getAttribute('href') ? '<a class="oo-q oo-q-call" href="' + esc(call.getAttribute('href')) + '">📞 Call</a>' : '') +
        '<button type="button" class="oo-q oo-q-det" data-oofold="' + esc(id) + '" aria-expanded="' + (ooOpenCards.has(id) ? 'true' : 'false') + '">' +
          (ooOpenCards.has(id) ? '▴ Hide' : '▾ Details') + '</button>';
      fold.parentNode.insertBefore(quick, fold);
      if (ooOpenCards.has(id)) card.classList.add('oo-open');
    });
    /* ── 2) the filter / date / sort block ─────────────────────────────── */
    const tools = document.querySelector('.oo-tools');
    /* a status chip only repaints #orderList, so the folded panel's badge has
       to be refreshed here too — otherwise it would keep saying "no filters"
       while the list in front of her is filtered. */
    if (tools && tools.dataset.ooMob === '1'){
      const live = tools.querySelector('#ooToolsBtn');
      if (live){
        let n2 = 0; try{ n2 = ooActiveFilterCount(); }catch(e){}
        const badge = live.querySelector('.oo-toolsn');
        if (n2 > 0){
          if (badge) badge.textContent = String(n2);
          else live.insertAdjacentHTML('beforeend', ' <span class="oo-toolsn">' + n2 + '</span> <i aria-hidden="true">▾</i>');
        }else if (badge){
          badge.remove();
        }
      }
      return;
    }
    if (tools && tools.dataset.ooMob !== '1'){
      tools.dataset.ooMob = '1';
      const rows = Array.prototype.filter.call(tools.children,
        el => el.classList && (el.classList.contains('oo-row') || el.classList.contains('oo-chips')));
      if (rows.length){
        const tf = document.createElement('div');
        tf.className = 'oo-tools-fold';
        rows[0].parentNode.insertBefore(tf, rows[0]);
        rows.forEach(r => tf.appendChild(r));
        let n = 0;
        try{ n = ooActiveFilterCount(); }catch(e){}
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'oo-toolsbtn'; btn.id = 'ooToolsBtn';
        btn.setAttribute('aria-expanded', ooToolsOpen ? 'true' : 'false');
        btn.innerHTML = '⚙ <b>Filters · dates · sort</b>' + (n ? ' <span class="oo-toolsn">' + n + '</span>' : '') + ' <i aria-hidden="true">▾</i>';
        tools.insertBefore(btn, tf);
        tools.classList.toggle('oo-open', ooToolsOpen);
      }
    }
  }catch(e){}
}

/* the coupon is not stored on every order shape (checkout keeps it on the
   customer draft, the manual-order path on the order) — read both, invent none */
function ooCoupon(o){
  try{ return String((o && (o.coupon || (o.customer || {}).coupon || (o.totals || {}).coupon)) || ''); }catch(e){ return ''; }
}

/* ────────────────────────── one order card ────────────────────────── */
function orderCard(o){
  const st = ooStatusKey(o);
  const meta = ooSt(st);
  const c = o.customer || {};
  const t = o.totals || {};
  const pay = ooPayState(o);
  const phone = ooPhone(c);
  const waOk = /^[6-9]\d{9}$/.test(phone);
  const busy = statusBusy.has(String(o.id));

  /* product rows — real catalogue lookup, same as before (photo, name, SKU,
     variant, qty × rate = line total) + the existing WhatsApp share button */
  const rows = (o.items || []).map(i => {
    const p = byId(i.id) || {};
    const fallbackPic = (typeof img === 'function') ? img('printed-cotton.jpg') : 'images/products/printed-cotton.jpg';
    const pic = p.img || i.img || fallbackPic;
    const sku = p.sku || i.sku || i.id || '';
    const prodLink = (p.img ? (repoBase() + 'product.html?id=' + encodeURIComponent(i.id)) : '#');
    const qty = +i.qty || 1;
    const rate = +i.price || 0;
    const shareMsg = 'https://wa.me/?text=' + encodeURIComponent('🪡 SK Sarees — ' + (i.name || '') + '\nSKU: ' + (sku || '') + '\nPrice: ' + money(rate) + (p.img ? '\n👉 ' + location.origin + prodLink : '') + '\n\nஉங்களுக்கு இந்த சேலை பிடிச்சிருக்கா? சொல்லுங்க! 😊');
    return '<div class="order-item oo-item">' +
      '<a class="oo-item-img" href="' + prodLink + '" target="_blank" rel="noopener" title="Open product page">' +
        '<img src="' + esc(pic) + '" alt="' + esc(i.name || '') + '" loading="lazy" decoding="async" width="64" height="64" onerror="imgSafe(this)" onload="imgLoaded(this)">' +
      '</a>' +
      '<div class="oi-info oo-item-info">' +
        '<b class="oo-item-n" title="' + esc(i.name || '') + '">' + esc(i.name || 'Product') + '</b>' +
        '<small class="oo-item-s">SKU ' + esc(sku) + (i.colour ? ' · 🎨 ' + esc(i.colour) : '') + (i.size ? ' · 📏 ' + esc(i.size) : '') + '</small>' +
        '<small class="oo-item-q">' + money(rate) + ' × ' + qty + '</small>' +
      '</div>' +
      '<div class="oo-item-r">' +
        '<b class="oo-item-t">' + money(rate * qty) + '</b>' +
        '<a class="oo-share" href="' + shareMsg + '" target="_blank" rel="noopener" title="Share this saree on WhatsApp">📤</a>' +
      '</div>' +
    '</div>';
  }).join('');

  const disc = (+t.discount || 0) + (+t.bundle || 0) + (+t.online || 0) + (+t.pts || 0);

  /* status <select> — the SAME data-status attribute the existing change
     listener already handles, now with all 10 workflow statuses */
  const opts = ORDER_STATUSES.map(s =>
    '<option value="' + s[0] + '"' + (st === s[0] ? ' selected' : '') + '>' + s[2] + ' ' + s[1] + '</option>').join('') +
    (ORDER_STATUSES.some(s => s[0] === st) ? '' : '<option value="' + esc(st) + '" selected>' + esc(meta.n) + ' (unknown)</option>');

  /* 🚚 V77 Phase D — the parcel's AWB lives beside the status, because that is
     where the owner's eyes already are while dispatching. One input, one Track
     link (the carrier's own page — all four CAPTCHA-gate deep links), one Copy.
     No AWB yet → no link, no copy: never show a control that cannot work. */
  const awbNow = String(o.trackingNo || '').trim();
  const cNow = (typeof courierById === 'function') ? courierById(o.courier || (typeof COURIER_DEFAULT !== 'undefined' ? COURIER_DEFAULT : '')) : null;
  const cNameNow = (o.courierName || (cNow && cNow.name) || 'Courier');
  const tUrlNow = (typeof courierTrackUrl === 'function' && awbNow) ? courierTrackUrl(o.courier || (cNow && cNow.id) || '', awbNow) : '';

  return '<article class="order-card oo-card oo-s-' + esc(st) + (busy ? ' oo-busy' : '') + '" data-oid="' + esc(o.id) + '">' +
    /* ── header ── */
    '<header class="oo-hd">' +
      '<div class="oo-hd-l">' +
        '<div class="oo-id">#' + esc(o.id) + '<button type="button" class="oo-copy" data-copy="' + esc(o.id) + '" title="Copy order ID" aria-label="Copy order ID">⧉</button></div>' +
        '<div class="oo-when">🕒 ' + esc(fmtDT(o.date || o.createdAt) || '—') + '<span class="oo-ago">' + esc(ooAgo(o)) + '</span></div>' +
      '</div>' +
      '<div class="oo-hd-r">' +
        '<span class="status-pill status-' + esc(st) + ' oo-badge oo-b-' + esc(st) + '">' + meta.ic + ' ' + esc(meta.n) + '</span>' +
        '<span class="oo-badge ' + pay.cls + '">' + esc(pay.txt) + '</span>' +
        (ooUpiRef(o) ? '<span class="oo-badge oo-b-ref" title="UPI / UTR reference given by the customer">🧾 ' + esc(ooUpiRef(o)) + '</span>' : '') +
      '</div>' +
    '</header>' +

    /* ── money-critical strip: unverified UPI payment ── */
    (pay.k === 'paid' ? '' :
      '<div class="oo-alert ' + (pay.cls === 'oo-p-claim' ? 'warn' : 'idle') + '">' +
        (pay.cls === 'oo-p-claim'
          ? '<b>🔔 ' + esc(c.name || 'Customer') + ' "I have paid" அழுத்திட்டாங்க — UPI-ல பணம் வந்துச்சான்னு பாருங்க.</b>'
          : '<b>💳 இந்த order-க்கு இன்னும் payment confirm ஆகல.</b>') +
        '<div class="oo-alert-b">' +
          '<button type="button" class="btn btn-buy btn-sm" data-markpaid="' + esc(o.id) + '" style="width:auto">✅ Payment Received</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-markunpaid="' + esc(o.id) + '" style="width:auto;color:var(--red)">❌ Not Received</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-paylink="' + esc(o.id) + '" style="width:auto">🔗 Payment Link</button>' +
        '</div>' +
      '</div>') +

    /* ── customer ── */
    '<div class="oo-cust">' +
      '<div class="oo-cust-t">' +
        '<span class="oo-av" aria-hidden="true">' + esc(String(c.name || '?').trim().charAt(0).toUpperCase()) + '</span>' +
        '<div class="oo-cust-n"><b>' + esc(c.name || '—') + '</b>' +
          '<span class="oo-cust-p">📞 ' + esc(c.phone || '—') +
            '<button type="button" class="oo-copy" data-copy="' + esc(c.phone || '') + '" title="Copy mobile" aria-label="Copy mobile">⧉</button></span>' +
        '</div>' +
      '</div>' +
      '<p class="oo-addr">📍 ' + esc(ooFullAddress(c) || '—') +
        '<button type="button" class="oo-copy" data-copy="' + esc(ooFullAddress(c)) + '" title="Copy full address" aria-label="Copy address">⧉</button></p>' +
      '<div class="oo-cust-b">' +
        (waOk ? '<a class="oo-mini wa" href="' + esc(waLink('Hi ' + (c.name || '') + '! — SK Sarees 🪡', phone)) + '" target="_blank" rel="noopener" title="WhatsApp this customer">💬 WhatsApp</a>' : '') +
        (waOk ? '<a class="oo-mini call" href="tel:+91' + esc(phone) + '" title="Call this customer">📞 Call</a>' : '') +
        '<a class="oo-mini" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ooFullAddress(c)) + '" target="_blank" rel="noopener" title="Open the address in Maps">🗺️ Map</a>' +
      '</div>' +
    '</div>' +

    /* ── items ── */
    '<div class="order-items oo-items">' + rows + '</div>' +

    /* ── summary ── */
    '<div class="oo-sum">' +
      '<div class="oo-sum-r"><span>Subtotal (' + ooQty(o) + ' item' + (ooQty(o) === 1 ? '' : 's') + ')</span><b>' + money(+t.itemsTotal || (o.items || []).reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0)) + '</b></div>' +
      (disc > 0 ? '<div class="oo-sum-r ok"><span>Discount</span><b>− ' + money(disc) + '</b></div>' : '') +
      '<div class="oo-sum-r"><span>Shipping</span><b>' + ((+t.shipping || 0) > 0 ? money(+t.shipping) : 'FREE') + '</b></div>' +
      '<div class="oo-sum-r oo-sum-t"><span>Total</span><b>' + money(+t.grand || 0) + '</b></div>' +
      '<div class="oo-sum-m"><span>' + (String(o.payment || '').toUpperCase() || '—') + '</span>' +
        (ooCoupon(o) ? '<span>🎟️ ' + esc(ooCoupon(o)) + '</span>' : '') +
        (o.reseller ? '<span>🤝 ' + esc(o.reseller.code || '') + '</span>' : '') +
      '</div>' +
    '</div>' +

    /* ── status + actions ── */
    '<div class="oo-act">' +
      '<label class="oo-st"><span>Update status</span>' +
        '<select data-status="' + esc(o.id) + '" class="oo-sel"' + (busy ? ' disabled' : '') + ' aria-label="Update status for order ' + esc(o.id) + '">' + opts + '</select>' +
        (busy ? '<span class="oo-spin" aria-hidden="true"></span>' : '') +
      '</label>' +
      '<div class="oo-ship" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0 2px">' +
        '<span style="font-size:12px;opacity:.85">🚚 ' + esc(cNameNow) + '</span>' +
        '<input data-awb="' + esc(o.id) + '" value="' + esc(o.trackingNo || '') + '"' + (busy ? ' disabled' : '') +
          ' placeholder="' + esc((cNow && cNow.awbHint) || 'AWB / tracking number') + '"' +
          ' aria-label="AWB for order ' + esc(o.id) + '"' +
          ' style="flex:1;min-width:150px;max-width:260px;padding:6px 9px;border:1px solid var(--line);border-radius:8px;font-size:12.5px;background:var(--card)">' +
        (tUrlNow ? '<a class="oo-b" href="' + esc(tUrlNow) + '" target="_blank" rel="noopener" style="width:auto">↗ Track</a>' : '') +
        (awbNow ? '<button type="button" class="oo-b" data-copy="' + esc(awbNow) + '" style="width:auto" title="Copy AWB" aria-label="Copy AWB">⧉ Copy</button>' : '') +
      '</div>' +
      '<div class="oc-btns oo-btns">' +
        '<button type="button" class="oo-b pri" data-ooview="' + esc(o.id) + '">👁 View details</button>' +
        '<button type="button" class="oo-b" data-ooprint="' + esc(o.id) + '">🖨 Print invoice</button>' +
        '<button type="button" class="oo-b" data-oodl="' + esc(o.id) + '">⬇ Download</button>' +
        '<button type="button" class="oo-b" data-ooedit="' + esc(o.id) + '">✏️ Edit</button>' +
        '<button type="button" class="oo-b" data-label="' + esc(o.id) + '">🧾 Courier label</button>' +
        (waOk ? '<a class="oo-b wa" href="' + esc(waLink(TPL_CONFIRM(o), phone)) + '" target="_blank" rel="noopener">💬 Confirmation</a>' : '') +
        (waOk ? '<a class="oo-b" href="' + esc(waLink(TPL_DELIVERY(o), phone)) + '" target="_blank" rel="noopener">🚚 Delivery reminder</a>' : '') +
        (st === 'cancelled' ? '' : '<button type="button" class="oo-b danger" data-oocancel="' + esc(o.id) + '">🚫 Cancel order</button>') +
        '<button type="button" class="oo-b ghost" data-delorder="' + esc(o.id) + '">🗑 Delete</button>' +
      '</div>' +
    '</div>' +
  '</article>';
}

/* ────────────────────────── progress timeline ────────────────────────── */
function ooTimeline(o){
  const st = ooStatusKey(o);
  const cur = ooStep(st);
  const dead = (st === 'cancelled' || st === 'returned');
  const nodes = [];
  /* an order waiting for money gets its own amber node before the flow */
  if (st === 'pending') nodes.push({ k: 'pending', state: 'now', when: ORDER_WHEN.pending ? ORDER_WHEN.pending(o) : (o.date || o.createdAt) });
  ORDER_FLOW.forEach((k, i) => {
    let state = 'todo';
    if (dead) state = 'todo';
    else if (cur > ooStep(k)) state = 'done';
    else if (cur === ooStep(k)) state = 'now';
    /* `placed` and `confirmed` share step numbers with nothing else, but two
       statuses can share a step (placed/pending) — compare by index too */
    if (!dead && state === 'todo' && ORDER_FLOW.indexOf(st) > i) state = 'done';
    nodes.push({ k: k, state: state, when: ORDER_WHEN[k] ? ORDER_WHEN[k](o) : '' });
  });
  if (dead) nodes.push({ k: st, state: 'dead', when: ORDER_WHEN[st] ? ORDER_WHEN[st](o) : '' });
  return '<ol class="oo-tl">' + nodes.map(n => {
    const m = ooSt(n.k);
    return '<li class="oo-tl-i ' + n.state + '">' +
      '<span class="oo-tl-d" aria-hidden="true">' + (n.state === 'done' ? '✓' : m.ic) + '</span>' +
      '<span class="oo-tl-x"><b>' + esc(m.n) + '</b>' +
        '<small>' + (n.when ? esc(fmtDT(n.when)) : (n.state === 'todo' ? '—' : '')) + '</small>' +
      '</span></li>';
  }).join('') + '</ol>';
}

/* ────────────────────────── order details modal ────────────────────────── */
function orderDetailsHtml(o){
  const c = o.customer || {}, t = o.totals || {};
  const st = ooStatusKey(o), meta = ooSt(st), pay = ooPayState(o);
  const disc = (+t.discount || 0) + (+t.bundle || 0) + (+t.online || 0) + (+t.pts || 0);
  const stamps = [
    ['Order placed', o.date || o.createdAt], ['Payment claimed', o.paidClaimedAt], ['Payment verified', o.paidAt],
    ['Confirmed', o.confirmedAt], ['Processing', o.processingAt], ['Packed', o.packedAt], ['Dispatched', o.dispatchedAt],
    ['Out for delivery', o.outForDeliveryAt || o.ofdAt], ['Delivered', o.deliveredAt], ['Auto-deliver by', o.deliverBy],
    ['Cancelled', o.cancelledAt], ['Returned', o.returnedAt], ['Payment rejected', o.paymentRejectedAt],
  ].filter(x => x[1]);
  const rows = (o.items || []).map(i => {
    const p = byId(i.id) || {};
    const pic = p.img || i.img || ((typeof img === 'function') ? img('printed-cotton.jpg') : '');
    const qty = +i.qty || 1, rate = +i.price || 0;
    return '<tr><td class="oo-ti"><img src="' + esc(pic) + '" alt="" loading="lazy" onerror="imgSafe(this)">' +
      '<span><b>' + esc(i.name || '') + '</b><small>' + esc(p.sku || i.sku || i.id || '') +
      (i.colour ? ' · ' + esc(i.colour) : '') + (i.size ? ' · ' + esc(i.size) : '') + '</small></span></td>' +
      '<td class="n">' + qty + '</td><td class="n">' + money(rate) + '</td><td class="n"><b>' + money(rate * qty) + '</b></td></tr>';
  }).join('');
  return '<div class="oo-modal">' +
    '<div class="oo-m-hd">' +
      '<div><b class="oo-m-id">#' + esc(o.id) + '</b>' +
        '<span class="oo-m-when">' + esc(fmtDT(o.date || o.createdAt) || '') + ' · ' + esc(ooAgo(o)) + '</span></div>' +
      '<span class="status-pill status-' + esc(st) + ' oo-badge oo-b-' + esc(st) + '">' + meta.ic + ' ' + esc(meta.n) + '</span>' +
    '</div>' +
    '<div class="oo-m-pay ' + pay.cls + '">' + esc(pay.txt) + ' · ' + esc(String(o.payment || '').toUpperCase()) +
      ' · Total <b>' + money(+t.grand || 0) + '</b></div>' +
    (ooUpiRef(o) ? '<div class="oo-m-ref">🧾 UPI / UTR reference: <b>' + esc(ooUpiRef(o)) + '</b>' +
      (o.claimAmount ? ' · claimed <b>' + money(+o.claimAmount) + '</b>' : '') + '</div>' : '') +

    '<h4 class="oo-m-h">📦 Progress</h4>' + ooTimeline(o) +

    '<h4 class="oo-m-h">👤 Customer</h4>' +
    '<div class="oo-m-cust"><b>' + esc(c.name || '—') + '</b><span>📞 ' + esc(c.phone || '—') + '</span>' +
      '<p>' + esc(ooFullAddress(c) || '—') + '</p></div>' +

    '<h4 class="oo-m-h">🧾 Items</h4>' +
    '<table class="oo-table"><thead><tr><th>Product</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Total</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +

    '<h4 class="oo-m-h">💰 Summary</h4>' +
    '<div class="oo-m-sum">' +
      '<div><span>Subtotal</span><b>' + money(+t.itemsTotal || 0) + '</b></div>' +
      (disc > 0 ? '<div><span>Discount</span><b>− ' + money(disc) + '</b></div>' : '') +
      '<div><span>Shipping</span><b>' + ((+t.shipping || 0) > 0 ? money(+t.shipping) : 'FREE') + '</b></div>' +
      '<div class="tot"><span>Total</span><b>' + money(+t.grand || 0) + '</b></div>' +
    '</div>' +

    (stamps.length ? '<h4 class="oo-m-h">🕒 History</h4><ul class="oo-hist">' +
      stamps.map(s => '<li><span>' + esc(s[0]) + '</span><b>' + esc(fmtDT(s[1])) + '</b></li>').join('') + '</ul>' : '') +

    (o.note ? '<h4 class="oo-m-h">📝 Note</h4><p class="oo-m-note">' + esc(o.note) + '</p>' : '') +

    '<div class="oo-m-act">' +
      '<button type="button" class="oo-b pri" data-ooprint="' + esc(o.id) + '">🖨 Print invoice</button>' +
      '<button type="button" class="oo-b" data-oodl="' + esc(o.id) + '">⬇ Download invoice</button>' +
      '<button type="button" class="oo-b" data-ooedit="' + esc(o.id) + '">✏️ Edit order</button>' +
      '<button type="button" class="oo-b" data-label="' + esc(o.id) + '">🧾 Courier label</button>' +
      '<button type="button" class="oo-b ghost" data-close>Close</button>' +
    '</div>' +
  '</div>';
}
function ooFindOrder(id){
  const s = String(id);
  return (fsOrders || []).find(x => x && String(x.id) === s) || (Store.orders || []).find(x => x && String(x.id) === s) ||
    adminAllOrders().find(x => x && String(x.id) === s) || null;
}
/* give the two order modals room to breathe on desktop without touching the
   width of every other admin modal */
function ooWidenModal(){
  try{ const mc = document.querySelector('#modalRoot .m-card'); if (mc) mc.classList.add('oo-m-card'); }catch(e){}
}
function openOrderDetails(id){
  const o = ooFindOrder(id);
  if (!o){ toast('⚠️ Order not found'); return; }
  try{ openModal(orderDetailsHtml(o)); ooWidenModal(); }catch(e){ toast('⚠️ Could not open the order'); }
}

/* ────────────────────────── invoice (real order data only) ────────────────────────── */
function ooInvoiceHtml(o){
  const c = o.customer || {}, t = o.totals || {};
  const st = ooStatusKey(o), pay = ooPayState(o);
  const disc = (+t.discount || 0) + (+t.bundle || 0) + (+t.online || 0) + (+t.pts || 0);
  const sub = +t.itemsTotal || (o.items || []).reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0);
  const rows = (o.items || []).map((i, n) => {
    const qty = +i.qty || 1, rate = +i.price || 0;
    return '<tr><td class="n">' + (n + 1) + '</td>' +
      '<td><b>' + esc(i.name || '') + '</b><br><small>SKU: ' + esc(i.sku || byId(i.id) && byId(i.id).sku || i.id || '') +
        (i.colour ? ' · Colour: ' + esc(i.colour) : '') + (i.size ? ' · Size: ' + esc(i.size) : '') + '</small></td>' +
      '<td class="n">' + qty + '</td><td class="n">' + money(rate) + '</td><td class="n"><b>' + money(rate * qty) + '</b></td></tr>';
  }).join('');
  const invNo = 'INV-' + String(o.id || '').replace(/[^A-Za-z0-9]/g, '');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Invoice ' + esc(o.id) + ' — SK Sarees</title><style>' +
    '*{box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;margin:0;padding:24px;color:#0F172A;background:#F1F5F9}' +
    '.sheet{max-width:820px;margin:0 auto;background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(15,23,42,.10);overflow:hidden}' +
    '.hd{background:linear-gradient(135deg,#3B82F6,#1D4ED8);color:#fff;padding:22px 26px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}' +
    '.hd h1{margin:0;font-size:1.3rem;letter-spacing:.3px}.hd p{margin:3px 0 0;font-size:.78rem;opacity:.92;line-height:1.5}' +
    '.hd .inv{text-align:right}.hd .inv b{font-size:1.02rem;letter-spacing:.4px}.hd .inv span{display:block;font-size:.74rem;opacity:.9;margin-top:3px}' +
    '.body{padding:22px 26px}' +
    '.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:20px}' +
    '.box{border:1px solid #E2E8F0;border-radius:10px;padding:12px 14px;background:#F8FAFC}' +
    '.box h3{margin:0 0 6px;font-size:.68rem;letter-spacing:1.1px;text-transform:uppercase;color:#64748B}' +
    '.box b{font-size:.95rem}.box p{margin:3px 0 0;font-size:.82rem;line-height:1.6;color:#334155}' +
    'table{width:100%;border-collapse:collapse;margin-bottom:18px;font-size:.85rem}' +
    'th{background:#F1F5F9;color:#475569;text-align:left;padding:9px 10px;font-size:.7rem;letter-spacing:.7px;text-transform:uppercase;border-bottom:1px solid #E2E8F0}' +
    'td{padding:10px;border-bottom:1px solid #F1F5F9;vertical-align:top}td.n,th.n{text-align:right;white-space:nowrap}' +
    'td small{color:#64748B}' +
    '.sum{margin-left:auto;width:min(320px,100%);font-size:.87rem}' +
    '.sum div{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px dashed #E2E8F0}' +
    '.sum .tot{border-bottom:0;border-top:2px solid #0F172A;margin-top:6px;padding-top:10px;font-size:1.05rem}' +
    '.sum .ok{color:#0E7D46}' +
    '.meta{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;font-size:.76rem;color:#475569}' +
    '.pill{border:1px solid #CBD5E1;border-radius:999px;padding:4px 10px;background:#F8FAFC}' +
    '.ft{padding:16px 26px;border-top:1px solid #E2E8F0;background:#F8FAFC;font-size:.74rem;color:#64748B;text-align:center;line-height:1.7}' +
    '.print{max-width:820px;margin:0 auto 14px;text-align:right}' +
    '.print button{background:#3B82F6;color:#fff;border:0;border-radius:9px;padding:10px 16px;font-size:.85rem;font-weight:700;cursor:pointer}' +
    '@media (max-width:640px){.grid{grid-template-columns:1fr}.hd .inv{text-align:left}}' +
    '@media print{body{background:#fff;padding:0}.sheet{box-shadow:none;border-radius:0}.print{display:none}}' +
    '</style></head><body>' +
    '<div class="print"><button onclick="window.print()">🖨 Print / Save as PDF</button></div>' +
    '<div class="sheet">' +
      '<div class="hd"><div><h1>SK SAREES</h1>' +
        '<p>2/130, Thoothanoor, Edanganasalai, Salem, Tamil Nadu 637502<br>📞 +91 78679 15699 · www.sksaree.shop</p></div>' +
        '<div class="inv"><b>' + esc(invNo) + '</b><span>Order #' + esc(o.id) + '</span>' +
        '<span>' + esc(fmtDT(o.date || o.createdAt) || '') + '</span></div></div>' +
      '<div class="body">' +
        '<div class="grid">' +
          '<div class="box"><h3>Billed &amp; shipped to</h3><b>' + esc(c.name || '—') + '</b>' +
            '<p>' + esc(ooFullAddress(c) || '—') + '<br>📞 ' + esc(c.phone || '—') + '</p></div>' +
          '<div class="box"><h3>Payment</h3><b>' + esc(String(o.payment || '').toUpperCase() || '—') + '</b>' +
            '<p>' + esc(pay.txt) + (ooCoupon(o) ? '<br>Coupon: ' + esc(ooCoupon(o)) : '') +
            (ooUpiRef(o) ? '<br>UPI / UTR ref: ' + esc(ooUpiRef(o)) : '') +
            (o.reseller && o.reseller.code ? '<br>Reseller: ' + esc(o.reseller.code) : '') + '</p></div>' +
        '</div>' +
        '<table><thead><tr><th class="n">#</th><th>Product</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Amount</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table>' +
        '<div class="sum">' +
          '<div><span>Subtotal</span><b>' + money(sub) + '</b></div>' +
          (disc > 0 ? '<div class="ok"><span>Discount</span><b>− ' + money(disc) + '</b></div>' : '') +
          '<div><span>Shipping</span><b>' + ((+t.shipping || 0) > 0 ? money(+t.shipping) : 'FREE') + '</b></div>' +
          '<div class="tot"><span>Total paid</span><b>' + money(+t.grand || 0) + '</b></div>' +
        '</div>' +
        '<div class="meta"><span class="pill">' + ooIcon(st) + ' ' + esc(ooLabel(st)) + '</span>' +
          '<span class="pill">🧾 ' + ooQty(o) + ' item' + (ooQty(o) === 1 ? '' : 's') + '</span>' +
          (o.dispatchedAt ? '<span class="pill">🚚 Dispatched ' + esc(fmtDT(o.dispatchedAt)) + '</span>' : '') +
        '</div>' +
      '</div>' +
      '<div class="ft">Thank you for shopping with SK Sarees 🪡<br>' +
        'This is a computer-generated invoice for order ' + esc(o.id) + '. Prices include the shop\'s listed rates; shipping is FREE on every online order.</div>' +
    '</div></body></html>';
}
function ooOpenDoc(html, title){
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (win){ try{ win.document.open(); win.document.write(html); win.document.close(); return true; }catch(e){ return false; } }
  toast('⚠️ Pop-up blocked — allow pop-ups for this site');
  return false;
}
function printInvoice(id){
  const o = ooFindOrder(id);
  if (!o){ toast('⚠️ Order not found'); return; }
  const html = ooInvoiceHtml(o).replace('</body>',
    '<script>window.onload=function(){setTimeout(function(){try{window.print()}catch(e){}},500)};<\/script></body>');
  if (ooOpenDoc(html, o.id)) toast('🖨 Invoice ready — ' + o.id);
}
function downloadInvoice(id){
  const o = ooFindOrder(id);
  if (!o){ toast('⚠️ Order not found'); return; }
  try{
    const blob = new Blob([ooInvoiceHtml(o)], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'INVOICE-' + String(o.id).replace(/[^A-Za-z0-9_-]/g, '') + '.html';
    document.body.appendChild(a); a.click();
    setTimeout(() => { try{ URL.revokeObjectURL(url); a.remove(); }catch(e){} }, 4000);
    toast('⬇️ Invoice downloaded — open it and use Print → Save as PDF');
  }catch(e){ toast('⚠️ Download failed on this browser'); }
}

/* ────────────────────────── edit order ────────────────────────── */
function orderEditHtml(o){
  const c = o.customer || {}, t = o.totals || {};
  const fld = (id, label, val, type, extra) =>
    '<label class="oo-ef"><span>' + label + '</span><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || '') + '></label>';
  const rows = (o.items || []).map((i, n) =>
    '<div class="oo-ei" data-ix="' + n + '">' +
      '<span class="oo-ei-n"><b>' + esc(i.name || '') + '</b><small>' + esc(i.sku || byId(i.id) && byId(i.id).sku || i.id || '') + ' · ' + money(+i.price || 0) + '</small></span>' +
      '<span class="oo-ei-q"><button type="button" class="oo-q" data-oq="-1" data-ix="' + n + '" aria-label="Decrease quantity">−</button>' +
        '<b id="ooq' + n + '">' + (+i.qty || 1) + '</b>' +
        '<button type="button" class="oo-q" data-oq="1" data-ix="' + n + '" aria-label="Increase quantity">+</button></span>' +
      '<b class="oo-ei-t" id="oot' + n + '">' + money((+i.price || 0) * (+i.qty || 1)) + '</b>' +
    '</div>').join('');
  return '<div class="oo-modal oo-edit">' +
    '<b class="oo-m-h">✏️ Edit order #' + esc(o.id) + '</b>' +
    '<p class="oo-m-note">Customer details, quantity, shipping and discount — எல்லாமே real order-லயே save ஆகும் (Firestore + இந்த device).</p>' +
    '<h4 class="oo-m-h">👤 Customer</h4>' +
    '<div class="oo-eg">' +
      fld('ooeName', 'Name', c.name) + fld('ooePhone', 'Mobile', c.phone, 'tel', 'inputmode="numeric" maxlength="10"') +
      fld('ooeAddr', 'Address', c.address) + fld('ooeCity', 'City', c.city) +
      fld('ooeDist', 'District', c.district) + fld('ooeState', 'State', c.state) +
      fld('ooePin', 'PIN code', c.pincode, 'text', 'inputmode="numeric" maxlength="6"') +
    '</div>' +
    '<h4 class="oo-m-h">🧾 Items</h4><div class="oo-eitems">' + rows + '</div>' +
    '<p class="oo-m-warn">⚠️ Quantity மாத்துனா total தானா மாறும், ஆனா product stock திரும்ப adjust ஆகாது — stock-ஐ Products tab-ல பாருங்க.</p>' +
    '<h4 class="oo-m-h">💰 Charges</h4>' +
    '<div class="oo-eg">' +
      fld('ooeShip', 'Shipping (₹)', +t.shipping || 0, 'number', 'min="0" step="1"') +
      fld('ooeDisc', 'Extra discount (₹)', +t.extraDiscount || 0, 'number', 'min="0" step="1"') +
      '<label class="oo-ef oo-ef-w"><span>Note (internal)</span><textarea id="ooeNote" rows="2">' + esc(o.note || '') + '</textarea></label>' +
    '</div>' +
    '<div class="oo-m-total">New total: <b id="ooeTotal">' + money(+t.grand || 0) + '</b></div>' +
    '<div class="oo-m-act">' +
      '<button type="button" class="oo-b pri" id="ooeSave">💾 Save changes</button>' +
      '<button type="button" class="oo-b ghost" data-close>Cancel</button>' +
    '</div>' +
  '</div>';
}
function openEditOrder(id){
  const o = ooFindOrder(id);
  if (!o){ toast('⚠️ Order not found'); return; }
  try{ openModal(orderEditHtml(o)); ooWidenModal(); }catch(e){ toast('⚠️ Could not open the editor'); return; }
  const items = (o.items || []).map(i => ({ qty: +i.qty || 1, price: +i.price || 0 }));
  const recalc = () => {
    let sub = 0;
    items.forEach((it, n) => {
      sub += it.qty * it.price;
      const q = document.getElementById('ooq' + n), tt = document.getElementById('oot' + n);
      if (q) q.textContent = it.qty;
      if (tt) tt.textContent = money(it.qty * it.price);
    });
    const ship = Math.max(0, Math.round(+((document.getElementById('ooeShip') || {}).value || 0)));
    const xd = Math.max(0, Math.round(+((document.getElementById('ooeDisc') || {}).value || 0)));
    /* the order's ORIGINAL discounts are kept as they are; the owner's extra
       discount is additive and shipping is added on top */
    const prevDisc = (+((o.totals || {}).discount) || 0) + (+((o.totals || {}).bundle) || 0) +
      (+((o.totals || {}).online) || 0) + (+((o.totals || {}).pts) || 0);
    const grand = Math.max(0, sub - prevDisc - xd + ship);
    const gt = document.getElementById('ooeTotal'); if (gt) gt.textContent = money(grand);
    return { sub: sub, ship: ship, xd: xd, grand: grand };
  };
  document.querySelectorAll('[data-oq]').forEach(b => b.addEventListener('click', () => {
    const n = +b.dataset.ix, d = +b.dataset.oq;
    if (!items[n]) return;
    items[n].qty = Math.max(1, Math.min(99, items[n].qty + d));
    recalc();
  }));
  ['ooeShip', 'ooeDisc'].forEach(i => { const el = document.getElementById(i); if (el) el.addEventListener('input', recalc); });
  const sv = document.getElementById('ooeSave');
  if (sv) sv.addEventListener('click', () => {
    sv.disabled = true; sv.textContent = 'Saving…';
    try{ saveEditOrder(o, items, recalc()); toast('💾 Order updated'); closeModal(); renderFilters(); renderOrderList(); }
    catch(e){ sv.disabled = false; sv.textContent = '💾 Save changes'; toast('⚠️ Could not save: ' + String((e && e.message) || e).slice(0, 80)); }
  });
  recalc();
}
function saveEditOrder(o, items, calc){
  const val = id => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  const phone = val('ooePhone').replace(/\D/g, '');
  if (!val('ooeName')) throw new Error('Customer name is required');
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a valid 10-digit mobile number');
  if (!val('ooePin') || !/^\d{6}$/.test(val('ooePin'))) throw new Error('Enter a valid 6-digit PIN code');
  o.customer = Object.assign({}, o.customer, {
    name: val('ooeName'), phone: phone, address: val('ooeAddr'), city: val('ooeCity'),
    district: val('ooeDist'), state: val('ooeState'), pincode: val('ooePin'),
  });
  (o.items || []).forEach((it, n) => { if (items[n]) it.qty = items[n].qty; });
  o.totals = Object.assign({}, o.totals, {
    itemsTotal: calc.sub, shipping: calc.ship, extraDiscount: calc.xd, grand: calc.grand,
  });
  const note = val('ooeNote');
  if (note) o.note = note; else delete o.note;
  o.editedAt = new Date().toISOString();
  /* same split as updateStatus(): a cloud order stays in fsOrders only, a
     device order stays in Store.orders — never cross-contaminate */
  const fi = (fsOrders || []).findIndex(x => x && String(x.id) === String(o.id));
  if (fi >= 0){
    fsOrders[fi] = o;
    try{ if (FS.enabled()) FS.saveOrder(o).catch(() => {}); }catch(e){}
  } else {
    const li = (Store.orders || []).findIndex(x => x && String(x.id) === String(o.id));
    if (li >= 0) Store.orders[li] = o;
    try{ Store.saveOrders(); }catch(e){}
    try{ if (FS.enabled()) FS.saveOrder(o).catch(() => {}); }catch(e){}
  }
  return true;
}

/* ────────────────────────── cancel ────────────────────────── */
function cancelOrderFlow(id){
  const o = ooFindOrder(id);
  if (!o){ toast('⚠️ Order not found'); return; }
  if (ooStatusKey(o) === 'cancelled'){ toast('ℹ️ This order is already cancelled'); return; }
  if (!confirm('Cancel order ' + o.id + '?\n\n' + ((o.customer || {}).name || '') + ' · ' + money(ooGrand(o)) +
    '\n\nStatus → Cancelled, reseller margin (if any) is reversed, and an unverified UPI payment is marked as not received.')) return;
  o.cancelledAt = o.cancelledAt || new Date().toISOString();
  updateStatus(String(o.id), 'cancelled');
}


/* ✅/❌ mark an order's payment as received / not received (writes Firestore so
   the customer's payment page can show the real result by itself) */
/* 🔑 V73 — push the payment verdict to the customer's OPEN pay page.
   She watches `payment_status/{payToken}`, not her order, because the order
   doc holds her name, mobile and home address and must stay admin-only.
   Deliberately loud on refusal: a silent failure here means the customer
   stares at "VERIFYING PAYMENT" forever while the owner believes he told her. */
function publishPayVerdict(o, paid, rejected){
  try{
    if (typeof FS === 'undefined' || !FS.enabled() || !FS.setPayStatus) return;
    const tk = String((o && o.payToken) || '');
    if (!/^[A-Za-z0-9]{20,64}$/.test(tk)) return;   /* pre-V73 order: no channel */
    const pr = FS.setPayStatus(tk, paid === true, rejected === true);
    if (pr && pr.then) pr.then(ok => {
      if (!ok) toast("⚠️ Saved here, but the customer's live page was NOT notified — publish the V73 firestore.rules (payment_status collection).");
    }, () => {});
  }catch(e){}
}
function markPaid(id, paid){
  try{
    const fi = (fsOrders || []).findIndex(x => x && x.id === id);
    const o = fi >= 0 ? fsOrders[fi] : (Store.orders || []).find(x => x && x.id === id);
    if (!o){ toast('⚠️ Order not found'); return; }
    if (paid){
      o.paidConfirmed = true;
      o.paidClaimed = true;
      o.paymentRejected = false;
      o.paidAt = new Date().toISOString();
      o.status = 'confirmed';
      o.confirmedAt = o.confirmedAt || o.paidAt;
      /* ✅ real Purchase only now — the owner has seen the money */
      try{
        if (!o.__purchaseTracked){
          o.__purchaseTracked = true;
          try{ fbqSafe('Purchase', { value: (o.totals || {}).grand || 0, currency: 'INR', content_ids: (o.items || []).map(i => String(i.id)), content_name: 'Payment received' }); }catch(e){}
          try{ gtag && gtag('event', 'purchase', { value: (o.totals || {}).grand || 0, currency: 'INR', transaction_id: o.id }); }catch(e){}
        }
      }catch(e){}
    } else {
      o.paidConfirmed = false;
      o.paidClaimed = false;
      o.paymentRejected = true;
      o.paymentRejectedAt = new Date().toISOString();
      if (String(o.status || '') === 'confirmed') o.status = 'pending';
    }
    if (fi >= 0) fsOrders[fi] = o;
    try{ Store.saveOrders(); }catch(e){}
    /* cloud write — the owner's own record of the verdict */
    try{ if (typeof FS !== 'undefined' && FS.enabled()) FS.saveOrder(o); }catch(e){}
    /* 🔑 V73 — and THIS is the write the customer's page actually reacts to.
       (The comment above used to claim saveOrder() was it. It was not: the
       rules make `orders` admin-only, so her page could never read it.) */
    publishPayVerdict(o, paid === true, paid !== true);
    toast(paid ? '✅ Payment received — customer-க்கு SUCCESS காட்டும்' : '❌ Not received — customer-க்கு FAILED + retry காட்டும்');
    if (adminTab === 'orders'){ renderFilters(); renderOrderList(); }
    else if (adminTab === 'manual'){ try{ moPaintRecent(); }catch(e){} }
  }catch(e){ toast('⚠️ Could not update'); }
}
/* 🚚 V77 Phase D — saving an AWB. Deliberately small: mirror updateStatus()'s
   dual-store write (cloud order stays in fsOrders only; device orders live in
   Store.orders) and re-render the list so the Track / Copy controls appear the
   moment the number is saved. A format mismatch WARNS but still saves — the
   owner's real AWB beats a regex. */
function updateAwb(id, awb){
  const sid = String(id), v = String(awb || '').trim();
  const fi = (fsOrders || []).findIndex(x => String(x.id) === sid);
  const o = fi >= 0 ? fsOrders[fi] : (Store.orders || []).find(x => String(x.id) === sid);
  if (!o) return;
  if (String(o.trackingNo || '').trim() === v) return;
  const c = (typeof courierById === 'function') ? courierById(o.courier || (typeof COURIER_DEFAULT !== 'undefined' ? COURIER_DEFAULT : '')) : null;
  /* ONE toast, not two stacked: a format warning that a later toast overwrites
     in the same tick is a warning the owner never reads. */
  const warn = (v && c && c.awbRe && !c.awbRe.test(v))
    ? ((c.name || 'Courier') + ' AWB format is ' + (c.awbHint || 'different') + ' — saved anyway')
    : '';
  o.trackingNo = v;
  try{ Store.saveOrders(); }catch(e){}
  try{ if (typeof FS !== 'undefined' && FS.enabled()) FS.saveOrder(o); }catch(e){}
  toast(v ? (warn ? '⚠️ ' + warn + ': ' + v : '🚚 AWB saved — ' + v) : '🚚 AWB cleared');
  if (adminTab === 'orders'){ try{ renderFilters(); }catch(e){} try{ renderOrderList(); }catch(e){} }
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t && t.tagName === 'INPUT' && t.dataset && t.dataset.awb !== undefined) updateAwb(t.dataset.awb, t.value);
});
function updateStatus(id, status){
  /* ⏳ V66 duplicate-write guard — one order can never have two status writes
     in flight (a double tap, or a change event that fires twice). The card's
     <select> stays disabled until the Firestore write settles. */
  const sid = String(id);
  if (statusBusy.has(sid)){ toast('⏳ ' + id + ' — already saving, one moment…'); return; }
  /* find in cloud orders (fsOrders) OR device orders (Store.orders) */
  const fi = (fsOrders || []).findIndex(x => x.id === id);
  const o = fi >= 0 ? fsOrders[fi] : Store.orders.find(x => x.id === id);
  if (!o) return;
  const prevStatus = o.status;
  if (String(prevStatus || 'placed') === String(status)){
    /* nothing changed → nothing written (no duplicate update, no popup) */
    try{ const sel = document.querySelector('select[data-status="' + sid + '"]'); if (sel) sel.value = String(status); }catch(e){}
    return;
  }
  statusBusy.add(sid);
  o.status = status;
  /* 🕒 V66 workflow timestamps — the progress timeline reads these */
  const nowIso = new Date().toISOString();
  if (status === 'confirmed') o.confirmedAt = o.confirmedAt || nowIso;
  if (status === 'processing') o.processingAt = o.processingAt || nowIso;
  if (status === 'packed') o.packedAt = o.packedAt || nowIso;
  if (status === 'out_for_delivery') o.outForDeliveryAt = o.outForDeliveryAt || nowIso;
  if (status === 'cancelled') o.cancelledAt = o.cancelledAt || nowIso;
  if (status === 'returned') o.returnedAt = o.returnedAt || nowIso;
  /* 🔗 V47: status and payment result stay in sync for UPI orders */
  try{
    if (status === 'confirmed' && o.payment === 'upi'){ o.paidConfirmed = true; o.paymentRejected = false; if (!o.paidAt) o.paidAt = new Date().toISOString(); }
    if (status === 'cancelled' && o.payment === 'upi' && !o.paidConfirmed){ o.paymentRejected = true; }
    if (status === 'pending'){ o.paymentRejected = false; }
  }catch(e){}
  /* ✅ V37 HONEST TRACKING: this is the ONLY place a real Purchase is fired —
     the owner has verified the order (payment received / COD accepted).
     Fires once per order (order.__purchaseTracked guard). */
  try{
    if ((status === 'confirmed' || status === 'shipped') && prevStatus !== status && !o.__purchaseTracked){
      o.__purchaseTracked = true;
      o.confirmedAt = o.confirmedAt || new Date().toISOString();
      try{ fbqSafe('Purchase', { value: (o.totals || {}).grand || 0, currency: 'INR', content_ids: (o.items || []).map(i => String(i.id)), content_name: 'Order confirmed' }); }catch(e){}
      try{ gtag && gtag('event', 'purchase', { value: (o.totals || {}).grand || 0, currency: 'INR', transaction_id: o.id }); }catch(e){}
    }
  }catch(e){}
  if (status === 'shipped'){
    dispatchOrder(o);
    o.dispatchedAt = o.dispatchedAt || new Date().toISOString();
    /* 🚚 auto-delivery: mark delivered automatically 7 days after dispatch */
    if (!o.deliverBy) o.deliverBy = new Date(Date.now() + 7 * 864e5).toISOString();
    /* 💰 order shipped → reseller margin confirmed (was pending) */
    try{ confirmMarginOnShip(id); }catch(e){}
  }
  if (status === 'delivered') o.deliveredAt = o.deliveredAt || new Date().toISOString();
  if (status === 'cancelled'){ try{ cancelResellerMargin(id); }catch(e){} }
  /* 🔗 V47: the payment result must travel to Firestore with the status, so the
     customer's pay page can show SUCCESS / FAILED by itself */
  const payExtra = {};
  try{
    if ((o.payment || '') === 'upi'){
      if (status === 'confirmed'){ payExtra.paidConfirmed = true; payExtra.paymentRejected = false; payExtra.paidAt = o.paidAt || new Date().toISOString(); }
      else if (status === 'cancelled' && !o.paidConfirmed){ payExtra.paymentRejected = true; }
      else if (status === 'pending'){ payExtra.paymentRejected = false; }
    }
  }catch(e){}
  const extra = Object.assign({},
    status === 'shipped' ? { dispatchedAt: o.dispatchedAt, deliverBy: o.deliverBy } : {},
    status === 'delivered' ? { deliveredAt: o.deliveredAt } : {},
    status === 'confirmed' ? { confirmedAt: o.confirmedAt } : {},
    /* 🕒 V66 — the four new workflow statuses must reach Firestore too, or the
       timeline would be empty on any other device */
    status === 'processing' ? { processingAt: o.processingAt } : {},
    status === 'packed' ? { packedAt: o.packedAt } : {},
    status === 'out_for_delivery' ? { outForDeliveryAt: o.outForDeliveryAt } : {},
    status === 'cancelled' ? { cancelledAt: o.cancelledAt } : {},
    status === 'returned' ? { returnedAt: o.returnedAt } : {},
    payExtra);
  /* ⏳ release the write guard only once Firestore has really settled (plus a
     15s safety net) — until then the card shows a spinner and a locked select */
  const release = () => { try{ statusBusy.delete(sid); }catch(e){} };
  const write = () => {
    if (!FS.enabled()){ release(); return; }
    /* 🔑 V73 — moving an order to Confirmed / Packed / Shipped / Delivered is
       also a payment verdict as far as the customer's pay page is concerned,
       so publish it there too (not just on the "Payment Received" button).
       Cancelling an UNPAID upi order publishes the ❌ FAILED state. */
    try{
      if (payExtra && payExtra.paidConfirmed === true) publishPayVerdict(o, true, false);
      else if (payExtra && payExtra.paymentRejected === true) publishPayVerdict(o, false, true);
      else if (/^(confirmed|processing|packed|shipped|out_for_delivery|delivered|complete)$/.test(String(status))) publishPayVerdict(o, true, false);
      else if (String(status) === 'cancelled') publishPayVerdict(o, false, !o.paidConfirmed);
    }catch(e){}
    try{
      const pr = FS.updateStatus(id, status, extra);
      if (pr && pr.then) pr.then(release, release); else release();
    }catch(e){ release(); }
    setTimeout(release, 15000);
  };
  if (fi >= 0){
    /* cloud order → update Firestore ONLY (never pollute sk_orders) */
    fsOrders[fi] = o;
    write();
  } else {
    /* device order → local + Firestore */
    try{ Store.saveOrders(); }catch(e){}
    write();
  }
  toast('✅ ' + id + ' → ' + status);
  /* 💬 auto-offer: open WhatsApp to the customer with the status update + track link */
  try{
    const cust = o.customer || {};
    if (cust.phone && /^[6-9]\d{9}$/.test(String(cust.phone).replace(/\D/g, ''))){
      const track = location.origin + '/orders.html?id=' + encodeURIComponent(id);
      const labels = { placed:'🆕 New', pending:'⏳ Payment Pending', confirmed:'✅ Confirmed', processing:'🧵 Processing',
        packed:'📦 Packed', shipped:'🚚 Dispatched', out_for_delivery:'🛵 Out for Delivery', delivered:'✔ Delivered',
        cancelled:'❌ Cancelled', returned:'↩️ Returned' };
      const msg = '🪡 SK Sarees — Order update!\n\n📦 Order ' + id + ' → ' + (labels[status] || status) + (status === 'delivered' ? ' 🎉 Enjoy your saree!' : '') +
        '\n\nTrack: ' + track + '\n\nThank you for shopping with SK SAREES! 💛';
      setTimeout(() => { try{ window.open(waLink(msg, cust.phone), '_blank', 'noopener'); }catch(e){} }, 400);
    }
  }catch(e){}
  orderPage = 1;
  renderFilters(); renderOrderList();
}

/* ============================ 🎨 AUTO COLOUR DETECTION ============================
   Reads a saree photo and finds its dominant colours (client-side, no server).
   The names match the shop's Colour filter, so detected colours automatically
   appear in the filter + product page colour chips. Works with:
     • same-origin images (your host, e.g. https://www.sksaree.shop/images/...)
     • CORS-enabled image hosts (img.crossOrigin)
     • data: URIs
   If the photo host blocks canvas reading (CORS), it falls back gracefully. */
const COLOR_PALETTE = [
  ['Red', 198, 40, 40], ['Maroon', 128, 0, 32], ['Wine', 114, 47, 55],
  ['Rose Pink', 233, 30, 99], ['Pink', 244, 143, 177], ['Magenta', 194, 24, 91],
  ['Purple', 123, 31, 162], ['Lavender', 156, 122, 200],
  ['Royal Blue', 25, 58, 148], ['Blue', 25, 118, 210], ['Sky Blue', 79, 195, 247], ['Navy', 26, 35, 126],
  ['Teal', 0, 137, 123], ['Peacock', 0, 105, 92],
  ['Emerald', 4, 99, 7], ['Green', 46, 125, 50], ['Sage', 140, 150, 120],
  ['Gold', 212, 175, 55], ['Mustard', 201, 162, 39], ['Yellow', 249, 168, 37],
  ['Orange', 239, 108, 0], ['Saffron', 245, 124, 0], ['Rust', 183, 65, 14], ['Coral', 255, 112, 67],
  ['Peach', 255, 204, 188], ['Brown', 109, 76, 65], ['Beige', 201, 183, 156],
  ['Cream', 245, 235, 220], ['Champagne', 247, 231, 206], ['Grey', 117, 117, 117],
  ['Silver', 176, 190, 197], ['Black', 33, 33, 33], ['White', 245, 245, 245],
];
/* nearest named colour (redmean weighted RGB distance) */
function nearestColourName(r, g, b){
  let best = 'Multi', bestD = Infinity;
  for (const c of COLOR_PALETTE){
    const dr = r - c[1], dg = g - c[2], db = b - c[3];
    const rm = (r + c[1]) / 2;
    const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (d < bestD){ bestD = d; best = c[0]; }
  }
  return best;
}
/* detect dominant colours → array of names (up to 4) or null on failure */
function detectColoursFromImage(src, cb){
  try{
    src = String(src || '').trim();
    if (!src){ cb(null); return; }
    const img = new Image();
    const t = setTimeout(() => { try{ img.src = ''; }catch(e){} cb(null); }, 8000);
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';   /* data:/blob: cannot use crossOrigin */
    img.onload = function(){
      try{
        const W = 48, H = 48;
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        if (!ctx){ clearTimeout(t); cb(null); return; }
        ctx.drawImage(img, 0, 0, W, H);
        let data;
        try{ data = ctx.getImageData(0, 0, W, H).data; }
        catch(e){ clearTimeout(t); cb(null); return; }           /* CORS-blocked */
        const buckets = {};
        const total = W * H;
        for (let i = 0; i < data.length; i += 4){
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 128) continue;
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          const val = mx / 255;
          const sat = mx === 0 ? 0 : (mx - mn) / mx;
          if (val > 0.93 && sat < 0.12) continue;   /* white studio background */
          if (val < 0.06 || sat < 0.10) continue;   /* near-black / grey */
          if (mx === mn) continue;
          const d = mx - mn;
          let hue = (mx === r) ? ((g - b) / d) % 6 : (mx === g) ? (b - r) / d + 2 : (r - g) / d + 4;
          hue = (hue * 60 + 360) % 360;
          const key = Math.round(hue / 30);         /* 12 hue buckets */
          const bk = buckets[key] || (buckets[key] = { count: 0, sr: 0, sg: 0, sb: 0, sv: 0 });
          bk.count++; bk.sr += r; bk.sg += g; bk.sb += b; bk.sv += val;
        }
        const entries = Object.keys(buckets).map(k => {
          const bk = buckets[k];
          return { count: bk.count, score: bk.count * (bk.sv / bk.count), r: bk.sr / bk.count, g: bk.sg / bk.count, b: bk.sb / bk.count };
        }).sort((x, y) => y.score - x.score);
        const picked = [];
        entries.slice(0, 8).forEach(e => {
          if (e.count < total * 0.025) return;      /* ignore tiny specks */
          const name = nearestColourName(e.r, e.g, e.b);
          if (name && picked.indexOf(name) === -1) picked.push(name);
        });
        clearTimeout(t);
        cb(picked.length ? picked.slice(0, 4) : null);
      }catch(e){ clearTimeout(t); cb(null); }
    };
    img.onerror = function(){ clearTimeout(t); cb(null); };
    img.src = src;
  }catch(e){ cb(null); }
}
/* wires the 🎨 Auto-detect button + auto-run when an image URL is entered */
function wireAutoColour(imgId, colorsId, btnId){
  const btn = document.getElementById(btnId);
  const imgEl = document.getElementById(imgId);
  const colEl = document.getElementById(colorsId);
  if (!imgEl || !colEl) return;
  let timer = null;
  const run = (silent) => {
    const src = imgEl.value.trim();
    if (!src){ toast('⚠️ Add the image URL first'); return; }
    if (btn){ btn.disabled = true; btn.textContent = '⏳ Detecting colours…'; }
    detectColoursFromImage(src, names => {
      if (btn){ btn.disabled = false; btn.textContent = '🎨 Auto-detect colour from photo'; }
      if (names && names.length){
        colEl.value = names.join(', ');
        if (!silent) toast('🎨 Detected: ' + names.join(', ') + ' — saved to Colours ✔');
      } else if (!silent) {
        toast('⚠️ Could not read colours from this photo — type them manually');
      }
    });
  };
  if (btn) btn.addEventListener('click', () => run(false));
  imgEl.addEventListener('input', () => {          /* auto-run when URL pasted & Colours empty */
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!colEl.value.trim() && /^https?:|^data:image\//i.test(imgEl.value.trim())) run(true);
    }, 700);
  });
  imgEl.addEventListener('blur', () => { if (!colEl.value.trim()) run(true); });
}

/* ============================ PRODUCTS ============================ */
let __adminProductsLoaded = false, __adminProductsLoading = false;
function loadAdminProducts(force){
  if (__adminProductsLoading || (__adminProductsLoaded && !force)) return;
  if (!FS.enabled()){ toast('⚠️ Firestore is not connected — products cannot load'); return; }
  __adminProductsLoading = true;
  FS._getDb().then(db => {
    if (!db) throw new Error('Firestore unavailable');
    return db.collection('products').get();
  }).then(snap => {
    const removed = (()=>{try{return JSON.parse(localStorage.getItem('sk_deleted_products')||'[]').map(String);}catch(e){return [];}})();
    const list=[]; snap.forEach(doc => { try{ const raw=doc.data()||{}; raw.id=raw.id||raw.sku||doc.id; if(removed.includes(String(raw.id))) return; if(raw.status && String(raw.status).toLowerCase()==='inactive') return; list.push(normalizeProduct(raw)); }catch(e){} });
    PRODUCTS=list; __adminProductsLoaded=true; __adminProductsLoading=false;
    if (adminTab==='products') renderProducts();
    else if (adminTab==='bulk') renderBulkManager();
  }).catch(err => { __adminProductsLoading=false; toast('⚠️ Products load failed: ' + String((err&&err.message)||'check Firestore rules').slice(0,65)); });
}
/* ══════════════════════════════════════════════════════════════════════════
   📦 V72 — DOWNLOAD EVERY PRODUCT FROM FIRESTORE (Bulk Edit)
   Two formats, because they answer two different jobs:
     · CSV  — open in Excel / Google Sheets, edit prices & stock in bulk, upload
              it straight back. Columns match bulkPartsToProduct() exactly, so
              the file round-trips without losing anything.
     · JSON — the full document, every field Firestore holds (colours,
              colour-wise stock, fabric, wash care, videos…). This is the real
              backup, and it is also what the storefront's catalog.json uses.
   BOTH export the owner's REAL rate via toStoredProduct(), never the customer's
   +10% display price — otherwise every download/upload cycle would inflate the
   catalogue by another 10%.
   ══════════════════════════════════════════════════════════════════════════ */
const BULK_CSV_HEAD = ['Name','Price','MRP','Image URL','Category','Badge','SKU','Stock','Colours'];

function csvCell(v){
  const s = (v == null ? '' : String(v));
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
/* every product the admin currently holds, as safe-to-store records */
function bulkAllProducts(){
  try{
    const src = (typeof PRODUCTS !== 'undefined' && Array.isArray(PRODUCTS)) ? PRODUCTS : [];
    return src.map(p => { try{ return toStoredProduct(p); }catch(e){ return p; } }).filter(p => p && p.id);
  }catch(e){ return []; }
}
function bulkCsvAll(){
  const rows = [BULK_CSV_HEAD.join(',')];
  bulkAllProducts().forEach(p => {
    rows.push([
      p.name || '', realPriceOf(p), realMrpOf(p),
      (p.img || (p.images && p.images[0]) || ''),
      p.cat || 'daily', p.badge || '', p.sku || p.id || '',
      (p.stock == null ? '' : p.stock),
      (Array.isArray(p.colors) ? p.colors.join(' / ') : (p.colors || p.color || '')),
    ].map(csvCell).join(','));
  });
  return rows.join('\r\n') + '\r\n';
}
function bulkJsonAll(){
  /* the same shape the storefront's catalog.json uses, so this file can also be
     uploaded to the site root as an instant-load catalogue. */
  return JSON.stringify(bulkAllProducts(), null, 1);
}
function bulkDownload(kind){
  const all = bulkAllProducts();
  if (!all.length){
    toast('⚠️ No products loaded yet — Firestore products வந்தப்புறம் மறுபடி try பண்ணுங்க');
    return;
  }
  try{
    const isCsv = kind === 'csv';
    const body = isCsv ? bulkCsvAll() : bulkJsonAll();
    const blob = new Blob([body], { type: isCsv ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    const a2 = document.createElement('a');
    a2.href = url;
    a2.download = (isCsv ? 'sk-sarees-all-products-' : 'sk-sarees-products-full-') + stamp + (isCsv ? '.csv' : '.json');
    document.body.appendChild(a2); a2.click();
    setTimeout(() => { try{ URL.revokeObjectURL(url); a2.remove(); }catch(e){} }, 5000);
    toast((isCsv ? '📄 CSV' : '⚡ JSON') + ' downloaded — ' + all.length + ' products (real rates, no markup)');
  }catch(e){ toast('⚠️ Download failed on this browser'); }
}

function renderBulkManager(){
  const body = document.getElementById('tabBody'); if (!body) return;
  if (!__adminProductsLoaded){
    body.innerHTML = '<div class="form-card" style="text-align:center;padding:28px"><b>⏳ Loading Firestore products…</b></div>';
    loadAdminProducts(); return;
  }
  /* 📦 V77 Phase C — the rebuilt bulk workspace. Three cards, one discipline:
     preview (dry run) → apply behind a snapshot → undo. The old page pushed
     parsed lines straight into PRODUCTS and reported failures as one counter. */
  const nSel = bulkSelIds().length;
  const catScope = CATEGORIES.map(c => '<option value="cat:' + c.slug + '">Category: ' + esc(c.name) + '</option>').join('');
  const catSet = CATEGORIES.map(c => '<option value="' + c.slug + '">' + esc(c.name) + '</option>').join('');
  body.innerHTML =
    '<div class="form-card"><h2 style="font-size:1.15rem">✏️ Bulk Edit / Update</h2>' +
    '<p class="small muted">Pick <b>who</b>, pick <b>what</b>, preview the per-product diff, then apply. ' +
      'Nothing is written until you press Apply — and every apply can be undone.</p>' +
    '<div class="field"><label>Apply to</label><select id="bmScope">' +
      '<option value="all">All ' + bulkAllProducts().length + ' products</option>' +
      (nSel ? '<option value="selection">The ' + nSel + ' selected in the Products tab</option>' : '') +
      '<option value="instock">In stock only</option><option value="outstock">Out of stock only</option>' +
      '<option value="hidden">Hidden only</option>' + catScope + '</select></div>' +
    /* auto-fit, not a fixed 2-up: the owner edits from a phone, where a hard
       1fr 1fr squeezes every input to ~170px */
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">' +
      '<div class="field"><label>Price</label><select id="bmPriceMode"><option value="keep">Keep</option>' +
        '<option value="pct">Change by %</option><option value="set">Set all to ₹</option></select>' +
        '<input id="bmPriceVal" inputmode="decimal" placeholder="% (e.g. 5 or -10) or ₹" style="margin-top:6px"></div>' +
      '<div class="field"><label>MRP</label><select id="bmMrpMode"><option value="keep">Keep</option>' +
        '<option value="pct">Change by %</option><option value="set">Set all to ₹</option>' +
        '<option value="auto">Auto = price × 1.6</option></select>' +
        '<input id="bmMrpVal" inputmode="decimal" placeholder="% or ₹" style="margin-top:6px"></div>' +
      '<div class="field"><label>Stock</label><select id="bmStockMode"><option value="keep">Keep</option>' +
        '<option value="set">Set all to</option><option value="add">Add / subtract</option></select>' +
        '<input id="bmStockVal" inputmode="numeric" placeholder="number" style="margin-top:6px"></div>' +
      '<div class="field"><label>Category</label><select id="bmCat"><option value="__keep__">Keep</option>' + catSet + '</select></div>' +
      '<div class="field"><label>Badge</label><select id="bmBadgeMode"><option value="keep">Keep</option>' +
        '<option value="set">Set all to</option><option value="clear">Clear</option></select>' +
        '<input id="bmBadgeVal" placeholder="e.g. New Arrival" style="margin-top:6px"></div>' +
      '<div class="field"><label>Visibility</label><select id="bmVis"><option value="keep">Keep</option>' +
        '<option value="show">Show all</option><option value="hide">Hide all</option></select></div>' +
    '</div>' +
    '<div class="field"><label>Colours</label>' +
      '<select id="bmColMode" style="max-width:190px"><option value="keep">Keep</option>' +
      '<option value="add">Add to each product</option><option value="replace">Replace with</option></select>' +
      '<input id="bmColVal" placeholder="Red, Gold …" style="margin-top:6px"></div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-outline btn-sm" id="bmPreview" style="width:auto">🔍 Preview changes (dry run)</button>' +
      '<button type="button" class="btn btn-maroon btn-sm" id="bmApply" style="width:auto">✅ Apply</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="bmUndo" style="width:auto">↩️ Undo last apply</button>' +
    '</div><div id="bmEditBox" style="margin-top:12px"></div></div>' +

    '<div class="form-card"><h2 style="font-size:1.15rem">📥 Bulk Upload (new + update)</h2>' +
    '<p class="small muted">Paste lines or choose a CSV / TSV / JSON file. Every row is validated FIRST, with its ' +
      'own reason. A row whose SKU or id already exists becomes an <b>UPDATE</b> — never a duplicate.</p>' +
    '<textarea id="bmText" rows="5" style="width:100%;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px" placeholder="Name, Price, MRP, Image URL, Category, Badge, SKU, Stock, Colours"></textarea>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
      '<button type="button" class="btn btn-outline btn-sm" id="bmValidate" style="width:auto">🔍 Validate &amp; preview</button>' +
      '<button type="button" class="btn btn-maroon btn-sm" id="bmImport" style="width:auto">✅ Import pasted lines</button>' +
      '<button type="button" class="btn btn-outline btn-sm" id="bmFile" style="width:auto">📄 Choose CSV / JSON file</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="bmTpl" style="width:auto">⬇️ CSV template</button>' +
    '</div><div id="bmUploadBox" style="margin-top:10px"></div></div>' +

    '<div class="form-card"><h2 style="font-size:1.15rem">⬇️ Download everything</h2>' +
    '<p class="small muted" id="bmDlCount"></p>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-outline btn-sm" id="bmDlCsv" style="width:auto">📄 CSV (spreadsheet round-trip)</button>' +
      '<button type="button" class="btn btn-outline btn-sm" id="bmDlJson" style="width:auto">⚡ JSON (full backup)</button>' +
    '</div></div>';

  const g = id => document.getElementById(id);
  const readOps = () => {
    const v = id => String((g(id) || {}).value || '');
    const pm = v('bmPriceMode'), mm = v('bmMrpMode'), pv = v('bmPriceVal'), mv = v('bmMrpVal');
    return {
      priceMode: pm, price: (pm === 'set' ? (+pv.replace(/[^0-9.]/g, '') || 0) : 0), pricePct: (pm === 'pct' ? (+pv.replace(/[^0-9.-]/g, '') || 0) : 0),
      mrpMode: mm, mrp: (mm === 'set' ? (+mv.replace(/[^0-9.]/g, '') || 0) : 0), mrpPct: (mm === 'pct' ? (+mv.replace(/[^0-9.-]/g, '') || 0) : 0),
      stockMode: v('bmStockMode'), stock: +v('bmStockVal').replace(/[^0-9.-]/g, '') || 0,
      cat: v('bmCat'), badgeMode: v('bmBadgeMode'), badge: v('bmBadgeVal'),
      vis: v('bmVis'), colMode: v('bmColMode'), colors: v('bmColVal')
    };
  };
  const scope = () => String((g('bmScope') || {}).value || 'all');
  if (nSel && g('bmScope')) g('bmScope').value = 'selection';
  /* 📦 V77 — while a mode is "Keep", its value box is dead weight: disable it so
     the owner's eye lands only on the boxes that will actually do something. */
  const PAIRS = [['bmPriceMode','bmPriceVal'],['bmMrpMode','bmMrpVal'],['bmStockMode','bmStockVal'],
                 ['bmBadgeMode','bmBadgeVal'],['bmColMode','bmColVal']];
  const syncPairs = () => PAIRS.forEach(pr => {
    const ms = g(pr[0]), vs = g(pr[1]); if (!ms || !vs) return;
    if (!vs.dataset.ph) vs.dataset.ph = vs.placeholder;
    const off = ms.value === 'keep';
    vs.disabled = off;
    vs.placeholder = off ? '— not changing —' : vs.dataset.ph;
  });
  PAIRS.forEach(pr => { const ms = g(pr[0]); if (ms) ms.addEventListener('change', syncPairs); });
  syncPairs();

  g('bmPreview').addEventListener('click', () => {
    const plan = bulkPlanEdits(scope(), readOps());
    g('bmEditBox').innerHTML = bulkDiffHTML(plan);
    window.__bulkPlan = plan;
  });
  g('bmApply').addEventListener('click', () => {
    const plan = bulkPlanEdits(scope(), readOps());   /* recomputed: never apply a stale preview */
    if (!plan.length){ toast('⚠️ Nothing to apply — set at least one change'); return; }
    bulkSnapshot(bulkScopeIds(scope()));
    const ids = bulkApplyPlan(plan);
    g('bmEditBox').innerHTML = '✅ Applied to <b>' + ids.length + '</b> product(s):' +
      '<div style="margin-top:8px">' + bulkDiffHTML(plan) + '</div>' +
      '<button type="button" class="btn btn-outline btn-sm" id="bulkUndoBtn" style="margin-top:10px;width:auto">↩️ Undo this change</button>';
    const ub = g('bulkUndoBtn'); if (ub) ub.onclick = () => { const n = bulkUndo(); toast('↩️ Undid ' + n + ' product(s)'); renderBulkManager(); };
    toast('✅ ' + ids.length + ' product(s) updated');
  });
  g('bmUndo').addEventListener('click', () => { const n = bulkUndo(); toast(n ? '↩️ Undid ' + n + ' product(s)' : '⚠️ Nothing to undo'); if (n) renderBulkManager(); });

  const parsePasted = () => String((g('bmText') || {}).value || '').trim().split(/\r?\n/).filter(l => l.trim())
    .map((l, i) => bulkValidateRow(l.includes('\t') ? l.split('\t').map(x => x.trim()) : parseCsvLine(l), i + 1));
  g('bmValidate').addEventListener('click', () => {
    const rows = parsePasted();
    if (!rows.length){ g('bmUploadBox').innerHTML = '⚠️ Paste at least one product line first.'; return; }
    window.__bulkRows = rows;
    g('bmUploadBox').innerHTML = bulkRowsHTML(rows);
  });
  /* 📦 V77 — Import ALWAYS re-reads the textarea. An earlier draft reused the
     cached validation, so editing the text after pressing Validate silently
     imported the OLD lines: exactly the "why did that product come back" class
     of bug this rebuild exists to remove. */
  g('bmImport').addEventListener('click', () => {
    const rows = parsePasted();
    if (!rows.length){ g('bmUploadBox').innerHTML = '⚠️ Paste at least one product line first.'; return; }
    window.__bulkRows = rows;
    bulkRunImport(rows, g('bmUploadBox'), 'pasted lines');
  });
  /* and typing invalidates the preview table so a stale verdict can't mislead */
  g('bmText').addEventListener('input', () => { window.__bulkRows = null; });
  const csvIn = document.createElement('input');
  csvIn.type = 'file'; csvIn.accept = '.csv,.tsv,.txt,.json,application/json'; csvIn.style.display = 'none';
  document.body.appendChild(csvIn);
  csvIn.addEventListener('change', () => {
    const f = csvIn.files && csvIn.files[0]; csvIn.value = '';
    if (!f) return;
    const isJson = /\.json$/i.test(f.name || '') || String(f.type || '') === 'application/json';
    if (isJson) importCatalogFile(f); else importCsvFile(f);
  });
  g('bmFile').addEventListener('click', () => csvIn.click());
  g('bmTpl').addEventListener('click', e => {
    e.preventDefault();
    const csv = 'Name,Price,MRP,Image URL,Category,Badge,SKU,Stock,Colours\nSoft Silk Saree,1499,2299,https://www.sksaree.shop/images/products/soft-silk.jpg,soft-silk,New,,5,"Red, Gold"\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'sk-sarees-products-template.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => { try{ URL.revokeObjectURL(a.href); }catch(e2){} }, 5000);
  });

  const dcsv = g('bmDlCsv'); if (dcsv) dcsv.onclick = () => bulkDownload('csv');
  const djs = g('bmDlJson'); if (djs) djs.onclick = () => bulkDownload('json');
  try{
    const cnt = g('bmDlCount');
    if (cnt){
      const n = bulkAllProducts().length;
      cnt.innerHTML = n ? '✅ <b>' + n + '</b> products ready to download (real rates, no markup; Colours round-trip).'
                        : '⏳ Products இன்னும் load ஆகல — Firestore connect ஆகணும்.';
    }
  }catch(e){}
}
function renderProducts(){
  /* 🛍️ V61 — the Advanced Product Management System lives in admin-products.js.
     If that file is missing (old upload) the classic table below still works. */
  try{ if (window.SKPM && typeof window.SKPM.render === 'function'){ window.SKPM.render(); return; } }catch(e){}
  if (!__adminProductsLoaded){
    document.getElementById('tabBody').innerHTML = '<div class="form-card" style="text-align:center;padding:28px"><b>⏳ Loading products from Firestore…</b><p class="small muted">Please wait a moment.</p></div>';
    loadAdminProducts(); return;
  }
  document.getElementById('tabBody').innerHTML =
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
      '<button type="button" class="btn btn-maroon btn-sm" id="btnAddProd" style="flex:1;min-width:130px">➕ Add Product</button>' +
      '<button type="button" class="btn btn-outline btn-sm" id="btnRefreshProducts" style="width:auto">🔄 Refresh</button>' +
      '<button type="button" class="btn btn-outline btn-sm" id="btnCategories" style="flex:1;min-width:130px">🗂️ Categories</button>' +
      '<button type="button" class="btn btn-outline btn-sm" id="btnBulkEdit" style="flex:1;min-width:150px">✏️ Edit Selected</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="btnDelSel" style="flex:1;min-width:130px;color:var(--red);border:1.5px solid #f0c4c4">🗑️ Delete Selected (<span id="delSelCount">0</span>)</button>' +
    '</div>' +
    '<div class="product-toolbar">' +
      '<input id="prodSearch" type="search" placeholder="🔍 Search name, SKU or colour…" autocomplete="off" value="' + esc(prodSearch) + '">' +
      '<select id="prodCategory"><option value="all">All categories</option>' + CATEGORIES.map(c => '<option value="' + esc(c.slug) + '"' + (prodCategory === c.slug ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>' +
      '<input id="prodMin" class="pt-price" type="number" inputmode="numeric" min="0" placeholder="Min ₹" value="' + esc(prodMin) + '">' +
      '<input id="prodMax" class="pt-price" type="number" inputmode="numeric" min="0" placeholder="Max ₹" value="' + esc(prodMax) + '">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="prodPriceClear" style="width:auto;min-height:44px">✕ ₹</button>' +
    '</div>' +
    '<div class="bulk-panel" id="bulkPanel" style="display:none;background:#fff;border:1.5px dashed #d8b24e;border-radius:var(--r);padding:14px;margin-bottom:12px">' +
      '<h3 style="font-size:.95rem;margin-bottom:6px">📥 Bulk Upload Products</h3>' +
      '<p class="small muted" style="margin:6px 0">Upload <b>new products</b> only. CSV format: <b>Name, Price, MRP, Image URL, Category, Badge, SKU, Stock, Colours</b>. Existing product SKU rows are skipped to avoid duplicates.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
        '<button type="button" class="btn btn-outline btn-sm" id="btnCsv" style="width:auto">📄 Upload New Products CSV</button>' +
        '<a class="btn btn-ghost btn-sm" id="btnCsvTpl" href="#" style="width:auto">⬇️ Product CSV Template</a>' +
      '</div>' +
      '<textarea id="bulkText" placeholder="Soft Silk Saree, 1499, 2299, https://…, soft-silk, New&#10;Wedding Kanjivaram, 2899, 4599, https://…, bridal-sarees, Bestseller&#10;https://www.sksaree.shop/images/products/kanchipuram-silk.jpg" style="width:100%;border:1.5px solid var(--line);border-radius:11px;padding:10px;min-height:110px;font-size:.8rem;background:#fff;outline:none;font-family:inherit"></textarea>' +
      '<button type="button" class="btn btn-maroon btn-sm" id="btnImport" style="margin-top:10px">📥 Import &amp; Auto-detect Colours</button>' +
      '<p class="small" id="bulkResult" style="margin-top:8px"></p></div>' +
    '<div class="prod-table-wrap"><table class="prod-table"><thead><tr><th style="width:38px"><input type="checkbox" id="prodSelAll" title="Select all"></th><th>Photo</th><th>Product</th><th>Price</th><th>Stock</th><th>Badge</th><th></th></tr></thead><tbody id="prodBody"></tbody></table></div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;flex-wrap:wrap">' +
      '<p class="small muted" id="prodCount" style="margin:0"></p>' +
      '<button type="button" class="btn btn-outline btn-sm" id="moreProds" style="display:none">Load More Products ↓</button>' +
    '</div>';
  renderProdBody();
  /* Add Product click is handled by the single global event handler below. */
  const bulkBtn = document.getElementById('btnBulk'); if (bulkBtn) bulkBtn.addEventListener('click', () => { document.getElementById('bulkPanel').style.display = document.getElementById('bulkPanel').style.display === 'none' ? 'block' : 'none'; });
  document.getElementById('btnRefreshProducts').addEventListener('click', () => { __adminProductsLoaded=false; loadAdminProducts(true); });
  document.getElementById('btnCategories').addEventListener('click', openCategoryManager);
  document.getElementById('btnImport').addEventListener('click', importBulk);
  /* 📄 CSV file upload */
  const csvIn = document.createElement('input');
  csvIn.type = 'file'; csvIn.accept = '.csv,.tsv,.txt'; csvIn.style.display = 'none';
  document.body.appendChild(csvIn);
  csvIn.addEventListener('change', () => { const f = csvIn.files && csvIn.files[0]; if (f) importCsvFile(f); csvIn.value = ''; });
  document.getElementById('btnCsv').addEventListener('click', () => csvIn.click());
  /* ⬇️ Product CSV Template */
  const tpl = document.getElementById('btnCsvTpl');
  if (tpl) tpl.addEventListener('click', e => {
    e.preventDefault();
    const csv = 'Name,Price,MRP,Image URL,Category,Badge,SKU,Stock,Colours\nSoft Silk Saree,1499,2299,https://www.sksaree.shop/images/products/soft-silk.jpg,soft-silk,New,SKS-SOF-101,10,Red Gold\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sk-sarees-products-template.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  document.getElementById('prodSearch').addEventListener('input', e => { prodSearch = e.target.value; prodPage = 1; renderProdBody(); });
  document.getElementById('prodCategory').addEventListener('change', e => { prodCategory = e.target.value; prodPage = 1; renderProdBody(); });
  document.getElementById('prodMin').addEventListener('input', e => { prodMin = e.target.value; prodPage = 1; renderProdBody(); });
  document.getElementById('prodMax').addEventListener('input', e => { prodMax = e.target.value; prodPage = 1; renderProdBody(); });
  document.getElementById('prodPriceClear').addEventListener('click', () => { prodMin = ''; prodMax = ''; prodPage = 1; renderProducts(); });
  document.getElementById('btnBulkEdit').addEventListener('click', openBulkEditSelected);
  document.getElementById('btnDelSel').addEventListener('click', () => {
    const sel = Array.from(document.querySelectorAll('.prod-sel:checked')).map(cb => cb.value);
    if (!sel.length){ toast('⚠️ Select products first'); return; }
    if (!confirm('Delete ' + sel.length + ' selected product(s)?')) return;
    try{ const removed = JSON.parse(localStorage.getItem('sk_deleted_products') || '[]'); sel.forEach(id => { if (!removed.map(String).includes(String(id))) removed.push(String(id)); }); localStorage.setItem('sk_deleted_products', JSON.stringify(removed.slice(-1000))); }catch(e){}
    PRODUCTS = PRODUCTS.filter(p => !sel.includes(p.id));
    try{ if(FS.enabled()) FS._getDb().then(db=>{if(db) sel.forEach(id=>db.collection('products').doc(String(id)).delete().catch(()=>{}));}); }catch(e){}
    saveProducts(PRODUCTS); refreshFeedCache(); prodPage = 1; renderProdBody(); toast('🗑️ ' + sel.length + ' deleted');
  });
  /* select-all checkbox in the table header */
  const selAll = document.getElementById('prodSelAll');
  if (selAll) selAll.addEventListener('change', () => {
    document.querySelectorAll('.prod-sel').forEach(cb => cb.checked = selAll.checked);
    updateDelSelCount();
  });
}
/* filter by the search box (name, SKU, category, colour) */
function filteredProds(){
  const q = prodSearch.toLowerCase();
  const mn = parseFloat(prodMin), mx = parseFloat(prodMax);
  return PRODUCTS.filter(p =>
    (prodCategory === 'all' || p.cat === prodCategory) &&
    (!q || String(p.name + ' ' + (p.sku || '') + ' ' + p.cat + ' ' + (p.color || '')).toLowerCase().includes(q)) &&
    (!Number.isFinite(mn) || p.price >= mn) &&
    (!Number.isFinite(mx) || p.price <= mx));
}
/* show FIRST 10 products, "Load More" → next 10 */
function renderProdBody(){
  const tbody = document.getElementById('prodBody'); if (!tbody) return;
  const list = filteredProds();
  const visible = list.slice(0, prodPage * PROD_PAGE_SIZE);
  tbody.innerHTML = visible.map(p =>
    '<tr data-prow="' + esc(p.id) + '"><td><input type="checkbox" class="prod-sel" value="' + esc(p.id) + '"></td>' +
    '<td><img src="' + esc(p.img) + '" alt="" loading="lazy" decoding="async" width="100" height="100" style="width:100px;height:100px;object-fit:cover;border-radius:8px" onerror="imgSafe(this)" onload="imgLoaded(this)"></td>' +
    '<td style="min-width:180px"><b>' + esc(p.name) + '</b><br><small class="muted">SKU: ' + esc(p.sku || p.id) + ' • ⚖️ ' + (p.weight || 800) + 'g' + (p.hidden ? ' • 🚫 HIDDEN' : '') + '</small></td>' +
    '<td>' + money(p.price) + '</td>' +
    '<td class="' + (p.stock <= 5 ? 'low' : '') + '">' + (p.stock <= 5 ? '🔥 ' + p.stock : p.stock) + '</td>' +
    '<td>' + (p.badge ? esc(p.badge) : '—') + '</td>' +
    '<td><div style="display:flex;gap:6px"><button type="button" class="btn btn-outline btn-sm" data-editprod="' + p.id + '">✏️ Edit</button>' +
    '<button type="button" class="btn btn-ghost btn-sm" data-delprod="' + p.id + '">✕</button></div></td></tr>').join('');
  const mo = document.getElementById('moreProds');
  if (mo){
    const hasMore = prodPage * PROD_PAGE_SIZE < list.length;
    mo.style.display = hasMore ? 'inline-flex' : 'none';
    mo.onclick = () => { prodPage++; renderProdBody(); };
  }
  const cl = document.getElementById('prodCount');
  if (cl) cl.textContent = list.length + ' product' + (list.length === 1 ? '' : 's') + ((prodSearch || prodCategory !== 'all' || prodMin !== '' || prodMax !== '') ? ' • filtered' : '') + ' • showing ' + visible.length;
  /* keep select-all + count in sync */
  const selAll = document.getElementById('prodSelAll');
  if (selAll) selAll.checked = visible.length > 0 && document.querySelectorAll('.prod-sel:checked').length === visible.length;
  updateDelSelCount();
}
function syncSelectedProductsToFirestore(ids){
  /* 💯 V62 — toStoredProduct() strips the display markup + the _mkUp flag, so an
     admin edit can never bake the +10% into the database. */
  try{ if (!FS.enabled()) return; FS._getDb().then(db => { if (!db) return; (ids || []).forEach(id => { const p=PRODUCTS.find(x=>x.id===id); if(p) db.collection('products').doc(String(p.id)).set(Object.assign({},toStoredProduct(p),{updatedAt:window.firebase.firestore.FieldValue.serverTimestamp()}),{merge:true}).catch(()=>{}); }); }).catch(()=>{}); }catch(e){}
}
function openCategoryManager(){
  const rows = CATEGORIES.map(c => '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 0;border-bottom:1px dashed var(--line)"><span>' + esc(c.emoji || '🪡') + ' <b>' + esc(c.name) + '</b><small class="muted"> · ' + esc(c.slug) + '</small></span><button type="button" class="btn btn-ghost btn-sm" data-delcat="' + esc(c.slug) + '" style="width:auto;color:var(--red)">Delete</button></div>').join('');
  openModal('<h2 style="font-size:1.1rem;margin-bottom:8px">🗂️ Manage Categories</h2><p class="small muted">Products inside a category must be moved first before deleting it.</p><div id="catManageList" style="max-height:260px;overflow:auto">' + rows + '</div><div style="display:grid;grid-template-columns:70px 1fr;gap:8px;margin-top:14px"><input id="newCatEmoji" value="🪡" maxlength="3"><input id="newCatName" placeholder="New category name"></div><button type="button" class="btn btn-maroon" id="addCategory" style="margin-top:8px">➕ Add Category</button>');
  document.getElementById('addCategory').onclick=()=>{ const name=document.getElementById('newCatName').value.trim(), emoji=document.getElementById('newCatEmoji').value.trim()||'🪡', slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); if(!name||!slug){toast('⚠️ Category name required');return;} if(CATEGORIES.some(c=>c.slug===slug)){toast('⚠️ Category already exists');return;} CATEGORIES.push({slug,name,emoji,cls:'c-daily',blurb:name}); if(FS.enabled()) FS._getDb().then(db=>{if(db) db.collection('categories').doc(slug).set({slug,name,emoji,createdAt:Date.now()},{merge:true}).catch(()=>toast('⚠️ Category Firestore save failed'));}); closeModal(); renderProducts(); toast('✅ Category added'); };
  document.querySelectorAll('[data-delcat]').forEach(b=>b.onclick=()=>{ const slug=b.dataset.delcat; if(PRODUCTS.some(p=>p.cat===slug)){toast('⚠️ Move products from this category first');return;} if(!confirm('Delete this category?'))return; const i=CATEGORIES.findIndex(c=>c.slug===slug); if(i>=0) CATEGORIES.splice(i,1); if(FS.enabled()) FS._getDb().then(db=>{if(db)db.collection('categories').doc(slug).delete().then(()=>toast('✅ Category deleted from Firestore')).catch(()=>toast('⚠️ Category delete failed in Firestore'));}); closeModal(); renderProducts(); toast('🗑️ Category deleted'); });
}
/* 📦 V77 Phase C — the Products tab IS the Advanced Product Management System
   (admin-products.js), which keeps its own selection in `.pms-sel` checkboxes.
   Editing that file would add a 6th file to the deploy set, so the workspace
   OBSERVES it instead: a capture-phase change listener mirrors the ticks into
   sessionStorage, and a bubble-phase click listener re-reads after SKPM's own
   handlers repaint (its ✕ Clear button fires no change event at all).
   The legacy fallback table's `.prod-sel` boxes are mirrored too. */
function bulkMirrorSelection(){
  const ids = Array.from(document.querySelectorAll('.pms-sel:checked, .prod-sel:checked')).map(x => String(x.value));
  try{ sessionStorage.setItem('sk_bulk_sel', JSON.stringify(ids)); }catch(e){}
  return ids;
}
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !t.classList) return;
  if (t.classList.contains('pms-sel') || t.classList.contains('prod-sel') || t.id === 'pmsSelAll') bulkMirrorSelection();
}, true);
document.addEventListener('click', e => {
  const b = (e.target && e.target.closest) ? e.target.closest('[data-pmsbulk]') : null;
  if (b) setTimeout(bulkMirrorSelection, 0);   /* after SKPM repaints the list */
}, false);
/* 🛍️ V77 — the Products tab's "Edit Selected" no longer opens a blind modal that
   wrote one value onto every selected product. The selection rides into this
   workspace, where the owner sees a per-product diff before anything moves. */
function openBulkEditSelected(){
  const selected = bulkMirrorSelection();
  if (!selected.length){ toast('⚠️ முதலில் products select செய்யுங்கள்'); return; }
  switchTab('bulk');
  toast('✏️ ' + selected.length + ' products ready in Bulk Edit — preview first, then apply');
}
function updateDelSelCount(){
  const c = document.getElementById('delSelCount');
  if (c) c.textContent = document.querySelectorAll('.prod-sel:checked').length;
}
function openAddProduct(){
  const catOpts = CATEGORIES.map(c => '<option value="' + c.slug + '">' + c.name + '</option>').join('');
  openModal('<h2 style="font-size:1.1rem;font-weight:800;margin-bottom:10px">➕ Add New Product</h2>' +
    '<div class="field"><label>Product Name *</label><input id="apName"></div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<div class="field"><label>Price (₹) *</label><input id="apPrice" type="number"></div>' +
      '<div class="field"><label>MRP (₹)</label><input id="apMrp" type="number"></div></div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<div class="field"><label>Category *</label><select id="apCat">' + catOpts + '</select></div>' +
      '<div class="field"><label>Badge</label><select id="apBadge"><option value="">—</option><option>Bestseller</option><option>New</option><option>Sale</option><option>Limited Stock</option></select></div></div>' +
    '<div class="field"><label>🖼️ Main Image — upload from phone/computer <b>or</b> paste URL</label><input id="apImg" placeholder="Paste https://… or tap Upload Photo"></div>' +
    '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:-2px 0 10px">' +
      '<button type="button" class="btn btn-maroon btn-sm" id="apPhoto" style="width:auto;min-width:0;min-height:32px;padding:5px 14px;font-size:.74rem">📷 Upload Photo</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="apAutoCol" style="width:auto;min-width:0;min-height:30px;padding:4px 12px;font-size:.72rem">🎨 Auto-detect colour from photo</button>' +
      '<small class="muted" style="color:var(--green);font-weight:700" id="apPhotoHint" style="display:none">✅ Photo ready — auto-detect colours!</small>' +
    '</div>' +
    '<div class="field"><label>➕ Extra Image 1 (optional — gallery thumbnail)</label><input id="apImg2" placeholder="https://…"></div>' +
    '<div class="field"><label>➕ Extra Image 2 (optional — gallery thumbnail)</label><input id="apImg3" placeholder="https://…"></div>' +
    '<div class="field"><label>Video URL (YouTube — optional)</label><input id="apVideo" placeholder="https://youtube.com/watch?v=…"></div>' +
    '<div class="field"><label>🎨 Colours (comma separated)</label><input id="apColors" placeholder="e.g. Red, Gold — or tap Auto-detect"></div>' +
    '<div class="field"><label>Colour-wise stock (optional — auto-deduct on order)</label><input id="apColStock" placeholder="e.g. Red:3, Blue:2 — leave empty to use single stock"></div>' +
    '<div class="field"><label>Stock</label><input id="apStock" type="number" value="10"></div>' +
    '<button type="button" class="btn btn-maroon" id="apSave">💾 Add Product</button>');
  document.getElementById('apSave').addEventListener('click', () => {
    const name = document.getElementById('apName').value.trim();
    const price = +document.getElementById('apPrice').value;
    if (!name || !(price > 0)){ toast('⚠️ Name and Price required'); return; }
    const np = normalizeProduct({
      name, price, mrp: document.getElementById('apMrp').value,
      cat: document.getElementById('apCat').value, badge: document.getElementById('apBadge').value,
      img: document.getElementById('apImg').value, stock: +document.getElementById('apStock').value || 10,
      video: document.getElementById('apVideo').value,
      img2: document.getElementById('apImg2').value,
      img3: document.getElementById('apImg3').value,
      colors: document.getElementById('apColors').value.split(',').map(s => s.trim()).filter(Boolean),
      colourStock: document.getElementById('apColStock').value,
    });
    /* Firestore-first add: do not claim success until the document is saved. */
    const saveBtn = document.getElementById('apSave'); if (saveBtn){ saveBtn.disabled=true; saveBtn.textContent='⏳ Saving…'; }
    const done = () => { PRODUCTS.unshift(np); try{ localStorage.removeItem('sk_products'); }catch(e){} refreshFeedCache(); closeModal(); prodPage=1; renderProdBody(); toast('✅ Product added to Firestore'); };
    try{
      if (!FS.enabled()){ if(saveBtn){saveBtn.disabled=false;saveBtn.textContent='💾 Add Product';} toast('⚠️ Firestore is not connected'); return; }
      FS._getDb().then(db => {
        if (!db) throw new Error('Firestore unavailable');
        return db.collection('products').doc(String(np.id)).set(Object.assign({}, np, { status:'Active', createdAt:Date.now(), updatedAt:Date.now() }), { merge:false });
      }).then(done).catch(err => { if(saveBtn){saveBtn.disabled=false;saveBtn.textContent='💾 Add Product';} toast('⚠️ Product not saved: ' + String((err&&err.message)||'Firestore permission / image size error').slice(0,60)); });
    }catch(err){ if(saveBtn){saveBtn.disabled=false;saveBtn.textContent='💾 Add Product';} toast('⚠️ Product not saved'); }
  });
  wireAutoColour('apImg', 'apColors', 'apAutoCol');
  wirePhotoUpload('apImg', 'apPhoto', 'apPhotoHint');
}
/* 📷 photo upload from phone/computer → resized data-URI (no server needed).
   Max width/height 900px, JPEG q0.82 — small enough for localStorage & catalog.json */
function photoToDataURI(file, cb){
  try{
    if (!file || !/^image\//.test(file.type)){ cb(null, '⚠️ Not an image file'); return; }
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      const t = setTimeout(() => cb(null, '⚠️ Could not read image (timeout)'), 8000);   /* 🔥 never hang */
      img.onload = () => {
        clearTimeout(t);
        try{
          const MAX = 900;
          let w = img.width, h = img.height;
          if (Math.max(w, h) > MAX){ const s = MAX / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d');
          if (!ctx){ cb(null, '⚠️ Canvas not available'); return; }
          ctx.drawImage(img, 0, 0, w, h);
          const uri = cv.toDataURL('image/jpeg', 0.82);
          cb(uri, null);
        }catch(e){ cb(null, '⚠️ Could not process image'); }
      };
      img.onerror = () => { clearTimeout(t); cb(null, '⚠️ Could not read image'); };
      img.src = String(rd.result || '');
    };
    rd.onerror = () => cb(null, '⚠️ Could not read file');
    rd.readAsDataURL(file);
  }catch(e){ cb(null, '⚠️ Upload failed'); }
}
function wirePhotoUpload(imgId, btnId, hintId){
  const btn = document.getElementById(btnId);
  const imgEl = document.getElementById(imgId);
  const hint = document.getElementById(hintId);
  if (!btn || !imgEl) return;
  const fileIn = document.createElement('input');
  fileIn.type = 'file';
  fileIn.accept = 'image/*';
  fileIn.style.display = 'none';
  document.body.appendChild(fileIn);
  fileIn.addEventListener('change', () => {
    const f = fileIn.files && fileIn.files[0];
    if (!f) return;
    btn.disabled = true; btn.textContent = '⏳ Uploading…';
    photoToDataURI(f, (uri, err) => {
      btn.disabled = false; btn.textContent = '📷 Upload Photo';
      if (err){ toast(err); return; }
      imgEl.value = uri;
      if (hint) hint.style.display = 'block';
      toast('✅ Photo ready — now tap "🎨 Auto-detect colour from photo"');
      /* auto-detect colours from the uploaded photo too */
      try{
        const colEl = document.getElementById(imgId === 'apImg' ? 'apColors' : 'epColors');
        if (colEl && !colEl.value.trim() && typeof detectColoursFromImage === 'function'){
          detectColoursFromImage(uri, names => { if (names && names.length) colEl.value = names.join(', '); });
        }
      }catch(e){}
    });
  });
  btn.addEventListener('click', () => fileIn.click());
}
/* current localStorage usage (MB) — shows how much room photos have left */
function storageMB(){
  try{
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i++){
      const k = localStorage.key(i);
      bytes += (k.length + (localStorage.getItem(k) || '').length) * 2;
    }
    return bytes / (1024 * 1024);
  }catch(e){ return 0; }
}
/* one bulk line/row → product (throws Error with message) */
function bulkPartsToProduct(parts){
  if (!parts || !parts.length) throw new Error('empty');
  const url = (parts.find(x => /^https?:\/\//i.test(x)) || '').trim();
  if (!url) throw new Error('no image URL');
  let name, price, mrp, cat, badge, sku, stock, colors, colourStock;
  if (parts.length >= 3 && !/^https?:\/\//i.test(parts[0])){
    /* standard: Name, Price, MRP, Image, Category, Badge, SKU, Stock, Colours */
    name = parts[0];
    price = +parts[1] || 0;
    mrp = +parts[2] || 0;
    /* 📦 V72 — the template columns are Name,Price,MRP,Image URL,Category,…
       so the category is parts[4]; parts[3] is the image URL. The old code read
       parts[3], which normalizeProduct() could not match to any category, so
       EVERY CSV import was silently filed under "daily". Older hand-made files
       that really do put the category in column 3 keep working. */
    cat = (/^https?:\/\//i.test(String(parts[3] || '')) ? parts[4] : parts[3]) || 'daily';
    badge = parts[5] || '';
    sku = parts[6] || '';
    stock = +parts[7];
    colors = bulkParseColours(parts[8]);   /* 🎨 V77: normalizeProduct only accepts an ARRAY */
  } else {
    /* short line: image URL (+ optional name / price) */
    const nonUrl = parts.filter(x => !/^https?:\/\//i.test(x));
    const nums = nonUrl.map(x => +x).filter(Number.isFinite);
    name = nonUrl.find(x => !Number.isFinite(+x)) || '';
    price = nums[0] || 999;
    mrp = nums[1] || Math.round(price * 1.6);
    cat = 'daily';
    badge = '';
    sku = '';
    stock = 0;
  }
  if (!name){ sku = sku || nextSku(); name = 'Saree ' + sku; }
  if (!(price > 0)) price = 999;
  if (!(mrp > price)) mrp = Math.round(price * 1.6);
  const np = normalizeProduct({ name, price, mrp, cat, img: url, badge, sku, stock: stock || undefined, colors: (colors && colors.length) ? colors : undefined });
  if (!np.id) throw new Error('no id');
  return np;
}
/* ══════════════════════════════════════════════════════════════════════════
   📦 V77 Phase C — THE BULK ENGINE, REBUILT ("bulk edit bulk update bulk
   upload ellame fully redesign and re create")

   The V72 flow parsed each line and pushed it STRAIGHT into PRODUCTS: no
   preview, no dry-run, no undo, and every failure collapsed into one counter
   ("Line 3"). A wrong file therefore changed the live catalogue before the
   owner saw anything, and there was no way back. Duplicate SKUs were refused
   on one path and silently doubled on the other.

   This engine gives all three jobs the owner named — bulk EDIT, bulk UPDATE,
   bulk UPLOAD — the same discipline:
     1. PARSE + VALIDATE  every row gets its own verdict AND its own reason
     2. PREVIEW (dry run) a diff table; NOTHING is written
     3. APPLY             behind a snapshot, so UNDO restores exactly

   Colours round-trip is fixed here too: normalizeProduct() only accepts an
   ARRAY in raw.colors (data.js:660), so the CSV string used to fall through to
   raw.col/raw.color and silently become ['Multi'] on every import.
   ══════════════════════════════════════════════════════════════════════════ */
function bulkParseColours(v){
  if (Array.isArray(v)) return v.map(x => String(x).trim()).filter(Boolean);
  return String(v == null ? '' : v).split(/[,/]/).map(x => x.trim()).filter(Boolean);
}
/* one CSV/TSV row → a verdict. Never throws: a bad row is DATA, not an
   exception, so one broken line can never abort the other 400. */
function bulkValidateRow(parts, rowNo){
  const v = { row: rowNo, ok: false, action: 'SKIP', errors: [], notes: [], product: null, name: '', price: 0, matchId: '' };
  try{
    if (!parts || !parts.length || parts.every(x => !String(x).trim())){ v.errors.push('empty row'); return v; }
    const url = (parts.find(x => /^https?:\/\//i.test(x)) || '').trim();
    let name, price, mrp, cat, badge, sku, stock, colors;
    if (parts.length >= 3 && !/^https?:\/\//i.test(parts[0])){
      /* standard: Name, Price, MRP, Image URL, Category, Badge, SKU, Stock, Colours */
      name = parts[0];
      price = +String(parts[1]).replace(/[^0-9.]/g, '');
      mrp   = +String(parts[2]).replace(/[^0-9.]/g, '');
      cat   = (/^https?:\/\//i.test(String(parts[3] || '')) ? parts[4] : parts[3]) || 'daily';
      badge = parts[5] || ''; sku = String(parts[6] || '').trim();
      stock = (parts[7] === '' || parts[7] == null) ? 0 : +parts[7];
      colors = bulkParseColours(parts[8]);          /* ← the round-trip fix */
    } else {
      const nonUrl = parts.filter(x => !/^https?:\/\//i.test(x));
      const nums = nonUrl.map(x => +x).filter(Number.isFinite);
      name = nonUrl.find(x => !Number.isFinite(+x)) || '';
      price = nums[0] || 0; mrp = nums[1] || 0;
      cat = 'daily'; badge = ''; sku = ''; stock = 0; colors = [];
    }
    if (!url) v.errors.push('no image URL');
    if (!(price > 0)) v.errors.push('price missing or not a number');
    if (mrp && mrp < price) v.errors.push('MRP is lower than price');
    if (!Number.isFinite(+stock) || +stock < 0) v.errors.push('stock is not a whole number ≥ 0');
    const catOk = !cat || CATEGORIES.some(c => c.slug === cat);
    /* 📦 V77 — an unknown category is a NOTE, not a verdict: the row still
       imports (filed under daily, exactly as the old importer did) and the
       preview's Why column says so. Making it fatal would reject whole
       spreadsheets over one renamed category slug. */
    if (!catOk) v.notes.push('unknown category "' + cat + '" → filed under daily');
    const match = sku ? PRODUCTS.find(p => String(p.sku) === sku || String(p.id) === sku)
      : (name ? PRODUCTS.find(p => p.name === String(name).trim() && (!price || p.price === +price)) : null);
    if (match && typeof isSampleId === 'function' && isSampleId(match.id)){ v.errors.push('demo product id — never imported'); return v; }
    v.action = match ? 'UPDATE' : 'NEW';
    if (v.errors.length) return v;
    const np = normalizeProduct({
      name: name || ('Saree ' + (sku || nextSku())),
      price: +price,
      mrp: (mrp > price ? +mrp : Math.round(price * 1.6)),
      cat: catOk ? cat : 'daily', img: url, badge: badge || '',
      sku: sku || undefined, stock: (+stock || undefined),
      colors: colors.length ? colors : undefined
    });
    if (!np || !np.id){ v.errors.push('could not build a product'); return v; }
    if (match) np.id = match.id;      /* an UPDATE keeps the live id, never doubles it */
    v.product = np; v.ok = true; v.name = np.name; v.price = np.price; v.matchId = match ? String(match.id) : '';
  }catch(e){ v.errors.push(String((e && e.message) || e).slice(0, 60)); }
  return v;
}
/* one catalog/JSON record → the same verdict shape */
function bulkValidateJson(raw, rowNo){
  const v = { row: rowNo, ok: false, action: 'SKIP', errors: [], product: null, name: '', price: 0, matchId: '' };
  try{
    if (!raw || typeof raw !== 'object'){ v.errors.push('not an object'); return v; }
    if (typeof isSampleId === 'function' && raw.id && isSampleId(raw.id)){ v.errors.push('demo product id — never imported'); return v; }
    const np = normalizeProduct(raw);
    if (!np || !np.id){ v.errors.push('no id'); return v; }
    if (!(np.price > 0)) v.errors.push('price missing');
    if (!np.img) v.errors.push('no image');
    const match = PRODUCTS.find(p => String(p.id) === String(np.id));
    v.action = match ? 'UPDATE' : 'NEW';
    if (v.errors.length) return v;
    v.product = np; v.ok = true; v.name = np.name; v.price = np.price; v.matchId = match ? String(match.id) : '';
  }catch(e){ v.errors.push(String((e && e.message) || e).slice(0, 60)); }
  return v;
}
/* ── bulk EDIT / UPDATE: which products, and what would change ───────────── */
/* 📦 V77 — the selection mirror, filtered against the live catalogue so a
   stale id (deleted, or left over from an earlier session) can never widen
   the scope of a bulk write. */
function bulkSelIds(){
  let ids = [];
  try{ ids = JSON.parse(sessionStorage.getItem('sk_bulk_sel') || '[]') || []; }catch(e){ ids = []; }
  const live = {}; bulkAllProducts().forEach(p => { live[String(p.id)] = 1; });
  return ids.filter(id => live[String(id)]).map(String);
}
function bulkScopeIds(scope){
  const all = bulkAllProducts();
  if (scope === 'all') return all.map(p => p.id);
  if (scope === 'selection') return bulkSelIds();
  if (scope === 'instock')  return all.filter(p => (p.stock | 0) > 0).map(p => p.id);
  if (scope === 'outstock') return all.filter(p => !((p.stock | 0) > 0)).map(p => p.id);
  if (scope === 'hidden')   return all.filter(p => p.hidden).map(p => p.id);
  if (String(scope).indexOf('cat:') === 0){ const c = String(scope).slice(4); return all.filter(p => p.cat === c).map(p => p.id); }
  return [];
}
/* PURE: computes the per-product diff. Writes nothing — this IS the dry run. */
function bulkPlanEdits(scope, ops){
  const plan = [];
  bulkScopeIds(scope).forEach(id => {
    const p = PRODUCTS.find(x => String(x.id) === String(id));
    if (!p) return;
    const hidden0 = !!p.hidden;
    let price = p.price, mrp = p.mrp, stock = p.stock, cat = p.cat;
    let badge = (p.badge == null ? '' : p.badge), hidden = hidden0, colors = (p.colors || []).slice();
    if (ops.priceMode === 'set' && +ops.price > 0) price = Math.round(+ops.price);
    if (ops.priceMode === 'pct' && +ops.pricePct) price = Math.max(1, Math.round(p.price * (1 + (+ops.pricePct) / 100)));
    if (ops.mrpMode === 'set' && +ops.mrp > 0) mrp = Math.round(+ops.mrp);
    if (ops.mrpMode === 'pct' && +ops.mrpPct) mrp = Math.max(1, Math.round(p.mrp * (1 + (+ops.mrpPct) / 100)));
    if (ops.mrpMode === 'auto') mrp = Math.round(price * 1.6);
    if (mrp < price) mrp = price;
    if (ops.stockMode === 'set') stock = Math.max(0, Math.round(+ops.stock || 0));
    if (ops.stockMode === 'add') stock = Math.max(0, (p.stock | 0) + Math.round(+ops.stock || 0));
    if (ops.cat && ops.cat !== '__keep__') cat = ops.cat;
    if (ops.badgeMode === 'set') badge = String(ops.badge || '');
    if (ops.badgeMode === 'clear') badge = '';
    if (ops.vis === 'show') hidden = false;
    if (ops.vis === 'hide') hidden = true;
    if (ops.colMode === 'replace') colors = bulkParseColours(ops.colors);
    if (ops.colMode === 'add') colors = colors.concat(bulkParseColours(ops.colors).filter(c => colors.indexOf(c) < 0));
    const ch = [];
    const put = (f, a, b) => { if (String(a) !== String(b)) ch.push({ field: f, from: a, to: b }); };
    put('price', p.price, price); put('mrp', p.mrp, mrp);
    put('stock', (p.stock == null ? '' : p.stock), (stock == null ? '' : stock));
    put('category', p.cat, cat); put('badge', (p.badge == null ? '' : p.badge), badge);
    put('visibility', hidden0 ? 'hidden' : 'visible', hidden ? 'hidden' : 'visible');
    put('colours', (p.colors || []).join(' / '), colors.join(' / '));
    if (ch.length) plan.push({ id: p.id, name: p.name, changes: ch, next: { price, mrp, stock, cat, badge, hidden, colors } });
  });
  return plan;
}
/* ── snapshot / apply / undo ──────────────────────────────────────────────── */
function bulkSnapshot(ids){
  const rec = {};
  (ids || []).forEach(id => {
    const p = PRODUCTS.find(x => String(x.id) === String(id));
    if (p){ try{ rec[id] = toStoredProduct(p); }catch(e){ rec[id] = p; } }
  });
  window.__bulkUndo = { at: Date.now(), rec: rec, order: PRODUCTS.map(p => p.id) };
  try{ sessionStorage.setItem('sk_bulk_undo', JSON.stringify(window.__bulkUndo)); }catch(e){ /* huge catalogues stay memory-only */ }
  return Object.keys(rec).length;
}
/* 📦 V77 — ONE persistence path for every bulk operation. The old code called
   saveProducts(PRODUCTS) (which pushes the WHOLE catalogue, capped at 1000
   docs) AND syncSelectedProductsToFirestore(ids) — so touching 3 products
   wrote the catalogue twice. Sync.pushProducts(ids) writes only those ids,
   but caps at 60, so above that we fall back to the full push. Either way:
   exactly one write per changed document. */
function bulkPersist(ids){
  try{ LS.set('sk_products', PRODUCTS); }catch(e){}
  try{ if (window.REC) REC.invalidate(); }catch(e){}   /* recompute similarity on change */
  if (!FS.enabled()) return;
  const list = (ids || []).filter(Boolean);
  if (list.length && list.length <= 60){
    try{ Sync.pushProducts(list); }catch(e){ try{ syncSelectedProductsToFirestore(list); }catch(e2){} }
  } else {
    try{ Sync.pushProducts(); }catch(e){}
  }
}
function bulkApplyPlan(plan){
  plan.forEach(it => {
    const p = PRODUCTS.find(x => String(x.id) === String(it.id));
    if (!p) return;
    p.price = it.next.price; p.mrp = it.next.mrp; p.stock = it.next.stock; p.cat = it.next.cat;
    p.badge = it.next.badge; p.hidden = it.next.hidden;
    p.colors = it.next.colors.slice(); p.color = it.next.colors.join(' / ');
  });
  const ids = plan.map(it => it.id);
  if (ids.length){
    bulkPersist(ids);
    try{ refreshFeedCache(); }catch(e){}
    try{ prodPage = 1; renderProdBody(); }catch(e){}
  }
  return ids;
}
function bulkApplyRows(rows){
  const ids = [];
  rows.forEach(v => {
    if (!v.ok || !v.product) return;
    const i = PRODUCTS.findIndex(x => String(x.id) === String(v.product.id));
    if (i >= 0) PRODUCTS[i] = v.product; else PRODUCTS.unshift(v.product);
    ids.push(v.product.id);
  });
  if (ids.length){
    bulkPersist(ids);
    try{ refreshFeedCache(); }catch(e){}
    try{ prodPage = 1; renderProdBody(); }catch(e){}
  }
  return ids;
}
/* restores the snapshot EXACTLY: updated rows go back, created rows are removed,
   original order is restored. One level, which is what a human undo needs. */
function bulkUndo(){
  let u = window.__bulkUndo;
  if (!u || !u.rec){
    try{ u = JSON.parse(sessionStorage.getItem('sk_bulk_undo') || 'null'); }catch(e){ u = null; }
    if (u) window.__bulkUndo = u;
  }
  if (!u || !u.rec) { toast('⚠️ Nothing to undo in this session'); return 0; }
  const orderSet = {}; (u.order || []).forEach(id => { orderSet[String(id)] = 1; });
  const ids = Object.keys(u.rec);
  /* 📦 V77 — rows an import CREATED are recorded explicitly: at snapshot time
     they were not in the catalogue yet, so `rec` has no entry for them and
     they would otherwise survive the undo forever. */
  const createdSet = {};
  (u.created || []).forEach(id => { createdSet[String(id)] = 1; });
  ids.filter(id => !orderSet[String(id)]).forEach(id => { createdSet[String(id)] = 1; });
  PRODUCTS = PRODUCTS.filter(p => !createdSet[String(p.id)]);
  ids.forEach(id => {
    if (createdSet[String(id)]) return;
    const i = PRODUCTS.findIndex(x => String(x.id) === String(id));
    const np = normalizeProduct(u.rec[id]);
    if (i >= 0) PRODUCTS[i] = np; else PRODUCTS.unshift(np);
  });
  const byId = {}; PRODUCTS.forEach(p => { byId[String(p.id)] = p; });
  const rest = PRODUCTS.filter(p => !orderSet[String(p.id)]);
  PRODUCTS = (u.order || []).map(id => byId[String(id)]).filter(Boolean).concat(rest);
  bulkPersist(ids.concat(Object.keys(createdSet)));
  try{ refreshFeedCache(); }catch(e){}
  try{ prodPage = 1; renderProdBody(); }catch(e){}
  window.__bulkUndo = null;
  try{ sessionStorage.removeItem('sk_bulk_undo'); }catch(e){}
  return ids.length + Object.keys(createdSet).length;
}
/* ── the two preview tables ──────────────────────────────────────────────── */
function bulkDiffHTML(plan, cap){
  cap = cap || 60;
  if (!plan.length) return '<p class="small muted">No changes — those operations leave every product exactly as it is.</p>';
  const rows = plan.slice(0, cap).map(it =>
    '<tr><td><b>' + esc(it.name) + '</b><br><small class="muted">' + esc(String(it.id)) + '</small></td><td>' +
    it.changes.map(c => '<small>' + esc(c.field) + ': <s>' + esc(String(c.from)) + '</s> → <b>' + esc(String(c.to)) + '</b></small>').join('<br>') +
    '</td></tr>').join('');
  return '<p class="small muted"><b>' + plan.length + '</b> product(s) would change' +
    (plan.length > cap ? ' — showing the first ' + cap : '') + '. Nothing is written until you press Apply.</p>' +
    '<div class="prod-table-wrap"><table class="prod-table"><thead><tr><th>Product</th><th>Changes</th></tr></thead><tbody>' +
    rows + '</tbody></table></div>';
}
function bulkRowsHTML(rows, cap){
  cap = cap || 80;
  const bad = rows.filter(r => !r.ok), news = rows.filter(r => r.ok && r.action === 'NEW'), ups = rows.filter(r => r.ok && r.action === 'UPDATE');
  let h = '<div class="stat-row"><div class="stat-chip"><b>' + news.length + '</b><small>New</small></div>' +
    '<div class="stat-chip"><b>' + ups.length + '</b><small>Update</small></div>' +
    '<div class="stat-chip"><b>' + bad.length + '</b><small>Need fixing</small></div></div>';
  h += '<div class="prod-table-wrap"><table class="prod-table"><thead><tr><th>Row</th><th>Verdict</th><th>Product</th><th>Why</th></tr></thead><tbody>' +
    rows.slice(0, cap).map(r =>
      '<tr><td>' + r.row + '</td><td><b>' + (r.ok ? r.action : 'SKIP') + '</b></td><td>' + esc(r.name || '—') +
      (r.price ? '<br><small>₹' + r.price + '</small>' : '') + '</td><td>' +
      ((r.errors.length || (r.notes || []).length) ? esc(r.errors.concat(r.notes || []).join('; ')) : '—') + '</td></tr>').join('') +
    '</tbody></table></div>' +
    (rows.length > cap ? '<p class="small muted">… ' + (rows.length - cap) + ' more rows were validated the same way.</p>' : '');
  return h;
}
/* ── the three entry points, all through validate → snapshot → apply ─────── */
function bulkRunImport(rows, res, label){
  const good = rows.filter(r => r.ok), bad = rows.filter(r => !r.ok);
  if (!good.length){
    res.innerHTML = '⚠️ Nothing importable from ' + esc(label) + ' — every row has a problem, and nothing was touched:' +
      '<div style="margin-top:8px">' + bulkRowsHTML(rows) + '</div>';
    return 0;
  }
  const beforeIds = {}; PRODUCTS.forEach(p => { beforeIds[String(p.id)] = 1; });
  bulkSnapshot(PRODUCTS.map(p => p.id));
  const applied = bulkApplyRows(good);
  const created = applied.filter(id => !beforeIds[String(id)]);
  if (window.__bulkUndo && created.length){
    window.__bulkUndo.created = created;
    try{ sessionStorage.setItem('sk_bulk_undo', JSON.stringify(window.__bulkUndo)); }catch(e){}
  }
  res.innerHTML = '✅ ' + esc(label) + ': <b>' + applied.length + '</b> applied' +
    (bad.length ? ' • ⚠️ <b>' + bad.length + '</b> row(s) left untouched, each with its reason:' : ' — every row was clean.') +
    '<div style="margin-top:8px">' + bulkRowsHTML(rows) + '</div>' +
    '<button type="button" class="btn btn-outline btn-sm" id="bulkUndoBtn" style="margin-top:10px;width:auto">↩️ Undo this import</button>';
  const ub = document.getElementById('bulkUndoBtn');
  if (ub) ub.onclick = () => { const n = bulkUndo(); toast('↩️ Undid ' + n + ' product(s)'); try{ ub.remove(); }catch(e){} };
  toast('📥 ' + applied.length + ' applied from ' + label);
  return applied.length;
}
function importBulk(){
  const res = document.getElementById('bulkResult'); if (!res) return;
  const el = document.getElementById('bulkText') || document.getElementById('bmText');
  const lines = String((el && el.value) || '').trim().split(/\r?\n/).filter(l => l.trim());
  if (!lines.length){ res.innerHTML = '⚠️ Paste at least one product line first.'; return; }
  bulkRunImport(lines.map((l, i) => bulkValidateRow(l.includes('\t') ? l.split('\t').map(x => x.trim()) : parseCsvLine(l), i + 1)), res, 'pasted lines');
}
/* 📄 CSV/TSV file upload — works with Excel-exported files */
function importCsvFile(file){
  const res = document.getElementById('bulkResult') || document.getElementById('bmUploadBox'); if (!res) return;
  const rd = new FileReader();
  rd.onload = () => {
    try{
      const text = String(rd.result || '');
      /* 📦 V72 — a JSON file with a .csv name (common on phones) still imports */
      if (/^\s*[[{]/.test(text)){
        try{
          const data = JSON.parse(text);
          const list = Array.isArray(data) ? data : (data && Array.isArray(data.products) ? data.products : null);
          if (list){ bulkRunImport(list.map((raw, i) => bulkValidateJson(raw, i + 1)), res, 'JSON file'); return; }
        }catch(e){}
      }
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^\s*[,;\t]*\s*$/.test(l));
      if (!lines.length){ res.innerHTML = '⚠️ CSV file is empty'; return; }
      let start = 0;
      const first = parseCsvLine(lines[0]);
      const isHeader = first.some(h => /^(name|product|title)$/i.test(h)) && first.some(h => /^price$/i.test(h));
      if (isHeader) start = 1;
      bulkRunImport(lines.slice(start).map((l, i) => bulkValidateRow(parseCsvLine(l), i + 1 + start)), res, 'CSV file');
    }catch(e){ res.innerHTML = '⚠️ Could not read CSV file'; }
  };
  rd.onerror = () => res.innerHTML = '⚠️ Could not read file';
  rd.readAsText(file);
}
/* 📦 catalog.json upload — import the whole catalog from another device */
function importCatalogFile(file){
  const res = document.getElementById('bulkResult') || document.getElementById('bmUploadBox'); if (!res) return;
  const rd = new FileReader();
  rd.onload = () => {
    try{
      const data = JSON.parse(String(rd.result || ''));
      const arr = Array.isArray(data) ? data : (data && Array.isArray(data.products) ? data.products : []);
      if (!arr.length){ res.innerHTML = '⚠️ No products found in that JSON file'; return; }
      bulkRunImport(arr.map((raw, i) => bulkValidateJson(raw, i + 1)), res, 'catalog JSON');
    }catch(e){ res.innerHTML = '⚠️ Invalid catalog.json — not a valid JSON file'; }
  };
  rd.onerror = () => res.innerHTML = '⚠️ Could not read file';
  rd.readAsText(file);
}
/* tiny CSV line parser (handles quoted commas) */
function parseCsvLine(line){
  const out = []; let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++){
    const ch = line[i];
    if (inQ){
      if (ch === '"'){ if (line[i + 1] === '"'){ cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ','){ out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function openEditProduct(id){
  const p = byId(id); if (!p) return;
  const catOpts = CATEGORIES.map(c => '<option value="' + c.slug + '"' + (p.cat === c.slug ? ' selected' : '') + '>' + c.name + '</option>').join('');
  openModal('<h2 style="font-size:1.1rem;font-weight:800;margin-bottom:10px">✏️ Edit Product</h2>' +
    '<div class="field"><label>Product Name</label><input id="epName" value="' + esc(p.name) + '"></div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<div class="field"><label>Price (₹)</label><input id="epPrice" type="number" value="' + p.price + '"></div>' +
      '<div class="field"><label>MRP (₹)</label><input id="epMrp" type="number" value="' + (p.mrp || '') + '"></div></div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<div class="field"><label>Category</label><select id="epCat">' + catOpts + '</select></div>' +
      '<div class="field"><label>Stock</label><input id="epStock" type="number" value="' + p.stock + '"></div></div>' +
    '<div class="field"><label>⚖️ Weight in grams (courier = ₹30 per kg — 1 saree ≈ 800g)</label><input id="epWeight" type="number" min="50" step="10" value="' + (p.weight || 800) + '"></div>' +
    '<div class="field"><label>Description</label><textarea id="epDesc" style="min-height:90px">' + esc(p.desc || '') + '</textarea></div>' +
    '<div class="field"><label>Badge</label><select id="epBadge"><option value=""' + (!p.badge ? ' selected' : '') + '>—</option><option' + (p.badge === 'Bestseller' ? ' selected' : '') + '>Bestseller</option><option' + (p.badge === 'New' ? ' selected' : '') + '>New</option><option' + (p.badge === 'Sale' ? ' selected' : '') + '>Sale</option><option' + (p.badge === 'Limited Stock' ? ' selected' : '') + '>Limited Stock</option></select></div>' +
    '<div class="field"><label>🖼️ Main Image — upload from phone/computer <b>or</b> paste URL</label><input id="epImg" value="' + esc(p.img) + '"></div>' +
    '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:-2px 0 10px">' +
      '<button type="button" class="btn btn-maroon btn-sm" id="epPhoto" style="width:auto;min-width:0;min-height:32px;padding:5px 14px;font-size:.74rem">📷 Upload Photo</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="epAutoCol" style="width:auto;min-width:0;min-height:30px;padding:4px 12px;font-size:.72rem">🎨 Auto-detect colour from photo</button>' +
      '<small class="muted" style="color:var(--green);font-weight:700" id="epPhotoHint" style="display:none">✅ Photo ready — auto-detect colours!</small>' +
    '</div>' +
    '<div class="field"><label>➕ Extra Image 1</label><input id="epImg2" value="' + esc((p.images || [])[1] || '') + '" placeholder="https://…"></div>' +
    '<div class="field"><label>➕ Extra Image 2</label><input id="epImg3" value="' + esc((p.images || [])[2] || '') + '" placeholder="https://…"></div>' +
    '<div class="field"><label>🎬 Video 1 (YouTube — optional)</label><input id="epVideo" value="' + esc(p.video ? 'https://www.youtube.com/watch?v=' + p.video : '') + '" placeholder="https://youtube.com/watch?v=…"></div>' +
    '<div class="field"><label>🎬 Video 2 (optional)</label><input id="epVideo2" value="' + esc(p.videos && p.videos[1] ? 'https://www.youtube.com/watch?v=' + p.videos[1] : '') + '" placeholder="https://youtube.com/watch?v=…"></div>' +
    '<div class="field"><label>🎬 Video 3 (optional)</label><input id="epVideo3" value="' + esc(p.videos && p.videos[2] ? 'https://www.youtube.com/watch?v=' + p.videos[2] : '') + '" placeholder="https://youtube.com/watch?v=…"></div>' +
    '<div class="field"><label>🎨 Colours (comma separated)</label><input id="epColors" value="' + esc((p.colors || []).join(', ')) + '"></div>' +
    '<div class="field"><label>Colour-wise stock (optional — auto-deduct on order)</label><input id="epColStock" value="' + esc(p.colourStock ? Object.keys(p.colourStock).map(k => k + ':' + p.colourStock[k]).join(', ') : '') + '" placeholder="e.g. Red:3, Blue:2"></div>' +
    '<button type="button" class="btn btn-maroon" id="epSave">💾 Save Changes</button>');
  document.getElementById('epSave').addEventListener('click', () => {
    const name = document.getElementById('epName').value.trim();
    const price = +document.getElementById('epPrice').value;
    if (!name || !(price > 0)){ toast('⚠️ Name and Price required'); return; }
    const idx = PRODUCTS.findIndex(x => x.id === id);
    if (idx >= 0){
      let csMap = null;
      try{
        const raw = String(document.getElementById('epColStock').value || '').trim();
        if (raw){
          const m = {};
          raw.split(',').forEach(part => {
            const kv = String(part).split(':');
            if (kv.length === 2){
              const k = kv[0].trim(), v = Math.round(+kv[1]);
              if (k && Number.isFinite(v)) m[k] = Math.max(0, v);
            }
          });
          if (Object.keys(m).length) csMap = m;
        }
      }catch(e){}
      PRODUCTS[idx] = Object.assign({}, PRODUCTS[idx], {
        name, price,
        mrp: Math.max(price, +document.getElementById('epMrp').value || price),
        cat: document.getElementById('epCat').value,
        stock: Math.max(0, +document.getElementById('epStock').value || 0),
        weight: Math.max(50, Math.round(+document.getElementById('epWeight').value || 800)),
        badge: document.getElementById('epBadge').value,
        desc: document.getElementById('epDesc').value.trim() || PRODUCTS[idx].desc,
        img: document.getElementById('epImg').value || PRODUCTS[idx].img,
        img2: document.getElementById('epImg2').value,
        img3: document.getElementById('epImg3').value,
        video: ytId(document.getElementById('epVideo').value),
        videos: [ytId(document.getElementById('epVideo').value), ytId((document.getElementById('epVideo2') || {}).value || ''), ytId((document.getElementById('epVideo3') || {}).value || '')].filter(Boolean),
        colors: document.getElementById('epColors').value.split(',').map(s => s.trim()).filter(Boolean),
        colourStock: csMap,
      });
      /* rebuild the gallery array from main + extra images */
      try{
        const imgs = [];
        [PRODUCTS[idx].img, PRODUCTS[idx].img2, PRODUCTS[idx].img3].forEach(u => {
          const c = cleanImg(u); if (c && imgs.indexOf(c) === -1) imgs.push(c);
        });
        PRODUCTS[idx].images = imgs;
      }catch(e){}
      saveProducts(PRODUCTS);
      syncSelectedProductsToFirestore([id]);
      refreshFeedCache();
      closeModal(); renderProdBody(); toast('✅ Product updated — Firestore sync started. Download catalog after 2 seconds.');
    }
  });
  wireAutoColour('epImg', 'epColors', 'epAutoCol');
  wirePhotoUpload('epImg', 'epPhoto', 'epPhotoHint');
}

/* ============================ COUPONS ============================ */
function renderCoupons(){
  const list = getCoupons();
  document.getElementById('tabBody').innerHTML =
    '<div class="form-card"><h3>🎟️ Create Coupon</h3>' +
      '<div style="display:grid;gap:10px;grid-template-columns:1fr 1fr">' +
        '<div class="field"><label>Code *</label><input id="cpCode" placeholder="e.g. PONGAL50" style="text-transform:uppercase"></div>' +
        '<div class="field"><label>Type</label><select id="cpType"><option value="flat">₹ Flat off</option><option value="percent">% Percent off</option></select></div>' +
      '</div>' +
      '<div style="display:grid;gap:10px;grid-template-columns:1fr 1fr">' +
        '<div class="field"><label>Value *</label><input id="cpValue" type="number" placeholder="e.g. 50 or 10"></div>' +
        '<div class="field"><label>Min cart (₹)</label><input id="cpMin" type="number" placeholder="0"></div>' +
      '</div>' +
      '<div style="display:grid;gap:10px;grid-template-columns:1fr 1fr">' +
        '<div class="field"><label>Max uses (0 = unlimited)</label><input id="cpMax" type="number" placeholder="e.g. 100"></div>' +
        '<div class="field"><label>Expiry date (optional)</label><input id="cpExpiry" type="date"></div>' +
      '</div>' +
      '<div class="field"><label>Label (shown to customers)</label><input id="cpLabel" placeholder="Pongal offer — ₹50 off"></div>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:.85rem;font-weight:700;margin-bottom:10px"><input type="checkbox" id="cpActive" checked style="width:18px;height:18px"> Active</label>' +
      '<button type="button" class="btn btn-maroon" id="cpSave">💾 Create Coupon</button></div>' +
    '<div class="form-card"><h3>📋 All Coupons</h3><div id="cpList"></div></div>';
  document.getElementById('cpSave').addEventListener('click', () => {
    const code = (document.getElementById('cpCode').value || '').trim().toUpperCase();
    let value = +document.getElementById('cpValue').value;
    if (document.getElementById('cpType').value === 'percent') value = Math.min(5, value);
    if (!code || !(value > 0)){ toast('⚠️ Code and Value required'); return; }
    const coupons = getCoupons().filter(c => String(c.code).trim().toUpperCase() !== code);
    coupons.unshift({
      code, type: document.getElementById('cpType').value,
      value, min: Math.max(0, +document.getElementById('cpMin').value || 0),
      label: document.getElementById('cpLabel').value.trim() || (code + ' offer'),
      active: document.getElementById('cpActive').checked,
      maxUses: Math.max(0, +document.getElementById('cpMax').value || 0),
      expiry: document.getElementById('cpExpiry').value || '',
    });
    saveCoupons(coupons);
    renderCoupons();
    toast('✅ Coupon ' + code + ' created (percent coupons max 5%)');
  });
  renderCouponList();
}
function renderCouponList(){
  const wrap = document.getElementById('cpList'); if (!wrap) return;
  const list = getCoupons();
  if (!list.length){ wrap.innerHTML = '<p class="small muted">No coupons yet — create one above.</p>'; return; }
  wrap.innerHTML = list.map((c, i) =>
    '<div class="order-card" style="padding:12px">' +
      '<div class="oc-top"><b style="letter-spacing:1px">🎟️ ' + esc(c.code) + '</b>' +
      '<span class="status-pill ' + (c.active ? 'status-delivered' : 'status-placed') + '">' + (c.active ? 'Active' : 'Inactive') + '</span></div>' +
      '<div class="oc-items">' + esc(c.label || '') + '<br>' +
        (c.type === 'percent' ? c.value + '% off' : '₹' + c.value + ' off') +
        (c.min ? ' • min ₹' + c.min : ' • no minimum') +
        (c.expiry ? ' • till ' + esc(c.expiry) : ' • no expiry') +
        (c.maxUses ? ' • ' + couponRemaining(c) + '/' + c.maxUses + ' uses left' : ' • unlimited') + '</div>' +
      '<div class="oc-btns">' +
        '<button type="button" class="btn btn-outline btn-sm" data-cp-toggle="' + i + '">' + (c.active ? '⏸️ Deactivate' : '▶️ Activate') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-cp-del="' + i + '">🗑️ Delete</button>' +
      '</div></div>').join('');
}
function couponAct(i, del){
  let list = getCoupons();
  if (del){ list.splice(i, 1); toast('🗑️ Coupon deleted'); }
  else { list[i].active = !list[i].active; toast(list[i].active ? '▶️ Activated' : '⏸️ Deactivated'); }
  saveCoupons(list);
  renderCouponList();
}

/* ============================ META ADS RUNNER ============================
   Creates ready-to-paste ad campaigns from your product catalog:
   · pick a product (or let it auto-pick best sellers)
   · generates ad headline / primary text / CTA + tracking link
   · copy buttons + WhatsApp/Telegram share + open Meta Ads Manager
   · optional discount code to sweeten the ad */
function renderMetaAds(){
  const body = document.getElementById('tabBody');
  const picks = PRODUCTS.slice(0, 60);
  const opt = id => '<option value="' + esc(id) + '">' + esc(byId(id) ? byId(id).name : id) + ' — ' + money(byId(id) ? byId(id).price : 0) + '</option>';
  body.innerHTML =
    '<div class="form-card"><h3>📣 Meta Ads — Ad Builder</h3>' +
      '<p class="small muted">Pick a saree → we write the ad for you → copy it into Meta Ads Manager (or share on WhatsApp). Every ad carries a <b>tracking link</b> so you can see clicks &amp; orders.</p>' +
      '<div class="field"><label>1️⃣ Choose product</label><select id="maProd" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:12px">' +
        picks.map(p => opt(p.id)).join('') + '</select></div>' +
      '<div class="field"><label>2️⃣ Discount coupon (optional)</label><input id="maCoupon" placeholder="e.g. AADI10 — leave empty for none" style="text-transform:uppercase"></div>' +
      '<button type="button" class="btn btn-maroon" id="maGen" style="margin-top:4px">✨ Generate Ad</button></div>' +
    '<div class="form-card" id="maOut" style="display:none"></div>' +
    '<div class="form-card"><h3>📊 Quick actions</h3>' +
      '<div style="display:grid;gap:8px;grid-template-columns:1fr 1fr">' +
        '<a class="btn btn-outline btn-sm" href="https://www.facebook.com/adsmanager" target="_blank" rel="noopener">🖥️ Open Meta Ads Manager</a>' +
        '<a class="btn btn-outline btn-sm" href="https://business.facebook.com/events_manager" target="_blank" rel="noopener">📈 Events Manager (Pixel)</a>' +
        '<a class="btn btn-outline btn-sm" href="https://business.facebook.com" target="_blank" rel="noopener">🏢 Business Suite</a>' +
        '<a class="btn btn-outline btn-sm" href="' + waLink('Hi! I am promoting my saree store on Meta ads — any tips for our area? 😊') + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>Ad tips on WhatsApp</a>' +
      '</div>' +
      '<p class="small muted" style="margin-top:10px">💡 <b>Tip:</b> the Meta Pixel is already installed — ads will automatically track AddToCart, InitiateCheckout &amp; Purchase. Start with ₹100–₹300/day targeting Tamil Nadu &amp; Karnataka, women 25–50.</p></div>';
  document.getElementById('maGen').addEventListener('click', maGenerate);
}
function maGenerate(){
  const out = document.getElementById('maOut'); if (!out) return;
  const id = document.getElementById('maProd').value;
  const p = byId(id); if (!p) return;
  const coupon = document.getElementById('maCoupon').value.trim().toUpperCase();
  const page = (CONFIG.siteUrl || (location.origin + location.pathname.replace(/[^/]*$/, ''))) + '/';
  /* ✅ correct URL: product.html?id=X&coupon=Y — never a second ? */
  const link = page + 'product.html?id=' + encodeURIComponent(p.id) + (coupon ? '&coupon=' + encodeURIComponent(coupon) : '');
  const off = offPct(p);
  const price = money(p.price);
  const mrp = p.mrp ? money(p.mrp) : '';
  const headline = p.name + (off ? ' — ' + off + '% OFF' : '');
  const waNum = /^[6-9]\d{9}$/.test(String(CONFIG.waNumber).replace(/\D/g, '')) ? '91' + String(CONFIG.waNumber).replace(/\D/g, '') : String(CONFIG.waNumber).replace(/\D/g, '');
  const primary = `💜 ${p.name}\n\n✨ Price: ${price}${mrp ? ' (MRP ' + mrp + ')' : ''}\n${off ? '🔥 Save ' + off + '% today!' : ''}\n🚚 Fast dispatch 12–24h • Free shipping ₹999+\n💵 COD available • UPI (GPay/PhonePe/Paytm)\n\n${coupon ? '🎟️ Use coupon ' + coupon + ' for extra discount!\n' : ''}👉 Order on WhatsApp: wa.me/${waNum}\n🔗 ${link}`;
  out.style.display = 'block';
  out.innerHTML =
    '<h3 style="font-size:1rem;font-weight:800;margin-bottom:6px">✅ Ad ready — copy &amp; paste</h3>' +
    '<div style="display:grid;gap:8px;margin-bottom:10px">' +
      '<div><label class="small muted" style="font-weight:800">Headline</label><textarea id="maHead" rows="1" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:10px;font-size:.85rem;background:#fff;outline:none">' + esc(headline) + '</textarea></div>' +
      '<div><label class="small muted" style="font-weight:800">Primary text</label><textarea id="maBody" rows="7" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:10px;font-size:.82rem;background:#fff;outline:none">' + esc(primary) + '</textarea></div>' +
    '</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn btn-outline btn-sm" data-copy="' + esc(primary) + '" style="width:auto">📋 Copy Ad Text</button>' +
      '<a class="btn btn-wa btn-sm" href="' + waLink('Please promote my saree: ' + headline + ' — ' + link) + '" target="_blank" rel="noopener" style="width:auto"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>Send to my WhatsApp</a>' +
      '<a class="btn btn-gold btn-sm" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link) + '" target="_blank" rel="noopener" style="width:auto">📤 Share on Facebook</a>' +
    '</div>' +
    '<p class="small muted" style="margin-top:10px">🔗 Tracking link: <b style="word-break:break-all">' + esc(link) + '</b> <button type="button" class="btn btn-ghost btn-sm" data-copy="' + esc(link) + '" style="width:auto;min-height:28px;padding:3px 10px">Copy</button></p>' +
    '<p class="small muted">📷 Ad image: use <b>' + esc(p.img) + '</b> (or any of the ' + ((p.images || []).length) + ' product photos).</p>';
}

/* ============================ LEADS (customer numbers from first-load popup) ============================
   Every number collected on first visit (coupon popup) is saved here —
   local sk_lead_list + Firestore leads — with name, phone, code & date.
   WhatsApp / call each lead to convert them into orders. */
let fsLeads = [];
function renderLeads(){
  const body = document.getElementById('tabBody');
  /* merge local + Firestore (dedupe by phone) */
  const merged = [];
  const seen = {};
  try{ const l = JSON.parse(localStorage.getItem('sk_lead_list') || '[]'); l.forEach(x => { const k = String(x.phone); if (!seen[k]){ seen[k] = 1; merged.push(x); } }); }catch(e){}
  (fsLeads || []).forEach(x => { if (!x || !x.phone) return; const k = String(x.phone); if (!seen[k]){ seen[k] = 1; merged.push(x); } });
  merged.sort((a, b) => (b.date || 0) - (a.date || 0));
  body.innerHTML =
    '<div class="form-card"><h3>📋 Customer Leads — collected on first visit</h3>' +
      '<p class="small muted">Numbers captured from the welcome-offer popup. Contact them on WhatsApp — they already wanted the coupon! Total: <b>' + merged.length + '</b>.</p></div>' +
    '<div id="leadList"></div>';
  const wrap = document.getElementById('leadList');
  if (!merged.length){
    wrap.innerHTML = '<div class="empty"><div class="e-ic">📋</div><b>No leads yet</b>When visitors enter their number in the ₹50-off popup, they appear here.</div>';
    return;
  }
  wrap.innerHTML = merged.map((r, i) => {
    const when = r.date ? fmtDT(r.date) : '—';
    const msg = '🎉 Hi ' + (r.name || 'there') + '! Your SK Sarees 5% OFF coupon (' + (r.code || 'SHARE5') + ') is ready — shop now & save! 🪡\n\n👉 https://www.sksaree.shop/shop.html';
    return '<div class="order-card">' +
      '<div class="oc-top"><b>👤 ' + esc(r.name || 'Customer') + '</b><span class="status-pill status-delivered">🎟️ ' + esc(r.code || 'SHARE5') + '</span></div>' +
      '<div class="oc-items">📱 ' + esc(r.phone) + ' • ' + when + '</div>' +
      '<div class="oc-btns" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">' +
        '<a class="btn btn-wa btn-sm" style="width:auto" href="' + waLink(msg, r.phone) + '" target="_blank" rel="noopener">💬 Send Offer</a>' +
        '<a class="btn btn-gold btn-sm" style="width:auto" href="tel:+91' + esc(String(r.phone).replace(/\D/g, '')) + '">📞 Call</a>' +
        '<a class="btn btn-outline btn-sm" style="width:auto" href="sms:+91' + esc(String(r.phone).replace(/\D/g, '')) + '?body=' + encodeURIComponent('Hi! Your 5% OFF coupon is ready: ' + (r.code || 'SHARE5')) + '">📱 SMS</a>' +
      '</div></div>';
  }).join('');
}

/* 🖼️ feed/product image URL — Google needs REAL image files at
   https://www.sksaree.shop/product/<sku>.jpg. data: URIs are NEVER used in
   feeds; a product photo that is a data URI is referenced as its sku.jpg
   file instead. (Product page links use the classic product.html?id= format.) */
function feedImg(p, base){
  try{
    const raw = String(p && p.img || '').trim();
    const skuFile = base + 'product/' + encodeURIComponent(p.id) + '.jpg';
    if (/^data:image\//i.test(raw)) return skuFile;      /* no data URIs in feeds */
    if (/^https?:/i.test(raw)) return raw;               /* already hosted remotely */
    return skuFile;                                      /* local relative → sku.jpg */
  }catch(e){ return (base || '') + 'product/' + (p && p.id) + '.jpg'; }
}

/* ============================ CATALOG FEED (Facebook/Instagram Shopping XML) ============================ */
/* 🔁 V65 — ONE de-duplicated list for every feed.
   `PRODUCTS` can hold the same id twice (Firestore copy + local cache), which is
   how catalog.json ended up with 361 rows for 267 products and the Google/Meta
   feeds carried duplicate items. Every feed now goes through this. */
function feedProducts(limit){
  const seen = {}, out = [];
  try{
    (typeof PRODUCTS !== 'undefined' ? PRODUCTS : []).forEach(p => {
      if (!p || p.hidden) return;
      const id = String(p.id || p.sku || '');
      if (!id || seen[id]) return;
      seen[id] = 1; out.push(p);
    });
  }catch(e){}
  return typeof limit === 'number' ? out.slice(0, limit) : out;
}
/* 🗺️ V65 — sitemap generator (audit P0-2).
   The old sitemap.xml listed 392 /product/<ID>.html URLs. Those paths only work
   with a server-side rewrite and this site is on GitHub Pages, so every one of
   them returned 404 — Google Search Console showed 392 "Not found" errors and
   the whole crawl budget was wasted on dead URLs.
   This emits ONLY URLs that really return 200: the pages themselves plus the 9
   category folders that exist on the host. Product pages stay out of the
   sitemap (they are reachable through internal links and each one is now
   self-canonical with Product JSON-LD).
   Admin → 📡 Feed tab → 🗺️ sitemap.xml, then upload it to the site root. */
function sitemapUrls(){
  const base = String(feedBase() || 'https://www.sksaree.shop').replace(/\/+$/, '');
  /* 🔎 V69 — the old list was nine /folder/ URLs that do not exist on GitHub
     Pages (there is no server rewrite), so the sitemap was submitting 404s.
     These are real files, and a collection is only listed when real products
     are behind it. */
  const rows = [
    { u: '/',            freq: 'daily',  pri: '1.0' },
    { u: '/shop.html',   freq: 'daily',  pri: '0.9' },
  ];
  try{
    Object.keys(typeof COLLECTIONS !== 'undefined' ? COLLECTIONS : {}).forEach(slug => {
      if (collCount(slug) >= 3) rows.push({ u: '/' + slug + '.html', freq: 'weekly', pri: '0.8' });
    });
  }catch(e){}
  [
    { u: '/combo.html',         freq: 'weekly',  pri: '0.7' },
    { u: '/reels.html',         freq: 'weekly',  pri: '0.7' },
    { u: '/blog.html',          freq: 'weekly',  pri: '0.6' },
    { u: '/diwali-sale.html',   freq: 'weekly',  pri: '0.6' },
    { u: '/share-earn.html',    freq: 'monthly', pri: '0.5' },
    { u: '/return-policy.html', freq: 'yearly',  pri: '0.3' },
  ].forEach(r => rows.push(r));
  return rows.map(r => ({ loc: base + r.u, freq: r.freq, pri: r.pri }));
}
function sitemapXml(){
  const escX = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const d = new Date();
  const lastmod = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let x = '<?xml version="1.0" encoding="UTF-8"?>\n';
  x += '<!-- SK Sarees sitemap — real, live URLs only. Generated ' + lastmod + ' from the admin panel. -->\n';
  x += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  sitemapUrls().forEach(r => {
    x += '  <url><loc>' + escX(r.loc) + '</loc><lastmod>' + lastmod + '</lastmod>' +
         '<changefreq>' + r.freq + '</changefreq><priority>' + r.pri + '</priority></url>\n';
  });
  x += '</urlset>\n';
  return x;
}
function feedXml(){
  const escX = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  /* 🔴 absolute site URL (not localhost) so GOOGLE can reach every product */
  const base = feedBase();
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n<channel>\n<title>SK Sarees Catalog</title>\n<link>' + escX(base) + '</link>\n<description>Saree catalog for Facebook & Instagram Shopping</description>\n';
  feedProducts(500).forEach(p => {
    const imgAbs = feedImg(p, base);
    xml += '<item>\n' +
      '<g:id>' + escX(p.id) + '</g:id>\n' +
      '<g:title>' + escX(p.name) + '</g:title>\n' +
      '<g:description>' + escX((p.desc || p.name + ' from SK Sarees.') + ' ' + p.fabric + ' — ' + p.color) + '</g:description>\n' +
      '<g:link>' + escX(base + 'product.html?id=' + encodeURIComponent(p.id)) + '</g:link>\n' +
      '<g:image_link>' + escX(imgAbs) + '</g:image_link>\n' +
      '<g:availability>' + ((p.stock != null && p.stock <= 0) ? 'out of stock' : 'in stock') + '</g:availability>\n' +
      '<g:price>' + p.price + ' INR</g:price>\n' +
      (p.mrp && p.mrp > p.price ? '<g:sale_price>' + p.price + ' INR</g:sale_price>\n<g:price>' + p.mrp + ' INR</g:price>\n' : '') +
      '<g:condition>new</g:condition>\n' +
      '<g:brand>SK Sarees</g:brand>\n' +
      '<g:mpn>' + escX(p.sku || p.id) + '</g:mpn>\n' +
      '<g:item_group_id>' + escX(p.id) + '</g:item_group_id>\n' +
      '<g:google_product_category>Apparel & Accessories > Clothing > Traditional & Ceremonial Clothing</g:google_product_category>\n' +
      '<g:product_type>' + escX(p.cat || 'Sarees') + '</g:product_type>\n' +
      '<g:shipping><g:country>IN</g:country><g:service>Standard</g:service><g:price>30 INR</g:price></g:shipping>\n' +
      '<g:identifier_exists>no</g:identifier_exists>\n' +
      '</item>\n';
  });
  xml += '</channel>\n</rss>';
  return xml;
}
/* Google Merchant Center TXT feed — exact required columns:
   id,title,description,price,condition,link,availability,image_link */
function feedTxt(){
  const escT = v => String(v == null ? '' : v).replace(/\t/g, ' ').replace(/\n/g, ' ').replace(/\r/g, '');
  /* 🔴 absolute site URL — same domain as Google Merchant Center (feedBase) */
  const base = feedBase();
  const lines = ['id\ttitle\tdescription\tprice\tcondition\tlink\tavailability\timage_link'];
  feedProducts(500).forEach(p => {
    const imgAbs = feedImg(p, base);
    const row = [
      escT(p.id),
      escT(p.name),
      escT((p.desc || p.name + ' from SK Sarees.') + ' ' + p.fabric + ' - ' + p.color),
      p.price + ' INR',
      'new',
      escT(base + 'product.html?id=' + encodeURIComponent(p.id)),
      (p.stock != null && p.stock <= 0) ? 'out of stock' : 'in stock',
      escT(imgAbs),
    ];
    lines.push(row.join('\t'));
  });
  return lines.join('\n');
}
/* 🌐 feed domain — the SAME domain must be used in Google Merchant Center +
   the feed links, or GMC shows "Website link mismatch". Pick whichever domain
   you verified (with or without www) and it is used everywhere. */
function feedBase(){
  try{
    const d = localStorage.getItem('sk_feed_domain');
    if (d) return String(d).replace(/\/+$/, '') + '/';
  }catch(e){}
  return (CONFIG.siteUrl || (location.origin + location.pathname.replace(/[^/]*$/, ''))) + '/';
}
function setFeedDomain(d){ try{ localStorage.setItem('sk_feed_domain', String(d || '').trim()); }catch(e){} }
/* catalog.json content (exact shape the store + Google/Meta can consume) —
   hidden products are NEVER included */
function feedJson(){
  /* 💯 V62 — catalog.json is read by the STOREFRONT, which adds the 10% display
     markup itself. So this file must contain the REAL prices, never the
     marked-up ones (otherwise the markup is applied twice: 1299 → 1429 → 1572).
     The Google/Meta feeds below keep the DISPLAY price, because that is what
     the customer actually pays on the site. */
  return JSON.stringify(feedProducts().map(p => ({
    id: p.id, sku: p.sku, name: p.name, price: realPriceOf(p), mrp: realMrpOf(p), cat: p.cat,
    img: feedImg(p, feedBase()), images: p.images ? p.images.map(u => String(u || '').indexOf('data:image/') === 0 ? feedImg(p, feedBase()) : u) : [feedImg(p, feedBase())], stock: p.stock,
    fabric: p.fabric, color: p.color, colors: p.colors || [],
    colourStock: p.colourStock || null,
    border: p.border, blouse: p.blouse, length: p.length, weight: p.weight,
    wash: p.wash, desc: p.desc, rating: p.rating, reviews: p.reviews, badge: p.badge, status: 'Active',
  })));
}
/* 🔍 feed validation — final link + image URL per product, so you can spot
   broken links / localhost / missing images before submitting to Google/Meta */
function feedIssues(){
  const base = feedBase();
  const out = [];
  feedProducts(200).forEach(p => {
    const link = base + 'product.html?id=' + encodeURIComponent(p.id);
    const img = feedImg(p, base);
    const issues = [];
    if (/localhost|127\.0\.0\.1|file:\/\//i.test(link)) issues.push('🔴 link uses localhost');
    if (!/^https:/i.test(link)) issues.push('⚠️ link not HTTPS');
    if (!/^https:/i.test(img)) issues.push('⚠️ image not HTTPS');
    out.push({ id: p.id, name: p.name, link, img, issues: issues.join(', ') });
  });
  return out;
}
/* 🔄 AUTO-UPDATE feeds: regenerate all 3 feed files into this browser whenever
   a product is saved/deleted/imported, so Admin → Catalog Feed and feed.html
   always show the latest catalog. Upload the files to your host to update
   Google Merchant Center / Meta (their scheduled fetch = automatic). */
function refreshFeedCache(){
  try{
    localStorage.setItem('sk_feed_xml', feedXml());
    localStorage.setItem('sk_feed_txt', feedTxt());
    localStorage.setItem('sk_feed_json', feedJson());
    localStorage.setItem('sk_feed_updated', new Date().toISOString());
    return true;
  }catch(e){ return false; }
}
function renderFeed(){
  const body = document.getElementById('tabBody');
  const count = PRODUCTS.length;
  body.innerHTML =
    '<div class="form-card"><h3>📦 Catalog Feed — Facebook / Instagram Shopping</h3>' +
      '<p class="small muted">Generate the product XML feed, upload it to your hosting root as <b>products-feed.xml</b>, then connect it in Meta Commerce Manager (Catalog → Data source → Product feed). This lets customers <b>tag &amp; buy sarees directly on Instagram/Facebook</b>.</p>' +
      '<p class="small" style="margin-top:6px">Currently <b>' + count + '</b> products will be in the feed (hidden products excluded).</p>' +
      '<div class="field" style="margin-top:8px"><label>🌐 Feed domain — <b>must match your Google Merchant Center website</b></label>' +
        '<select id="feedDomain" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:11px 12px;background:#fff">' +
          '<option value="https://www.sksaree.shop" data-www="1">https://www.sksaree.shop (with www)</option>' +
          '<option value="https://sksaree.shop">https://sksaree.shop (without www)</option>' +
        '</select>' +
        '<p class="small" style="color:var(--red);font-weight:800;margin-top:4px">⚠️ If Google Merchant Center shows <b>"Website link mismatch"</b>: use the exact domain you verified in GMC here — the feed links will then match your GMC website and the error disappears.</p></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
        '<button type="button" class="btn btn-maroon" id="feedDownload" style="width:auto;min-width:230px">⬇️ products-feed.xml</button>' +
        '<button type="button" class="btn btn-gold" id="feedTxtDownload" style="width:auto;min-width:240px">⬇️ Google Merchant (TXT)</button>' +
        '<button type="button" class="btn btn-buy" id="feedJsonDownload" style="width:auto;min-width:220px">⚡ catalog.json (instant load)</button>' +
        '<button type="button" class="btn btn-outline" id="feedSitemapDownload" style="width:auto;min-width:200px" title="Real, live URLs only — no 404 product paths">🗺️ sitemap.xml</button>' +
        '<button type="button" class="btn btn-outline" id="feedSave" style="width:auto;min-width:230px">💾 Save feeds to this browser</button>' +
        '<button type="button" class="btn btn-ghost" id="feedCopy" style="width:auto;min-width:180px">📋 Copy XML</button>' +
      '</div>' +
      '<p class="small" style="margin-top:8px;color:var(--green);font-weight:800">🔄 Feeds auto-refresh whenever you save / delete / hide / import a product.</p>' +
      '<p class="small muted" id="feedNote" style="margin-top:4px">1. Pick the feed domain above. 2. Tap <b>💾 Save feeds to this browser</b> (or just save a product — automatic). 3. Download the 3 files → upload to your host root (same folder as index.html). 4. <b>Google Merchant Center:</b> Products → Feeds → scheduled fetch → <b>' + esc(feedBase() + 'google-merchant-feed.txt') + '</b> → refresh daily = automatic updates. <b>Meta:</b> Commerce Manager → add feed URL <b>' + esc(feedBase() + 'products-feed.xml') + '</b>. Public feed page: <a href="feed.html" target="_blank" style="color:var(--maroon);font-weight:800">' + esc(feedBase() + 'feed.html') + '</a></p></div>' +
    '<div class="form-card"><h3>🔍 Feed preview (first 3)</h3><div style="overflow:auto;max-height:260px;font-size:.68rem;background:var(--bg);border-radius:10px;padding:10px"><pre style="white-space:pre-wrap">' + esc(feedXml().slice(0, 2000)) + '</pre></div></div>' +
    '<div class="form-card"><h3>🩺 Feed link check (first 15) — <span style="color:var(--green)">no localhost, all HTTPS</span></h3><div id="feedCheck" style="overflow:auto;max-height:280px;font-size:.72rem"></div></div>' +
    '<p class="small muted" style="margin-top:6px">🔗 Product links use the classic format: <b>product.html?id=SK75279</b> — works everywhere, no extra files.</p>' +
    '<div class="form-card"><h3>🗺️ sitemap.xml — <span style="color:var(--green)">real URLs only</span></h3>' +
      '<p class="small muted">பழைய sitemap-ல <b>392 /product/&lt;ID&gt;.html</b> URL இருந்துச்சு. GitHub Pages-ல அந்த path-க்கு server rewrite இல்ல, அதனால எல்லாமே <b>404</b> — Search Console-ல 392 "Not found" error, crawl budget முழுசும் வீண்.</p>' +
      '<p class="small" style="margin-top:6px">புது sitemap-ல <b>' + sitemapUrls().length + ' URL</b> மட்டும்: home · shop · 9 live category folders · combo · reels · blog · share-earn · return-policy. Product pages sitemap-ல இல்ல — அவை internal link-ல இருந்தே index ஆகும் (இப்போ ஒவ்வொண்ணுக்கும் separate canonical + Product schema இருக்கு).</p>' +
      '<div style="overflow:auto;max-height:180px;font-size:.68rem;background:var(--bg);border-radius:10px;padding:10px;margin-top:8px"><pre style="white-space:pre-wrap">' + esc(sitemapXml()) + '</pre></div></div>';
  /* 🌐 domain picker — re-render feed preview + check with the chosen domain */
  const domSel = document.getElementById('feedDomain');
  if (domSel){
    try{ const cur = localStorage.getItem('sk_feed_domain'); if (cur) domSel.value = cur; }catch(e){}
    domSel.addEventListener('change', () => {
      setFeedDomain(domSel.value);
      renderFeed();
      toast('🌐 Feed domain → ' + domSel.value);
    });
  }
  /* 🩺 link check list */
  try{
    const fc = document.getElementById('feedCheck');
    if (fc){
      const rows = feedIssues().slice(0, 15).map(r =>
        '<div style="padding:6px 0;border-bottom:1px dashed var(--line)"><b>' + esc(r.id) + '</b> — ' + esc(r.name) + (r.issues ? '<br><span style="color:var(--red)">' + esc(r.issues) + '</span>' : '<br><span style="color:var(--green)">✅ OK</span>') +
        '<br><small class="muted">🔗 ' + esc(r.link) + '</small>' +
        '<br><small class="muted">🖼️ ' + esc(r.img) + '</small></div>').join('');
      fc.innerHTML = rows || '<p class="small muted">No products yet.</p>';
    }
  }catch(e){}
  const saveBtn = document.getElementById('feedSave');
  if (saveBtn) saveBtn.addEventListener('click', () => {
    const ok = refreshFeedCache();
    toast(ok ? '💾 Feeds saved to this browser (' + count + ' products)' : '⚠️ Could not save feeds');
  });
  document.getElementById('feedDownload').addEventListener('click', () => {
    refreshFeedCache();
    const blob = new Blob([feedXml()], { type: 'application/xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'products-feed.xml';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('✅ products-feed.xml downloaded (' + count + ' products)');
  });
  document.getElementById('feedCopy').addEventListener('click', () => { copyText(feedXml()); });
  const jsonBtn = document.getElementById('feedJsonDownload');
  if (jsonBtn) jsonBtn.addEventListener('click', () => {
    refreshFeedCache();
    const blob = new Blob([feedJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'catalog.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('⚡ catalog.json downloaded — upload to site root for instant product load!');
  });
  const smBtn = document.getElementById('feedSitemapDownload');
  if (smBtn) smBtn.addEventListener('click', () => {
    const blob = new Blob([sitemapXml()], { type: 'application/xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sitemap.xml';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('🗺️ sitemap.xml downloaded (' + sitemapUrls().length + ' real URLs) — upload it to the site root');
  });
  const txtBtn = document.getElementById('feedTxtDownload');
  if (txtBtn) txtBtn.addEventListener('click', () => {
    refreshFeedCache();
    const blob = new Blob([feedTxt()], { type: 'text/tab-separated-values' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'google-merchant-feed.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('✅ google-merchant-feed.txt downloaded (' + PRODUCTS.length + ' products)');
  });
}

/* ============================ 📱 DAILY STATUS POSTS ============================
   Viral content for social media — a new post every day (auto-rotates by date).
   Pick a saree (or 🎲 Surprise me) → ready viral Tamil+English caption →
   copy text / share on WhatsApp / download a shareable STATUS IMAGE (1080×1080
   with the saree photo, name, price & offers). Share daily on WhatsApp status,
   Instagram, Facebook → more visitors & orders. */
function statusPostFor(p){
  const off = offPct(p);
  const price = money(p.price), mrp = p.mrp ? money(p.mrp) : '';
  const d = new Date();
  const dateStr = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
  const link = (CONFIG.siteUrl || location.origin) + '/product.html?id=' + encodeURIComponent(p.id);
  const text =
    '🪡 ** இன்றைய சேலை ஸ்பெஷல் — ' + dateStr + ' ** 🎉\n\n' +
    '✨ ' + p.name + '\n' +
    '💰 விலை: ' + price + (off ? ' (' + off + '% OFF)' : '') + (mrp ? ' | MRP ' + mrp : '') + '\n' +
    '🧵 ' + (p.fabric || 'Premium') + (p.color ? ' • ' + p.color : '') + '\n' +
    '🚚 ₹999+ மேல இலவச டெலிவரி • 💵 COD & UPI உண்டு\n' +
    '✅ 7 நாள் ரிட்டர்ன் • ⏱ 24–48 மணி நேர டிஸ்பாட்ச்\n' +
    'South India-வின் நம்பர் 1 சேலை ஸ்டோர் 🏆\n\n' +
    '👉 ' + link + '\n\n' +
    '🔥 WhatsApp-ல பகிருங்க — உங்களுக்கும் ' + (CONFIG.resellerMarginPct || 5) + '% மார்கின்! 🎁\n' +
    '#SKSarees #SareeOfTheDay #SalemSarees #SouthIndiaSarees #WeddingSarees #Pongal #Diwali';
  return { text, link, dateStr, off };
}
/* render a 1080×1080 status image (canvas) → download as JPG */
function statusImage(p){
  return new Promise(resolve => {
    try{
      const W = 1080, H = 1080;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      if (!ctx){ resolve(null); return; }
      /* background gradient */
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#D81B60'); g.addColorStop(1, '#8A0F3C');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      /* gold inner border */
      ctx.strokeStyle = '#e8c66a'; ctx.lineWidth = 14;
      ctx.strokeRect(26, 26, W - 52, H - 52);

      const draw = (img, imgOk) => {
        try{
          /* 🖼️ ORIGINAL product photo — top area, cover-cropped into a rounded card */
          const phTop = 74, phH = 470, phPad = 74, phW = W - phPad * 2;
          ctx.fillStyle = '#faf7f2'; ctx.fillRect(phPad, phTop, phW, phH);
          ctx.save();
          roundRect(ctx, phPad, phTop, phW, phH, 24); ctx.clip();
          if (imgOk && img){
            const iw = img.width || 800, ih = img.height || 600;
            const s = Math.max(phW / iw, phH / ih);
            const dw = iw * s, dh = ih * s;
            ctx.drawImage(img, phPad + (phW - dw) / 2, phTop + (phH - dh) / 2, dw, dh);
          } else {
            /* fallback: clean SK monogram */
            ctx.fillStyle = 'rgba(216,27,96,.12)'; ctx.fillRect(phPad, phTop, phW, phH);
            ctx.fillStyle = '#D81B60'; ctx.font = 'bold 190px Georgia, serif'; ctx.textAlign = 'center';
            ctx.fillText('SK', W / 2, phTop + phH / 2 + 60);
          }
          ctx.restore();
          ctx.strokeStyle = 'rgba(232,198,106,.6)'; ctx.lineWidth = 3;
          roundRect(ctx, phPad, phTop, phW, phH, 24); ctx.stroke();

          /* ✍️ TEXT — clean centered alignment with generous spacing */
          const cx = W / 2;
          let y = phTop + phH + 66;
          ctx.textAlign = 'center';
          /* store line */
          ctx.fillStyle = '#e8c66a'; ctx.font = 'bold 44px Georgia, serif';
          ctx.fillText('🪡 SK SAREES — SALEM', cx, y); y += 66;
          /* saree name (wrapped, max 3 lines) */
          ctx.fillStyle = '#fff'; ctx.font = 'bold 60px Georgia, serif';
          const nameLines = wrapLines(ctx, String(p.name || 'Saree'), W - 200, 3);
          nameLines.forEach(l => { ctx.fillText(l, cx, y); y += 66; });
          y += 16;
          /* price + discount pill */
          ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 84px Arial, sans-serif';
          ctx.fillText('₹' + Number(p.price || 0).toLocaleString('en-IN'), cx, y); y += 40;
          if (p.mrp > p.price){
            ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = '44px Arial, sans-serif';
            const off = offPct(p);
            ctx.fillText('MRP ₹' + Number(p.mrp).toLocaleString('en-IN') + (off ? '   •   ' + off + '% OFF' : ''), cx, y); y += 10;
          }
          y += 26;
          /* offers card */
          const oy = y;
          const oLines = ['🚚 Free delivery above ₹999  •  💵 COD & UPI', '✅ 7-day returns  •  ⏱ 24–48h dispatch'];
          const oh = 46 * oLines.length + 44;
          roundRect(ctx, 90, oy, W - 180, oh, 22);
          ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill();
          ctx.strokeStyle = 'rgba(232,198,106,.5)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = '38px Arial, sans-serif';
          oLines.forEach((l, i) => ctx.fillText(l, cx, oy + 62 + i * 48));
          y = oy + oh + 58;
          /* bottom line */
          ctx.fillStyle = '#e8c66a'; ctx.font = 'bold 46px Arial, sans-serif';
          ctx.fillText("🏆 South India's #1 saree store", cx, y); y += 54;
          ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 40px Arial, sans-serif';
          ctx.fillText('www.sksaree.shop', cx, y);
        }catch(e){}
        try{ resolve(cv.toDataURL('image/jpeg', 0.9)); }catch(e){ resolve(null); }
      };

      const img = new Image();
      img.crossOrigin = /^https:/i.test(String(p.img || '')) ? 'anonymous' : '';
      const t = setTimeout(() => draw(null, false), 6000);
      img.onload = () => { clearTimeout(t); draw(img, true); };
      img.onerror = () => { clearTimeout(t); draw(null, false); };
      img.src = String(p.img || '');
    }catch(e){ resolve(null); }
  });
}
/* canvas rounded-rect helper */
function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrapLines(ctx, text, maxW, maxLines){
  const words = String(text).split(' ');
  const out = []; let line = '';
  for (const w of words){
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line){
      out.push(line); line = w;
      if (out.length >= maxLines) return out;
    } else line = test;
  }
  if (line) out.push(line);
  return out;
}
function wrapText(ctx, text, x, y, maxW, lineH, maxLines){
  const words = String(text).split(' ');
  let line = '', n = 0;
  for (const w of words){
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line){
      ctx.fillText(line, x, y); y += lineH; line = w; n++;
      if (n >= maxLines) return;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
}
function renderStatusPosts(){
  const body = document.getElementById('tabBody');
  const pool = PRODUCTS.filter(p => !p.hidden && p.stock > 0 && p.img);
  const day = Math.floor(Date.now() / 864e5);
  const defId = pool.length ? pool[day % pool.length].id : '';
  body.innerHTML =
    '<div class="form-card"><h3>📱 Daily Status Post — viral content for social media</h3>' +
      '<p class="small muted">Share this on <b>WhatsApp Status, Instagram, Facebook</b> every day — auto-rotates to a new saree daily. Customers see a fresh saree + offer → more visits & orders.</p>' +
      '<div style="display:grid;gap:10px;grid-template-columns:1fr 1fr;margin-top:8px">' +
        '<div class="field" style="margin:0"><label>🎀 Choose saree</label><select id="spProd" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:11px 12px;background:#fff">' +
          pool.map(x => '<option value="' + esc(x.id) + '"' + (x.id === defId ? ' selected' : '') + '>' + esc(x.name) + ' — ' + money(x.price) + '</option>').join('') +
        '</select></div>' +
        '<div class="field" style="margin:0"><label>🎲 or</label><button type="button" class="btn btn-outline" id="spSurprise" style="width:100%">🎲 Surprise Me (random saree)</button></div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">' +
        '<button type="button" class="btn btn-maroon" id="spCopy" style="width:auto;min-width:170px">📋 Copy Caption</button>' +
        '<button type="button" class="btn btn-wa" id="spWa" style="width:auto;min-width:220px">💬 Share on WhatsApp</button>' +
        '<button type="button" class="btn btn-buy" id="spImg" style="width:auto;min-width:240px">🖼️ Download Status Image (JPG)</button>' +
      '</div>' +
      '<p class="small muted" id="spInfo" style="margin-top:8px"></p></div>' +
    '<div class="form-card"><h3>📝 Caption preview</h3><textarea id="spText" rows="10" style="width:100%;border:1.5px solid var(--line);border-radius:10px;padding:10px;font-size:.78rem;background:var(--bg);outline:none;font-family:inherit"></textarea></div>' +
    '<div class="form-card"><h3>🖼️ Status Image Preview</h3><p class="small muted">Uses the selected saree’s original Image URL from the product record.</p><img id="spPreview" alt="Status image preview" style="max-width:min(340px,100%);border-radius:12px;border:1px solid var(--line)"></div>';
  const refill = () => {
    const id = document.getElementById('spProd').value;
    const p = byId(id);
    if (!p) return;
    const sp = statusPostFor(p);
    document.getElementById('spText').value = sp.text;
    document.getElementById('spInfo').innerHTML = '📅 Today: <b>' + sp.dateStr + '</b> • Saree of the day • Auto-rotates daily';
    /* image preview + download */
    statusImage(p).then(uri => {
      const im = document.getElementById('spPreview');
      if (im && uri) im.src = uri;
      if (im && !uri) im.style.display = 'none';
      document.getElementById('spImg').dataset.uri = uri || '';
    });
  };
  document.getElementById('spProd').addEventListener('change', refill);
  document.getElementById('spSurprise').addEventListener('click', () => {
    const pool2 = PRODUCTS.filter(x => !x.hidden && x.stock > 0 && x.img);
    if (!pool2.length) return;
    const r = pool2[Math.floor(Math.random() * pool2.length)];
    document.getElementById('spProd').value = r.id;
    refill();
    toast('🎲 ' + r.name);
  });
  document.getElementById('spCopy').addEventListener('click', () => {
    copyText(document.getElementById('spText').value);
    toast('📋 Caption copied — paste on WhatsApp Status!');
  });
  document.getElementById('spWa').addEventListener('click', () => {
    const txt = document.getElementById('spText').value;
    try{ window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener'); }catch(e){}
  });
  document.getElementById('spImg').addEventListener('click', () => {
    const uri = document.getElementById('spImg').dataset.uri;
    if (!uri){ toast('⏳ Image not ready yet — wait a second'); return; }
    const a = document.createElement('a');
    a.href = uri; a.download = 'sk-status-' + new Date().toISOString().slice(0, 10) + '.jpg';
    document.body.appendChild(a); a.click(); a.remove();
    toast('🖼️ Status image downloaded — share it!');
  });
  refill();
}

/* ============================ RESELLERS (Share & Earn) ============================
   Shows every reseller: name, phone, code, orders count, total margin, and the
   order details they brought in — so the owner can pay commission via GPay. */
let fsResellers = [];
function renderResellers(){
  const body = document.getElementById('tabBody');
  /* merge local + Firestore resellers (dedupe by code) */
  const all = allResellers().slice().sort((a, b) => (b.margin || 0) - (a.margin || 0));
  const totalMargin = all.reduce((s, r) => s + (r.margin || 0), 0);
  body.innerHTML =
    '<div class="form-card"><h3>💰 Resellers — Share &amp; Earn</h3>' +
      '<p class="small muted">Resellers earn <b>' + (CONFIG.resellerMarginPct || 5) + '%</b> of every <b>UPI</b> order through their share link (<code>?ref=CODE</code>) — <b>confirmed when the order ships</b> (COD orders earn nothing). Paid via GPay <b>or</b> converted to loyalty points. Confirmed to pay: <b style="color:var(--green)">' + money(totalMargin) + '</b> <span class="muted">(pending: ' + money(all.reduce((s2, r2) => s2 + (r2.pendingMargin || 0), 0)) + ')</span>.</p></div>' +
    '<div id="rsList"></div>';
  const wrap = document.getElementById('rsList');
  if (!all.length){
    wrap.innerHTML = '<div class="empty"><div class="e-ic">💰</div><b>No resellers yet</b>Share the Share &amp; Earn page (share-earn.html) so people can join!</div>';
    return;
  }
  wrap.innerHTML = all.map((r, i) => {
    /* 📦 ALL orders via this reseller (cloud + local, deduped by id) */
    const allOrders = adminAllOrders().filter(o => o.reseller && o.reseller.code === r.code);
    const orderLines = allOrders.length
      ? allOrders.slice(0, 10).map(o => '<div style="font-size:.75rem;padding:3px 0;border-bottom:1px dashed var(--line)">#' + esc(o.id) + ' • ' + fmtDT(o.date) + ' • ' + money((o.totals||{}).grand||0) + ' (' + esc(o.payment||'').toUpperCase() + ') • ' + esc((o.customer||{}).name||'') + ' • <b style="color:var(--green)">+' + money(o.margin||0) + '</b></div>').join('')
      : '<p class="small muted" style="margin-top:4px">No orders via this code yet.</p>';
    /* 💸 commission send log (this browser) */
    let pays = [];
    try{ pays = JSON.parse(localStorage.getItem('sk_reseller_payments') || '[]').filter(x => x.code === r.code); }catch(e){}
    const payLines = pays.length
      ? pays.slice().reverse().slice(0, 6).map(x => '<div style="font-size:.75rem;padding:3px 0;border-bottom:1px dashed var(--line)">💸 Sent ' + fmtDT(x.date) + ' — <b style="color:var(--green)">' + money(x.amount) + '</b></div>').join('')
      : '<p class="small muted" style="margin-top:4px">No commission sent yet.</p>';
    return '<div class="order-card">' +
      '<div class="oc-top"><b>💰 ' + esc(r.name) + '</b><span class="status-pill status-delivered">' + (r.orders||0) + ' orders • ' + money(r.margin||0) + ' confirmed • 👁 ' + (r.views||0) + ' views</span></div>' +
      ((r.pendingMargin||0) > 0 ? '<div class="oc-items" style="color:var(--maroon);font-weight:800">⏳ Pending (till shipped): ' + money(r.pendingMargin) + '</div>' : '') +
      '<div class="oc-items">📱 ' + esc(r.phone) + ' • Code: <b>' + esc(r.code) + '</b> • Joined ' + fmtDate(r.date) +
        ' • UPI: <b>' + esc(resellerUpiId(r)) + '</b>' +
        ((r.paidTotal || 0) > 0 ? ' • <span style="color:var(--green);font-weight:800">Paid so far: ' + money(r.paidTotal) + (r.lastPaid ? ' (' + fmtDate(r.lastPaid) + ')' : '') + '</span>' : '') + '</div>' +
      '<div class="oc-items" style="margin-top:6px"><b>📦 Referral orders (' + allOrders.length + '):</b>' + orderLines + '</div>' +
      '<div class="oc-items" style="margin-top:6px"><b>💸 Commission sent:</b>' + payLines + '</div>' +
      '<div class="oc-btns" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">' +
        '<a class="btn btn-wa btn-sm" style="width:auto" href="' + waLink('🎉 Hi ' + r.name + '! Your SK Sarees commission ' + money(r.margin||0) + ' for ' + (r.orders||0) + ' order(s) is ready. Please confirm your GPay details 🙏') + '" target="_blank" rel="noopener">💬 Notify on WhatsApp</a>' +
        '<a class="btn btn-gold btn-sm" style="width:auto" href="' + resellerPayLink(r, r.margin) + '">💸 Pay ' + money(r.margin||0) + ' via GPay</a>' +
        '<button type="button" class="btn btn-ghost btn-sm" style="width:auto" data-copyupi="' + esc(resellerUpiId(r)) + '">📋 Copy UPI</button>' +
        (r.margin > 0 ? '<button type="button" class="btn btn-maroon btn-sm" style="width:auto" data-resetpaid="' + esc(r.code) + '">✅ Mark Paid &amp; Reset</button>' : '') +
        (r.margin > 0 ? '<button type="button" class="btn btn-gold btn-sm" style="width:auto" data-convpts="' + esc(r.code) + '">⭐ Convert to Points</button>' : '') +
        '<a class="btn btn-outline btn-sm" style="width:auto" href="tel:+91' + esc(r.phone) + '">📞 Call</a>' +
      '</div></div>';
  }).join('');
}

/* ============================ PUSH NOTIFICATIONS ============================ */
let fsAbandoned = [];
let pushPage = 1;                 /* abandoned carts pagination */
const PUSH_PAGE_SIZE = 10;
function allAbandoned(){
  const localRec = (function(){ try{ const r = JSON.parse(localStorage.getItem('sk_abandoned') || 'null'); return r ? [r] : []; }catch(e){ return []; } })();
  let all = (fsAbandoned || []).concat(localRec.filter(r => r && !(fsAbandoned || []).some(f => f.device === r.device)));
  /* newest first */
  all.sort((a, b) => ((b.time || 0) - (a.time || 0)) || (b.t || 0) - (a.t || 0));
  return all;
}
function renderPush(){
  const body = document.getElementById('tabBody');
  const all = allAbandoned();
  body.innerHTML =
    '<div class="form-card"><h3>📣 Push Notifications</h3>' +
      '<p class="small muted">Send abandoned-cart &amp; offer reminders straight to customers\' phones (needs HTTPS). ' +
      'Subscribed visitors appear below when they leave items 30+ min.</p></div>' +
    '<div class="form-card"><h3>🔑 Push Keys (VAPID)</h3>' +
      '<p class="small muted">Public key is built into the site. Private key is used to sign pushes — only this browser needs it.</p>' +
      '<textarea id="vkPriv" style="width:100%;border:1.5px solid var(--line);border-radius:11px;padding:10px;font-size:.72rem;background:#fff;outline:none;min-height:46px;font-family:monospace">' + esc(vapidPrivate()) + '</textarea>' +
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' +
        '<button type="button" class="btn btn-outline btn-sm" id="vkSave" style="width:auto">💾 Save Key</button>' +
        '<button type="button" class="btn btn-outline btn-sm" id="vkTest" style="width:auto">🔔 Test on My Device</button>' +
      '</div>' +
      '<p class="small" id="vkMsg" style="margin-top:6px"></p></div>' +
    '<div class="form-card"><h3>🧺 Abandoned Carts <span class="muted small">(' + all.length + ')</span></h3><div id="abList"></div>' +
    '<div style="text-align:center;margin-top:10px"><button type="button" class="btn btn-outline" id="moreAb" style="width:auto;min-width:200px;display:none">Load More Carts ↓</button></div></div>';
  document.getElementById('vkSave').addEventListener('click', () => {
    saveVapidPrivate(document.getElementById('vkPriv').value.trim());
    document.getElementById('vkMsg').innerHTML = '<b style="color:var(--green)">✅ Key saved</b>';
  });
  document.getElementById('vkTest').addEventListener('click', async () => {
    const msg = document.getElementById('vkMsg');
    try{
      saveVapidPrivate(document.getElementById('vkPriv').value.trim());
      const sub = await subscribePush();
      if (!sub){ msg.innerHTML = '<b style="color:var(--red)">⚠️ Not subscribed — allow notifications & use HTTPS</b>'; return; }
      await webPushSend(sub.toJSON(), JSON.stringify({ title: '🪡 SK Sarees', body: 'Push notifications work! You can now send cart reminders.', url: './cart.html' }));
      msg.innerHTML = '<b style="color:var(--green)">✅ Push sent to your device!</b>';
    }catch(e){ msg.innerHTML = '<b style="color:var(--red)">⚠️ Push service blocked from browser (' + esc(String(e.message||e).slice(0,80)) + ')</b> — use HTTPS, or send via WhatsApp instead.'; }
  });
  renderAbandonedList(all);
}
function renderAbandonedList(list){
  const wrap = document.getElementById('abList'); if (!wrap) return;
  if (!list.length){
    wrap.innerHTML = '<p class="small muted">No abandoned carts yet — visitors who leave items 30+ min will appear here.</p>';
    const mo = document.getElementById('moreAb'); if (mo) mo.style.display = 'none';
    return;
  }
  /* first 10 (newest) + Load More */
  const visible = list.slice(0, pushPage * PUSH_PAGE_SIZE);
  wrap.innerHTML = visible.map((r, i) => {
    const items = (r.items || []).map(it => esc(it.name) + ' ×' + it.qty).join(', ');
    const when = r.time ? fmtDT(r.time) : '—';
    const hasSub = !!(r.sub && r.sub.endpoint);
    const cartUrl = location.origin + location.pathname.replace(/[^/]*$/, '') + 'cart.html';
    const msg = 'Hi! You left sarees in your cart 🧺\n\n' + items + '\n\n🎟️ Use coupon CARTOFFER for 1% off — offer valid today!\n\n👉 Complete your order: ' + cartUrl + '\n\nHappy shopping! 😊';
    return '<div class="order-card">' +
      '<div class="oc-top"><b>🧺 Abandoned cart</b><span class="status-pill ' + (hasSub ? 'status-delivered' : 'status-placed') + '">' + (hasSub ? '🔔 Push ready' : 'No push sub') + '</span></div>' +
      '<div class="oc-items">' + when + (r.phone ? ' • 📱 ' + esc(r.phone) : '') + '<br>' + items + '<br><b>' + money(r.total || 0) + '</b></div>' +
      '<div class="oc-btns" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">' +
        '<button type="button" class="btn btn-maroon btn-sm" data-pushsend="' + i + '" ' + (hasSub ? '' : 'disabled style="opacity:.5"') + '>📣 Send Push</button>' +
        '<a class="btn btn-wa btn-sm" href="' + waLink(msg) + '" target="_blank" rel="noopener" style="width:auto"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>WhatsApp</a>' +
        '<a class="btn btn-outline btn-sm" href="sms:+91' + CONFIG.waNumber + '?body=' + encodeURIComponent(msg) + '" style="width:auto">📱 SMS</a>' +
      '</div></div>';
  }).join('');
  const mo = document.getElementById('moreAb');
  if (mo){
    const hasMore = pushPage * PUSH_PAGE_SIZE < list.length;
    mo.style.display = hasMore ? 'inline-flex' : 'none';
    mo.onclick = () => { pushPage++; renderAbandonedList(list); };
  }
}
async function sendPushTo(i){
  const all = allAbandoned();
  const r = all[i]; if (!r) return;
  const items = (r.items || []).map(it => esc(it.name) + ' ×' + it.qty).join(', ');
  const payload = JSON.stringify({ title: '🧺 Your saree cart is waiting!', body: items + ' — use coupon CARTOFFER for 1% off.', url: './cart.html' });
  try{
    if (!(r.sub && r.sub.endpoint)) throw new Error('No push subscription');
    await webPushSend(r.sub, payload);
    toast('📣 Push sent!');
  }catch(e){
    toast('⚠️ Could not send push — ' + String(e.message || e).slice(0, 40));
  }
}

/* ============================ REVIEWS ============================ */
let fsReviews = [];
let fsOrders = [];   /* cloud orders — runtime ONLY, never saved to sk_orders */
let fsClaims = [];   /* 💳 V67 — customer payment claims (payment_claims/*) */
/* Merge every claim into the cloud order it belongs to, so the Orders tab
   shows "Customer says paid — VERIFY" + the UPI reference even when the
   customer's own order update was refused by the security rules.
   paidConfirmed is NEVER touched here — that stays the owner's decision. */
function ooMergeClaims(list, claims){
  try{
    const m = {};
    (claims || []).forEach(c => { if (c && c.orderId) m[String(c.orderId)] = c; });
    (list || []).forEach(o => {
      const c = o && m[String(o.id)]; if (!c) return;
      if (!o.paidConfirmed){ o.paidClaimed = true; o.paymentClaimed = true; }
      if (!o.paidClaimedAt && c.claimedAt) o.paidClaimedAt = c.claimedAt;
      if (!ooUpiRef(o) && c.ref) o.upiRef = c.ref;
      o.claimAmount = +c.amount || 0;
    });
  }catch(e){}
  return list || [];
}

function renderReviews(){
  const list = [];
  try{
    Object.keys(localStorage).filter(k => k.startsWith('sk_reviews_')).forEach(key => {
      const pid = key.replace('sk_reviews_', '');
      let arr = [];
      try{ arr = JSON.parse(localStorage.getItem(key) || '[]'); }catch(e){}
      arr.forEach((r, idx) => list.push({ pid, pname: (byId(pid) || {}).name || pid, idx, fromFS: false, name: r.name, rating: r.rating, text: r.text, date: r.date }));
    });
  }catch(e){}
  (fsReviews || []).forEach(r => list.push({ pid: r.productId, pname: (byId(r.productId) || {}).name || r.productId, fromFS: true, rid: r.rid, name: r.name, rating: r.rating, text: r.text, date: r.createdAt ? new Date(r.createdAt).getTime() : Date.now() }));
  list.sort((a, b) => (b.date || 0) - (a.date || 0));
  document.getElementById('tabBody').innerHTML =
    '<div class="form-card" style="margin-bottom:12px"><h3>⭐ Customer Reviews</h3>' +
    '<p class="small muted">' + list.length + ' reviews (local + Firestore). Delete spam here.</p></div>' +
    '<div id="reviewList"></div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:8px;flex-wrap:wrap">' +
      '<p class="small muted" id="revCount" style="margin:0"></p>' +
      '<button type="button" class="btn btn-outline btn-sm" id="moreRevs" style="display:none">See More Reviews ↓</button>' +
    '</div>';
  const wrap = document.getElementById('reviewList');
  if (!list.length){ wrap.innerHTML = '<div class="empty"><div class="e-ic">⭐</div><b>No reviews yet</b></div>'; return; }
  /* show FIRST 10 reviews, "See More" → next 10 */
  const visible = list.slice(0, revPage * REV_PAGE_SIZE);
  wrap.innerHTML = visible.map(r =>
    '<div class="rev-admin-row" style="display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:8px">' +
    '<span class="avatar" style="background:#D81B60;flex:0 0 auto;width:34px;height:34px;font-size:.8rem">' + esc((r.name || 'A')[0]) + '</span>' +
    '<div style="flex:1;min-width:0"><b style="font-size:.85rem">' + esc(r.name) + '</b> <span class="stars" style="display:inline">' + '★'.repeat(r.rating || 5) + '☆'.repeat(5 - (r.rating || 5)) + '</span>' +
    '<small class="muted" style="display:block">on ' + esc(r.pname) + '</small>' +
    '<p style="font-size:.82rem;margin-top:3px;color:#4a3f38">' + esc(r.text) + '</p></div>' +
    '<button type="button" class="btn btn-ghost btn-sm" data-delreview="' + (r.fromFS ? 'fs::' + r.rid : 'local::' + r.pid + '::' + r.idx) + '">🗑️</button></div>').join('');
  const mo = document.getElementById('moreRevs');
  if (mo){
    const hasMore = revPage * REV_PAGE_SIZE < list.length;
    mo.style.display = hasMore ? 'inline-flex' : 'none';
    mo.onclick = () => { revPage++; renderReviews(); };
  }
  const rc = document.getElementById('revCount');
  if (rc) rc.textContent = list.length + ' reviews • showing ' + visible.length;
}
function deleteReview(key){
  if (!confirm('Delete this review?')) return;
  const parts = key.split('::');
  if (parts[0] === 'fs'){
    if (FS.enabled()) FS.deleteReview(parts[1]).catch(() => {});
    fsReviews = fsReviews.filter(r => r.rid !== parts[1]);
  } else {
    try{
      const k = 'sk_reviews_' + parts[1];
      const arr = JSON.parse(localStorage.getItem(k) || '[]');
      arr.splice(+parts[2], 1);
      if (arr.length) localStorage.setItem(k, JSON.stringify(arr)); else localStorage.removeItem(k);
    }catch(e){}
  }
  revPage = 1;
  renderReviews();
  toast('🗑️ Review deleted');
}

/* ============================ EVENTS ============================ */
document.addEventListener('change', e => {
  if (e.target.dataset.status) updateStatus(e.target.dataset.status, e.target.value);
  if (e.target.classList && e.target.classList.contains('prod-sel')) updateDelSelCount();
});
/* Right-click a product row to tick/untick it quickly (desktop). */
document.addEventListener('contextmenu', e => {
  const row = e.target.closest('[data-prow]'); if (!row) return;
  e.preventDefault(); const cb=row.querySelector('.prod-sel'); if(!cb) return;
  cb.checked=!cb.checked; updateDelSelCount();
  row.style.background=cb.checked?'#fff3d8':'';
});

document.addEventListener('click', e => {
  /* Fallback: Add Product always opens even if the Products tab re-rendered. */
  const addProduct = e.target.closest('#btnAddProd');
  if (addProduct){ e.preventDefault(); openAddProduct(); return; }
  const copy = e.target.closest('[data-copy]');
  if (copy){ copyText(copy.dataset.copy); return; }
  const editp = e.target.closest('[data-editprod]');
  if (editp){ openEditProduct(editp.dataset.editprod); return; }
  const delp = e.target.closest('[data-delprod]');
  if (delp){
    if (!confirm('Delete this product?')) return;
    const id = delp.dataset.delprod;
    /* Keep a deletion marker: catalog.json must never restore this product. */
    try{ const removed = JSON.parse(localStorage.getItem('sk_deleted_products') || '[]'); if (!removed.map(String).includes(String(id))){ removed.push(String(id)); localStorage.setItem('sk_deleted_products', JSON.stringify(removed.slice(-1000))); } }catch(e){}
    PRODUCTS = PRODUCTS.filter(p => p.id !== id);
    saveProducts(PRODUCTS);
    refreshFeedCache();
    /* remove it from the Firestore cache too, so it never comes back */
    try{
      const cached = JSON.parse(localStorage.getItem('sk_products_cloud') || '[]');
      const nc = cached.filter(p => p.id !== id);
      localStorage.setItem('sk_products_cloud', JSON.stringify(nc));
    }catch(e){}
    /* mark Inactive in Firestore so pulls skip it */
    try{
      if (FS.enabled()){
        FS._getDb().then(db => { if (db){ db.collection('products').doc(String(id)).delete().catch(() => {}); db.collection('products').where('id','==',String(id)).get().then(q=>q.forEach(d=>d.ref.delete())).catch(()=>{}); } }).catch(() => {});
      }
    }catch(e){}
    prodPage = 1; renderProdBody(); toast('🗑️ Deleted from Admin + Firestore. Download and upload catalog.json to remove it for customers too.');
    return;
  }
  /* 🧾 V66 order-card / details-modal actions */
  const ov = e.target.closest('[data-ooview]');
  if (ov){ e.preventDefault(); openOrderDetails(ov.dataset.ooview); return; }
  const oe = e.target.closest('[data-ooedit]');
  if (oe){ e.preventDefault(); openEditOrder(oe.dataset.ooedit); return; }
  const op = e.target.closest('[data-ooprint]');
  if (op){ e.preventDefault(); printInvoice(op.dataset.ooprint); return; }
  const od = e.target.closest('[data-oodl]');
  if (od){ e.preventDefault(); downloadInvoice(od.dataset.oodl); return; }
  const oc = e.target.closest('[data-oocancel]');
  if (oc){ e.preventDefault(); cancelOrderFlow(oc.dataset.oocancel); return; }

  /* ✅ V47: owner confirms (or rejects) a UPI payment → the customer's pay page
     flips to ✅ SUCCESS / ❌ FAILED automatically (it re-checks every 10 s) */
  /* 📱 V73 — the thumb-row "next step" button. Same updateStatus() the
     dropdown uses, so the busy-guard, the cloud write, the timestamps and the
     new payment_status publish all apply identically. */
  const nx = e.target.closest('[data-oonext]');
  if (nx){
    e.preventDefault();
    const parts = String(nx.dataset.oonext || '').split('|');
    if (parts.length === 2 && parts[0] && parts[1]) updateStatus(parts[0], parts[1]);
    return;
  }
  const mp = e.target.closest('[data-markpaid]');
  if (mp){ e.preventDefault(); markPaid(mp.dataset.markpaid, true); return; }
  const mu = e.target.closest('[data-markunpaid]');
  if (mu){ e.preventDefault(); markPaid(mu.dataset.markunpaid, false); return; }
  /* 🔗 V46: resend the customer payment link for ANY order */
  const plk = e.target.closest('[data-paylink]');
  if (plk){
    try{
      const id = plk.dataset.paylink;
      const o = (fsOrders || []).find(x => x && x.id === id) || (Store.orders || []).find(x => x && x.id === id);
      if (!o){ toast('⚠️ Order not found'); return; }
      const link = PayLink.url(o);
      const due = PayLink.amountDue(o);
      const msg = '🌸 *SK Sarees* — Order #' + o.id +
        '\n\n👗 ' + (o.items || []).map(i => i.name + ' ×' + i.qty).join('\n👗 ') +
        '\n\n💰 Order total: ₹' + PayLink.grand(o) +
        ((o.payment === 'cod') ? '\n💵 COD: இப்போ ₹' + due + ' advance மட்டும் — மீதி ₹' + Math.max(0, PayLink.grand(o) - due) + ' டெலிவரியில் cash' : '\n💳 UPI — இப்போவே pay பண்ணலாம்') +
        '\n\n👉 Pay here: ' + link +
        '\n\nபணம் செலுத்தியதும் “I\'ve Paid” அழுத்துங்க — நாங்க WhatsApp-ல confirm பண்ணுவோம். 🩷';
      openModal('<div class="mo-modal">' +
        '<b class="mo-h">🔗 Payment link — Order #' + esc(o.id) + '</b>' +
        '<p class="mo-note" style="font-size:.76rem;color:#6E5763;margin:0 0 8px">' + esc((o.customer || {}).name || '') + ' · ' + money(PayLink.grand(o)) + ' · ' + String(o.payment || '').toUpperCase() + '</p>' +
        '<div class="mo-linkbox"><input id="moLinkVal" readonly value="' + esc(link) + '"><button type="button" id="moCopy">Copy</button></div>' +
        '<div class="mo-linkbtns">' +
          '<a class="mo-wa" href="' + esc(waLink(msg, (o.customer || {}).phone)) + '" target="_blank" rel="noopener">💬 WhatsApp-ல் அனுப்பு</a>' +
          '<a class="mo-open" href="' + esc(link) + '" target="_blank" rel="noopener">👁 Link பார்க்க</a>' +
        '</div>' +
      '</div>');
      const cp = document.getElementById('moCopy');
      if (cp) cp.addEventListener('click', () => { const v = document.getElementById('moLinkVal'); if (v){ v.select(); copyText(v.value); } });
    }catch(e){ toast('⚠️ Could not build the link'); }
    return;
  }
  const delo = e.target.closest('[data-delorder]');
  if (delo){
    const id = delo.dataset.delorder;
    if (!confirm('Delete order ' + id + '? This cannot be undone.')) return;
    rememberAdminDeletedOrder(id);
    try{ Store.orders = Store.orders.filter(o => o.id !== id); Store.saveOrders(); }catch(e){}
    try{ fsOrders = (fsOrders || []).filter(o => o.id !== id); }catch(e){}
    try{ if (FS.enabled()) FS._getDb().then(db => { if (db) db.collection('orders').doc(String(id)).delete().then(()=>toast('🗑️ Order deleted from Firestore')).catch(()=>toast('⚠️ Firestore delete failed — check internet')); }).catch(()=>{}); }catch(e){}
    renderFilters(); renderOrderList(); toast('🗑️ Order deleted'); return;
  }
  const delr = e.target.closest('[data-delreview]');
  if (delr){ deleteReview(delr.dataset.delreview); }
  /* ✅ reseller margin paid → reset count */
  const lbl = e.target.closest('[data-label]');
  if (lbl){ printOrderLabel(lbl.dataset.label); return; }
  const cu = e.target.closest('[data-copyupi]');
  if (cu){ copyText(cu.dataset.copyupi); toast('📋 UPI ID copied: ' + cu.dataset.copyupi); return; }
  const cp = e.target.closest('[data-convpts]');
  if (cp){
    if (confirm('Convert this reseller\'s pending margin to loyalty points (they can use it on their own orders)?')){
      const ok = convertMarginToPoints(cp.dataset.convpts);
      toast(ok ? '⭐ Margin converted to loyalty points' : '⚠️ No pending margin');
      renderResellers();
    }
    return;
  }
  const rp = e.target.closest('[data-resetpaid]');
  if (rp){
    if (confirm('Mark this commission as PAID and reset the margin count to ₹0?')){
      const ok = markResellerPaid(rp.dataset.resetpaid);
      toast(ok ? '✅ Paid recorded — margin reset to ₹0' : '⚠️ Reseller not found');
      renderResellers();
    }
    return;
  }
  /* send push to an abandoned cart */
  const ps = e.target.closest('[data-pushsend]');
  if (ps){ sendPushTo(+ps.dataset.pushsend); return; }
  /* coupon toggle / delete */
  const cpt = e.target.closest('[data-cp-toggle]');
  if (cpt){ couponAct(+cpt.dataset.cpToggle, false); return; }
  const cpd = e.target.closest('[data-cp-del]');
  if (cpd){
    if (!confirm('Delete this coupon?')) return;
    couponAct(+cpd.dataset.cpDel, true);
  }
});

/* Standalone admin popup controls (customer chrome is intentionally not loaded). */
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) { e.preventDefault(); closeModal(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ══════════════════════════════════════════════════════════════════════════
   V46 — ADMIN: 📝 MANUAL ORDER → PAYMENT LINK
   The order comes on WhatsApp. The owner types it once here:
     customer → sarees → courier / discount → payment mode
   and gets a ready link that the customer opens and pays (UPI / GPay…).
   The order is saved to Firestore (so the pay page can show it live) and to
   this device, and it shows up in the normal Orders list.
   ══════════════════════════════════════════════════════════════════════════ */
let mo = { items: [], courierTouched: false, lastLink: '', lastId: '' };

function moCourierFor(pincode, qty){
  try{
    const z = ZONES[deliveryZone(pincode)] || ZONES.tn;
    const tiers = z.tiers || [z.ship];
    const n = Math.max(1, +qty || 1);
    return tiers[Math.min(n, tiers.length) - 1];
  }catch(e){ return 30; }
}
function moQty(){ return (mo.items || []).reduce((s, i) => s + (+i.qty || 1), 0); }
function moSubtotal(){ return (mo.items || []).reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0); }
function moTotals(){
  const sub = moSubtotal();
  const pin = (document.getElementById('moPin') || {}).value || '';
  const courierEl = document.getElementById('moCourier');
  const courier = courierEl ? Math.max(0, +courierEl.value || 0) : moCourierFor(pin, moQty());
  const discEl = document.getElementById('moDisc');
  const disc = discEl ? Math.max(0, +discEl.value || 0) : 0;
  const payEl = document.getElementById('moPay');
  const pay = payEl ? payEl.value : 'upi';
  /* 💵 same pricing model as the website checkout:
       UPI  = sarees + courier (zone × qty) — all paid now
       COD  = sarees + ₹100 COD charge — ₹100 paid now, saree amount in CASH */
  const codFee = 0;                       /* 🚚 V48: no separate COD fee */
  const shipping = courier;               /* one courier rate for UPI and COD */
  const grand = Math.max(0, sub - disc + shipping);
  return { itemsTotal: sub, shipping: shipping, discount: disc, codFee: codFee, grand: grand, pay: pay };
}

function renderManualOrder(){
  const body = document.getElementById('tabBody'); if (!body) return;
  body.innerHTML =
  '<div class="mo-wrap">' +
    '<div class="mo-hero">' +
      '<b>📝 ' + 'WhatsApp Order → Payment Link</b>' +
      '<p>Customer WhatsApp-ல ஆர்டர் கொடுத்தாங்களா? இங்கே ஒரு தடவை type பண்ணுங்க — ready-ஆ ஒரு <b>payment link</b> வரும். அதை WhatsApp-ல அனுப்புங்க, அவங்க UPI-ல pay பண்ணுவாங்க.</p>' +
    '</div>' +

    '<div class="mo-card">' +
      '<b class="mo-h">1️⃣ Customer</b>' +
      '<div class="mo-grid">' +
        '<label>பெயர் *<input id="moName" placeholder="Customer name" maxlength="40" autocomplete="off"></label>' +
        '<label>WhatsApp எண் *<input id="moPhone" placeholder="10-digit mobile" inputmode="numeric" maxlength="10" autocomplete="off"></label>' +
        '<label class="mo-wide">முகவரி<input id="moAddr" placeholder="Door no, street, town" maxlength="120" autocomplete="off"></label>' +
        '<label>PIN code<input id="moPin" placeholder="637502" inputmode="numeric" maxlength="6" autocomplete="off"></label>' +
      '</div>' +
    '</div>' +

    '<div class="mo-card">' +
      '<b class="mo-h">2️⃣ சேலை / Items</b>' +
      '<input id="moQ" class="mo-search" placeholder="🔍 சேலை பேர் அல்லது SKU type பண்ணுங்க…" autocomplete="off">' +
      '<div id="moResults" class="mo-results"></div>' +
      '<div id="moItems" class="mo-items"></div>' +
      '<details class="mo-custom"><summary>➕ இந்த சேலை website-ல இல்லையா? நேரடியா type பண்ணுங்க</summary>' +
        '<div class="mo-grid">' +
          '<label class="mo-wide">Item பேர்<input id="moCN" placeholder="e.g. Kanchipuram Silk — Red" maxlength="60"></label>' +
          '<label>விலை ₹<input id="moCP" placeholder="1200" inputmode="numeric"></label>' +
          '<label>எண்ணிக்கை<input id="moCQ" placeholder="1" inputmode="numeric" value="1"></label>' +
        '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" id="moCAdd" style="margin-top:8px;width:auto">➕ Add item</button>' +
      '</details>' +
    '</div>' +

    '<div class="mo-card">' +
      '<b class="mo-h">3️⃣ கூரியர் · தள்ளுபடி · பணம்</b>' +
      '<div class="mo-grid">' +
        '<label>கூரியர் ₹<input id="moCourier" inputmode="numeric" value="30"></label>' +
        '<label>தள்ளுபடி ₹<input id="moDisc" inputmode="numeric" value="0"></label>' +
        '<label class="mo-wide">பணம் எப்படி?<select id="moPay"><option value="upi">UPI — முழு தொகை இப்போவே</option><option value="cod">COD — கூரியர் சார்ஜ் மட்டும் advance</option></select></label>' +
      '</div>' +
      '<div class="mo-hint" id="moZoneHint"></div>' +
      '<div class="mo-totals" id="moTotals"></div>' +
      '<button type="button" class="mo-create" id="moCreate">🔗 Create order &amp; get payment link</button>' +
    '</div>' +

    '<div id="moLink"></div>' +
    '<div class="mo-card"><b class="mo-h">📋 Recent manual orders</b><div id="moRecent" class="mo-recent"></div></div>' +
  '</div>';

  /* ── wiring ─────────────────────────────────────────────────────────── */
  const q = document.getElementById('moQ');
  if (q) q.addEventListener('input', () => moSearch(q.value));
  const pin = document.getElementById('moPin');
  if (pin) pin.addEventListener('input', () => { if (!mo.courierTouched) moAutoCourier(); moPaintTotals(); });
  const courier = document.getElementById('moCourier');
  if (courier) courier.addEventListener('input', () => { mo.courierTouched = true; moPaintTotals(); });
  const disc = document.getElementById('moDisc');
  if (disc) disc.addEventListener('input', moPaintTotals);
  const pay = document.getElementById('moPay');
  if (pay) pay.addEventListener('change', moPaintTotals);
  const cadd = document.getElementById('moCAdd');
  if (cadd) cadd.addEventListener('click', () => {
    const n = (document.getElementById('moCN').value || '').trim();
    const p = Math.max(0, +document.getElementById('moCP').value || 0);
    const qq = Math.max(1, +document.getElementById('moCQ').value || 1);
    if (n.length < 2){ toast('⚠️ Item பேர் எழுதுங்க'); return; }
    if (!p){ toast('⚠️ விலை எழுதுங்க'); return; }
    mo.items.push({ id: 'custom-' + Date.now().toString(36), name: n, price: p, qty: qq, colour: '', custom: true });
    document.getElementById('moCN').value = ''; document.getElementById('moCP').value = ''; document.getElementById('moCQ').value = '1';
    moPaintItems(); moAutoCourier(); moPaintTotals();
    toast('✅ Item added');
  });
  const cr = document.getElementById('moCreate');
  if (cr) cr.addEventListener('click', moCreate);

  moPaintItems(); moAutoCourier(); moPaintTotals(); moPaintRecent();
  moEnsurePool();
}

/* product pool: Firestore products first, then the static catalogue (free) */
function moPool(){
  let pool = [];
  try{ pool = (PRODUCTS || []).filter(p => p && p.id); }catch(e){ pool = []; }
  if (!pool.length){
    try{
      const raw = JSON.parse(localStorage.getItem('sk_products_cloud') || '[]');
      if (Array.isArray(raw) && raw.length){
        pool = raw.map(x => { try{ return (typeof normalizeProduct === 'function') ? normalizeProduct(x) : x; }catch(e){ return x; } })
                  .filter(p => p && p.id);
      }
    }catch(e){}
  }
  if (!pool.length && window.__moCat) pool = window.__moCat;
  return pool;
}
/* Firestore list still loading (or blocked)? read the static catalogue once — free */
function moEnsurePool(){
  try{
    if (moPool().length || window.__moCatLoading) return;
    window.__moCatLoading = 1;
    fetch('catalog.json', { cache: 'force-cache' })
      .then(r => r && r.json ? r.json() : [])
      .then(list => {
        window.__moCatLoading = 0;
        if (!Array.isArray(list) || !list.length) return;
        window.__moCat = list.map(x => { try{ return (typeof normalizeProduct === 'function') ? normalizeProduct(x) : x; }catch(e){ return x; } }).filter(p => p && p.id);
        const q = document.getElementById('moQ');
        if (q && q.value.trim().length >= 2) moSearch(q.value);
      })
      .catch(() => { window.__moCatLoading = 0; });
  }catch(e){}
}
function moSearch(term){
  const box = document.getElementById('moResults'); if (!box) return;
  const t = String(term || '').trim().toLowerCase();
  if (t.length < 2){ box.innerHTML = ''; return; }
  let list = [];
  try{
    list = moPool().filter(p => !p.hidden && (
      String(p.name || '').toLowerCase().includes(t) ||
      String(p.sku || '').toLowerCase().includes(t) ||
      String(p.id || '').toLowerCase().includes(t))).slice(0, 8);
  }catch(e){}
  if (!list.length){ box.innerHTML = '<p class="mo-none">இல்லை — கீழே “நேரடியா type பண்ணுங்க” use பண்ணுங்க.</p>'; return; }
  box.innerHTML = list.map(p =>
    '<button type="button" class="mo-res" data-moadd="' + esc(p.id) + '">' +
      '<img src="' + esc(p.img || '') + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
      '<span>' + esc(p.name) + '<small>' + esc(p.sku || p.id) + ' · ' + money(p.price) + '</small></span>' +
      '<i>＋</i></button>').join('');
  box.querySelectorAll('[data-moadd]').forEach(b => b.addEventListener('click', () => moAddProduct(b.dataset.moadd)));
}
function moAddProduct(id){
  try{
    const p = moPool().find(x => String(x.id) === String(id)); if (!p) return;
    const ex = mo.items.find(i => i.id === p.id);
    if (ex) ex.qty = (+ex.qty || 1) + 1;
    else mo.items.push({ id: p.id, name: p.name, price: +p.price || 0, qty: 1, colour: '' });
    const q = document.getElementById('moQ'); if (q){ q.value = ''; }
    moSearch('');
    moPaintItems(); moAutoCourier(); moPaintTotals();
    toast('✅ ' + p.name + ' added');
  }catch(e){}
}
function moPaintItems(){
  const box = document.getElementById('moItems'); if (!box) return;
  if (!mo.items.length){ box.innerHTML = '<p class="mo-none">இன்னும் item இல்லை — மேலே தேடுங்க அல்லது நேரடியா type பண்ணுங்க.</p>'; return; }
  box.innerHTML = mo.items.map((i, ix) =>
    '<div class="mo-item">' +
      '<span class="mo-item-n">' + esc(i.name) + '<small>' + money(i.price) + ' each</small></span>' +
      '<span class="mo-qty"><button type="button" data-moq="' + ix + '">−</button><b>' + (+i.qty || 1) + '</b><button type="button" data-moq="' + ix + '">+</button></span>' +
      '<b class="mo-item-t">' + money((+i.price || 0) * (+i.qty || 1)) + '</b>' +
      '<button type="button" class="mo-x" data-mox="' + ix + '" aria-label="Remove">✕</button>' +
    '</div>').join('');
  box.querySelectorAll('[data-moq]').forEach(b => b.addEventListener('click', () => {
    const ix = +b.dataset.moq, d = (b.textContent.trim() === '+') ? 1 : -1;
    mo.items[ix].qty = Math.max(1, (+mo.items[ix].qty || 1) + d);
    moPaintItems(); moAutoCourier(); moPaintTotals();
  }));
  box.querySelectorAll('[data-mox]').forEach(b => b.addEventListener('click', () => {
    mo.items.splice(+b.dataset.mox, 1);
    moPaintItems(); moAutoCourier(); moPaintTotals();
  }));
}
function moAutoCourier(){
  const el = document.getElementById('moCourier'); if (!el) return;
  if (mo.courierTouched) return;
  const pin = (document.getElementById('moPin') || {}).value || '';
  el.value = String(moCourierFor(pin, moQty()));
  const hint = document.getElementById('moZoneHint');
  if (hint){
    const z = ZONES[deliveryZone(pin)] || ZONES.tn;
    hint.innerHTML = pin.length === 6
      ? '📍 <b>' + esc(z.name) + '</b> · ' + moQty() + ' சேலை → கூரியர் ₹' + moCourierFor(pin, moQty()) + ' (மாற்றணும்னா மேலே type பண்ணுங்க)'
      : '📍 PIN code போட்டா கூரியர் தானா வரும் (TN ₹30 / KL·AP·KA ₹40 / மற்றது ₹100)';
  }
}
function moPaintTotals(){
  const box = document.getElementById('moTotals'); if (!box) return;
  const t = moTotals();
  box.innerHTML =
    '<div><span>சேலை தொகை (' + moQty() + ')</span><b>' + money(t.itemsTotal) + '</b></div>' +
    (t.discount ? '<div class="mo-save"><span>தள்ளுபடி</span><b>−' + money(t.discount) + '</b></div>' : '') +
    '<div><span>கூரியர்' + (t.pay === 'cod' ? ' (இப்போ செலுத்துவது)' : '') + '</span><b>' + money(t.shipping) + '</b></div>' +
    '<div class="mo-grand"><span>மொத்தம்</span><b>' + money(t.grand) + '</b></div>' +
    (t.pay === 'cod'
      ? '<div class="mo-cod">🚚 COD: கூரியர் சார்ஜ் <b>' + money(t.shipping) + '</b> மட்டும் இப்போ advance + டெலிவரியில் <b>' + money(t.grand - t.shipping) + '</b> cash</div>'
      : '<div class="mo-cod" style="background:#F7FDF9;color:#0e7d46">💳 UPI: இப்போவே <b>' + money(t.grand) + '</b> முழுசா pay</div>');
}
function moCreate(){
  try{
    const name = (document.getElementById('moName').value || '').trim();
    const phone = (document.getElementById('moPhone').value || '').trim();
    const addr = (document.getElementById('moAddr').value || '').trim();
    const pin = (document.getElementById('moPin').value || '').trim();
    if (name.length < 2){ toast('⚠️ Customer பேர் எழுதுங்க'); document.getElementById('moName').focus(); return; }
    if (!validPhone(phone)){ toast('⚠️ சரியான 10-digit WhatsApp எண் எழுதுங்க'); document.getElementById('moPhone').focus(); return; }
    if (!mo.items.length){ toast('⚠️ குறைந்தது ஒரு சேலை add பண்ணுங்க'); return; }
    if (pin && !/^\d{6}$/.test(pin)){ toast('⚠️ PIN code 6 இலக்கமா இருக்கணும்'); return; }

    const t = moTotals();
    const order = {
      id: genOrderId(),
      date: new Date().toISOString(),
      items: mo.items.map(i => ({ id: i.id, name: i.name, price: +i.price || 0, qty: +i.qty || 1, colour: i.colour || '' })),
      customer: { name: name, phone: phone, address: addr, pincode: pin },
      payment: t.pay,
      source: 'manual',
      status: 'pending',
      paidConfirmed: false,
      paidClaimed: false,
      bookingPaid: 0,
      totals: t,
      device: 'admin',
      note: 'WhatsApp order — created by shop (Admin → Manual Order)'
    };
    /* save locally + cloud */
    try{ Store.orders.push(order); Store.saveOrders(); }catch(e){}
    try{ if (typeof FS !== 'undefined' && FS.enabled()) FS.saveOrder(order); }catch(e){}
    mo.lastId = order.id;
    mo.lastLink = PayLink.url(order);
    moShowLink(order);
    moPaintRecent();
    toast('✅ Order ' + order.id + ' created — link ready!');
  }catch(e){ toast('⚠️ Could not create order'); }
}
function moShowLink(order){
  const box = document.getElementById('moLink'); if (!box) return;
  const link = PayLink.url(order);
  const t = order.totals || {};
  const isCod = order.payment === 'cod';
  const due = PayLink.amountDue(order);
  const msg = '🌸 *SK Sarees* — Order #' + order.id +
    '\n\n👗 ' + (order.items || []).map(i => i.name + ' ×' + i.qty).join('\n👗 ') +
    '\n\n💰 Order total: ₹' + (t.grand || 0) +
    (isCod ? '\n💵 COD: இப்போ ₹' + due + ' advance மட்டும் — மீதி ₹' + Math.max(0, (t.grand || 0) - due) + ' டெலிவரியில் cash' : '\n💳 UPI — இப்போவே pay பண்ணலாம்') +
    '\n\n👉 Pay here: ' + link +
    '\n\nபணம் செலுத்தியதும் அந்த பக்கத்துல “I\'ve Paid” அழுத்துங்க — நாங்க WhatsApp-ல confirm பண்ணுவோம். 🩷';
  box.innerHTML =
    '<div class="mo-card mo-linkcard">' +
      '<b class="mo-h">✅ Order #' + esc(order.id) + ' ready</b>' +
      '<div class="mo-linkbox"><input id="moLinkVal" readonly value="' + esc(link) + '"><button type="button" id="moCopy">Copy</button></div>' +
      '<div class="mo-linkbtns">' +
        '<a class="mo-wa" href="' + esc(waLink(msg, order.customer.phone)) + '" target="_blank" rel="noopener">💬 WhatsApp-ல் customer-க்கு அனுப்பு</a>' +
        '<a class="mo-open" href="' + esc(link) + '" target="_blank" rel="noopener">👁 Link பார்க்க</a>' +
      '</div>' +
      '<p class="mo-note">📲 WhatsApp திறக்காதுனா: link-ஐ copy பண்ணி customer-க்கு நேரடியா அனுப்புங்க.</p>' +
    '</div>';
  const cp = document.getElementById('moCopy');
  if (cp) cp.addEventListener('click', () => {
    const v = document.getElementById('moLinkVal');
    if (v){ v.select(); copyText(v.value); }
  });
}
function moPaintRecent(){
  const box = document.getElementById('moRecent'); if (!box) return;
  let list = [];
  try{
    const all = (typeof adminAllOrders === 'function' ? adminAllOrders() : (Store.orders || []));
    list = (all || []).filter(o => o && o.source === 'manual').sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 12);
  }catch(e){}
  if (!list.length){ box.innerHTML = '<p class="mo-none">இன்னும் manual order இல்லை.</p>'; return; }
  box.innerHTML = list.map(o => {
    const t = o.totals || {};
    const paid = o.paidConfirmed || /confirm|ship|deliver/i.test(String(o.status || ''));
    const claimed = o.paidClaimed;
    return '<div class="mo-recent-row">' +
      '<div class="mo-recent-b"><b>#' + esc(o.id) + '</b><small>' + esc((o.customer || {}).name || '') + ' · ' + money(t.grand || 0) + ' · ' + String(o.payment || '').toUpperCase() + '</small>' +
        (claimed && !paid ? '<span class="mo-chip claim">💳 Customer says paid — verify</span>' : '') +
        (paid ? '<span class="mo-chip ok">✅ Paid / confirmed</span>' : '') +
      '</div>' +
      '<div class="mo-recent-a">' +
        (o.payment === 'cod' || paid ? '' : (claimed ? '<button type="button" class="mo-mini mo-mini-ok" data-markpaid="' + esc(o.id) + '">✅ Paid</button>' : '<button type="button" class="mo-mini" data-markpaid="' + esc(o.id) + '">✅ Paid?</button>')) +
        '<button type="button" class="mo-mini" data-molink="' + esc(o.id) + '">🔗 Link</button>' +
        '<a class="mo-mini" href="' + esc(waLink('🌸 SK Sarees — Order #' + o.id + ' payment link 👉 ' + PayLink.url(o), (o.customer || {}).phone)) + '" target="_blank" rel="noopener">💬</a>' +
      '</div></div>';
  }).join('');
  box.querySelectorAll('[data-molink]').forEach(b => b.addEventListener('click', () => {
    const o = (typeof adminAllOrders === 'function' ? adminAllOrders() : Store.orders).find(x => x && x.id === b.dataset.molink);
    if (o){ mo.lastLink = PayLink.url(o); moShowLink(o); window.scrollTo({ top: document.getElementById('moLink').offsetTop - 80, behavior: 'smooth' }); }
  }));
}
