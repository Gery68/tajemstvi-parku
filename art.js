/* Postavičky a předměty jako SVG. Každá funkce vrací text SVG. */
window.ART = (() => {
  const shadow = (cx, cy, rx) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * 0.14}" fill="rgba(0,0,0,.22)"/>`;

  function anezka({ mood = 'sad', leash = true } = {}) {
    const brows = mood === 'happy'
      ? `<path d="M78 72 Q85 66 92 70" /><path d="M108 70 Q115 66 122 72" />`
      : `<path d="M78 73 L92 68" /><path d="M108 68 L122 73" />`;
    const mouth = mood === 'happy'
      ? `<path d="M89 99 Q100 113 111 99 Q100 104 89 99Z" fill="#8a3b3b"/>`
      : `<ellipse cx="100" cy="103" rx="4.5" ry="2.6" fill="#8a3b3b"/>`;
    const leashSvg = leash
      ? `<path d="M150 204 Q164 262 142 300 Q132 318 148 322" stroke="#7a3e1d" stroke-width="3" fill="none" stroke-linecap="round"/>
         <circle cx="152" cy="324" r="7" stroke="#7a3e1d" stroke-width="3" fill="none"/>`
      : '';
    return `<svg viewBox="0 0 200 360" xmlns="http://www.w3.org/2000/svg">
  ${shadow(100, 346, 64)}
  <path d="M66 90 Q56 140 64 176" stroke="#7b4a2b" stroke-width="14" fill="none" stroke-linecap="round"/>
  <path d="M134 90 Q144 140 136 176" stroke="#7b4a2b" stroke-width="14" fill="none" stroke-linecap="round"/>
  <circle cx="64" cy="180" r="6" fill="#4f7cac"/><circle cx="136" cy="180" r="6" fill="#4f7cac"/>
  <ellipse cx="82" cy="338" rx="13" ry="7" fill="#3b2a20"/><ellipse cx="118" cy="338" rx="13" ry="7" fill="#3b2a20"/>
  <path d="M64 175 Q48 260 28 334 Q100 346 172 334 Q152 260 136 175Z" fill="#b5596c"/>
  <path d="M33 316 Q100 330 167 316 L171 330 Q100 344 29 330Z" fill="#8f4153"/>
  <path d="M80 180 Q74 250 70 312 Q100 320 130 312 Q126 250 120 180Z" fill="#fffaf0" stroke="#e2d3bd" stroke-width="2"/>
  <path d="M88 250 h24 v14 q-12 7 -24 0z" fill="none" stroke="#e2d3bd" stroke-width="2"/>
  <path d="M70 124 Q100 116 130 124 L136 180 Q100 188 64 180Z" fill="#b5596c"/>
  <path d="M64 176 Q100 186 136 176 L136 186 Q100 196 64 186Z" fill="#4f7cac"/>
  <ellipse cx="62" cy="134" rx="16" ry="18" fill="#c8697d"/>
  <path d="M58 146 Q48 175 52 198" stroke="#b5596c" stroke-width="13" stroke-linecap="round" fill="none"/>
  <circle cx="52" cy="203" r="7" fill="#f7d9c4"/>
  <g class="arm-r">
    <ellipse cx="138" cy="134" rx="16" ry="18" fill="#c8697d"/>
    <path d="M142 146 Q154 172 150 196" stroke="#b5596c" stroke-width="13" stroke-linecap="round" fill="none"/>
    <circle cx="150" cy="202" r="7" fill="#f7d9c4"/>
    ${leashSvg}
  </g>
  <rect x="92" y="106" width="16" height="18" fill="#f7d9c4"/>
  <path d="M80 120 Q100 136 120 120 Q113 133 100 135 Q87 133 80 120Z" fill="#fffaf0"/>
  <circle cx="64" cy="88" r="6" fill="#f2c9b0"/><circle cx="136" cy="88" r="6" fill="#f2c9b0"/>
  <circle cx="100" cy="82" r="36" fill="#f7d9c4"/>
  <path d="M63 86 Q60 44 100 42 Q140 44 137 86 Q130 62 100 60 Q70 62 63 86Z" fill="#7b4a2b"/>
  <path d="M100 44 L100 60" stroke="#5e3820" stroke-width="2"/>
  <path d="M100 46 L80 33 L82 58Z M100 46 L120 33 L118 58Z" fill="#4f7cac"/>
  <circle cx="100" cy="46" r="6" fill="#3d6591"/>
  <g class="eyes" style="transform-origin:100px 84px">
    <ellipse cx="86" cy="84" rx="5" ry="6.5" fill="#2b1d16"/><ellipse cx="114" cy="84" rx="5" ry="6.5" fill="#2b1d16"/>
    <circle cx="88" cy="81.5" r="1.8" fill="#fff"/><circle cx="116" cy="81.5" r="1.8" fill="#fff"/>
  </g>
  <g stroke="#5e3820" stroke-width="2.6" fill="none" stroke-linecap="round">${brows}</g>
  <circle cx="77" cy="96" r="6" fill="#f0a3a3" opacity=".6"/><circle cx="123" cy="96" r="6" fill="#f0a3a3" opacity=".6"/>
  <g class="mouth" style="transform-origin:100px 103px">${mouth}</g>
</svg>`;
  }

  function veverka() {
    return `<svg viewBox="0 0 220 230" xmlns="http://www.w3.org/2000/svg">
  <path d="M0 202 Q110 186 220 196 L220 212 Q110 204 0 218Z" fill="#6b4a2f"/>
  <path d="M170 198 Q190 170 214 176" stroke="#6b4a2f" stroke-width="7" fill="none" stroke-linecap="round"/>
  <ellipse cx="206" cy="170" rx="14" ry="8" fill="#5f8f4e"/><ellipse cx="20" cy="194" rx="16" ry="8" fill="#5f8f4e"/>
  <g class="tail" style="transform-origin:124px 176px">
    <path d="M118 182 Q196 176 190 110 Q184 54 138 46 Q176 84 154 114 Q138 136 116 140Z" fill="#c8642c"/>
    <path d="M130 170 Q178 160 174 112 Q170 80 150 64 Q166 96 150 120 Q140 136 124 144Z" fill="#e08a4a"/>
  </g>
  <ellipse cx="100" cy="152" rx="34" ry="42" fill="#d9773a"/>
  <ellipse cx="96" cy="162" rx="20" ry="28" fill="#f4d3a8"/>
  <ellipse cx="80" cy="194" rx="14" ry="6" fill="#b85f2a"/><ellipse cx="114" cy="194" rx="14" ry="6" fill="#b85f2a"/>
  <path d="M76 72 L70 42 L90 64Z" fill="#c8642c"/><path d="M108 64 L118 38 L122 70Z" fill="#c8642c"/>
  <circle cx="96" cy="92" r="28" fill="#d9773a"/>
  <ellipse cx="98" cy="104" rx="14" ry="10" fill="#f4d3a8"/>
  <g class="eyes" style="transform-origin:98px 86px">
    <ellipse cx="86" cy="86" rx="5" ry="6" fill="#2b1d16"/><ellipse cx="110" cy="86" rx="5" ry="6" fill="#2b1d16"/>
    <circle cx="88" cy="84" r="1.7" fill="#fff"/><circle cx="112" cy="84" r="1.7" fill="#fff"/>
  </g>
  <circle cx="98" cy="100" r="3.6" fill="#3a2418"/>
  <g class="mouth" style="transform-origin:98px 108px"><ellipse cx="98" cy="108" rx="3.5" ry="2" fill="#7a2e24"/></g>
  <circle cx="78" cy="100" r="4.5" fill="#f0a3a3" opacity=".6"/><circle cx="118" cy="100" r="4.5" fill="#f0a3a3" opacity=".6"/>
  <path d="M88 128 Q96 120 104 128 L104 138 Q96 146 88 138Z" fill="#a0602c"/>
  <path d="M86 128 Q96 118 106 128" stroke="#6b3f1c" stroke-width="5" fill="none" stroke-linecap="round"/>
  <circle cx="84" cy="134" r="6" fill="#c8642c"/><circle cx="108" cy="134" r="6" fill="#c8642c"/>
</svg>`;
  }

  function kacer() {
    return `<svg viewBox="0 0 220 200" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="110" cy="182" rx="108" ry="14" fill="#7fb7c9" opacity=".75"/>
  <path d="M30 182 Q50 176 70 182 M140 184 Q160 178 182 184" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>
  <g transform="translate(220,0) scale(-1,1)">
    <path d="M178 122 Q196 106 192 96 Q200 112 190 130Z" fill="#222"/>
    <path d="M40 142 Q40 102 100 106 Q170 102 190 122 Q205 134 186 152 Q150 174 90 172 Q40 170 40 142Z" fill="#c4bfb3"/>
    <path d="M84 124 Q132 112 172 134 Q132 152 92 148Z" fill="#8f8a7e"/>
    <path d="M120 134 Q140 138 160 134" stroke="#4a6fa5" stroke-width="5" fill="none"/>
    <ellipse cx="64" cy="136" rx="26" ry="28" fill="#7a4a34"/>
    <path d="M50 92 Q46 110 54 120 L74 118 Q72 102 72 92Z" fill="#2f6b45"/>
    <path d="M52 114 Q63 120 74 113" stroke="#fff" stroke-width="5" fill="none"/>
    <ellipse cx="60" cy="78" rx="24" ry="22" fill="#2f6b45"/>
    <path d="M40 76 Q22 78 14 88 Q30 90 42 86Z" fill="#e8b93a"/>
    <g class="mouth" style="transform-origin:40px 88px"><path d="M40 87 Q26 91 18 91 Q30 96 41 92Z" fill="#cf9a22"/></g>
    <g class="eyes" style="transform-origin:54px 72px">
      <circle cx="54" cy="72" r="4" fill="#1b1b1b"/><circle cx="55.5" cy="70.5" r="1.4" fill="#fff"/>
    </g>
    <path d="M46 64 Q54 60 62 64" stroke="#1e4a2f" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;
  }

  function zahradnik() {
    return `<svg viewBox="0 0 200 360" xmlns="http://www.w3.org/2000/svg">
  ${shadow(100, 346, 66)}
  <path d="M36 112 L36 340" stroke="#8a5a34" stroke-width="6" stroke-linecap="round"/>
  <path d="M14 110 H58" stroke="#5c5c5c" stroke-width="6" stroke-linecap="round"/>
  <path d="M18 110 v-14 M28 110 v-14 M38 110 v-14 M48 110 v-14 M56 110 v-14" stroke="#5c5c5c" stroke-width="3.5" stroke-linecap="round"/>
  <ellipse cx="84" cy="338" rx="15" ry="8" fill="#3b2a20"/><ellipse cx="118" cy="338" rx="15" ry="8" fill="#3b2a20"/>
  <path d="M72 230 L70 334 H96 L100 250 L104 334 H130 L128 230Z" fill="#7a5a3c"/>
  <path d="M66 136 Q100 124 134 136 L140 240 Q100 250 60 240Z" fill="#6d8fb3"/>
  <path d="M74 150 Q100 146 126 150 L132 300 Q100 308 68 300Z" fill="#4f7a4a"/>
  <path d="M86 236 h28 v18 q-14 6 -28 0z" fill="none" stroke="#3e6339" stroke-width="2.5"/>
  <path d="M66 142 Q46 176 40 206" stroke="#6d8fb3" stroke-width="15" stroke-linecap="round" fill="none"/>
  <circle cx="38" cy="210" r="8" fill="#efc9a8"/>
  <path d="M134 142 Q154 176 150 204" stroke="#6d8fb3" stroke-width="15" stroke-linecap="round" fill="none"/>
  <circle cx="150" cy="210" r="8" fill="#efc9a8"/>
  <rect x="91" y="114" width="18" height="20" fill="#efc9a8"/>
  <circle cx="100" cy="94" r="32" fill="#efc9a8"/>
  <circle cx="68" cy="96" r="6" fill="#e3b693"/><circle cx="132" cy="96" r="6" fill="#e3b693"/>
  <path d="M70 98 Q72 144 100 150 Q128 144 130 98 Q120 116 100 116 Q80 116 70 98Z" fill="#f2f1ec"/>
  <path d="M84 108 Q100 100 116 108 Q108 114 100 110 Q92 114 84 108Z" fill="#e6e4dc"/>
  <g class="mouth" style="transform-origin:100px 118px"><ellipse cx="100" cy="118" rx="5" ry="2.6" fill="#7a3b30"/></g>
  <circle cx="100" cy="100" r="6.5" fill="#e3a98a"/>
  <g class="eyes" style="transform-origin:100px 88px">
    <circle cx="88" cy="88" r="3.4" fill="#2b1d16"/><circle cx="112" cy="88" r="3.4" fill="#2b1d16"/>
  </g>
  <path d="M80 80 Q88 74 95 80 M105 80 Q112 74 120 80" stroke="#f2f1ec" stroke-width="4" fill="none" stroke-linecap="round"/>
  <ellipse cx="100" cy="68" rx="52" ry="10" fill="#d8b45a"/>
  <path d="M74 68 Q76 36 100 36 Q124 36 126 68Z" fill="#e3c36e"/>
  <path d="M75 60 Q100 66 125 60 L125 67 Q100 72 75 67Z" fill="#b5463c"/>
</svg>`;
  }

  function puntik() {
    return `<svg viewBox="0 0 160 130" xmlns="http://www.w3.org/2000/svg">
  ${shadow(80, 120, 52)}
  <g class="tail" style="transform-origin:34px 72px">
    <path d="M34 72 Q16 52 22 34" stroke="#8a5a34" stroke-width="9" stroke-linecap="round" fill="none"/>
  </g>
  <rect x="44" y="88" width="13" height="30" rx="6" fill="#8a5a34"/>
  <rect x="90" y="88" width="13" height="30" rx="6" fill="#8a5a34"/>
  <ellipse cx="70" cy="80" rx="40" ry="24" fill="#a86b3c"/>
  <rect x="56" y="92" width="13" height="27" rx="6" fill="#a86b3c"/>
  <rect x="100" y="92" width="13" height="27" rx="6" fill="#a86b3c"/>
  <ellipse cx="72" cy="88" rx="22" ry="10" fill="#c48a5a"/>
  <path d="M98 36 Q86 50 92 72 Q100 66 104 50Z" fill="#6e4224"/>
  <circle cx="112" cy="54" r="25" fill="#a86b3c"/>
  <ellipse cx="132" cy="64" rx="15" ry="11" fill="#c48a5a"/>
  <circle cx="144" cy="59" r="5.5" fill="#2b1d16"/>
  <g class="mouth" style="transform-origin:134px 72px"><ellipse cx="134" cy="75" rx="5" ry="4" fill="#e77b8a"/></g>
  <g class="eyes" style="transform-origin:120px 48px">
    <circle cx="120" cy="48" r="4.2" fill="#2b1d16"/><circle cx="121.5" cy="46.5" r="1.4" fill="#fff"/>
  </g>
  <g class="ear" style="transform-origin:104px 34px">
    <path d="M106 32 Q88 30 86 58 Q98 64 110 46Z" fill="#7a4a28"/>
    <circle cx="96" cy="46" r="5.5" fill="#fffaf0"/>
  </g>
</svg>`;
  }

  function strom({ peek = true } = {}) {
    return `<svg viewBox="0 0 300 420" xmlns="http://www.w3.org/2000/svg">
  ${shadow(150, 404, 130)}
  <path d="M120 400 Q130 300 124 230 L176 230 Q170 300 182 400Z" fill="#6b4a2f"/>
  <path d="M120 398 Q84 396 58 406 Q96 380 126 376Z M182 398 Q220 394 246 406 Q206 380 176 376Z" fill="#6b4a2f"/>
  <path d="M140 300 Q146 330 140 360" stroke="#55391f" stroke-width="4" fill="none"/>
  <circle cx="150" cy="140" r="96" fill="#4e7f46"/>
  <circle cx="84" cy="180" r="62" fill="#5f8f4e"/><circle cx="218" cy="176" r="64" fill="#5f8f4e"/>
  <circle cx="150" cy="78" r="60" fill="#6b9c58"/><circle cx="112" cy="118" r="40" fill="#78a864" opacity=".8"/>
  ${peek ? `<g class="ear-peek" style="transform-origin:206px 400px">
    <path d="M200 402 Q206 370 226 372 Q232 392 214 404Z" fill="#7a4a28"/>
    <circle cx="214" cy="386" r="5" fill="#fffaf0"/>
  </g>` : ''}
</svg>`;
  }

  function tlapka(color = '#6b4a2f', drops = false) {
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="50" cy="64" rx="22" ry="19" fill="${color}"/>
  <ellipse cx="24" cy="40" rx="9" ry="12" fill="${color}" transform="rotate(-20 24 40)"/>
  <ellipse cx="40" cy="24" rx="9" ry="12" fill="${color}"/>
  <ellipse cx="60" cy="24" rx="9" ry="12" fill="${color}"/>
  <ellipse cx="76" cy="40" rx="9" ry="12" fill="${color}" transform="rotate(20 76 40)"/>
  ${drops ? `<path d="M84 70 q6 9 0 12 q-6 -3 0 -12Z M14 72 q5 8 0 10 q-5 -2 0 -10Z" fill="#7fc0e0"/>` : ''}
</svg>`;
  }

  function obojek() {
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="50" cy="44" rx="34" ry="26" fill="none" stroke="#b5463c" stroke-width="10"/>
  <ellipse cx="50" cy="44" rx="34" ry="26" fill="none" stroke="#d4675c" stroke-width="3" stroke-dasharray="4 7"/>
  <circle cx="50" cy="76" r="13" fill="#e3b341"/>
  <path d="M38 78 h24" stroke="#b58a22" stroke-width="2.5"/>
  <circle cx="50" cy="84" r="2.6" fill="#7a5a12"/>
  <circle cx="45" cy="71" r="3" fill="#fff3c4"/>
</svg>`;
  }

  const items = {
    tlapka: () => tlapka('#6b4a2f'),
    mokra: () => tlapka('#3f86b3', true),
    obojek,
  };

  return { anezka, veverka, kacer, zahradnik, puntik, strom, items,
    byName(name, opts) { return ({ anezka, veverka, kacer, zahradnik, puntik, strom })[name](opts); } };
})();
