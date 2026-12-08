/* Anežka a ztracený Puntík – logika hry */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const ADMIN = params.get('admin') === '1';
  const SAVE_KEY = 'anezka-save-v1';

  // ---------- stav ----------
  let stations = [];          // ze stations.json
  let state = { name: '', step: 0, paws: 0, started: false };
  let pos = null;             // {lat,lng,acc}
  let heading = null;
  let watchId = null;
  let arrived = false;
  let sceneRunning = false;
  let orient = null;          // poslední natočení telefonu {a,b,g} ve stupních
  let worldAnchor = null;     // směr, kam jsme postavili postavičky (vodorovně)

  const store = {
    load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } },
    save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} },
    clear() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} },
  };

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  }

  // ---------- zvuk ----------
  let actx = null;
  function audioCtx() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, t0, dur, type = 'sine', vol = 0.25, slideTo = null) {
    const c = audioCtx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + t0 + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol, c.currentTime + t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g).connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.05);
  }
  const SFX = {
    bark(v = 0.3, t = 0) { tone(520, t, 0.16, 'sawtooth', v, 240); tone(260, t, 0.16, 'square', v * 0.6, 150); },
    bark3() { [0, 0.28, 0.56].forEach((t) => SFX.bark(0.3, t)); },
    bark_far() { SFX.bark(0.07, 0); SFX.bark(0.06, 0.3); },
    bell() { [0, 0.18, 0.36, 0.54].forEach((t) => tone(1760 + (t * 400), t, 0.4, 'sine', 0.18)); },
    chime() { [660, 880, 1320].forEach((f, i) => tone(f, i * 0.12, 0.5, 'triangle', 0.2)); },
    whine() { tone(900, 0, 0.5, 'sine', 0.12, 500); },
    wave() { SFX.chime(); },
  };
  function sfx(name) { const c = audioCtx(); if (c && SFX[name]) SFX[name](); }

  // Hlas: nejdřív nahrávka audio/<a>.mp3, jinak hlas telefonu (čeština)
  let currentAudio = null;
  let cancelSpeak = null;
  function speak(beat, textMs) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (done) return; done = true; cancelSpeak = null; try { speechSynthesis.cancel(); } catch (e) {}
        if (currentAudio) { currentAudio.pause(); currentAudio = null; } resolve(); };
      cancelSpeak = finish;
      const useTTS = () => {
        if (done) return;
        const v = STORY.voices[beat.say] || {};
        if ('speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(beat.text);
          u.lang = 'cs-CZ'; u.pitch = v.pitch || 1; u.rate = v.rate || 1;
          const voices = speechSynthesis.getVoices().filter((x) => /^cs/i.test(x.lang));
          if (voices[0]) u.voice = voices[0];
          u.onend = () => setTimeout(finish, 350);
          u.onerror = () => setTimeout(finish, textMs);
          try { speechSynthesis.cancel(); speechSynthesis.speak(u);
            // pojistka, kdyby onend nikdy nepřišlo
            setTimeout(finish, textMs + 6000);
            return; } catch (e) {}
        }
        setTimeout(finish, textMs);
      };
      if (beat.a) {
        const a = new Audio('audio/' + beat.a + '.mp3');
        currentAudio = a;
        let started = false;
        a.addEventListener('ended', () => setTimeout(finish, 250));
        a.addEventListener('error', () => { if (!started) { currentAudio = null; useTTS(); } });
        a.addEventListener('playing', () => { started = true; });
        a.play().catch(() => { if (!started) { currentAudio = null; useTTS(); } });
        setTimeout(() => { if (!started && !done) { currentAudio = null; useTTS(); } }, 1500);
      } else useTTS();
    });
  }

  // ---------- GPS ----------
  function haversine(a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function bearing(a, b) {
    const rad = Math.PI / 180, d = (x) => x * rad;
    const y = Math.sin(d(b.lng - a.lng)) * Math.cos(d(b.lat));
    const x = Math.cos(d(a.lat)) * Math.sin(d(b.lat)) - Math.sin(d(a.lat)) * Math.cos(d(b.lat)) * Math.cos(d(b.lng - a.lng));
    return (Math.atan2(y, x) / rad + 360) % 360;
  }
  function startGPS() {
    if (watchId !== null || !('geolocation' in navigator)) return;
    watchId = navigator.geolocation.watchPosition(
      (p) => { pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }; onPos(); },
      (e) => { $('walk-hint').textContent = e.code === 1 ? 'Povolte prosím polohu v nastavení prohlížeče.' : 'Hledám signál GPS…'; if (ADMIN) $('admin-gps').textContent = 'GPS chyba: ' + e.message; },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  }
  function startCompass() {
    const handler = (e) => {
      if (e.alpha != null && e.beta != null) orient = { a: e.alpha, b: e.beta, g: e.gamma || 0 };
      let h = null;
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
      else if (e.absolute && e.alpha != null) h = (360 - e.alpha) % 360;
      else if (e.alpha != null && !('ondeviceorientationabsolute' in window)) h = (360 - e.alpha) % 360;
      if (h !== null) { heading = h; renderArrow(); }
    };
    if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute', handler, true);
    else window.addEventListener('deviceorientation', handler, true);
  }
  async function askSensorPermission() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        await DeviceOrientationEvent.requestPermission();
      }
    } catch (e) {}
  }

  function currentStation() { return stations[state.step]; }
  function hasCoords(s) { return s && typeof s.lat === 'number' && typeof s.lng === 'number'; }

  function onPos() {
    if (ADMIN && $('s-admin').classList.contains('active')) renderAdmin();
    if (!$('s-walk').classList.contains('active')) return;
    renderWalk();
    const s = currentStation();
    if (!arrived && hasCoords(s) && pos) {
      const d = haversine(pos, s);
      // při špatné přesnosti GPS zóna roste, ale ne víc než o polovinu
      const r = (s.radius || 20) + Math.min(pos.acc || 0, (s.radius || 20) * 0.5);
      if (d <= r) arrive();
    }
  }

  // ---------- obrazovka cesty ----------
  function pawsHTML(n) {
    let h = '';
    for (let i = 0; i < 3; i++) h += `<div class="p ${i < n ? 'on' : ''}">${ART.items[i === 1 ? 'mokra' : 'tlapka']()}</div>`;
    return h;
  }
  function renderArrow() {
    const s = currentStation();
    if (!pos || !hasCoords(s) || heading === null) return;
    const rot = (bearing(pos, s) - heading + 360) % 360;
    $('arrow').style.transform = `rotate(${rot}deg)`;
  }
  function renderWalk() {
    const st = STORY.stations[state.step];
    const s = currentStation();
    $('walk-icon').innerHTML = ART.byName(st.icon, { mood: 'happy', leash: false });
    $('walk-text').textContent = 'Jdeme najít ' + st.find;
    $('paws').innerHTML = pawsHTML(state.paws);
    if (!hasCoords(s)) {
      $('dist').textContent = '';
      $('walk-hint').textContent = 'Toto stanoviště ještě nemá uloženou polohu. Použijte tlačítko dole.';
      return;
    }
    if (!pos) { $('dist').textContent = '…'; $('walk-hint').textContent = 'Hledám signál GPS…'; return; }
    const d = Math.round(haversine(pos, s));
    $('dist').textContent = d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m';
    $('walk-hint').textContent = d < 40 ? 'Už jsme skoro tam! Rozhlédni se.' : (heading === null ? 'Jdi dál po cestě, vzdálenost se zmenšuje.' : 'Jdi ve směru šipky.');
    renderArrow();
  }
  function goWalk() {
    arrived = false;
    show('s-walk');
    renderWalk();
  }
  function arrive() {
    if (arrived) return;
    arrived = true;
    try { navigator.vibrate && navigator.vibrate([200, 100, 200, 100, 400]); } catch (e) {}
    sfx('chime');
    const st = STORY.stations[state.step];
    $('arrive-art').innerHTML = ART.byName(st.icon, { mood: 'happy', leash: false });
    show('s-arrive');
  }

  // ---------- kamera ----------
  let stream = null;
  async function camOn() {
    const v = $('cam');
    try {
      if (!stream) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      v.srcObject = stream; await v.play().catch(() => {});
      v.classList.remove('off'); $('cam-fallback').classList.add('off');
    } catch (e) { v.classList.add('off'); $('cam-fallback').classList.remove('off'); }
  }
  function camOff() {
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    $('cam').srcObject = null;
  }

  // ---------- scéna ----------
  const stage = () => $('stage');
  function setActors(list) {
    const el = stage();
    const keep = new Set(list.map((a) => a.n));
    [...el.children].forEach((c) => { if (!keep.has(c.dataset.n)) c.remove(); });
    list.forEach((a) => {
      let node = el.querySelector(`[data-n="${a.n}"]`);
      const html = ART.byName(a.n, a.o || {});
      if (!node) {
        node = document.createElement('div');
        node.dataset.n = a.n;
        node.className = 'actor enter slot-' + a.slot;
        node.innerHTML = html;
        el.appendChild(node);
        setTimeout(() => node.classList.remove('enter'), 700);
      } else if (a.o) node.innerHTML = html;
      node.classList.remove('slot-l', 'slot-r', 'slot-c'); node.classList.add('slot-' + a.slot);
      if (a.act === 'jump') { node.classList.add('jump'); setTimeout(() => node.classList.remove('jump'), 900); }
    });
  }
  function talking(name, on) {
    const node = stage().querySelector(`[data-n="${name}"]`);
    if (node) node.classList.toggle('talking', on);
  }
  function waitTap(label, iconKey) {
    return new Promise((resolve) => {
      const b = $('btn-tap');
      b.innerHTML = (iconKey ? `<span class="ic">${ART.byName ? (ART.items[iconKey] ? ART.items[iconKey]() : ART.byName(iconKey, {})) : ''}</span>` : '') + label;
      b.hidden = false;
      b.onclick = () => { b.hidden = true; b.onclick = null; resolve(); };
    });
  }
  function collect(kind, hint, sound) {
    return new Promise((resolve) => {
      const layer = $('collect-layer');
      const it = document.createElement('div');
      it.className = 'item';
      it.innerHTML = ART.items[kind]() + `<div class="hint">${hint || 'Klepni!'}</div>`;
      layer.appendChild(it);
      it.onclick = () => {
        it.onclick = null; it.classList.add('got');
        if (sound) sfx(sound); else sfx('chime');
        if (kind !== 'obojek') state.paws = Math.min(3, state.paws + 1);
        else state.paws = Math.min(3, Math.max(state.paws, 3));
        store.save(); $('scene-paws').innerHTML = pawsHTML(state.paws);
        setTimeout(() => { it.remove(); resolve(); }, 700);
      };
    });
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function runScene(i) {
    if (sceneRunning) return;
    sceneRunning = true;
    worldAnchor = null;
    show('s-scene');
    $('subtitle').classList.add('hide');
    $('scene-paws').innerHTML = pawsHTML(state.paws);
    stage().innerHTML = '';
    await camOn();
    const beats = STORY.stations[i].beats;
    for (const b of beats) {
      if (b.show) setActors(b.show);
      else if (b.say) {
        $('sub-who').textContent = STORY.voices[b.say].label;
        $('sub-text').textContent = b.text;
        $('subtitle').classList.remove('hide');
        talking(b.say, true);
        const est = Math.max(1500, b.text.length * 62);
        await speak(b, est);
        talking(b.say, false);
      } else if (b.tap) {
        $('subtitle').classList.add('hide');
        await waitTap(b.tap, b.icon);
        if (b.sfx) sfx(b.sfx);
      } else if (b.collect) {
        $('subtitle').classList.add('hide');
        await collect(b.collect, b.hint, b.sfx);
      } else if (b.sfx) sfx(b.sfx);
      else if (b.wait) await sleep(b.wait);
      else if (b.act === 'vanish') {
        stage().querySelectorAll('.actor:not([data-n="strom"])').forEach((n) => n.classList.add('vanish'));
        sfx('chime'); await sleep(1700);
      }
    }
    camOff();
    sceneRunning = false;
    $('subtitle').classList.add('hide');
    if (i >= STORY.stations.length - 1) { state.step = STORY.stations.length; store.save(); finish(); }
    else { state.step = i + 1; store.save(); goWalk(); }
  }


  // ---------- ukotvení postaviček ve světě (gyroskop) ----------
  // Postavičky stojí na zemi několik metrů před dítětem a při otáčení telefonu zůstávají na místě.
  // Funguje na iPhonu i Androidu, nepotřebuje WebXR. Neumí chůzi kolem postavičky (ta je plochá kresba).
  const RAD = Math.PI / 180, VFOV = 62, CAMH = 1.15;
  const SIZE = { anezka: [1.25, 2.6], veverka: [0.55, 1.7], kacer: [0.5, 1.7], zahradnik: [1.6, 2.8], puntik: [0.5, 1.6], strom: [3.2, 5.5] };
  const ARATIO = { anezka: 0.55, veverka: 1.0, kacer: 1.1, zahradnik: 0.56, puntik: 1.25, strom: 0.72 };
  function rotMatrix(o) {
    const a = o.a * RAD, b = o.b * RAD, g = o.g * RAD;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    return [ca * cg - sa * sb * sg, -cb * sa, cg * sa * sb + ca * sg,
            cg * sa + ca * sb * sg, ca * cb, sa * sg - ca * cg * sb,
            -cb * sg, sb, cb * cg];
  }
  function setWorldAnchor() {
    const R = rotMatrix(orient);
    let x = -R[2], y = -R[5];                       // kam míří kamera
    if (Math.hypot(x, y) < 0.25) { x = R[1]; y = R[4]; } // telefon míří k zemi: vezmeme horní hranu telefonu
    const n = Math.hypot(x, y) || 1;
    worldAnchor = { x: x / n, y: y / n };
  }
  function worldTick() {
    requestAnimationFrame(worldTick);
    const sc = $('s-scene');
    if (!sc || !sc.classList.contains('active')) return;
    const nodes = [...stage().children];
    const find = $('find-hint');
    if (!orient) { nodes.forEach((n) => { n.classList.remove('world'); n.removeAttribute('style'); }); find.hidden = true; return; }
    if (!worldAnchor) setWorldAnchor();
    const R = rotMatrix(orient), W = innerWidth, H = innerHeight, f = (H / 2) / Math.tan(VFOV * RAD / 2);
    const rect = stage().getBoundingClientRect();
    let hint = '';
    nodes.forEach((node, idx) => {
      const nm = node.dataset.n, sz = SIZE[nm]; if (!sz) return;
      const lat = node.classList.contains('slot-l') ? -0.9 : node.classList.contains('slot-r') ? 0.9 : 0;
      const hx = worldAnchor.x, hy = worldAnchor.y;
      const dx = hx * sz[1] + hy * lat, dy = hy * sz[1] - hx * lat, dz = -CAMH;
      const dev0 = R[0] * dx + R[3] * dy + R[6] * dz, dev1 = R[1] * dx + R[4] * dy + R[7] * dz, depth = -(R[2] * dx + R[5] * dy + R[8] * dz);
      node.classList.add('world');
      if (depth < 0.3) { node.style.opacity = 0; node._behind = dev0 >= 0 ? 1 : -1; if (nm !== 'strom' && !hint) hint = node._behind > 0 ? '▸' : '◂'; return; }
      const hp = f * sz[0] / depth, wp = hp * (ARATIO[nm] || 0.6);
      const tx = W / 2 + f * dev0 / depth, ty = H / 2 - f * dev1 / depth;
      const s = node._s || (node._s = { x: tx, y: ty, h: hp });
      const k = 0.35; s.x += (tx - s.x) * k; s.y += (ty - s.y) * k; s.h += (hp - s.h) * k;
      const w = s.h * (ARATIO[nm] || 0.6);
      node.style.cssText = `left:0;top:0;right:auto;bottom:auto;margin:0;aspect-ratio:auto;width:${w}px;height:${s.h}px;opacity:1;transform:translate(${s.x - w / 2 - rect.left}px,${s.y - s.h - rect.top}px);`;
      if (nm !== 'strom' && !hint && (s.x + w / 2 < 0 || s.x - w / 2 > W)) hint = s.x < W / 2 ? '◂' : '▸';
    });
    find.hidden = !hint;
    if (hint) find.textContent = hint === '▸' ? 'Postavička je vpravo, otoč se ▸' : '◂ Postavička je vlevo, otoč se';
  }
  $('btn-place').addEventListener('click', () => { worldAnchor = null; });

  // klepnutí na "Dál" přeskočí právě mluvenou větu
  $('btn-skip').addEventListener('click', () => { if (cancelSpeak) cancelSpeak(); });

  // ---------- odměna ----------
  async function finish() {
    show('s-reward');
    const dataUrl = await buildReward(state.name || 'Hledač');
    $('reward-img').src = dataUrl;
    $('reward-dl').href = dataUrl;
    $('reward-dl').setAttribute('download', 'puntik-' + (state.name || 'hledac').toLowerCase().replace(/[^a-z0-9ěščřžýáíéúůďťňó]+/gi, '-') + '.png');
  }
  function svgToImg(svg, w, h) {
    return new Promise((res, rej) => {
      const s = svg.replace('<svg ', `<svg width="${w}" height="${h}" `);
      const img = new Image();
      img.onload = () => res(img); img.onerror = rej;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    });
  }
  async function buildReward(name) {
    const W = 1080, H = 1350;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#9fdcf0'); bg.addColorStop(0.55, '#d8f1df'); bg.addColorStop(0.551, '#6f9e58'); bg.addColorStop(1, '#2f6b45');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(880, 190, 90, 0, 7); g.fill();
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#e3b341'; g.lineWidth = 14; g.lineJoin = 'round';
    g.beginPath(); g.roundRect(60, 60, W - 120, 250, 40); g.fill(); g.stroke();
    g.fillStyle = '#b5596c'; g.textAlign = 'center';
    g.font = '800 70px "Trebuchet MS", sans-serif'; g.fillText('Pomohl/a jsi najít', W / 2, 160);
    g.fillStyle = '#2f6b45'; g.font = '800 96px "Trebuchet MS", sans-serif'; g.fillText('Puntíka!', W / 2, 262);
    try {
      const [an, pu, tr] = await Promise.all([
        svgToImg(ART.anezka({ mood: 'happy', leash: false }), 400, 720),
        svgToImg(ART.puntik(), 420, 340),
        svgToImg(ART.strom({ peek: false }), 520, 730),
      ]);
      g.drawImage(tr, 520, 380, 520, 730);
      g.drawImage(an, 180, 480, 400, 720);
      g.drawImage(pu, 560, 880, 420, 340);
      const paw = await svgToImg(ART.items.tlapka(), 130, 130);
      for (let i = 0; i < 3; i++) g.drawImage(paw, W / 2 - 215 + i * 150, 330, 130, 130);
    } catch (e) {}
    g.fillStyle = '#fff'; g.font = '800 84px "Trebuchet MS", sans-serif';
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 8;
    g.fillText(name, W / 2, 1290);
    return c.toDataURL('image/png');
  }

  // ---------- start ----------
  function initStartArt() {
    $('start-art').innerHTML = ART.anezka({ mood: 'happy', leash: true }) + '<span class="pup">' + ART.puntik() + '</span>';
    const pup = $('start-art').querySelector('.pup'); pup.style.height = '36%'; pup.firstElementChild.style.height = '100%';
  }
  async function beginGame(resume) {
    audioCtx();                       // odemkne zvuk (iOS)
    if (!resume) { state = { name: $('in-name').value.trim(), step: 0, paws: 0, started: true }; store.save(); }
    await askSensorPermission();
    startCompass(); startGPS();
    // krátké zahřátí řeči (nutí prohlížeč načíst hlasy)
    try { speechSynthesis.getVoices(); } catch (e) {}
    if (state.step >= STORY.stations.length) return finish();
    goWalk();
  }
  $('btn-start').addEventListener('click', () => beginGame(false));
  $('btn-continue').addEventListener('click', () => beginGame(true));
  $('btn-hello').addEventListener('click', () => { audioCtx(); runScene(state.step); });
  $('btn-manual').addEventListener('click', () => { audioCtx(); arrive(); });
  $('btn-again').addEventListener('click', () => { store.clear(); location.href = location.pathname; });

  // ---------- správcovský režim ----------
  let adminCapture = null; // {i, fixes:[]}
  function renderAdmin() {
    $('admin-gps').textContent = pos ? `GPS: ${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)} (přesnost ±${Math.round(pos.acc)} m)` : 'Čekám na GPS…';
    const list = $('admin-list');
    if (!list.dataset.built) {
      list.dataset.built = '1';
      list.innerHTML = '';
      stations.forEach((s, i) => {
        const row = document.createElement('div'); row.className = 'arow'; row.dataset.i = i;
        row.innerHTML = `<div class="nm">${i + 1}. ${s.name}</div><div class="st"></div><button>Uložit tady</button>
          <label>Okruh <input type="number" min="8" max="60" value="${s.radius || 20}"> m</label>`;
        row.querySelector('button').onclick = () => captureStation(i);
        row.querySelector('input').onchange = (e) => { s.radius = Math.max(8, Math.min(60, +e.target.value || 20)); };
        list.appendChild(row);
      });
    }
    [...list.children].forEach((row, i) => {
      const s = stations[i];
      let t = hasCoords(s) ? `${s.lat.toFixed(6)}, ${s.lng.toFixed(6)}` : 'zatím neuloženo';
      if (hasCoords(s) && pos) t += ` · od vás ${Math.round(haversine(pos, s))} m`;
      if (adminCapture && adminCapture.i === i) t = `Měřím… ${adminCapture.fixes.length}/6`;
      row.querySelector('.st').textContent = t;
    });
  }
  function captureStation(i) {
    if (!pos) { $('admin-msg').textContent = 'Zatím nemám GPS signál.'; return; }
    adminCapture = { i, fixes: [] };
    const iv = setInterval(() => {
      if (pos) adminCapture.fixes.push({ ...pos });
      if (adminCapture.fixes.length >= 6) {
        clearInterval(iv);
        const f = adminCapture.fixes;
        const w = f.map((x) => 1 / Math.max(5, x.acc));
        const sw = w.reduce((a, b) => a + b, 0);
        stations[i].lat = f.reduce((a, x, k) => a + x.lat * w[k], 0) / sw;
        stations[i].lng = f.reduce((a, x, k) => a + x.lng * w[k], 0) / sw;
        adminCapture = null;
        $('admin-msg').textContent = `Stanoviště ${i + 1} uloženo v telefonu. Nezapomeňte „Odeslat na server“.`;
        renderAdmin();
      } else renderAdmin();
    }, 1000);
  }
  async function adminSend() {
    const payload = { password: $('admin-pass').value, stations };
    try {
      const r = await fetch('save.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const j = await r.json();
      $('admin-msg').textContent = j.ok ? 'Uloženo na server.' : 'Chyba: ' + j.error;
    } catch (e) { $('admin-msg').textContent = 'Tento web neumí ukládat. Použijte „Stáhnout stations.json“.'; }
  }
  $('admin-send').addEventListener('click', adminSend);
  $('admin-dl').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ stations }, null, 2) + '\n'], { type: 'application/json' });
    const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = 'stations.json';
    document.body.appendChild(l); l.click(); l.remove();
    $('admin-msg').textContent = 'Soubor stations.json je stažený. Nahraďte jím starý ve složce hry a web znovu nahrajte.';
  });
  $('admin-copy').addEventListener('click', async () => {
    const txt = JSON.stringify({ stations }, null, 2);
    try { await navigator.clipboard.writeText(txt); $('admin-msg').textContent = 'JSON zkopírován.'; } catch (e) { $('admin-msg').textContent = txt; }
  });
  $('admin-close').addEventListener('click', () => { location.href = location.pathname; });

  // ---------- spuštění ----------
  async function init() {
    initStartArt();
    try {
      const r = await fetch('stations.json?' + Date.now());
      stations = (await r.json()).stations;
    } catch (e) { stations = STORY.stations.map((s, i) => ({ id: i + 1, name: s.title, lat: null, lng: null, radius: 20 })); }
    // počet stanovišť musí sedět s příběhem
    while (stations.length < STORY.stations.length) stations.push({ id: stations.length + 1, name: STORY.stations[stations.length].title, lat: null, lng: null, radius: 20 });
    if (ADMIN) { startGPS(); show('s-admin'); renderAdmin(); return; }
    const saved = store.load();
    if (saved && saved.started && saved.step > 0) {
      state = saved;
      $('btn-continue').hidden = false;
      $('in-name').value = saved.name || '';
    }
    window.__game = { get state() { return state; }, stations, setPos(p) { pos = p; onPos(); }, arrive };
  }
  init();
  worldTick();
})();
