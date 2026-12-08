/* 3D AR zkouška (Android, WebXR). Příběh se bere ze story.js, postavičky z holo.js.
   Náhled bez AR: ar.html?preview=1&scene=0 */
(() => {
  'use strict';
  const T = window.THREE, $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);

  // ---------- scéna ----------
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000, 0);
  document.body.insertBefore(renderer.domElement, $('overlay'));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 50);
  const anchor = new T.Group(); scene.add(anchor);

  const ring = new T.Mesh(new T.RingGeometry(0.55, 0.6, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x5cc8ff, transparent: true, opacity: 0.5, side: T.DoubleSide }));
  ring.position.y = 0.005; anchor.add(ring);
  const reticle = new T.Mesh(new T.RingGeometry(0.1, 0.14, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  reticle.matrixAutoUpdate = false; reticle.visible = false; scene.add(reticle);
  const grid = new T.GridHelper(8, 16, 0x2a6a8c, 0x1a3a4f); grid.visible = false; scene.add(grid);

  let session = null, hitSource = null, xrOn = false, preview = false, placed = false;
  let sceneIdx = Math.max(0, Math.min(4, +params.get('scene') || 0));
  let actors = [], speakerName = null, runId = 0;
  const camPos = new T.Vector3();
  let orbit = { yaw: 0.35, pitch: 0.12, dist: 3.4 };

  // ---------- zvuk ----------
  let actx = null;
  function audioCtx() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(f, t0, d, type, v, to) {
    const c = audioCtx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, c.currentTime + t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, c.currentTime + t0 + d);
    g.gain.setValueAtTime(0.0001, c.currentTime + t0); g.gain.exponentialRampToValueAtTime(v || 0.2, c.currentTime + t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + d);
    o.connect(g).connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + d + 0.05);
  }
  const SFX = {
    bark(v = 0.3, t = 0) { tone(520, t, 0.16, 'sawtooth', v, 240); tone(260, t, 0.16, 'square', v * 0.6, 150); },
    bark3() { [0, 0.28, 0.56].forEach((t) => SFX.bark(0.3, t)); },
    bark_far() { SFX.bark(0.07, 0); SFX.bark(0.06, 0.3); },
    bell() { [0, 0.18, 0.36, 0.54].forEach((t) => tone(1760 + t * 400, t, 0.4, 'sine', 0.18)); },
    chime() { [660, 880, 1320].forEach((f, i) => tone(f, i * 0.12, 0.5, 'triangle', 0.2)); },
    whine() { tone(900, 0, 0.5, 'sine', 0.12, 500); },
  };
  const sfx = (n) => { if (audioCtx() && SFX[n]) SFX[n](); };

  let currentAudio = null, cancelSpeak = null;
  function speak(beat, estMs) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (done) return; done = true; cancelSpeak = null; try { speechSynthesis.cancel(); } catch (e) {}
        if (currentAudio) { currentAudio.pause(); currentAudio = null; } resolve(); };
      cancelSpeak = finish;
      const tts = () => {
        if (done) return;
        const v = STORY.voices[beat.say] || {};
        if ('speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(beat.text); u.lang = 'cs-CZ'; u.pitch = v.pitch || 1; u.rate = v.rate || 1;
          const cs = speechSynthesis.getVoices().filter((x) => /^cs/i.test(x.lang)); if (cs[0]) u.voice = cs[0];
          u.onend = () => setTimeout(finish, 350); u.onerror = () => setTimeout(finish, estMs);
          try { speechSynthesis.cancel(); speechSynthesis.speak(u); setTimeout(finish, estMs + 6000); return; } catch (e) {}
        }
        setTimeout(finish, estMs);
      };
      if (beat.a) {
        const a = new Audio('audio/' + beat.a + '.mp3'); currentAudio = a; let started = false;
        a.addEventListener('ended', () => setTimeout(finish, 250));
        a.addEventListener('error', () => { if (!started) { currentAudio = null; tts(); } });
        a.addEventListener('playing', () => { started = true; });
        a.play().catch(() => { if (!started) { currentAudio = null; tts(); } });
        setTimeout(() => { if (!started && !done) { currentAudio = null; tts(); } }, 1500);
      } else tts();
    });
  }

  // ---------- postavy ----------
  const now = () => performance.now() / 1000;
  function slotPos(name, slot) {
    if (name === 'strom') return [0, 0, -1.0];
    if (slot === 'l') return [-0.6, 0, 0.15];
    if (slot === 'r') return [0.55, 0, 0.1];
    return [0, 0, 0];
  }
  function setActors(list) {
    const names = new Set(list.map((a) => a.n));
    actors.forEach((a) => { if (!names.has(a.name) && !a.vanish) a.vanish = now(); });
    list.forEach((s) => {
      let a = actors.find((x) => x.name === s.n && !x.vanish);
      if (!a) { a = HOLO.build(s.n); a.born = now(); anchor.add(a.root); actors.push(a); }
      const p = slotPos(s.n, s.slot); a.root.position.set(p[0], 0, p[2]);
      a.root.rotation.y = s.slot === 'l' ? 0.35 : s.slot === 'r' ? -0.35 : 0;
      if (s.act === 'jump') a.hop = now();
    });
  }
  function clearActors() { actors.forEach((a) => anchor.remove(a.root)); actors = []; }

  // ---------- hra ----------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function waitTap(label) {
    return new Promise((res) => { const b = $('btn-tap'); b.textContent = label; b.hidden = false; b.onclick = () => { b.hidden = true; b.onclick = null; res(); }; });
  }
  function collect(kind, hint, sound) {
    return new Promise((res) => {
      const it = $('item'), h = $('itemhint');
      it.innerHTML = ART.items[kind](); h.textContent = hint || 'Klepni!'; it.hidden = false; h.hidden = false;
      it.onclick = () => { it.hidden = true; h.hidden = true; it.onclick = null; sfx(sound || 'chime'); res(); };
    });
  }
  async function runScene(i) {
    const my = ++runId; sceneIdx = i;
    $('end').hidden = true; $('hud').hidden = false; $('subtitle').hidden = true; $('hint').hidden = true;
    clearActors();
    for (const b of STORY.stations[i].beats) {
      if (my !== runId) return;
      if (b.show) setActors(b.show);
      else if (b.say) {
        $('who').textContent = STORY.voices[b.say].label; $('txt').textContent = b.text; $('subtitle').hidden = false;
        speakerName = b.say; await speak(b, Math.max(1500, b.text.length * 62)); speakerName = null;
      } else if (b.tap) { $('subtitle').hidden = true; await waitTap(b.tap); if (b.sfx) sfx(b.sfx); }
      else if (b.collect) { $('subtitle').hidden = true; await collect(b.collect, b.hint, b.sfx); }
      else if (b.sfx) sfx(b.sfx);
      else if (b.wait) await sleep(b.wait);
      else if (b.act === 'vanish') { actors.forEach((a) => { if (a.name !== 'strom') a.vanish = now(); }); sfx('chime'); await sleep(1700); }
    }
    if (my !== runId) return;
    $('subtitle').hidden = true;
    const last = i >= STORY.stations.length - 1;
    $('end-title').textContent = last ? 'Puntík je doma!' : 'Scéna ' + (i + 1) + ' hotová';
    $('end-text').textContent = last ? 'Celý příběh je za vámi.' : 'Další stanoviště: ' + STORY.stations[i + 1].title + '.';
    $('btn-next').hidden = last; $('end').hidden = false;
  }
  $('btn-skip').onclick = () => { if (cancelSpeak) cancelSpeak(); };
  $('btn-next').onclick = () => runScene(sceneIdx + 1);
  $('btn-again').onclick = () => runScene(sceneIdx);
  $('btn-menu').onclick = () => { runId++; if (xrOn && session) session.end(); else backToMenu(); };
  $('btn-exit').onclick = $('btn-menu').onclick;

  function backToMenu() {
    runId++; clearActors(); placed = false; preview = false; grid.visible = false; ring.visible = false;
    $('hud').hidden = true; $('end').hidden = true; $('menu').hidden = false; refreshMenu();
  }

  // ---------- nabídka ----------
  const chips = $('chips');
  STORY.stations.forEach((s, i) => {
    const c = document.createElement('button'); c.className = 'chip'; c.textContent = (i + 1) + ' ' + s.title;
    c.onclick = () => { sceneIdx = i; refreshMenu(); }; chips.appendChild(c);
  });
  function refreshMenu() { [...chips.children].forEach((c, i) => c.classList.toggle('on', i === sceneIdx)); }
  refreshMenu();

  async function supportCheck() {
    let ok = false;
    try { ok = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar')); } catch (e) {}
    if (!ok) {
      $('btn-ar').disabled = true; $('btn-ar').style.opacity = 0.45;
      $('status').textContent = !window.isSecureContext ? 'AR potřebuje adresu začínající https://.' :
        'Tento telefon nebo prohlížeč AR neumí. Na Androidu otevřete odkaz v Chrome a nainstalujte „Služby Google Play pro AR“. Náhled na obrazovce funguje vždy.';
    }
  }
  supportCheck();

  // ---------- spuštění AR ----------
  $('btn-ar').onclick = async () => {
    audioCtx();
    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: $('overlay') } });
    } catch (e) { $('status').textContent = 'AR se nepodařilo spustit: ' + (e && e.message ? e.message : e); return; }
    renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    const vs = await session.requestReferenceSpace('viewer');
    hitSource = await session.requestHitTestSource({ space: vs });
    session.addEventListener('select', onSelect);
    session.addEventListener('end', () => { xrOn = false; hitSource = null; session = null; renderer.xr.enabled = false; reticle.visible = false; backToMenu(); });
    xrOn = true; placed = false; ring.visible = false;
    $('menu').hidden = true; $('hud').hidden = false; $('hint').hidden = false;
    $('hint').textContent = 'Pomalu míři telefonem na zem. Až se objeví bílý kroužek, klepněte.';
    ['btn-skip', 'btn-exit', 'btn-tap', 'item', 'btn-next', 'btn-again', 'btn-menu'].forEach((id) =>
      $(id).addEventListener('beforexrselect', (e) => e.preventDefault()));
  };
  function onSelect() {
    if (placed || !reticle.visible) return;
    placed = true;
    const p = new T.Vector3().setFromMatrixPosition(reticle.matrix);
    camera.getWorldPosition(camPos);
    anchor.position.copy(p); anchor.rotation.y = Math.atan2(camPos.x - p.x, camPos.z - p.z);
    ring.visible = true; reticle.visible = false; $('hint').hidden = true; sfx('chime');
    runScene(sceneIdx);
  }

  // ---------- náhled bez AR ----------
  function startPreview() {
    audioCtx(); preview = true; placed = true; xrOn = false;
    anchor.position.set(0, 0, 0); anchor.rotation.y = 0; ring.visible = true; grid.visible = true;
    $('menu').hidden = true; $('hud').hidden = false; $('hint').hidden = false;
    $('hint').textContent = 'Náhled: tažením otáčíte pohled, kolečkem přibližujete.';
    renderer.setClearColor(0x0c1c2a, 1);
    runScene(sceneIdx);
  }
  $('btn-prev').onclick = startPreview;
  let drag = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('pointermove', (e) => { if (!drag || !preview) return;
    orbit.yaw -= (e.clientX - drag.x) * 0.006; orbit.pitch = Math.max(-0.2, Math.min(1.1, orbit.pitch + (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('wheel', (e) => { if (preview) orbit.dist = Math.max(1.5, Math.min(7, orbit.dist + e.deltaY * 0.003)); });
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

  // ---------- smyčka ----------
  let last = now();
  renderer.setAnimationLoop((_, frame) => {
    const t = now(), dt = t - last; last = t; HOLO.uTime.value = t;
    if (frame && hitSource && !placed) {
      const hits = frame.getHitTestResults(hitSource);
      if (hits.length) { const pose = hits[0].getPose(renderer.xr.getReferenceSpace()); reticle.visible = true; reticle.matrix.fromArray(pose.transform.matrix); }
      else reticle.visible = false;
    }
    if (preview) {
      camera.position.set(Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist, 0.8 + Math.sin(orbit.pitch) * orbit.dist, Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist);
      camera.lookAt(0, 0.7, 0);
    }
    camera.getWorldPosition(camPos);
    const ground = anchor.getWorldPosition(new T.Vector3()).y;
    for (let i = actors.length - 1; i >= 0; i--) {
      const a = actors[i];
      // postavy se pomalu otáčejí hlavou za kamerou (jen otočení kolem svislé osy)
      const w = a.root.getWorldPosition(new T.Vector3());
      const target = Math.atan2(camPos.x - w.x, camPos.z - w.z) - anchor.rotation.y;
      a.root.rotation.y += (Math.atan2(Math.sin(target - a.root.rotation.y), Math.cos(target - a.root.rotation.y))) * Math.min(1, dt * 1.5) * (a.name === 'strom' ? 0 : 0.6);
      const gone = HOLO.update(a, t, dt, speakerName === a.name, 0);
      if (gone) { anchor.remove(a.root); actors.splice(i, 1); }
    }
    ring.material.opacity = 0.35 + 0.15 * Math.sin(t * 2);
    renderer.render(scene, camera);
  });

  if (params.get('preview') === '1') setTimeout(startPreview, 100);
  window.__ar = { get actors() { return actors; }, runScene };
})();
