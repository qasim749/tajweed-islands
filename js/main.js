/* Tajweed Islands – the game: start screens, walking, talking, ferry rides, saving */
(function () {
  var W = TI.World, M = TI.Models, UI = TI.UI, S = TI.Save, A = TI.Audio, I = TI.Input, C = TI.Content;
  var G = TI.Game = { mode: 'menu', t: 0, started: false, loc: 'harbor', cut: null, stepT: 0, petHop: 0, cowHop: 0 };
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var $ = function (id) { return document.getElementById(id); };

  var player = null, pet = null, captain, afra, cow, ferry, rod, rideDol;
  var actionLock = false, last = 0, hudT = 0;

  /* ================= START ================= */
  G.start = async function () {
    S.load();
    var lang = null;
    try { lang = localStorage.getItem('tajweedIslands.lang'); } catch (e) { /* ignore */ }
    TI.setLang(lang || 'en');

    W.init($('game'));
    I.init($('game'));
    UI.init();
    hookButtons();
    hookAutosave();
    buildActors();
    placeAt('harbor');
    $('loading').remove();
    requestAnimationFrame(loop);

    var code = await UI.languageSelect();
    TI.setLang(code);
    A.init();
    var choice = await UI.titleScreen(S.exists());
    if (choice === 'continue') {
      S.load();
      if (!S.data.username) S.data.username = await TI.MP.usernameScreen();
    } else {
      var keepId = S.data && S.data.netId;   // keep your multiplayer id, so you can reuse your username
      S.reset();
      S.data.netId = keepId || null;
      S.data.username = await TI.MP.usernameScreen();
      var c = await UI.characterSelect();
      S.data.character = c.character;
      S.data.skin = c.skin;
      S.data.pet = await UI.petSelect();
      S.data.difficulty = await UI.difficultySelect();
    }
    S.data.lang = code;
    beginGame();
  };

  /* ================= JOURNEY MEMORIES =================
     Big moments are saved once each (by key), so the flashbacks on Final Shoutout can replay your own story.
     They also appear in your notebook under "My Journey". */
  function remember(key, icon, text) {
    var d = S.data;
    if (!d || !G.started) return;
    if (!d.memories) d.memories = [];
    if (d.memories.some(function (m) { return m.key === key; })) return;
    d.memories.push({ key: key, icon: icon, text: text, loc: G.loc, day: Math.floor(d.gameMinutes / 1440) + 1, t: Date.now() });
    S.save();
  }
  G.remember = remember;

  /* Arriving somewhere for the first time */
  function firstVisit(id) {
    if (S.data.visited.indexOf(id) >= 0) return;
    S.data.visited.push(id);
    if (id !== 'harbor') remember('visit-' + id, '🏝️', 'You set foot on ' + C.islandName(id) + ' for the first time.');
  }

  /* Older saves: Final Recitation Island was removed, and finishing the Waqf House now ends the Tajweed series */
  function migrateSave() {
    var d = S.data;
    d.tickets = d.tickets.filter(function (id) { return id !== 'final'; });
    if (d.completed.indexOf('waqf') >= 0 && !d.tajweedDone) { d.tajweedDone = true; d.partyPending = !d.series; }
    // saves from before memories existed: rebuild the big moments we know about (without a day)
    if (!d.memories) d.memories = [];
    if (!d.memories.length && d.introDone) {
      var add = function (key, icon, text, loc) { d.memories.push({ key: key, icon: icon, text: text, loc: loc, day: null, t: 0 }); };
      add('start', '⛴️', 'You met Captain Baqara, his cow and Ms. Afra at the Harbor.', 'harbor');
      if (d.passedTest) add('harbor-test', '📝', 'You passed the Harbor Test and skipped straight to Makharij Isle.', 'harbor');
      d.completed.forEach(function (id) { add('pass-' + id, '🎟️', 'You passed the ' + C.islandName(id) + ' exam.', id); });
      if (d.captainHome) add('captain-home', '🏠', 'Captain Baqara came home to his Coastal Waqf House and went fishing.', 'waqf');
      if (d.hasDolphin) add('dolphin', '🐬', 'Mr. Baqara gave you your very own dolphin, ' + (d.dolphinName || 'Lulu') + '.', 'waqf');
      if (d.tajweedDone) add('tajweed-done', '🎓', 'You finished the whole Tajweed series!', 'waqf');
      if (d.series) add('series-' + d.series, '🎆', 'Everyone celebrated on Starter Island, and you chose the Islamic Series.', 'starter');
    }
  }

  function beginGame() {
    migrateSave();
    G.started = true;
    A.setEnabled(S.data.settings.sound);
    makePlayer();
    placeAt(S.data.location || 'harbor');
    snapCamera();
    showHud(true);
    G.mode = 'walk';
    S.save();
    updateHud();
    if (!S.data.introDone) setTimeout(function () { runAction(intro); }, 700);
    else if (S.data.partyPending && G.loc === 'starter') setTimeout(function () { runAction(celebrate); }, 700);
    TI.MP.start();
  }

  /* What multiplayer needs to know about (and do in) the game */
  G.me = function () { return { player: player, pet: pet, ride: rideDol }; };
  G.canPopup = function () { return G.started && G.mode === 'walk' && !UI.busy() && !actionLock; };
  G.run = function (fn) { runAction(fn); };
  G.examNow = function (id) { return islandChallenge(id); };
  G.islandAllowed = function (id) { return islandAllowed(id); };
  G.goTo = async function (id) {
    await UI.fade(true);
    G.ride = null; G.mode = 'walk';
    placeAt(id);
    firstVisit(id);
    S.save(); snapCamera();
    await UI.fade(false);
  };

  function buildActors() {
    captain = M.person('captain');
    afra = M.person('afra');
    ferry = M.ferry();
    cow = M.cow(0.8);
    ferry.add(cow);
    cow.position.set(0.55, 1.0, 1.9);
    cow.rotation.y = -1.2;
    rod = M.fishingRod(); rod.position.set(0.3, 0.85, 0.1); rod.visible = false; captain.add(rod);
    rideDol = M.rideDolphin(); rideDol.visible = false;
    W.scene.add(captain, afra, ferry, rideDol);
  }

  function dolphinName() { return (S.data && S.data.dolphinName) || 'Lulu'; }

  /* The captain fishing on the beach of his house (or not) */
  function captainFishing(on) {
    rod.visible = on;
    if (!on) return;
    var h = W.islands.waqf;
    captain.position.copy(h.spots.fish);
    captain.rotation.set(0, h.spots.fishFacing, 0);
  }

  /* Your dolphin waits in the water beside the pier */
  function parkDolphin(d) {
    rideDol.position.copy(d.dolphinPos);
    rideDol.rotation.set(0, d.heading, 0);
  }

  /* Walk the captain along a few points; resolves when he gets there */
  function walkCaptain(points) {
    return new Promise(function (res) { G.capWalk = { pts: points, i: 0, res: res }; });
  }
  function stepCaptain(dt) {
    var cw = G.capWalk, tgt = cw.pts[cw.i], p = captain.position, dx = tgt.x - p.x, dz = tgt.z - p.z, dd = Math.hypot(dx, dz);
    if (dd < 0.15) {
      cw.i++;
      if (cw.i >= cw.pts.length) { G.capWalk = null; cw.res(); }
      M.animatePerson(captain, G.t, false);
      return;
    }
    var st = Math.min(dd, 2.6 * dt);
    p.x += dx / dd * st; p.z += dz / dd * st;
    p.y = groundY(p.x, p.z);
    captain.rotation.y = Math.atan2(dx, dz);
    M.animatePerson(captain, G.t, true);
  }

  function makePlayer() {
    if (player) W.scene.remove(player);
    if (pet) W.scene.remove(pet);
    player = M.person(S.data.character || 'girl', { skin: S.data.skin });
    pet = M.pet(S.data.pet || 'cat');
    W.scene.add(player, pet);
  }

  function showHud(on) {
    $('hud').classList.toggle('hidden', !on);
    $('joystick').classList.toggle('hidden', !(on && I.isTouch));
  }

  /* ================= PLACING THINGS ON AN ISLAND ================= */
  function placeAt(loc) {
    if (!W.islands[loc] || !W.islands[loc].built) loc = 'harbor';
    var isl = W.islands[loc], d = isl.dock;
    G.loc = loc;
    if (G.started) S.data.location = loc;
    [afra, player, pet].forEach(function (o) { if (o) W.scene.add(o); });
    G.capWalk = null;

    // once he has given you the dolphin, the captain stays home and the ferry stays tied up at his house
    var retired = !!(S.data && S.data.hasDolphin), home = W.islands.waqf;
    var fd = retired && home ? home.dock : d;
    ferry.position.set(fd.ferryPos.x, 0, fd.ferryPos.z);
    ferry.rotation.set(0, fd.heading, 0);
    if (loc === 'waqf' && S.data && S.data.captainHome) { W.scene.add(captain); captainFishing(true); }
    else if (retired) { W.scene.remove(captain); captainFishing(false); }
    else {
      W.scene.add(captain); captainFishing(false);
      captain.position.copy(d.captainPos);
      captain.rotation.set(0, d.heading + Math.PI, 0);
    }
    rideDol.visible = retired;
    if (retired) parkDolphin(d);
    // the party lights stay up on Starter Island once you've finished Tajweed; the guests go home when you leave
    var st = W.islands.starter;
    if (st && st.partyDeco) st.partyDeco.visible = !!(S.data && S.data.tajweedDone);
    if (loc !== 'starter') endParty();
    afra.position.copy(isl.spots.afra);
    if (player) {
      player.position.copy(isl.spots.spawn);
      player.position.y = groundY(player.position.x, player.position.z);
      var faceDock = !!isl.spots.spawnFacesDock;
      player.rotation.set(0, faceDock ? d.heading : d.heading + Math.PI, 0);
      I.yaw = faceDock ? d.heading + Math.PI : d.heading;
      I.pitch = 0.42;
      afra.rotation.y = Math.atan2(player.position.x - afra.position.x, player.position.z - afra.position.z);
      pet.position.copy(player.position).add(V(-1, 0, -1));
    }
  }

  function walkable(x, z) {
    var isl = W.islands[G.loc], dx = x - isl.x, dz = z - isl.z;
    if (dx * dx + dz * dz < (isl.r - 1.2) * (isl.r - 1.2)) return true;
    var d = isl.dock, along = dx * d.dir.x + dz * d.dir.z, side = dx * d.perp.x + dz * d.perp.z;
    return along > d.alongMin && along < d.alongMax - 0.4 && Math.abs(side) < 1.0;
  }

  function groundY(x, z) {
    var isl = W.islands[G.loc], dx = x - isl.x, dz = z - isl.z, d = isl.dock;
    var along = dx * d.dir.x + dz * d.dir.z, side = dx * d.perp.x + dz * d.perp.z;
    if (along > d.alongMin && along < d.alongMax && Math.abs(side) < 1.2) return 1.25;
    return W.terrainY(isl, x, z);
  }

  function pushOut(p) {
    W.islands[G.loc].obstacles.forEach(function (o) {
      var dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + 0.35;
      if (d < min && d > 0.0001) { p.x = o.x + dx / d * min; p.z = o.z + dz / d * min; }
    });
  }

  function lerpAngle(a, b, k) {
    var d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return a + d * k;
  }

  function face(npc, target) {
    npc.rotation.y = Math.atan2(target.position.x - npc.position.x, target.position.z - npc.position.z);
  }

  /* ================= MAIN LOOP ================= */
  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    G.t += dt;

    if (G.started) advanceClock(dt);
    var minutes = S.data ? S.data.gameMinutes : 420;

    var focus = G.mode === 'cutscene' ? ferry.position : G.mode === 'ride' ? rideDol.position
      : player && G.mode === 'walk' ? player.position : W.islands.harbor.group.position;
    var gullCenter = G.mode === 'cutscene' ? ferry.position : G.mode === 'ride' ? rideDol.position : W.islands[G.loc].group.position;
    var env = W.update(dt, G.t, minutes, focus, gullCenter);
    env.land = G.mode !== 'cutscene' && G.mode !== 'ride';
    A.update(dt, env);

    if (G.mode === 'walk') updateWalk(dt);
    else if (G.mode === 'cutscene') updateCutscene(dt);
    else if (G.mode === 'ride') updateRide(dt);
    else menuCamera();

    // idle animations
    if (G.capWalk) stepCaptain(dt);
    else M.animatePerson(captain, G.t, false);
    if (rod.visible) updateFishing(dt);
    if (rideDol.visible && G.mode !== 'ride') {
      rideDol.position.y = Math.sin(G.t * 1.6) * 0.1 - 0.15;
      rideDol.rotation.z = Math.sin(G.t * 1.1) * 0.05;
      rideDol.userData.body.rotation.y = Math.sin(G.t * 2) * 0.04;
    }
    M.animatePerson(afra, G.t + 1, false);
    M.animateFerry(ferry, G.t, G.mode === 'cutscene');
    if (G.mode !== 'cutscene') {
      ferry.position.y = Math.sin(G.t * 1.2) * 0.08;
      ferry.rotation.z = Math.sin(G.t * 0.9) * 0.015;
    }
    var cu = cow.userData;
    cu.tail.rotation.z = Math.sin(G.t * 2.5) * 0.4;
    cu.head.rotation.y = Math.sin(G.t * 0.5) * 0.3;
    if (G.cowHop > 0) { G.cowHop -= dt; cow.position.y = 1.0 + Math.sin((0.5 - G.cowHop) / 0.5 * Math.PI) * 0.25; }
    else cow.position.y = 1.0;
    if (pet) updatePet(dt);
    if (G.hearts.length) updateHearts(dt);
    if (guests.length) updateGuests(dt);
    if (G.started) TI.MP.update(dt);

    hudT -= dt;
    if (hudT <= 0 && G.started) { updateHud(); hudT = 0.5; }

    W.render();
  }

  function advanceClock(dt) {
    if (G.mode === 'menu') return;
    var before = S.data.gameMinutes % 1440;
    S.data.gameMinutes += dt;           // 1 real second = 1 game minute
    var after = S.data.gameMinutes % 1440;
    C.PRAYERS.forEach(function (p) {
      var crossed = after >= before ? (before < p.m && after >= p.m) : (p.m > before || p.m <= after);
      if (crossed) onPrayer(p);
    });
  }

  function onPrayer(p) {
    remember('first-azan', '🕌', 'You heard the azan for ' + p.name + ' ring out across the islands.');
    UI.toast('🕌 It is time for ' + p.name + '. The azan is being called.', 6000);
    A.azan();
  }

  function menuCamera() {
    var h = W.islands.harbor.group.position, a = G.t * 0.05;
    W.camera.position.set(h.x + Math.sin(a) * 38, 16, h.z + Math.cos(a) * 38);
    W.camera.lookAt(h.x, 2, h.z);
  }

  /* ================= WALKING ================= */
  function updateWalk(dt) {
    var busy = UI.busy() || actionLock;
    var moving = false;
    if (!busy) {
      var m = I.getMove(), yaw = I.yaw;
      var fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      var vx = fx * m.y + rx * m.x, vz = fz * m.y + rz * m.x, l = Math.hypot(vx, vz);
      if (l > 0.05) {
        if (l > 1) { vx /= l; vz /= l; }
        var sp = I.run() ? 6.8 : 4.2;
        var p = player.position, nx = p.x + vx * sp * dt, nz = p.z + vz * sp * dt;
        if (walkable(nx, nz)) { p.x = nx; p.z = nz; }
        else if (walkable(nx, p.z)) p.x = nx;
        else if (walkable(p.x, nz)) p.z = nz;
        pushOut(p);
        player.rotation.y = lerpAngle(player.rotation.y, Math.atan2(vx, vz), 1 - Math.exp(-dt * 12));
        moving = true;
        G.stepT -= dt;
        if (G.stepT <= 0) { A.step(); G.stepT = sp > 5 ? 0.28 : 0.38; }
      }
    }
    player.position.y = groundY(player.position.x, player.position.z);
    M.animatePerson(player, G.t, moving);

    if (!busy) {
      var near = nearestInteractable();
      UI.prompt(near ? near.label : null, I.isTouch);
      var pressed = I.consumeAction();
      if (near && pressed && performance.now() - UI.lastClose > 300) runAction(near.fn);
    } else {
      I.consumeAction();
    }
    followCamera(dt);
  }

  function followCamera(dt) {
    var tgt = player.position.clone().add(V(0, 1.3, 0)), p = I.pitch, y = I.yaw, d = I.dist;
    var desired = tgt.clone().add(V(Math.sin(y) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(y) * Math.cos(p) * d));
    if (desired.y < 1.4) desired.y = 1.4;
    W.camera.position.lerp(desired, 1 - Math.exp(-dt * 10));
    W.camera.lookAt(tgt);
  }

  function snapCamera() {
    if (!player) return;
    followCamera(10);
  }

  function updatePet(dt) {
    var ud = pet.userData;
    if (pet.parent !== W.scene) { M.animatePet(pet, G.t, false); return; }
    var ry = player.rotation.y;
    var ox = ud.fly ? -0.7 : -0.9, oz = ud.fly ? -0.5 : -1.1;
    var tx = player.position.x + ox * Math.cos(ry) + oz * Math.sin(ry);
    var tz = player.position.z - ox * Math.sin(ry) + oz * Math.cos(ry);
    var dx = tx - pet.position.x, dz = tz - pet.position.z, dist = Math.hypot(dx, dz), moving = false;
    if (dist > 12) { pet.position.x = tx; pet.position.z = tz; }
    else if (dist > 0.25) {
      var step = Math.min(dist * 4, 8) * dt;
      pet.position.x += dx / dist * step; pet.position.z += dz / dist * step;
      pet.rotation.y = lerpAngle(pet.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 10));
      moving = true;
    }
    var hop = 0;
    if (G.petHop > 0) { G.petHop -= dt; hop = Math.max(0, Math.sin((0.6 - G.petHop) / 0.6 * Math.PI)) * 0.5; }
    pet.position.y = ud.fly ? player.position.y + 1.9 + Math.sin(G.t * 2.2) * 0.15 + hop : groundY(pet.position.x, pet.position.z) + hop;
    M.animatePet(pet, G.t, moving);
  }

  /* ================= THE CAPTAIN GOES FISHING ================= */
  var CATCHES = [
    '🐟 Mr. Baqara caught a fish! "Alḥamdulillāh, dinner!"',
    '🐠 Mr. Baqara caught a tiny fish and let it go. "Grow big, little one!"',
    '👢 Mr. Baqara caught… an old boot. "SubḥānAllāh, the sea has jokes!"',
    '🦀 A crab is pinching Mr. Baqara\'s line. "Let go, my friend!"',
    '🐟 Mr. Baqara caught a fish and shared it with a hungry seagull. "There is enough for both of us!"'
  ];
  G.fishT = 30;
  function updateFishing(dt) {
    var u = rod.userData, jig = G.fishJig > 0 ? Math.sin(G.t * 30) * 0.08 : 0;
    u.float.position.y = u.baseY + Math.sin(G.t * 2) * 0.04 - (G.fishJig > 0 ? 0.12 : 0);
    rod.rotation.x = jig;
    if (G.fishJig > 0) G.fishJig -= dt;
    G.fishT -= dt;
    if (G.fishT <= 0) {
      G.fishT = 45 + Math.random() * 45;
      var near = player && G.mode === 'walk' && G.loc === 'waqf' && player.position.distanceTo(captain.position) < 30;
      if (near && !UI.busy()) { G.fishJig = 1.2; UI.toast(CATCHES[Math.floor(Math.random() * CATCHES.length)], 4500); }
    }
  }

  /* ================= RIDING YOUR DOLPHIN ================= */
  async function startRide() {
    await UI.fade(true);
    var d = W.islands[G.loc].dock;
    parkDolphin(d); rideDol.position.y = 0;
    rideDol.add(player); player.position.set(0, 0.5, -0.2); player.rotation.set(0, 0, 0); M.animatePerson(player, 0, false);
    rideDol.add(pet); pet.position.set(0, pet.userData.fly ? 1.9 : 0.5, -0.95); pet.rotation.set(0, 0, 0);
    G.ride = { heading: d.heading, speed: 0, jump: 0, from: G.loc };
    G.mode = 'ride';
    I.yaw = d.heading + Math.PI; I.pitch = 0.32;
    UI.prompt(null);
    rideCamera(10);
    await UI.fade(false);
    remember('first-ride', '🌊', 'You rode ' + dolphinName() + ' out across the open sea for the first time.');
    UI.toast('🐬 ' + dolphinName() + ': ' + (I.isTouch ? 'use the joystick to swim, ✋ to splash-jump!' : 'WASD to swim, Shift to go fast, E to splash-jump!'), 5000);
  }

  function islandAllowed(id) {
    return id === 'harbor' || S.data.tickets.indexOf(id) >= 0 || S.data.visited.indexOf(id) >= 0;
  }

  /* the nearest pier you could land at */
  function landingTarget() {
    var p = rideDol.position, best = null, bestD = 10;
    Object.keys(W.islands).forEach(function (id) {
      var is = W.islands[id]; if (!is.built) return;
      var f = is.dock.ferryPos, dd = Math.hypot(p.x - f.x, p.z - f.z);
      if (dd < bestD) { bestD = dd; best = id; }
    });
    if (!best) return null;
    var name = C.islandName(best);
    if (islandAllowed(best)) return { label: '🏝️ Land on ' + name, fn: function () { return landAt(best); } };
    return { label: '🎟️ ' + name + ' (you need a ticket)', fn: function () {
      return UI.say('narrator', 'You need a ticket for ' + name + ' first. Pass the exam on the island before it, and the ticket is yours!');
    } };
  }

  function updateRide(dt) {
    var busy = UI.busy() || actionLock, r = G.ride, p = rideDol.position;
    var m = busy ? { x: 0, y: 0 } : I.getMove(), yaw = I.yaw;
    var vx = -Math.sin(yaw) * m.y + Math.cos(yaw) * m.x, vz = -Math.cos(yaw) * m.y - Math.sin(yaw) * m.x, l = Math.hypot(vx, vz);
    var target = 0;
    if (l > 0.05) {
      target = (I.run() ? 16 : 9) * Math.min(l, 1);
      r.heading = lerpAngle(r.heading, Math.atan2(vx, vz), 1 - Math.exp(-dt * 3));
    }
    r.speed += (target - r.speed) * (1 - Math.exp(-dt * 2));
    var nx = p.x + Math.sin(r.heading) * r.speed * dt, nz = p.z + Math.cos(r.heading) * r.speed * dt;
    // swim around the islands and the piers, never onto them
    Object.keys(W.islands).forEach(function (id) {
      var is = W.islands[id], dx = nx - is.x, dz = nz - is.z, dd = Math.hypot(dx, dz), min = is.r + 2.5;
      if (dd < min && dd > 0.001) { nx = is.x + dx / dd * min; nz = is.z + dz / dd * min; dx = nx - is.x; dz = nz - is.z; }
      var dk = is.dock, along = dx * dk.dir.x + dz * dk.dir.z, side = dx * dk.perp.x + dz * dk.perp.z;
      if (along > is.r - 2 && along < is.r + 8 && Math.abs(side) < 1.9) {
        var push = (side >= 0 ? 1.9 : -1.9) - side;
        nx += dk.perp.x * push; nz += dk.perp.z * push;
      }
    });
    p.x = THREE.MathUtils.clamp(nx, -520, 520);
    p.z = THREE.MathUtils.clamp(nz, -1080, 280);

    // bobbing, swimming, and the splash jump
    var jy = 0, pitch = 0;
    if (r.jump > 0) {
      r.jump -= dt;
      var u = 1 - Math.max(0, r.jump) / 1.1;
      jy = Math.sin(u * Math.PI) * 1.8; pitch = -Math.cos(u * Math.PI) * 0.45;
      if (r.jump <= 0) A.step();
    }
    p.y = Math.sin(G.t * 2.2) * 0.1 - 0.12 + jy;
    rideDol.rotation.set(pitch, r.heading, Math.sin(G.t * 1.7) * 0.04, 'YXZ');
    rideDol.userData.body.rotation.y = Math.sin(G.t * 6) * 0.05 * (0.3 + r.speed / 10);
    M.animatePerson(player, G.t, false);

    if (!busy) {
      var near = landingTarget();
      UI.prompt(near ? near.label : '🐬 Splash jump!', I.isTouch);
      if (I.consumeAction() && performance.now() - UI.lastClose > 300) {
        if (near) runAction(near.fn);
        else if (r.jump <= 0) r.jump = 1.1;
      }
    } else {
      I.consumeAction();
    }
    rideCamera(dt);
  }

  function rideCamera(dt) {
    var tgt = rideDol.position.clone().add(V(0, 1.6, 0)); tgt.y = Math.max(tgt.y, 1.3);
    var p = I.pitch, y = I.yaw, d = I.dist + 4;
    var desired = tgt.clone().add(V(Math.sin(y) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(y) * Math.cos(p) * d));
    if (desired.y < 1.4) desired.y = 1.4;
    W.camera.position.lerp(desired, 1 - Math.exp(-dt * 8));
    W.camera.lookAt(tgt);
  }

  async function landAt(id) {
    await UI.fade(true);
    var from = G.ride ? G.ride.from : id;
    G.ride = null;
    G.mode = 'walk';
    placeAt(id);   // puts you (and your pet) back on your feet, and parks your dolphin
    firstVisit(id);
    S.save();
    snapCamera();
    await UI.fade(false);
    if (!S.data.afraTeased && id !== from) {
      // Ms. Afra is somehow already here… she will explain later (see the README's story notes)
      face(afra, player);
      await UI.say('afra', 'Assalamu alaikum! You made it! ' + dolphinName() + ' swims fast, mashaAllah.');
      await UI.choose('afra', 'Hm? How did I get here before you, without the ferry?', ['Yes! How did you?']);
      await UI.say('afra', '🤫 That is a secret! I will tell you later, in shaa Allah. Now, where were we?');
      S.data.afraTeased = true;
      remember('afra-secret', '🤫', 'Ms. Afra somehow got to ' + C.islandName(id) + ' before you, without the ferry. She said it was a secret!');
      S.save();
    }
    await arrived(id);
  }

  /* ================= TALKING ================= */
  function nearestInteractable() {
    var p = player.position, best = null, bestD = 1e9;
    var cowPos = new THREE.Vector3(); cow.getWorldPosition(cowPos);
    var list = [
      { pos: afra.position, r: 2.8, label: TI.t('talk') + ': Ms. Afra', fn: talkAfra },
      { pos: cowPos, r: 4.0, label: '🐄 Pat the captain\'s cow', fn: patCow }
    ];
    guests.forEach(function (gu) { list.push({ pos: gu.obj.position, r: 1.9, label: '🎉 Talk: ' + gu.name, fn: function () { guestTalk(gu); } }); });
    if (captain.parent === W.scene && !G.capWalk) list.push({ pos: captain.position, r: 2.6, label: TI.t('talk') + ': ' + (rod.visible ? 'Mr. Baqara 🎣' : 'Captain Baqara'), fn: talkCaptain });
    if (S.data.hasDolphin) list.push({ pos: W.islands[G.loc].dock.dolphinCall, r: 2.4, label: '🐬 Ride ' + dolphinName(), fn: startRide });
    if (G.loc === 'harbor') list.push({ pos: W.islands.harbor.spots.booth, r: 3.2, label: '🎟️ Ticket booth', fn: booth });
    (W.islands[G.loc].stones || []).forEach(function (s) {
      list.push({ pos: s.pos, r: 2.6, label: s.zone.icon + ' Read: ' + s.zone.name, fn: function () { return readStone(s.zone); } });
    });
    list.forEach(function (it) {
      var d = Math.hypot(it.pos.x - p.x, it.pos.z - p.z);
      if (d < it.r && d < bestD) { best = it; bestD = d; }
    });
    if (!best) best = { label: '🐾 Pet your ' + TI.t(S.data.pet || 'cat').toLowerCase(), fn: patPet };
    return best;
  }

  function runAction(fn) {
    if (actionLock) return;
    actionLock = true;
    UI.prompt(null);
    Promise.resolve().then(fn).catch(function (e) { console.error(e); }).then(function () {
      actionLock = false;
      UI.lastClose = performance.now();
      updateHud();
    });
  }

  async function intro() {
    face(captain, player); face(afra, player);
    await UI.say('captain', 'Assalamu alaikum, young traveler! Welcome to the Harbor!');
    await UI.say('captain', 'I am Captain Baqara, and that is my ferry, the finest cow on the sea! The ride is always free.');
    A.moo(); G.cowHop = 0.5;
    await UI.say('captain', 'And that is my cow. She comes on every trip with me!');
    await UI.say('afra', 'Assalamu alaikum! I am Ms. Afra, your teacher. Together we will sail to many islands, and each one has something beautiful to learn about the Quran.');
    await UI.say('afra', 'Every island has a lesson and a challenge. Finish the challenge and you will earn a free ferry ticket to the next island, in shaa Allah.');
    var c = await UI.choose('afra', 'Do you already know the basics: the letters, harakat, sukoon, shaddah and leen letters?',
      ['I know them. Let me take the Harbor Test!', 'Not yet. Let\'s start at Starter Island.']);
    S.data.introDone = true;
    remember('start', '⛴️', 'You met Captain Baqara, his cow and Ms. Afra at the Harbor. Your journey began!');
    if (S.data.tickets.indexOf('starter') < 0) S.data.tickets.push('starter');
    S.save();
    if (c === 0) await harborTest();
    else await UI.say('afra', 'Wonderful! Talk to Captain Baqara at the end of the pier, and he will take us to Starter Island.');
  }

  async function harborTest() {
    await UI.say('afra', 'The Harbor Test has 5 questions. Get at least 4 right and you can skip Starter Island. Bismillah!');
    var res = await UI.runQuiz(C.harborTest, { title: '📝 Harbor Test', review: false });
    if (res.correct >= 4) {
      S.data.passedTest = true;
      remember('harbor-test', '📝', 'You passed the Harbor Test with ' + res.correct + ' out of 5 and skipped straight to Makharij Isle.');
      if (S.data.tickets.indexOf('makharij') < 0) S.data.tickets.push('makharij');
      S.save();
      await UI.ticket('The Harbor', 'Makharij Isle');
      await UI.say('afra', 'MashaAllah, ' + res.correct + ' out of 5! You can skip Starter Island. Ask Captain Baqara to sail us straight to Makharij Isle. You can still visit Starter Island to practise any time.');
    } else {
      await UI.say('afra', 'You got ' + res.correct + ' out of 5, a good start! Starter Island will help you learn the rest. Let\'s ask Captain Baqara to take us there.');
    }
  }

  async function talkCaptain() {
    face(captain, player);
    if (!S.data.introDone) { await intro(); return; }
    if (S.data.hasDolphin) { await homeChat(); if (G.loc === 'waqf') captainFishing(true); return; }
    if (rod.visible) await UI.say('captain', 'Oh! Assalamu alaikum! Ready to sail? Let me reel in my line…');
    var T = S.data.tickets, opts = [], acts = [];
    if (G.loc !== 'harbor') { opts.push('⛴️ Sail back to the Harbor'); acts.push(function () { return sailTo('harbor'); }); }
    C.ORDER.forEach(function (o) {
      if (o.id === G.loc || T.indexOf(o.id) < 0) return;
      if (W.islands[o.id] && W.islands[o.id].built) {
        opts.push('⛴️ Sail to ' + o.name);
        acts.push(function () { return sailTo(o.id); });
      } else {
        opts.push('⛴️ Sail to ' + o.name + ' (coming soon)');
        acts.push(async function () {
          A.moo();
          await UI.say('captain', o.name + '? MashaAllah, you have the ticket! But the island is still being built. It will be ready in a future update, in shaa Allah!');
        });
      }
    });
    opts.push('👋 Not now');
    acts.push(async function () { await UI.say('captain', 'No problem! The ferry will be right here whenever you are ready.'); });
    var i = await UI.choose('captain', 'Assalamu alaikum! Where shall we sail? Remember, the ride is always free!', opts);
    await acts[i]();
    if (G.loc === 'waqf' && S.data.captainHome && G.mode === 'walk' && captain.parent === W.scene) captainFishing(true);
  }

  /* Chatting with the retired captain at his house */
  var HOME_LINES = [
    'The fish are shy today, but the sea is beautiful. SubḥānAllāh!',
    'Patience is half of fishing. And the Prophet ﷺ taught us that patience is light!',
    'My cow loves being home. She sleeps all afternoon by the hay. Moo!',
    'Every evening I light the lamp in my tower. If you ever see it shining, you will know I am home.',
    'A good captain knows when to sail and when to stop. Just like a good reciter!'
  ];
  async function homeChat() {
    var i = await UI.choose('captain', 'Assalamu alaikum, my young friend! Welcome to my home. 🏠',
      ['🎣 Caught anything today?', '🐬 How is ' + dolphinName() + '?', '👋 Bye']);
    if (i === 0) await UI.say('captain', HOME_LINES[Math.floor(Math.random() * HOME_LINES.length)]);
    else if (i === 1) await UI.say('captain', dolphinName() + ' is waiting for you by the pier of every island. Ride her anywhere you have a ticket for. And press E (or ✋) at sea for a splash jump!');
    else { A.moo(); G.cowHop = 0.5; await UI.say('captain', 'Fī amāni-llāh! Come back and visit soon!'); }
  }

  /* After the Waqf House exam: the captain stays home, and gives you a dolphin */
  async function dolphinGift() {
    await UI.fade(true);
    G.capWalk = null; captainFishing(false);
    captain.position.copy(player.position).add(V(1.6, 0, 1.2));
    captain.position.y = groundY(captain.position.x, captain.position.z);
    face(captain, player); face(player, captain);
    await UI.fade(false);
    await UI.say('captain', 'MashaAllah! Ms. Afra told me the good news. You have learned where to stop!');
    await UI.say('captain', 'And I have learned something too. After all these years at sea, this is MY waqf: my home. I am going to stay here and fish, and my cow can finally rest.');
    A.moo(); G.cowHop = 0.5;
    await UI.say('captain', 'But you still have many islands to visit. So I have a very special gift for you…');
    A.tone('sine', 1400, 2200, 0.25, 0.05); A.tone('sine', 1700, 2600, 0.3, 0.05, 0.3);
    parkDolphin(W.islands.waqf.dock); rideDol.visible = true;
    await UI.say('captain', '🐬 Do you remember the dolphin that followed our ferry on every trip? She has chosen you! From today, she will carry you wherever you want to go. She is waiting by the pier.');
    var names = ['Lulu', 'Nur', 'Bahr', 'Zarqa'];
    var n = await UI.choose('captain', 'What will you call her?', ['🐚 Lulu (pearl)', '🌟 Nur (light)', '🌊 Bahr (sea)', '💙 Zarqa (blue)']);
    S.data.dolphinName = names[n] || 'Lulu';
    S.data.hasDolphin = true;
    remember('dolphin', '🐬', 'Mr. Baqara gave you your very own dolphin, and you named her ' + S.data.dolphinName + '.');
    S.save();
    await UI.say('captain', dolphinName() + '! A beautiful name. Ride her from the pier of any island, to anywhere you have a ticket for.');
    await UI.say('captain', 'And whenever you miss me, I will be right here, fishing on my beach. Come and visit!');
    face(afra, player);
    await UI.choose('afra', 'I will meet you on every island, in shaa Allah, just like before.', ['But how will you get there without the ferry?']);
    await UI.say('afra', 'Oh… don\'t you worry about me! 😊');
    UI.toast('🐬 ' + dolphinName() + ' is your dolphin now! Find her by the pier.', 5000);
    await UI.fade(true);
    captainFishing(true);
    await UI.fade(false);
  }

  /* ================= THE TAJWEED SERIES CELEBRATION ================= */
  var guests = [];
  var GUEST_NAMES = ['Yusuf', 'Maryam', 'Bilal', 'Aisha', 'Zayd', 'Khadijah', 'Hamza', 'Fatimah', 'Ibrahim', 'Sumayyah', 'Umar', 'Ruqayyah', 'Idris', 'Hafsa', 'Salman', 'Asma'];
  var GUEST_LINES = [
    'MashaAllah, you did it! 🎉',
    'Your ghunnah is the best I have ever heard! Mmmm!',
    'Teach me qalqalah! Qad… qad… QAD!',
    'Bārakallāhu fīk! May Allah bless you!',
    'I am still on Madd Desert, stretching for 6 counts…',
    'Which series will you choose next?',
    'The fireworks bounce like qalqalah letters!',
    'Let\'s keep learning together, in shaa Allah!',
    'I saw you riding your dolphin. So cool!',
    'Alḥamdulillāh! What a beautiful night!'
  ];
  var SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0x5c3a21, 0xffdbac];
  var ROBES = [0xe63946, 0x2a9d8f, 0xf4a261, 0x457b9d, 0x9b5de5, 0x06d6a0, 0xffd166, 0xef476f];

  function startParty() {
    var isl = W.islands.starter;
    W.setParty(true, isl.partyCentre);
    isl.partyDeco.visible = true;
    if (guests.length) return;
    // a happy crowd in a big circle in front of the pavilion, leaving a way in from the pier
    for (var i = 0; i < GUEST_NAMES.length; i++) {
      var girl = i % 2 === 1, a = 0.75 + (i / (GUEST_NAMES.length - 1)) * (Math.PI * 2 - 1.5), r = 4.2 + (i % 3) * 0.9;
      var l = isl.local(7 + Math.cos(a) * r, Math.sin(a) * r);
      var p = M.person(girl ? 'girl' : 'boy', { skin: SKINS[i % SKINS.length], robe: ROBES[(i * 3) % ROBES.length], hijab: girl ? ROBES[(i * 5 + 2) % ROBES.length] : null });
      p.position.set(isl.x + l.x, 0, isl.z + l.z);
      p.position.y = W.terrainY(isl, p.position.x, p.position.z);
      W.scene.add(p);
      var gu = { obj: p, name: GUEST_NAMES[i], phase: Math.random() * 6, hop: 0, base: p.position.y };
      guests.push(gu);
      isl.obstacles.push({ x: p.position.x, z: p.position.z, r: 0.45, party: true });
    }
    // Mr. Baqara put down his fishing rod and came too
    if (captain.parent !== W.scene) W.scene.add(captain);
    captainFishing(false); G.capWalk = null;
    var cl = isl.local(9.5, -1.6);
    captain.position.set(isl.x + cl.x, W.terrainY(isl, isl.x + cl.x, isl.z + cl.z), isl.z + cl.z);
  }

  function endParty() {
    if (!guests.length && !W.party.on) return;
    W.setParty(false);
    guests.forEach(function (gu) { W.scene.remove(gu.obj); });
    guests = [];
    var st = W.islands.starter;
    st.obstacles = st.obstacles.filter(function (o) { return !o.party; });
  }

  function updateGuests(dt) {
    guests.forEach(function (gu) {
      var p = gu.obj, a = p.userData.anim, t = G.t + gu.phase;
      // jump for joy, wave both arms, and turn to look at you
      var jump = Math.max(0, Math.sin(t * 5)) * (0.22 + (gu.hop > 0 ? 0.35 : 0));
      if (gu.hop > 0) gu.hop -= dt;
      p.position.y = gu.base + jump;
      a.armL.rotation.z = -2.5 - Math.sin(t * 8) * 0.35;
      a.armR.rotation.z = 2.5 + Math.sin(t * 8 + 1) * 0.35;
      a.head.position.y = 1.22 + Math.sin(t * 5) * 0.01;
      if (player) p.rotation.y = lerpAngle(p.rotation.y, Math.atan2(player.position.x - p.position.x, player.position.z - p.position.z), 1 - Math.exp(-dt * 3));
    });
  }

  function guestTalk(gu) {
    gu.hop = 1.2;
    A.cheer(1.2);
    UI.toast('🎉 ' + gu.name + ': "' + GUEST_LINES[Math.floor(Math.random() * GUEST_LINES.length)] + '"', 3500);
  }

  /* Finishing the last Tajweed island */
  async function tajweedFinished() {
    S.data.tajweedDone = true;
    S.data.partyPending = true;
    S.save();
    remember('tajweed-done', '🎓', 'You finished the whole Tajweed series, from the letters to the stop signs!');
    await UI.say('afra', 'MashaAllah! That was the LAST island of the whole Tajweed series! 🎓 You have learned so much: the letters, the makharij, noon and meem, qalqalah, madd, leen, heavy and light letters, ghunnah, and now waqf.');
    await UI.say('afra', 'Hmm… I just heard that something is happening on Starter Island, where your journey began. Ride ' + dolphinName() + ' there and have a look! 😊');
  }

  async function celebrate() {
    startParty();
    A.cheer(5);
    UI.toast('🎆 SURPRISE! 🎆', 4000);
    face(afra, player); face(captain, player);
    await UI.say('afra', 'SURPRISE! 🎉 Everyone came to celebrate YOU! You have finished the whole Tajweed series, from the very first letters here on Starter Island to the stop signs at Mr. Baqara\'s house. MashaAllah!');
    await UI.say('captain', 'I put down my fishing rod for this! My cow sends a big congratulations too. Mooo! 🐄');
    A.moo(); A.cheer(3);
    await UI.say('afra', 'The Prophet ﷺ said: "The one who recites the Quran skilfully will be with the noble and righteous angels." (Bukhari & Muslim) So keep reciting beautifully, every day!');
    await UI.certificate(S.data.username || 'Student', 'Tajweed Series');
    A.cheer(3);
    await UI.say('narrator', '🎊 Everyone gathers around you: "What will you learn next? Which series do you want to go for?"');
    var pick = await UI.seriesSelect(C.SERIES);
    S.data.series = pick.id;
    remember('series-' + pick.id, '🎆', 'Everyone celebrated you on Starter Island with fireworks, and you chose the ' + pick.name + '.');
    S.data.partyPending = false;
    if (S.data.tickets.indexOf(pick.first) < 0) S.data.tickets.push(pick.first);
    S.save();
    A.cheer(4);
    await UI.ticket('Tajweed Series 🎓', C.islandName(pick.first));
    var ready = W.islands[pick.first] && W.islands[pick.first].built;
    await UI.say('afra', 'The ' + pick.name + '! Bismillah! We will learn about wudu, the azan and iqamah, the prayer, Jummah, beautiful duas, and the stories of the Prophets. ' +
      (ready ? 'Ride ' + dolphinName() + ' to ' + C.islandName(pick.first) + ' when you are ready!' : C.islandName(pick.first) + ' is still being built, and it will be ready in a future update, in shaa Allah. Until then, enjoy the party! 🎆'));
    updateHud();
  }

  /* First time at the Waqf House: the captain is home, and goes straight to fishing */
  async function captainComesHome() {
    var h = W.islands.waqf;
    face(captain, player);
    await UI.say('captain', 'Alḥamdulillāh! I am HOME! 🏠 That is my little house, with the red roof and the lamp tower.');
    A.moo(); G.cowHop = 0.5;
    await UI.say('captain', 'And you know what a sailor does when he gets home? He goes FISHING! 🎣 Ms. Afra will teach you here. If you need me, I will be on the beach.');
    S.data.captainHome = true;
    S.save();
    remember('captain-home', '🏠', 'Captain Baqara came home to his Coastal Waqf House and went straight to fishing.');
    walkCaptain([h.world(h.r - 1.5, 0.5, 1.25), h.spots.fish]).then(function () { if (G.loc === 'waqf') captainFishing(true); });
  }

  async function talkAfra() {
    face(afra, player);
    if (!S.data.introDone) { await intro(); return; }
    if (G.loc === 'harbor') {
      // the next island the player has a ticket for but hasn't finished
      var next = C.ORDER.find(function (o) {
        return S.data.tickets.indexOf(o.id) >= 0 && S.data.completed.indexOf(o.id) < 0 && !(o.id === 'starter' && S.data.passedTest);
      });
      var msg;
      if (S.data.partyPending) msg = 'You finished the whole Tajweed series! Ride ' + dolphinName() + ' to Starter Island. I think something is happening there… 😊';
      else if (!next) msg ='MashaAllah, you have finished every island that is ready! New islands are coming in future updates, in shaa Allah.';
      else if (W.islands[next.id] && W.islands[next.id].built) msg = (S.data.hasDolphin
        ? 'Ready to learn? Ride ' + dolphinName() + ' from the pier to ' + next.name + '. I will meet you there!'
        : 'Ready to learn? Ask Captain Baqara to sail us to ' + next.name + '.') + (S.data.passedTest || S.data.completed.length ? '' : ' Or, if you already know the basics, try the Harbor Test!');
      else msg = 'MashaAllah, you have a ticket to ' + next.name + '! It is still being built and will come in a future update, in shaa Allah. You can practise on the other islands any time.';
      var i = await UI.choose('afra', msg, ['📝 Take the Harbor Test', '📓 Open my notebook', '👋 Bye']);
      if (i === 0) await harborTest();
      else if (i === 1) await openNotebook();
      return;
    }
    if (C.ISLANDS[G.loc]) await islandMenu(G.loc);
  }

  async function readStone(z) {
    await UI.say('narrator', z.icon + ' ' + z.name + ' (' + z.translit + ')\nLetters: ' + z.letters + '\n\n' + z.desc);
  }

  async function islandMenu(id) {
    var island = C.ISLANDS[id];
    while (true) {
      var sel = await UI.lessonMenu(island, S.data.lessonsDone, S.data.completed.indexOf(id) >= 0);
      if (!sel) return;
      if (sel === 'challenge') { await islandChallenge(id); return; }
      var L = island.lessons.find(function (l) { return l.id === sel; });
      await UI.showLesson(L);
      if (S.data.lessonsDone.indexOf(L.id) < 0) {
        remember('first-lesson', '📖', 'Your very first lesson with Ms. Afra: "' + L.title + '".');
        S.data.lessonsDone.push(L.id);
        S.data.notebook.push(L.id);
        S.save();
        UI.toast('📓 Added to your notebook: ' + L.title);
      }
    }
  }

  async function islandChallenge(id) {
    var island = C.ISLANDS[id], nextId = C.nextIsland(id), nextName = nextId ? C.islandName(nextId) : null;
    await UI.say('afra', 'Time for the ' + island.title + ' exam! When you get one right, I will explain it so you learn. If you make a mistake, keep going. At the end you get one more try at each mistake, and if it is still wrong, I will show you the right answer and explain it. You need ' + Math.ceil(island.challenge.length * 0.8) + ' out of ' + island.challenge.length + ' to earn your ticket.');
    TI.MP.examEvent('start', id, 0, island.challenge.length);
    var res = await UI.runQuiz(island.challenge, { title: '🎟️ ' + island.title + ' Exam', review: true, pass: 0.8,
      onProgress: function (i, total, finished) { TI.MP.examEvent(finished ? 'done' : 'progress', id, i, total); } });
    var together = TI.MP.groupSize() > 1;
    if (!res.passed) {
      remember('tried-' + id, '💪', 'The ' + island.title + ' exam was hard the first time, but you didn\'t give up.');
      await UI.say('afra', 'You scored ' + res.score + ' out of ' + res.total + '. You need ' + res.need + ' to pass. That\'s okay, every scholar studied many times! Read the lessons again, then come back and retake the exam whenever you are ready.');
      return;
    }
    var first = S.data.completed.indexOf(id) < 0;
    if (first) {
      remember('pass-' + id, res.score === res.total ? '🌟' : '🎟️', 'You passed the ' + island.title + ' exam' +
        (res.score === res.total ? ', with every answer right!' : res.fixed ? ', fixing your mistakes on the second try.' : '.') +
        (S.data.difficulty === 'hard' ? ' (Hard mode 🔥)' : '') + (together ? ' You took it together with friends.' : ''));
      S.data.completed.push(id);
      if (nextId && S.data.tickets.indexOf(nextId) < 0) S.data.tickets.push(nextId);
      S.save();
      if (nextId) await UI.ticket(island.title, nextName);
    }
    await UI.say('afra', (res.score === res.total
      ? 'MashaAllah! Alhamdulillah, you got all ' + res.total + ' right.'
      : 'MashaAllah! You passed with ' + res.score + ' out of ' + res.total + '.') + ' Your score stays private, between you and Allah.');
    if (first && id === 'waqf' && !S.data.hasDolphin) await dolphinGift();
    if (first && id === 'waqf' && !S.data.tajweedDone) await tajweedFinished();
    if (first && nextId) {
      if (W.islands[nextId] && W.islands[nextId].built) await UI.say('afra', S.data.hasDolphin
        ? 'Ride ' + dolphinName() + ' from the pier when you are ready to go to ' + nextName + '. I will meet you there!'
        : 'Talk to Captain Baqara at the pier when you are ready to sail to ' + nextName + '!');
      else await UI.say('afra', nextName + ' is still being built, and it is coming in a future update, in shaa Allah. Until then, you can practise here any time.');
    }
  }

  async function booth() {
    var names = S.data.tickets.map(C.islandName);
    await UI.say('narrator', '🎟️ Ticket Booth: rides on the cow ferry are always FREE. Your tickets: ' + (names.length ? names.join(', ') : 'none yet') + '.');
  }

  function patCow() { A.moo(); G.cowHop = 0.5; UI.toast('🐄 Mooo!'); }
  function patPet() {
    A.petSound(S.data.pet); G.petHop = 0.6; UI.toast('💕');
    remember('pet-' + S.data.pet, '🐾', 'You gave your ' + TI.t(S.data.pet).toLowerCase() + ' a pat, and got lots of love back. 💕');
    // a few little hearts float up from your pet
    for (var i = 0; i < 3; i++) {
      var h = M.label(['💕', '💖', '💗'][i], { h: 0.35, bg: 'rgba(0,0,0,0)' });
      h.position.copy(pet.position).add(V((i - 1) * 0.25, 0.6, 0));
      W.scene.add(h);
      G.hearts.push({ obj: h, t: -i * 0.18 });
    }
  }
  G.hearts = [];
  function updateHearts(dt) {
    G.hearts = G.hearts.filter(function (h) {
      h.t += dt;
      if (h.t < 0) { h.obj.visible = false; return true; }
      h.obj.visible = true;
      h.obj.position.y += dt * 0.8;
      h.obj.position.x += Math.sin(h.t * 6) * dt * 0.3;
      if (h.obj.material) h.obj.material.opacity = Math.max(0, 1 - h.t / 1.4);
      if (h.t > 1.4) { W.scene.remove(h.obj); h.obj.material.map.dispose(); h.obj.material.dispose(); return false; }
      return true;
    });
  }

  /* Swap to a different pet (from Settings) without restarting */
  function swapPet(kind) {
    S.data.pet = kind;
    var old = pet;
    pet = M.pet(kind);
    W.scene.add(pet);
    if (old) { pet.position.copy(old.position); pet.rotation.copy(old.rotation); W.scene.remove(old); }
    A.petSound(kind); G.petHop = 0.6;
  }

  function openNotebook() {
    var lessons = S.data.notebook.map(C.findLesson).filter(Boolean);
    return UI.notebook(lessons, S.data.memories || []);
  }

  function openSettings() {
    return UI.settings({
      onSound: function (v) { A.setEnabled(v); S.save(); },
      onLang: function (code) { TI.setLang(code); S.data.lang = code; S.save(); updateHud(); },
      onReciter: function (r) { S.data.settings.reciter = r; S.save(); },
      onPet: function (kind) { swapPet(kind); S.save(); },
      onDifficulty: function (d) { S.data.difficulty = d; S.save(); UI.toast(d === 'hard' ? '🔥 Hard mode: classmates and a 1-minute timer!' : '🙂 Easy mode: take your time.'); },
      onNewGame: function () {
        if (!confirm('Erase your progress and start a new game?')) return;
        G.started = false;
        S.erase();
        location.reload();
      }
    });
  }

  /* ================= FERRY RIDE (cutscene) ================= */
  function sailTo(toId) {
    var fromId = G.loc;
    return new Promise(async function (resolve) {
      G.mode = 'cutscene';
      UI.prompt(null);
      showHud(false);
      await UI.fade(true);
      G.capWalk = null; captainFishing(false);
      ferry.add(captain); captain.position.set(0, 1.0, -0.45); captain.rotation.set(0, 0, 0);
      ferry.add(afra); afra.position.set(0.75, 1.0, 0.7); afra.rotation.set(0, -0.6, 0);
      ferry.add(player); player.position.set(-0.6, 1.0, 1.2); player.rotation.set(0, 0.5, 0);
      ferry.add(pet); pet.position.set(-0.3, pet.userData.fly ? 2.0 : 1.0, 2.4); pet.rotation.set(0, 0, 0);
      M.animatePerson(player, 0, false);

      var fd = W.islands[fromId].dock, td = W.islands[toId].dock;
      var p0 = V(fd.ferryPos.x, 0, fd.ferryPos.z), p2 = V(td.ferryPos.x, 0, td.ferryPos.z);
      var mid = p0.clone().add(p2).multiplyScalar(0.5), dir = p2.clone().sub(p0), len = dir.length();
      dir.normalize();
      var perp = V(-dir.z, 0, dir.x);
      // pick the curve that keeps the ferry farthest from every island
      var best = null, bestClear = -1e9;
      [0.22, -0.22, 0.35, -0.35, 0.1, -0.1].forEach(function (k) {
        var c1 = mid.clone().addScaledVector(perp, len * k), clear = 1e9;
        for (var si = 3; si <= 17; si++) {
          var s = si / 20, a = 1 - s;
          var px = p0.x * a * a + c1.x * 2 * a * s + p2.x * s * s, pz = p0.z * a * a + c1.z * 2 * a * s + p2.z * s * s;
          C.MAP.forEach(function (m) { clear = Math.min(clear, Math.hypot(px - m.x, pz - m.z) - m.r * 1.25); });
        }
        if (clear > bestClear + 0.5) { bestClear = clear; best = c1; }
      });
      var p1 = best;
      G.cut = { t: 0, dur: Math.min(120, Math.max(50, len / 3)), p0: p0, p1: p1, p2: p2, lines: C.ferryLines(fromId, toId), idx: 0,
        shot: -1, look: V(0, 0, 0), dolphinT: -1, fromId: fromId, toId: toId, done: false, skip: false, resolve: resolve };
      $('cinebars').classList.remove('hidden');
      $('btn-skip').classList.remove('hidden');
      updateCutscene(0);
      await UI.fade(false);
    }).then(function () { return arrived(toId); });
  }

  function updateCutscene(dt) {
    var c = G.cut; if (!c) return;
    c.t += dt;
    if (c.skip) { c.t = c.dur; c.idx = c.lines.length; }
    var u = Math.min(1, c.t / c.dur);
    var s = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    var a = 1 - s;
    var pos = V(0, 0, 0).addScaledVector(c.p0, a * a).addScaledVector(c.p1, 2 * a * s).addScaledVector(c.p2, s * s);
    var tan = c.p1.clone().sub(c.p0).multiplyScalar(2 * a).add(c.p2.clone().sub(c.p1).multiplyScalar(2 * s));
    var h = Math.atan2(tan.x, tan.z);
    ferry.position.set(pos.x, Math.sin(G.t * 1.3) * 0.12, pos.z);
    ferry.rotation.set(Math.sin(G.t * 0.9) * 0.025, h, Math.sin(G.t * 1.1) * 0.035);

    var f = V(Math.sin(h), 0, Math.cos(h)), L = V(Math.cos(h), 0, -Math.sin(h)), F = ferry.position;
    var shot = u < 0.14 ? 0 : u < 0.3 ? 1 : u < 0.5 ? 2 : u < 0.68 ? 3 : u < 0.84 ? 4 : 5;
    var desired, look;
    switch (shot) {
      case 0: { var ang = G.t * 0.25; desired = F.clone().add(V(Math.sin(ang) * 15, 7, Math.cos(ang) * 15)); look = F.clone().add(V(0, 1.5, 0)); break; }
      case 1: desired = F.clone().addScaledVector(L, -10).addScaledVector(f, -1).add(V(0, 1.8, 0)); look = F.clone().addScaledVector(f, 2).add(V(0, 1.4, 0)); break;
      case 2: desired = F.clone().addScaledVector(L, 12).addScaledVector(f, -3).add(V(0, 3, 0)); look = F.clone().addScaledVector(L, 4).addScaledVector(f, 5).add(V(0, 1, 0)); break;
      case 3: desired = F.clone().addScaledVector(f, -9).add(V(0, 4.2, 0)); look = F.clone().addScaledVector(f, 25).add(V(0, 1, 0)); break;
      case 4: desired = F.clone().addScaledVector(f, 9).addScaledVector(L, -2.5).add(V(0, 2.6, 0)); look = F.clone().addScaledVector(f, 4.4).add(V(0, 1.7, 0)); break;
      default: { var dst = W.islands[c.toId].group.position; desired = F.clone().addScaledVector(L, 16).addScaledVector(f, -12).add(V(0, 9, 0)); look = F.clone().lerp(dst, 0.5).add(V(0, 1, 0)); }
    }
    if (shot !== c.shot) { c.shot = shot; W.camera.position.copy(desired); c.look.copy(look); }
    else { var k = 1 - Math.exp(-dt * 4); W.camera.position.lerp(desired, k); c.look.lerp(look, k); }
    W.camera.lookAt(c.look);

    while (c.idx < c.lines.length && u >= c.lines[c.idx].at) {
      var ln = c.lines[c.idx++];
      UI.subtitle(ln.who, ln.text, ln.dur || 6);
      if (ln.fx === 'bell') A.bell();
      if (ln.fx === 'moo') { A.moo(); G.cowHop = 0.5; }
      if (ln.fx === 'dolphins') c.dolphinT = 0;
    }

    // dolphins jump alongside on the left
    if (c.dolphinT >= 0 && !c.skip) {
      c.dolphinT += dt;
      W.dolphins.forEach(function (dp, i) {
        var lt = c.dolphinT - i * 0.5, period = 2.2, ph = ((lt % period) + period) % period / 1.4;
        var show = lt >= 0 && ph <= 1 && c.dolphinT < 12;
        dp.visible = show;
        if (!show) return;
        dp.position.copy(F).addScaledVector(L, 5.5 + i * 1.1).addScaledVector(f, 3 + i * 1.5 + ph * 3 - 1.5);
        dp.position.y = Math.sin(Math.PI * ph) * 2.0 - 0.4;
        dp.rotation.set(-Math.cos(Math.PI * ph) * 0.9, h, 0, 'YXZ');
      });
    }

    if (u >= 1 && !c.done) { c.done = true; finishSail(); }
  }

  async function finishSail() {
    var c = G.cut;
    await UI.fade(true);
    $('cinebars').classList.add('hidden');
    $('btn-skip').classList.add('hidden');
    UI.hideSubtitle();
    W.dolphins.forEach(function (dp) { dp.visible = false; });
    G.cut = null;
    placeAt(c.toId);
    remember('first-ferry', '⛴️', 'Your first ride on Captain Baqara\'s cow ferry, with dolphins jumping alongside!');
    firstVisit(c.toId);
    G.mode = 'walk';
    snapCamera();
    S.save();
    showHud(true);
    await UI.fade(false);
    c.resolve();
  }

  async function arrived(id) {
    if (id === 'waqf' && !S.data.captainHome) await captainComesHome();
    if (id === 'starter' && S.data.partyPending) { await celebrate(); return; }
    var island = C.ISLANDS[id];
    if (!island || !island.welcome) return;
    var started = island.lessons.some(function (l) { return S.data.lessonsDone.indexOf(l.id) >= 0; });
    if (!started) await UI.say('afra', island.welcome);
  }

  /* ================= HUD, BUTTONS & SAVING ================= */
  function updateHud() {
    if (!S.data) return;
    var m = Math.floor(S.data.gameMinutes % 1440), hh = Math.floor(m / 60), mm = m % 60;
    $('hud-clock').textContent = '🕰️ ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    $('hud-weather').textContent = W.weatherLabel();
    $('hud-place').textContent = G.mode === 'ride' ? '🌊 At sea with ' + dolphinName() : '📍 ' + C.islandName(G.loc);
    var T = S.data.tickets;
    var next = C.ORDER.find(function (o) { return T.indexOf(o.id) >= 0 && S.data.completed.indexOf(o.id) < 0; });
    $('hud-ticket').textContent = S.data.partyPending ? '🎉 Next: Starter Island!' : next ? '🎟️ Next: ' + next.name : (T.length ? '🎟️ ' + T.length + ' tickets' : '');
  }

  function hookButtons() {
    $('btn-save').addEventListener('click', function () {
      if (!G.started) return;
      UI.toast(S.save() ? '💾 ' + TI.t('saved') : '⚠️ Could not save in this browser.');
    });
    $('btn-notebook').addEventListener('click', function () {
      if (G.started && G.mode === 'walk' && !UI.busy()) runAction(openNotebook);
    });
    $('btn-settings').addEventListener('click', function () {
      if (G.started && G.mode === 'walk' && !UI.busy()) runAction(openSettings);
    });
    $('btn-skip').addEventListener('click', function () { if (G.cut) G.cut.skip = true; });
    $('btn-action').addEventListener('click', function () { I.press(); });
  }

  /* Automatic saving: when the tab is closed, hidden, or every 30 seconds */
  function hookAutosave() {
    var save = function () { if (G.started) S.save(); };
    window.addEventListener('beforeunload', save);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') save(); });
    setInterval(save, 30000);
  }
})();
