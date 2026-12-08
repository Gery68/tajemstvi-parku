/* 3D postavičky v hologramovém stylu, poskládané z jednoduchých těles (není potřeba žádný 3D model).
   Všechny stojí na zemi (y = 0) a čelem k ose +z. Výška je v metrech. */
window.HOLO = (() => {
  const T = window.THREE;
  const uTime = { value: 0 };

  const VERT = `
    uniform float uBaseY; uniform float uHeight;
    varying vec3 vN; varying vec3 vV; varying float vY;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vY = (wp.y - uBaseY) / uHeight;
      vN = normalize(normalMatrix * normal);
      vec4 mv = viewMatrix * wp;
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`;
  const FRAG = `
    uniform vec3 uColor; uniform float uTime; uniform float uReveal; uniform float uAlpha; uniform float uBright;
    varying vec3 vN; varying vec3 vV; varying float vY;
    void main() {
      if (vY > uReveal) discard;
      float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
      float scan = 0.5 + 0.5 * sin(vY * 220.0 - uTime * 2.5);
      float edge = smoothstep(uReveal - 0.05, uReveal, vY) * step(vY, uReveal) * step(uReveal, 0.999);
      float flick = 0.94 + 0.06 * sin(uTime * 40.0);
      float a = (0.20 + f * 0.70 + scan * 0.10 + edge * 0.7 + uBright) * flick * uAlpha;
      vec3 c = uColor * (0.85 + f * 0.8 + edge) + vec3(0.30) * uBright;
      gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
    }`;

  function mat(color, height, bright) {
    return new T.ShaderMaterial({
      uniforms: { uColor: { value: new T.Color(color) }, uTime, uReveal: { value: 0 }, uAlpha: { value: 1 },
        uBright: { value: bright || 0 }, uBaseY: { value: 0 }, uHeight: { value: height } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: T.AdditiveBlending, side: T.DoubleSide,
    });
  }
  function add(parent, geo, m, x, y, z, rx, ry, rz) {
    const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(o); return o;
  }
  const cyl = (a, b, h, s) => new T.CylinderGeometry(a, b, h, s || 20);
  const sph = (r, s) => new T.SphereGeometry(r, s || 20, 16);
  const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 10);
  const pivot = (parent, x, y, z) => { const p = new T.Group(); p.position.set(x, y, z); parent.add(p); return p; };
  const done = (g, h, mats, parts, name) => ({ name, root: g, height: h, mats, parts: parts || {}, born: 0 });

  const B = {
    anezka() {
      const h = 1.35, m = mat('#5cc8ff', h), dress = mat('#ff7aa8', h, 0.05), hair = mat('#3f7bd8', h), eye = mat('#ffffff', h, 1.3);
      const g = new T.Group();
      add(g, cyl(0.10, 0.31, 0.62, 28), dress, 0, 0.34, 0);                 // sukně
      add(g, cyl(0.085, 0.105, 0.30, 20), m, 0, 0.80, 0);                    // živůtek
      add(g, cap(0.024, 0.14), m, -0.06, 0.07, 0); add(g, cap(0.024, 0.14), m, 0.06, 0.07, 0);
      const head = pivot(g, 0, 1.08, 0);
      add(head, sph(0.135, 28), m, 0, 0, 0);
      add(head, new T.SphereGeometry(0.145, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.012, -0.004);
      add(head, cap(0.035, 0.12), hair, -0.15, -0.07, 0, 0, 0, 0.18); add(head, cap(0.035, 0.12), hair, 0.15, -0.07, 0, 0, 0, -0.18);
      add(head, new T.ConeGeometry(0.05, 0.10, 12), dress, -0.07, 0.15, 0.02, 0, 0, Math.PI / 2 + 0.3);
      add(head, new T.ConeGeometry(0.05, 0.10, 12), dress, 0.07, 0.15, 0.02, 0, 0, -Math.PI / 2 - 0.3);
      add(head, sph(0.017, 10), eye, -0.048, 0.0, 0.12); add(head, sph(0.017, 10), eye, 0.048, 0.0, 0.12);
      const armL = pivot(g, -0.115, 0.91, 0), armR = pivot(g, 0.115, 0.91, 0);
      add(armL, cap(0.024, 0.20), m, -0.02, -0.14, 0.02, 0, 0, 0.12); add(armR, cap(0.024, 0.20), m, 0.02, -0.14, 0.02, 0, 0, -0.12);
      return done(g, h, [m, dress, hair, eye], { head, armL, armR }, 'anezka');
    },
    puntik() {
      const h = 0.45, m = mat('#ffb55c', h), ear = mat('#ff8a3a', h), eye = mat('#ffffff', h, 1.3), dot = mat('#ffffff', h, 0.6);
      const g = new T.Group();
      const body = add(g, sph(0.12, 22), m, 0, 0.22, 0); body.scale.set(0.9, 0.9, 1.7);
      const head = pivot(g, 0, 0.32, 0.22);
      add(head, sph(0.09, 22), m, 0, 0, 0); add(head, sph(0.05, 14), m, 0, -0.025, 0.08);
      add(head, sph(0.013, 8), eye, -0.035, 0.02, 0.075); add(head, sph(0.013, 8), eye, 0.035, 0.02, 0.075);
      add(head, cap(0.025, 0.07), ear, -0.085, -0.02, 0, 0, 0, 0.3); add(head, cap(0.025, 0.07), ear, 0.085, -0.02, 0, 0, 0, -0.3);
      add(head, sph(0.022, 10), dot, 0.095, -0.03, 0.0);                    // bílý puntík na uchu
      [[-0.06, 0.12], [0.06, 0.12], [-0.06, -0.12], [0.06, -0.12]].forEach((p) => add(g, cyl(0.022, 0.02, 0.17, 10), m, p[0], 0.085, p[1]));
      const tail = pivot(g, 0, 0.25, -0.2); add(tail, cap(0.018, 0.12), m, 0, 0.06, -0.02, -0.5, 0, 0);
      return done(g, h, [m, ear, eye, dot], { head, tail }, 'puntik');
    },
    veverka() {
      const h = 0.56, m = mat('#ff9a55', h), tailM = mat('#ffb27a', h), eye = mat('#ffffff', h, 1.3);
      const g = new T.Group();
      const body = add(g, sph(0.1, 22), m, 0, 0.2, 0); body.scale.set(1, 1.35, 0.9);
      const head = pivot(g, 0, 0.42, 0.02);
      add(head, sph(0.075, 20), m, 0, 0, 0); add(head, new T.ConeGeometry(0.025, 0.07, 8), m, -0.04, 0.085, 0); add(head, new T.ConeGeometry(0.025, 0.07, 8), m, 0.04, 0.085, 0);
      add(head, sph(0.013, 8), eye, -0.03, 0.01, 0.065); add(head, sph(0.013, 8), eye, 0.03, 0.01, 0.065);
      const tail = pivot(g, 0, 0.14, -0.1); const t1 = add(tail, sph(0.1, 20), tailM, 0, 0.17, -0.04); t1.scale.set(0.65, 1.8, 0.7);
      add(g, cap(0.02, 0.05), m, -0.05, 0.22, 0.09, 0.8, 0, 0); add(g, cap(0.02, 0.05), m, 0.05, 0.22, 0.09, 0.8, 0, 0);
      return done(g, h, [m, tailM, eye], { head, tail }, 'veverka');
    },
    kacer() {
      const h = 0.56, m = mat('#8fe6b0', h), body = mat('#cfd8dc', h), beak = mat('#ffd24d', h, 0.15), eye = mat('#ffffff', h, 1.3);
      const g = new T.Group();
      const b = add(g, sph(0.13, 22), body, 0, 0.17, 0); b.scale.set(0.85, 0.8, 1.45);
      add(g, cap(0.04, 0.12), body, 0, 0.3, 0.1, 0.2, 0, 0);
      const head = pivot(g, 0, 0.44, 0.13);
      add(head, sph(0.06, 18), m, 0, 0, 0);
      add(head, new T.ConeGeometry(0.028, 0.09, 10), beak, 0, -0.01, 0.085, Math.PI / 2, 0, 0).scale.set(1, 1, 0.5);
      add(head, sph(0.011, 8), eye, -0.03, 0.015, 0.05); add(head, sph(0.011, 8), eye, 0.03, 0.015, 0.05);
      add(g, new T.ConeGeometry(0.05, 0.12, 8), body, 0, 0.2, -0.2, -Math.PI / 2 - 0.4, 0, 0);
      return done(g, h, [m, body, beak, eye], { head }, 'kacer');
    },
    zahradnik() {
      const h = 1.6, m = mat('#8fe08a', h), coat = mat('#4fb06a', h), hat = mat('#ffd966', h, 0.05), beard = mat('#e8f4ff', h, 0.3), eye = mat('#ffffff', h, 1.3);
      const g = new T.Group();
      add(g, cyl(0.12, 0.17, 0.62, 24), coat, 0, 0.42, 0); add(g, cap(0.05, 0.4), m, -0.06, 0.2, 0); add(g, cap(0.05, 0.4), m, 0.06, 0.2, 0);
      add(g, cyl(0.105, 0.13, 0.4, 24), m, 0, 0.9, 0);
      const head = pivot(g, 0, 1.2, 0);
      add(head, sph(0.12, 24), m, 0, 0, 0);
      add(head, new T.ConeGeometry(0.1, 0.2, 16), beard, 0, -0.14, 0.05, Math.PI, 0, 0);
      add(head, cyl(0.2, 0.2, 0.02, 24), hat, 0, 0.1, 0); add(head, cyl(0.1, 0.11, 0.12, 20), hat, 0, 0.17, 0);
      add(head, sph(0.014, 8), eye, -0.045, 0.02, 0.105); add(head, sph(0.014, 8), eye, 0.045, 0.02, 0.105);
      const armL = pivot(g, -0.14, 1.0, 0), armR = pivot(g, 0.14, 1.0, 0);
      add(armL, cap(0.035, 0.3), m, -0.02, -0.18, 0.04, 0, 0, 0.1); add(armR, cap(0.035, 0.3), m, 0.02, -0.18, 0.04, 0, 0, -0.1);
      add(g, cyl(0.012, 0.012, 1.25, 8), hat, 0.35, 0.62, 0.05); add(g, new T.BoxGeometry(0.22, 0.02, 0.03), hat, 0.35, 0.03, 0.05);
      return done(g, h, [m, coat, hat, beard, eye], { head, armL, armR }, 'zahradnik');
    },
    strom() {
      const h = 2.95, m = mat('#8fe08a', h), trunk = mat('#c89a6a', h);
      const g = new T.Group();
      add(g, cyl(0.16, 0.26, 1.5, 16), trunk, 0, 0.75, 0);
      add(g, sph(0.85, 20), m, 0, 1.95, 0); add(g, sph(0.6, 18), m, -0.55, 1.6, 0.1); add(g, sph(0.62, 18), m, 0.55, 1.65, -0.05); add(g, sph(0.5, 16), m, 0, 2.4, 0);
      const a = done(g, h, [m, trunk], {}, 'strom'); a.alpha = 0.4; return a;
    },
  };

  // Jedna aktualizace za snímek. cam = pozice kamery (kvůli otáčení hlavy), talking = postava právě mluví.
  function update(a, t, dt, talking, base) {
    const k = Math.min(1, (t - a.born) / 1.1);                   // materializace odspoda nahoru
    const reveal = a.vanish ? Math.max(0, 1 - (t - a.vanish) / 1.4) : k;
    const y0 = a.root.getWorldPosition(new T.Vector3()).y;
    a.mats.forEach((m) => { m.uniforms.uReveal.value = a.vanish ? 1 : reveal; m.uniforms.uBaseY.value = y0;
      m.uniforms.uAlpha.value = (a.vanish ? reveal : 1) * (a.alpha || 1); });
    const p = a.parts, s = t * 1;
    a.root.position.y = base + 0.012 * Math.sin(t * 2 + a.born);
    if (p.head) p.head.rotation.x = talking ? Math.sin(t * 11) * 0.14 : Math.sin(t * 1.3) * 0.03;
    if (p.armR && a.name === 'anezka') p.armR.rotation.z = a.waving ? -2.4 + Math.sin(t * 9) * 0.4 : -0.05;
    if (p.armL && a.name === 'anezka') p.armL.rotation.z = 0.05;
    if (p.armR && a.name === 'zahradnik') p.armR.rotation.z = talking ? -0.5 + Math.sin(t * 6) * 0.2 : 0;
    if (p.tail) p.tail.rotation.y = Math.sin(t * 12) * 0.45;
    if (a.hop) { const q = (t - a.hop) / 0.8; a.root.position.y = base + (q < 1 ? Math.abs(Math.sin(q * Math.PI * 2)) * 0.25 : 0); }
    return a.vanish && (t - a.vanish) > 1.4;
  }

  return { build: (name) => B[name](), update, uTime };
})();
