/* Zkušební režim: hra běží s předstíraným GPS, takže se dá projít u stolu.
   Zapne se adresou s ?demo=1 (nebo window.DEMO = true před načtením app.js).
   Na ostré verzi v parku nic nedělá. */
(() => {
  'use strict';
  const on = window.DEMO === true || new URLSearchParams(location.search).get('demo') === '1';
  if (!on) return;

  // Pět stanovišť zhruba po 200 m, aby si hra o souřadnice nemusela říkat serveru.
  const DEMO_ST = [
    [49.0521, 14.4413, 'Start (Anežka)'], [49.0535, 14.4430, 'Veverka'], [49.0550, 14.4440, 'Kačer u vody'],
    [49.0562, 14.4458, 'Starý zahradník'], [49.0575, 14.4475, 'Starý strom (Puntík)'],
  ].map((s, i) => ({ id: i + 1, name: s[2], lat: s[0], lng: s[1], radius: 20 }));

  const realFetch = window.fetch.bind(window);
  window.fetch = (u, ...r) => String(u).indexOf('stations.json') === 0
    ? Promise.resolve(new Response(JSON.stringify({ stations: DEMO_ST }), { headers: { 'Content-Type': 'application/json' } }))
    : realFetch(u, ...r);

  // ---- předstíraná poloha ----
  const watchers = [];
  const me = { lat: DEMO_ST[0].lat - 0.0021, lng: DEMO_ST[0].lng - 0.0012, acc: 6 };
  let heading = 20, walking = false, noisy = false;
  const rad = Math.PI / 180;
  const dist = (a, b) => {
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(x));
  };
  const bear = (a, b) => {
    const y = Math.sin((b.lng - a.lng) * rad) * Math.cos(b.lat * rad);
    const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lng - a.lng) * rad);
    return (Math.atan2(y, x) / rad + 360) % 360;
  };
  const fix = () => {
    const j = noisy ? () => (Math.random() - 0.5) * 2 * 12 / 111000 : () => 0;
    return { coords: { latitude: me.lat + j(), longitude: me.lng + j(), accuracy: noisy ? 15 : 6, heading: null }, timestamp: Date.now() };
  };
  const emit = () => watchers.forEach((cb) => { try { cb(fix()); } catch (e) {} });
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition(ok) { watchers.push(ok); setTimeout(() => ok(fix()), 50); return watchers.length; },
      clearWatch() {},
      getCurrentPosition(ok) { ok(fix()); },
    },
  });
  const sendHeading = () => {
    ['deviceorientationabsolute', 'deviceorientation'].forEach((t) => {
      try { window.dispatchEvent(new DeviceOrientationEvent(t, { alpha: (360 - heading) % 360, beta: 0, gamma: 0, absolute: true })); } catch (e) {}
    });
  };

  const game = () => window.__game;
  const target = () => { const g = game(); if (!g) return null; const s = g.stations[g.state.step]; return s && typeof s.lat === 'number' ? s : null; };
  const onWalkScreen = () => { const s = document.getElementById('s-walk'); return s && s.classList.contains('active'); };

  setInterval(() => {                       // chůze: ~28 m/s, aby 200 m trvalo asi 7 sekund
    const t = target();
    if (walking && t && onWalkScreen()) {
      const d = dist(me, t);
      if (d < 3) { walking = false; } else {
        const step = Math.min(d, 2.8), f = step / d;
        const b = bear(me, t);
        let diff = ((b - heading + 540) % 360) - 180; heading = (heading + Math.max(-25, Math.min(25, diff)) + 360) % 360;
        me.lat += (t.lat - me.lat) * f; me.lng += (t.lng - me.lng) * f;
        emit();
      }
    }
    if (!onWalkScreen()) walking = false;
  }, 100);
  setInterval(() => { emit(); sendHeading(); render(); }, 500);

  // ---- ovládací panel ----
  const css = document.createElement('style');
  css.textContent = `
  #demo-bar{position:fixed;z-index:9999;top:max(8px,env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);font:600 13px/1.3 system-ui,sans-serif;color:#fff;max-width:calc(100vw - 150px)}
  #demo-bar .pill{background:#b5463c;border:0;color:#fff;border-radius:16px;padding:7px 14px;font:inherit;box-shadow:0 2px 8px rgba(0,0,0,.4);cursor:pointer;white-space:nowrap}
  #demo-bar .panel{margin-top:8px;background:rgba(30,20,15,.94);border-radius:16px;padding:12px;display:none;flex-direction:column;gap:8px;min-width:250px;box-shadow:0 6px 20px rgba(0,0,0,.5)}
  #demo-bar.open .panel{display:flex}
  #demo-bar .row{display:flex;gap:6px;flex-wrap:wrap}
  #demo-bar .panel button{flex:1 1 auto;background:#e3b341;color:#3a2a05;border:0;border-radius:10px;padding:9px 10px;font:700 13px system-ui,sans-serif;cursor:pointer}
  #demo-bar .panel button.off{background:#6b5a4a;color:#fff}
  #demo-bar .panel button.on{background:#7fc08a}
  #demo-bar .st{font-weight:600;opacity:.95}
  #demo-bar .help{font-weight:400;font-size:12px;opacity:.8}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.id = 'demo-bar';
  bar.innerHTML = `<button class="pill" id="demo-pill">ZKUŠEBNÍ REŽIM ▾</button>
  <div class="panel">
    <div class="st" id="demo-st">…</div>
    <div class="row"><button id="demo-walk">Jít ke stanovišti</button><button id="demo-jump">Doběhnout na místo</button></div>
    <div class="row"><button id="demo-far">Vrátit se 150 m</button><button id="demo-l">◂ Otočit</button><button id="demo-r">Otočit ▸</button></div>
    <div class="row"><button id="demo-noise" class="off">Nepřesné GPS: vypnuto</button></div>
    <div class="row"><button id="demo-reset" class="off">Hrát od začátku</button></div>
    <div class="help">Poloha je předstíraná. Hra jinak běží stejně jako v parku. Hlas čte telefon, dokud nejsou nahrávky.</div>
  </div>`;
  document.body.appendChild(bar);
  const $ = (id) => document.getElementById(id);
  $('demo-pill').onclick = () => bar.classList.toggle('open');
  $('demo-walk').onclick = () => { walking = !walking; render(); };
  $('demo-jump').onclick = () => {
    const t = target(); if (!t) return;
    const d = dist(me, t) || 1, back = Math.min(1, 12 / d);
    me.lat = t.lat + (me.lat - t.lat) * back; me.lng = t.lng + (me.lng - t.lng) * back;
    heading = bear(me, t); walking = false; emit(); sendHeading(); render();
  };
  $('demo-far').onclick = () => {
    const t = target(); if (!t) return;
    const ang = ((bear(t, me) || 200) * rad);
    me.lat = t.lat + Math.cos(ang) * 150 / 111000; me.lng = t.lng + Math.sin(ang) * 150 / (111000 * Math.cos(t.lat * rad));
    heading = (bear(me, t) + 70) % 360; walking = false; emit(); sendHeading(); render();
  };
  $('demo-l').onclick = () => { heading = (heading + 330) % 360; sendHeading(); };
  $('demo-r').onclick = () => { heading = (heading + 30) % 360; sendHeading(); };
  $('demo-noise').onclick = () => { noisy = !noisy; render(); };
  $('demo-reset').onclick = () => {
    try { localStorage.removeItem('anezka-save-v1'); } catch (e) {}
    location.reload();
  };
  function render() {
    const g = game(), t = target();
    $('demo-walk').textContent = walking ? 'Zastavit chůzi' : 'Jít ke stanovišti';
    $('demo-walk').className = walking ? 'on' : '';
    $('demo-noise').textContent = 'Nepřesné GPS: ' + (noisy ? 'zapnuto (±12 m)' : 'vypnuto');
    $('demo-noise').className = noisy ? 'on' : 'off';
    let s = 'Hra ještě nezačala';
    if (g && g.state.started) s = g.state.step >= g.stations.length ? 'Hotovo, všech 5 stanovišť' : `Stanoviště ${g.state.step + 1} z ${g.stations.length}` + (t ? `, ${Math.round(dist(me, t))} m od vás` : '');
    $('demo-st').textContent = s;
  }
  render();
})();
