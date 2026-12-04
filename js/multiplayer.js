/* Tajweed Islands – multiplayer
   • A unique username for every player (chosen at the start)
   • Up to 30 friends. Adding a friend sends them a request; you see each other online once both have added each other.
   • Invite friends to your group (up to 15 players), or join a friend's group from their invite.
   • In a group you see each other (with your pets) on the same island, and riding dolphins at sea.
   • Exams together: everyone gets their own shuffled quiz. You see each other's progress, never answers or scores. */
(function () {
  var MP = TI.MP = { on: false, connected: false };
  var Net = TI.Net, UI = TI.UI, el = UI.el, S = TI.Save, M = TI.Models, W = TI.World, C = TI.Content;
  var MAX_FRIENDS = 30, MAX_GROUP = 15;

  var D = null, me = null, room = null, roomOff = null;
  var friends = {}, statuses = {}, mutual = {}, subs = {}, requests = {};
  var players = {}, known = {}, missing = {}, firstRoomLoad = true, avatars = {};
  var invites = [], handledInv = {}, askedExams = {}, doneSeen = {};
  var exam = null, lastSent = '', lastBeat = 0, sendT = 0, uiT = 0;
  var tab = null;

  function G() { return TI.Game; }
  function $(id) { return document.getElementById(id); }

  /* ================= CONNECTING ================= */
  MP.start = function () {
    if (MP.on || !S.data.username) return Promise.resolve(MP.on);
    return Net.init().then(function (uid) {
      D = Net.db(); me = { uid: uid, name: S.data.username }; MP.on = true;
      D.onConnected(function (c) { MP.connected = c; if (c) presence(); rerender(); });
      D.on('friends/' + uid, setFriends);
      D.on('requests/' + uid, function (v) { requests = v || {}; rerender(); });
      D.on('invites/' + uid, gotInvites);
      joinRoom(uid);
      // the heartbeat runs on its own timer, so it keeps going even when the game isn't drawing (e.g. a hidden tab)
      setInterval(function () {
        D.set('status/' + me.uid, statusRec());
        sendState(false);
        checkArrivals(); rerender();
      }, Net.beat);
      return true;
    }).catch(function () { MP.on = false; return false; });
  };

  function statusRec() { return { online: true, t: Date.now(), name: me.name, room: room, loc: G().loc }; }
  function presence() {
    D.set('status/' + me.uid, statusRec());
    D.onDisconnect('status/' + me.uid, { online: false, t: Date.now(), name: me.name });
    if (room) D.onDisconnect('rooms/' + room + '/players/' + me.uid, null);
  }

  /* ================= GROUPS (rooms) ================= */
  function joinRoom(id) {
    if (roomOff) roomOff();
    if (room && room !== id) D.remove('rooms/' + room + '/players/' + me.uid);
    room = id; players = {}; known = {}; firstRoomLoad = true;
    D.onDisconnect('rooms/' + id + '/players/' + me.uid, null);
    sendState(true);
    D.set('status/' + me.uid, statusRec());
    roomOff = D.on('rooms/' + id + '/players', function (v) { players = v || {}; checkArrivals(); rerender(); });
    rerender();
  }
  MP.leaveGroup = function () { joinRoom(me.uid); UI.toast('👋 You left the group.'); };

  /* everyone else in your group who is still connected */
  function others() {
    return Object.keys(players).filter(function (u) { return u !== me.uid && Net.fresh(players[u]); })
      .map(function (u) { return { uid: u, rec: players[u] }; });
  }
  MP.groupSize = function () { return MP.on ? others().length + 1 : 0; };

  function checkArrivals() {
    var now = {};
    others().forEach(function (o) {
      now[o.uid] = true;
      if (!known[o.uid] && !firstRoomLoad) UI.toast('👋 ' + o.rec.name + ' joined your group!', 3500);
      if (!known[o.uid] && G().remember) G().remember('first-group', '👥', 'You played together with ' + o.rec.name + ' for the first time.');
      known[o.uid] = o.rec.name;
    });
    // someone has only "left" once they've been missing twice in a row (not just a slow connection)
    Object.keys(known).forEach(function (u) {
      if (now[u]) { delete missing[u]; return; }
      missing[u] = (missing[u] || 0) + 1;
      if (missing[u] >= 2) { UI.toast('👋 ' + known[u] + ' left the group.', 3000); delete known[u]; delete missing[u]; }
    });
    firstRoomLoad = false;
  }

  /* Send where you are and what you're doing (a few times a second when it changes) */
  function sendState(force) {
    if (!MP.on) return;
    var g = G(), mine = g.me && g.me();
    if (!mine || !mine.player) return;
    var riding = g.mode === 'ride', src = riding ? mine.ride : mine.player;
    var r2 = function (v) { return Math.round(v * 100) / 100; };
    var rec = {
      name: me.name, char: S.data.character || 'girl', skin: S.data.skin, pet: S.data.pet || 'cat',
      loc: g.loc, mode: riding ? 'ride' : g.mode === 'walk' ? 'walk' : 'away',
      x: r2(src.position.x), y: r2(src.position.y), z: r2(src.position.z),
      ry: r2(riding ? src.rotation.y : mine.player.rotation.y), exam: exam
    };
    var key = JSON.stringify(rec), now = Date.now();
    if (!force && key === lastSent && now - lastBeat < Net.beat) return;
    lastSent = key; lastBeat = now; rec.t = now;
    D.set('rooms/' + room + '/players/' + me.uid, rec);
  }

  /* ================= EVERY FRAME ================= */
  MP.update = function (dt) {
    if (!MP.on) return;
    sendT -= dt; if (sendT <= 0) { sendT = 0.25; sendState(false); }
    updateAvatars(dt);
    uiT -= dt;
    if (uiT <= 0) {
      uiT = 0.5;
      examOverlay();
      var n = others().length, h = $('hud-mp');
      if (h) h.textContent = n ? '👥 ' + (n + 1) : '';
    }
    if (G().canPopup && G().canPopup()) { if (!processInvites()) examPrompt(); }
  };

  /* ================= OTHER PLAYERS ON SCREEN ================= */
  function makeAvatar(r, kind) {
    var person = M.person(r.char || 'girl', { skin: r.skin }), pet = M.pet(r.pet || 'cat');
    var label = M.label('👤 ' + r.name, { h: 0.42 }); label.position.set(0, 2.25, 0); person.add(label);
    W.scene.add(person, pet);
    person.position.set(r.x, r.y, r.z); pet.position.set(r.x - 1, r.y, r.z - 1);
    return { person: person, pet: pet, dol: null, kind: kind };
  }
  function dropAvatar(uid) {
    var a = avatars[uid]; if (!a) return;
    [a.person, a.pet, a.dol].forEach(function (o) { if (o && o.parent) o.parent.remove(o); });
    delete avatars[uid];
  }
  function lerpAng(a, b, k) {
    var d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * k;
  }
  function glide(obj, r, k) {
    var p = obj.position, far = Math.hypot(r.x - p.x, r.z - p.z) > 15;
    if (far) p.set(r.x, r.y, r.z);
    else { p.x += (r.x - p.x) * k; p.y += (r.y - p.y) * k; p.z += (r.z - p.z) * k; }
  }

  function updateAvatars(dt) {
    var g = G(), seen = {}, t = performance.now() / 1000, k = 1 - Math.exp(-dt * 8);
    others().forEach(function (o) {
      var r = o.rec, a = avatars[o.uid], kind = r.char + '|' + r.skin + '|' + r.pet;
      seen[o.uid] = true;
      if (a && a.kind !== kind) { dropAvatar(o.uid); a = null; }
      var visible = r.mode === 'ride' || (r.mode === 'walk' && r.loc === g.loc);
      if (!visible) {
        if (a) { a.person.visible = false; a.pet.visible = false; if (a.dol) a.dol.visible = false; }
        return;
      }
      if (!a) a = avatars[o.uid] = makeAvatar(r, kind);
      a.person.visible = true; a.pet.visible = true;
      if (r.mode === 'ride') {
        // riding their dolphin out at sea
        if (!a.dol) { a.dol = M.rideDolphin(); a.dol.position.set(r.x, r.y, r.z); W.scene.add(a.dol); }
        a.dol.visible = true;
        if (a.person.parent !== a.dol) {
          a.dol.add(a.person); a.person.position.set(0, 0.5, -0.2); a.person.rotation.set(0, 0, 0);
          a.dol.add(a.pet); a.pet.position.set(0, a.pet.userData.fly ? 1.9 : 0.5, -0.95); a.pet.rotation.set(0, 0, 0);
        }
        glide(a.dol, r, k);
        a.dol.rotation.y = lerpAng(a.dol.rotation.y, r.ry, k);
        a.dol.userData.body.rotation.y = Math.sin(t * 6) * 0.05;
        M.animatePerson(a.person, t, false); M.animatePet(a.pet, t, false);
      } else {
        // walking on the same island as you
        if (a.dol) a.dol.visible = false;
        if (a.person.parent !== W.scene) {
          W.scene.add(a.person, a.pet);
          a.person.position.set(r.x, r.y, r.z); a.pet.position.set(r.x - 1, r.y, r.z - 1);
        }
        var moving = Math.hypot(r.x - a.person.position.x, r.z - a.person.position.z) > 0.08;
        glide(a.person, r, k);
        a.person.rotation.y = lerpAng(a.person.rotation.y, r.ry, k);
        M.animatePerson(a.person, t, moving);
        // their pet follows them
        var ry = a.person.rotation.y, fly = a.pet.userData.fly, ox = fly ? -0.7 : -0.9, oz = fly ? -0.5 : -1.1;
        var tx = a.person.position.x + ox * Math.cos(ry) + oz * Math.sin(ry), tz = a.person.position.z - ox * Math.sin(ry) + oz * Math.cos(ry);
        var dx = tx - a.pet.position.x, dz = tz - a.pet.position.z, dd = Math.hypot(dx, dz), pm = dd > 0.25;
        if (dd > 12) { a.pet.position.x = tx; a.pet.position.z = tz; }
        else if (pm) {
          var st = Math.min(dd * 4, 8) * dt;
          a.pet.position.x += dx / dd * st; a.pet.position.z += dz / dd * st;
          a.pet.rotation.y = lerpAng(a.pet.rotation.y, Math.atan2(dx, dz), k);
        }
        a.pet.position.y = fly ? a.person.position.y + 1.9 + Math.sin(t * 2.2) * 0.15 : a.person.position.y;
        M.animatePet(a.pet, t, pm);
      }
    });
    Object.keys(avatars).forEach(function (u) { if (!seen[u]) dropAvatar(u); });
  }

  /* ================= INVITES ================= */
  function gotInvites(v) {
    v = v || {};
    Object.keys(v).forEach(function (from) {
      var inv = v[from], id = from + ':' + inv.t;
      if (handledInv[id] || Date.now() - inv.t > 120000 || inv.room === room) return;
      handledInv[id] = true;
      invites.push({ from: from, inv: inv });
    });
  }
  function processInvites() {
    if (!invites.length) return false;
    var it = invites.shift();
    G().run(async function () {
      var n = await UI.choose('narrator', '🌐 ' + it.inv.name + ' invited you to play together!', ['✅ Join ' + it.inv.name + '\'s group', '❌ No thanks']);
      D.remove('invites/' + me.uid + '/' + it.from);
      if (n === 0) await acceptInvite(it);
    });
    return true;
  }
  async function acceptInvite(it) {
    var list = (await D.get('rooms/' + it.inv.room + '/players')) || {};
    var count = Object.keys(list).filter(function (u) { return u !== me.uid && Net.fresh(list[u]); }).length;
    if (count >= MAX_GROUP) { await UI.say('narrator', 'Sorry, ' + it.inv.name + '\'s group is full (' + MAX_GROUP + ' players).'); return; }
    joinRoom(it.inv.room);
    UI.toast('🎉 You joined ' + it.inv.name + '\'s group!', 3500);
    var host = list[it.from];
    if (host && Net.fresh(host) && host.loc && host.loc !== G().loc) {
      var place = C.islandName(host.loc);
      if (G().islandAllowed(host.loc)) {
        var c = await UI.choose('narrator', it.inv.name + ' is on ' + place + '. Do you want to go there now?', ['🏝️ Yes, take me there', '🙂 Stay here']);
        if (c === 0) await G().goTo(host.loc);
      } else {
        await UI.say('narrator', it.inv.name + ' is on ' + place + '. You need a ticket for it first, so meet up on an island you can both visit!');
      }
    }
  }
  MP.invite = function (fuid, fname) {
    if (others().length + 1 >= MAX_GROUP) { UI.toast('Your group is full (' + MAX_GROUP + ' players).'); return; }
    D.set('invites/' + fuid + '/' + me.uid, { room: room, name: me.name, t: Date.now() });
    UI.toast('📨 Invite sent to ' + fname + '!');
  };

  /* ================= FRIENDS ================= */
  function setFriends(v) {
    friends = v || {};
    Object.keys(subs).forEach(function (f) {
      if (friends[f]) return;
      subs[f].forEach(function (off) { off(); });
      delete subs[f]; delete statuses[f]; delete mutual[f];
    });
    Object.keys(friends).forEach(function (f) {
      if (subs[f]) return;
      subs[f] = [
        D.on('status/' + f, function (s) { statuses[f] = s; rerender(); }),
        D.on('friends/' + f + '/' + me.uid, function (x) { mutual[f] = !!x; rerender(); })
      ];
    });
    rerender();
  }
  function friendOnline(f) { var s = statuses[f]; return !!(s && s.online && Net.fresh(s)); }

  MP.addFriend = function (name) {
    name = String(name || '').trim();
    if (!name) return Promise.resolve({ ok: false, msg: 'Type your friend\'s username first.' });
    if (Net.key(name) === Net.key(me.name)) return Promise.resolve({ ok: false, msg: 'That\'s you! 😊' });
    if (Object.keys(friends).length >= MAX_FRIENDS) return Promise.resolve({ ok: false, msg: 'Your friends list is full (' + MAX_FRIENDS + ' friends).' });
    return Net.lookup(name).then(function (found) {
      if (!found) return { ok: false, msg: 'Nobody has the username "' + name + '". Check the spelling!' };
      if (friends[found.uid]) return { ok: false, msg: found.name + ' is already your friend.' };
      var t = Date.now();
      return Promise.all([
        D.set('friends/' + me.uid + '/' + found.uid, { name: found.name, t: t }),
        D.set('requests/' + found.uid + '/' + me.uid, { name: me.name, t: t }),
        D.remove('requests/' + me.uid + '/' + found.uid)
      ]).then(function () {
        if (G().remember) G().remember('first-friend', '🤝', 'You added your first friend, ' + found.name + '.');
        return { ok: true, msg: '✅ ' + found.name + ' was added! When they add you back, you can see each other online.' }; });
    }).catch(function () { return { ok: false, msg: 'Could not reach the multiplayer server. Try again in a moment.' }; });
  };
  MP.removeFriend = function (f) { D.remove('friends/' + me.uid + '/' + f); };

  /* ================= EXAMS TOGETHER ================= */
  MP.examEvent = function (type, island, i, total) {
    if (!MP.on) return;
    if (type === 'start') exam = { id: me.uid + ':' + Date.now(), island: island, q: 0, total: total, done: false, t0: Date.now() };
    else if (!exam) return;
    else if (type === 'progress') { exam.q = i; exam.total = total; }
    else if (type === 'done') {
      exam.done = true; exam.q = total; exam.doneT = Date.now();
      var id = exam.id;
      setTimeout(function () { if (exam && exam.id === id) { exam = null; sendState(true); } }, 60000);
    }
    sendState(true);
  };

  function examPrompt() {
    var g = G();
    if (exam || !C.ISLANDS[g.loc]) return;
    var o = others().find(function (x) {
      var e = x.rec.exam;
      return e && !e.done && e.island === g.loc && !askedExams[e.id] && Date.now() - e.t0 < 90000;
    });
    if (!o) return;
    askedExams[o.rec.exam.id] = true;
    g.run(async function () {
      var island = C.ISLANDS[g.loc];
      var n = await UI.choose('afra', o.rec.name + ' is starting the ' + island.title + ' exam. Do you want to take it together? You will each get your own questions.', ['📝 Yes, together!', '👋 Not now']);
      if (n === 0) await g.examNow(g.loc);
    });
  }

  /* Live progress of friends taking the same exam (never their answers or scores) */
  function examOverlay() {
    var box = $('mp-exam'); if (!box) return;
    var g = G(), rows = [];
    others().forEach(function (o) {
      var e = o.rec.exam;
      if (!e || e.island !== g.loc) return;
      if (e.done) {
        if (!doneSeen[e.id]) { doneSeen[e.id] = true; UI.toast('🎉 ' + o.rec.name + ' finished the exam!', 3500); }
        if (Date.now() - (e.doneT || 0) > 30000) return;
        rows.push(el('div', { class: 'mpx-row done' }, '✅ ' + o.rec.name + ' finished!'));
      } else {
        var pct = Math.round(Math.min(1, e.q / Math.max(1, e.total)) * 100);
        rows.push(el('div', { class: 'mpx-row' }, el('span', null, '📝 ' + o.rec.name),
          el('span', { class: 'mpx-bar' }, el('span', { style: 'width:' + pct + '%' })), el('span', null, Math.min(e.q + 1, e.total) + '/' + e.total)));
      }
    });
    box.innerHTML = '';
    if (!rows.length) { box.classList.add('hidden'); return; }
    box.append(el('div', { class: 'mpx-title' }, '👥 Exam together'));
    rows.forEach(function (r) { box.append(r); });
    box.classList.remove('hidden');
  }

  /* ================= USERNAME ================= */
  function usernameForm(onDone, allowSkip) {
    var input = el('input', { class: 'name-input', maxlength: '16', placeholder: 'e.g. Ali_123', autocomplete: 'off', spellcheck: 'false' });
    var note = el('div', { class: 'name-note' }, '3–16 letters or numbers. Don\'t use your real full name.');
    var go = el('button', { class: 'btn' }, '✔ Choose this name');
    var skip = el('button', { class: 'btn secondary hidden' }, 'Skip for now');
    function attempt() {
      var name = input.value.trim(), bad = Net.checkName(name);
      if (bad) { note.textContent = '🌱 ' + bad; note.className = 'name-note bad'; return; }
      go.disabled = true; note.textContent = '🔎 Checking…'; note.className = 'name-note';
      Net.claimUsername(name).then(function (r) {
        go.disabled = false;
        if (r.ok) { note.textContent = '✅ "' + name + '" is yours!'; note.className = 'name-note good'; onDone(name); return; }
        note.textContent = '🌱 ' + r.reason; note.className = 'name-note bad';
        if (r.offline && allowSkip) skip.classList.remove('hidden');
      });
    }
    go.addEventListener('click', attempt);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); attempt(); } });
    skip.addEventListener('click', function () { onDone(null); });
    setTimeout(function () { input.focus(); }, 50);
    return el('div', { class: 'name-form' }, input, note, el('div', { class: 'nav' }, go, skip));
  }

  /* The username screen at the start of the game. Resolves the name, or null if skipped. */
  MP.usernameScreen = function () {
    return new Promise(function (res) {
      UI.openPanel(
        el('div', { class: 'logo' }, '🪪'),
        el('h2', null, 'Choose a username'),
        el('p', { class: 'sub' }, 'Your friends will use it to find you. Every username is unique, so if someone already has yours, you\'ll choose another.'),
        usernameForm(function (name) { setTimeout(function () { UI.closePanel(); res(name); }, name ? 700 : 0); }, true)
      );
    });
  };

  /* ================= THE MULTIPLAYER TAB (in Settings) ================= */
  MP.closeTab = function () { tab = null; };
  function rerender() { if (tab && tab.box.isConnected) tab.render(); }

  MP.buildTab = function () {
    var box = el('div', { class: 'mp' });
    if (!S.data.username) {
      box.append(el('p', { class: 'sub' }, '🪪 Choose a username to play with friends.'),
        usernameForm(function (name) {
          if (!name) return;
          S.data.username = name; S.save();
          MP.start().then(function () { var fresh = MP.buildTab(); box.replaceWith(fresh); });
        }, false));
      return box;
    }
    var conn = el('div', { class: 'mp-conn' }), group = el('div'), reqs = el('div'), list = el('div');
    var input = el('input', { class: 'name-input small', maxlength: '16', placeholder: 'Friend\'s username', autocomplete: 'off', spellcheck: 'false' });
    var note = el('div', { class: 'name-note' });
    var confirmRow = el('div', { class: 'mp-confirm hidden' });
    var add = el('button', { class: 'btn' }, '➕ Add'), pendingRm = null;
    function ask() {
      var name = input.value.trim();
      if (!name) { note.textContent = 'Type your friend\'s username first.'; return; }
      confirmRow.innerHTML = '';
      confirmRow.append(el('span', null, 'Add "' + name + '" as a friend? Are you sure?'),
        el('button', { class: 'btn', onclick: function () {
          confirmRow.classList.add('hidden'); note.textContent = '🔎 Looking for ' + name + '…';
          MP.addFriend(name).then(function (r) { note.textContent = r.msg; note.className = 'name-note ' + (r.ok ? 'good' : 'bad'); if (r.ok) input.value = ''; });
        } }, '✅ Yes'),
        el('button', { class: 'btn secondary', onclick: function () { confirmRow.classList.add('hidden'); } }, 'No'));
      confirmRow.classList.remove('hidden');
    }
    add.addEventListener('click', ask);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ask(); } });

    box.append(
      el('div', { class: 'mp-me' }, '🪪 Your username: ', el('b', null, S.data.username)), conn,
      group,
      el('h4', null, '➕ Add a friend'), el('div', { class: 'mp-add' }, input, add), confirmRow, note,
      reqs, list);

    function render() {
      conn.innerHTML = '';
      if (!MP.on) conn.append('⚠️ Not connected. ', el('button', { class: 'btn secondary', onclick: function () { MP.start().then(render); } }, 'Try again'));
      else if (Net.mode === 'local') conn.append('🧪 Test mode: multiplayer works between tabs in this browser only (open a second tab with ?profile=2). See the README to go online.');
      else conn.append(MP.connected ? '🟢 Connected' : '⚠️ Reconnecting…');
      if (!MP.on) return;

      // your group
      group.innerHTML = '';
      var os = others();
      group.append(el('h4', null, '👥 Your group (' + (os.length + 1) + '/' + MAX_GROUP + ')'));
      var gl = el('div', { class: 'mp-list' });
      gl.append(el('div', { class: 'mp-row' }, el('span', { class: 'dot on' }), el('b', null, me.name + ' (you)'), el('small', null, C.islandName(G().loc))));
      os.forEach(function (o) {
        gl.append(el('div', { class: 'mp-row' }, el('span', { class: 'dot on' }), el('b', null, o.rec.name),
          el('small', null, o.rec.mode === 'ride' ? '🐬 at sea' : C.islandName(o.rec.loc))));
      });
      group.append(gl);
      if (room !== me.uid || os.length) group.append(el('div', { class: 'nav' }, el('button', { class: 'btn secondary', onclick: function () { MP.leaveGroup(); render(); } }, '🚪 Leave group')));

      // friend requests from people you haven't added yet
      reqs.innerHTML = '';
      var rq = Object.keys(requests).filter(function (u) { return !friends[u]; });
      if (rq.length) {
        reqs.append(el('h4', null, '📨 Friend requests'));
        rq.forEach(function (u) {
          var r = requests[u];
          reqs.append(el('div', { class: 'mp-row' }, el('b', null, r.name), el('span', { class: 'grow' }),
            el('button', { class: 'btn', onclick: function () {
              MP.addFriend(r.name).then(function (res) { note.textContent = res.msg; note.className = 'name-note ' + (res.ok ? 'good' : 'bad'); });
            } }, '➕ Add back'),
            el('button', { class: 'btn secondary', onclick: function () { D.remove('requests/' + me.uid + '/' + u); } }, 'Ignore')));
        });
      }

      // friends list: online first
      list.innerHTML = '';
      var fs = Object.keys(friends);
      list.append(el('h4', null, '🤝 Friends (' + fs.length + '/' + MAX_FRIENDS + ')'));
      if (!fs.length) list.append(el('p', { class: 'sub' }, 'No friends yet. Add one above!'));
      fs.sort(function (a, b) { return (friendOnline(b) && mutual[b] ? 1 : 0) - (friendOnline(a) && mutual[a] ? 1 : 0) || friends[a].name.localeCompare(friends[b].name); });
      fs.forEach(function (f) {
        var on = mutual[f] && friendOnline(f), s = statuses[f], inGroup = !!(players[f] && Net.fresh(players[f]));
        var sub = !mutual[f] ? '⏳ Waiting for them to add you back' : on ? 'Online' + (s.loc ? ' · ' + C.islandName(s.loc) : '') : 'Offline';
        var row = el('div', { class: 'mp-row' }, el('span', { class: 'dot' + (on ? ' on' : '') }), el('b', null, friends[f].name), el('small', null, sub), el('span', { class: 'grow' }));
        if (inGroup) row.append(el('small', null, '👥 In your group'));
        else if (on) row.append(el('button', { class: 'btn', onclick: function () { MP.invite(f, friends[f].name); } }, '📨 Invite'));
        if (pendingRm === f) {
          row.append(el('span', { class: 'mp-confirm' }, 'Remove? ',
            el('button', { class: 'btn', onclick: function () { pendingRm = null; MP.removeFriend(f); } }, 'Yes'),
            el('button', { class: 'btn secondary', onclick: function () { pendingRm = null; render(); } }, 'No')));
        } else {
          row.append(el('button', { class: 'btn secondary', title: 'Remove friend', onclick: function () { pendingRm = f; render(); } }, '✖'));
        }
        list.append(row);
      });
    }
    tab = { box: box, render: render };
    if (!MP.on) MP.start().then(render);
    render();
    return box;
  };
})();
