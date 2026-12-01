/* Tajweed Islands – the network layer for multiplayer
   Two "drivers" share one small database API (get / set / update / remove / on / claim / onDisconnect):
   • Online:    Firebase Realtime Database, used when js/firebase-config.js has your project's keys
   • Test mode: tabs in this browser talk to each other through localStorage, so multiplayer
                can be tried on one computer (open the game in two tabs, one with ?profile=2)
   Database layout:
     usernames/<lowercase name> = uid        users/<uid> = { name }
     friends/<uid>/<friendUid> = { name, t } requests/<toUid>/<fromUid> = { name, t }
     status/<uid> = { online, t, name, room, loc }
     invites/<toUid>/<fromUid> = { room, name, t }
     rooms/<roomId>/players/<uid> = { name, char, skin, pet, loc, mode, x, y, z, ry, t, exam } */
(function () {
  var Net = TI.Net = { mode: 'off', uid: null, ready: false, stale: 7000, beat: 2000 };
  var D = null;

  /* ---------- path helpers ---------- */
  function parts(p) { return String(p).split('/').filter(Boolean); }
  function getIn(tree, p) {
    var o = tree, ks = parts(p);
    for (var i = 0; i < ks.length; i++) { if (o == null || typeof o !== 'object') return null; o = o[ks[i]]; }
    return o === undefined ? null : o;
  }
  function setIn(tree, p, v) {
    var ks = parts(p), o = tree;
    for (var i = 0; i < ks.length - 1; i++) {
      if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {};
      o = o[ks[i]];
    }
    var last = ks[ks.length - 1];
    if (v == null) delete o[last]; else o[last] = JSON.parse(JSON.stringify(v));
  }
  function related(a, b) {
    a = '/' + parts(a).join('/'); b = '/' + parts(b).join('/');
    return a === b || a.indexOf(b + '/') === 0 || b.indexOf(a + '/') === 0;
  }

  /* ---------- test mode: tabs in this browser ---------- */
  function LocalDriver() {
    var KEY = 'tajweedIslands.netdb', listeners = [], disc = [];
    var bc = 'BroadcastChannel' in window ? new BroadcastChannel('tajweedIslands.net') : null;
    function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
    function store(t) { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) { /* storage full or blocked */ } }
    function notify(path) {
      var t = load();
      listeners.slice().forEach(function (l) { if (related(l.path, path)) l.cb(getIn(t, l.path)); });
    }
    function changed(path) { notify(path); if (bc) bc.postMessage(path); }
    if (bc) bc.onmessage = function (e) { notify(e.data); };
    else window.addEventListener('storage', function (e) { if (e.key === KEY) notify('/'); });
    window.addEventListener('pagehide', function () {
      var t = load();
      disc.forEach(function (d) { setIn(t, d.path, d.val); });
      store(t);
      disc.forEach(function (d) { if (bc) bc.postMessage(d.path); });
    });
    var api = {
      stale: 7000, beat: 2000,
      init: function () {
        var S = TI.Save;
        if (!S.data.netId) { S.data.netId = 'local-' + Math.random().toString(36).slice(2, 10); S.save(); }
        return Promise.resolve(S.data.netId);
      },
      get: function (p) { return Promise.resolve(getIn(load(), p)); },
      set: function (p, v) { var t = load(); setIn(t, p, v); store(t); changed(p); return Promise.resolve(); },
      update: function (p, obj) {
        var t = load(); Object.keys(obj).forEach(function (k) { setIn(t, p + '/' + k, obj[k]); }); store(t); changed(p);
        return Promise.resolve();
      },
      remove: function (p) { return api.set(p, null); },
      on: function (p, cb) {
        var l = { path: p, cb: cb }; listeners.push(l);
        setTimeout(function () { if (listeners.indexOf(l) >= 0) cb(getIn(load(), p)); }, 0);
        return function () { listeners = listeners.filter(function (x) { return x !== l; }); };
      },
      claim: function (p, v) {
        var t = load(), cur = getIn(t, p);
        if (cur != null && cur !== v) return Promise.resolve(false);
        setIn(t, p, v); store(t); changed(p);
        return Promise.resolve(true);
      },
      onDisconnect: function (p, v) {
        disc = disc.filter(function (d) { return d.path !== p; });
        disc.push({ path: p, val: v });
        return Promise.resolve();
      },
      onConnected: function (cb) { setTimeout(function () { cb(true); }, 0); }
    };
    return api;
  }

  /* ---------- online: Firebase Realtime Database ---------- */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res;
      s.onerror = function () { rej(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function FirebaseDriver(cfg) {
    var db, base = 'https://www.gstatic.com/firebasejs/10.12.2/';
    return {
      stale: 50000, beat: 15000,
      init: function () {
        return loadScript(base + 'firebase-app-compat.js')
          .then(function () { return Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-database-compat.js')]); })
          .then(function () {
            if (!firebase.apps.length) firebase.initializeApp(cfg);
            db = firebase.database();
            return firebase.auth().signInAnonymously();
          })
          .then(function (cred) { return cred.user.uid; });
      },
      get: function (p) { return db.ref(p).once('value').then(function (s) { return s.val(); }); },
      set: function (p, v) { return db.ref(p).set(v); },
      update: function (p, o) { return db.ref(p).update(o); },
      remove: function (p) { return db.ref(p).remove(); },
      on: function (p, cb) {
        var r = db.ref(p), f = function (s) { cb(s.val()); };
        r.on('value', f, function (e) { console.warn('Multiplayer:', p, e && e.message); });
        return function () { r.off('value', f); };
      },
      claim: function (p, v) {
        return db.ref(p).transaction(function (cur) { return cur === null || cur === v ? v : undefined; })
          .then(function (r) { return r.committed; });
      },
      onDisconnect: function (p, v) { var od = db.ref(p).onDisconnect(); return v == null ? od.remove() : od.set(v); },
      onConnected: function (cb) { db.ref('.info/connected').on('value', function (s) { cb(!!s.val()); }); }
    };
  }

  /* ---------- public API ---------- */
  Net.init = function () {
    if (Net._init) return Net._init;
    var cfg = window.TI_FIREBASE, online = !!(cfg && cfg.apiKey && cfg.databaseURL);
    D = online ? FirebaseDriver(cfg) : LocalDriver();
    Net.mode = online ? 'online' : 'local';
    Net._init = D.init().then(function (uid) {
      Net.uid = uid; Net.ready = true; Net.stale = D.stale; Net.beat = D.beat;
      return uid;
    }).catch(function (e) {
      console.warn('Multiplayer could not connect:', e);
      Net.mode = 'offline'; Net._init = null;
      throw e;
    });
    return Net._init;
  };
  Net.db = function () { return D; };
  Net.fresh = function (rec) { return !!(rec && rec.t && Date.now() - rec.t < Net.stale); };

  /* ---------- usernames ---------- */
  // Blocked words are checked inside the name with spaces, digits and symbols removed.
  var BLOCK = ['fuck', 'shit', 'bitch', 'cunt', 'pussy', 'dick', 'cock', 'porn', 'nazi', 'hitler', 'slut', 'whore', 'nigg', 'penis', 'vagina', 'boob', 'sexy', 'rape', 'kkk', 'faggot', 'retard', 'wanker', 'bastard', 'damn', 'crap'];
  Net.key = function (name) { return String(name).trim().toLowerCase(); };
  /* Returns a friendly reason if the name can't be used, or null if it is fine */
  Net.checkName = function (name) {
    name = String(name || '').trim();
    if (name.length < 3) return 'Your username needs at least 3 characters.';
    if (name.length > 16) return 'Your username can have at most 16 characters.';
    if (!/^[\p{L}\p{N}_]+$/u.test(name)) return 'Use only letters, numbers and _ (no spaces or symbols).';
    if (/\d{5,}/.test(name)) return 'Please don\'t use long numbers (like a phone number) in your username.';
    var squash = name.toLowerCase().replace(/[^a-z]/g, '').replace(/0/g, 'o');
    for (var i = 0; i < BLOCK.length; i++) if (squash.indexOf(BLOCK[i]) >= 0) return 'Please choose a kinder username.';
    return null;
  };
  /* Try to reserve a username. Resolves { ok } or { ok: false, reason } */
  Net.claimUsername = function (name) {
    name = String(name).trim();
    var bad = Net.checkName(name);
    if (bad) return Promise.resolve({ ok: false, reason: bad });
    return Net.init().then(function () {
      return D.claim('usernames/' + Net.key(name), Net.uid);
    }).then(function (ok) {
      if (!ok) return { ok: false, reason: 'Sorry, someone already has the username "' + name + '". Please choose another one.' };
      return D.set('users/' + Net.uid, { name: name }).then(function () { return { ok: true }; });
    }).catch(function () {
      return { ok: false, offline: true, reason: 'Could not reach the multiplayer server. Check your internet connection.' };
    });
  };
  /* Find a player's id by username (null if nobody has it) */
  Net.lookup = function (name) {
    return Net.init().then(function () { return D.get('usernames/' + Net.key(name)); }).then(function (uid) {
      if (!uid) return null;
      return D.get('users/' + uid).then(function (u) { return { uid: uid, name: (u && u.name) || name }; });
    });
  };
})();
