/* ============================================================
   Art — top-down desk scene, tidy targets, draggable items,
   eraser crumbs and the little vacuum, all drawn as SVG.
   ============================================================ */
const Art = (() => {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const INK = '#2A2338';
  const FONT = '"ZCOOL KuaiLe","PingFang SC",sans-serif';

  const P = { x: 1032, y: 198 };             // pen cup centre
  const B = { x: 1056, y: 480 };             // trash bin centre
  const DOCK = { x: 1004, y: 706, rot: -6, sc: 0.84 };  // vacuum mouth when parked
  const MATS = {
    book:     { x: 84,  y: 106, w: 222, h: 238, fill: '#c9efe3' },
    notebook: { x: 322, y: 106, w: 316, h: 240, fill: '#ffe9a8' },
    ruler:    { x: 654, y: 106, w: 262, h: 86,  fill: '#ffd7dd' }
  };

  /* ---------- tiny shape helpers ---------- */
  function sparkle(x, y, r) {
    const k = r * 0.2;
    return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`;
  }
  function heart(cx, cy, r) {
    const f = n => +n.toFixed(1);
    return `M${f(cx)} ${f(cy + r * 0.9)}C${f(cx - r * 1.3)} ${f(cy - r * 0.1)} ${f(cx - r * 0.7)} ${f(cy - r)} ${f(cx)} ${f(cy - r * 0.4)}C${f(cx + r * 0.7)} ${f(cy - r)} ${f(cx + r * 1.3)} ${f(cy - r * 0.1)} ${f(cx)} ${f(cy + r * 0.9)}Z`;
  }
  // Upright stacked characters (portrait book labels) centred on (x, cy).
  function vtext(x, cy, str, fs, attrs = '') {
    const step = fs + 3, y0 = cy - (str.length - 1) * step / 2;
    return str.split('').map((ch, i) =>
      `<text x="${x}" y="${(y0 + i * step).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family='${FONT}' font-size="${fs}" ${attrs}>${ch}</text>`
    ).join('');
  }
  function pill(x, y, text, w = 88) {
    return `<g transform="translate(${x} ${y})">
      <rect x="${-w / 2}" y="-17" width="${w}" height="33" rx="16" fill="#fffdf5" stroke="${INK}" stroke-width="3.6"/>
      <text y="8" text-anchor="middle" font-family='${FONT}' font-size="21" fill="${INK}">${text}</text>
    </g>`;
  }
  function mat(m, name) {
    return `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" rx="24" fill="${m.fill}" stroke="${INK}" stroke-width="4.5"/>
      <rect x="${m.x + 10}" y="${m.y + 10}" width="${m.w - 20}" height="${m.h - 20}" rx="16" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="2 11" stroke-linecap="round" opacity=".85"/>
      ${pill(m.x + m.w / 2, m.y - 2, name, 88)}`;
  }

  /* ---------- background: wall, desk, mats, pads ---------- */
  function bgMarkup() {
    const grains = [
      'M30 170q140 -20 290 -4t310 2',
      'M120 322q160 16 330 4t420 -10',
      'M60 472q180 -22 360 -2t500 6',
      'M200 644q150 14 320 -2t430 0',
      'M560 214q120 -14 240 0t260 6',
      'M760 546q110 -12 250 2'
    ].map(d => `<path d="${d}"/>`).join('');
    return `
    <defs>
      <linearGradient id="woodG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f8d39c"/><stop offset=".5" stop-color="#eebc7d"/><stop offset="1" stop-color="#e2a562"/>
      </linearGradient>
      <linearGradient id="edgeShade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5a3210" stop-opacity=".32"/><stop offset="1" stop-color="#5a3210" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="vig" cx=".5" cy=".5" r=".72">
        <stop offset=".6" stop-color="#6b3d13" stop-opacity="0"/><stop offset="1" stop-color="#5a3210" stop-opacity=".26"/>
      </radialGradient>
      <radialGradient id="sunG" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset=".55" stop-color="#fff2b8" stop-opacity=".45"/><stop offset="1" stop-color="#fff2b8" stop-opacity="0"/>
      </radialGradient>
      <pattern id="wallPat" width="36" height="36" patternUnits="userSpaceOnUse">
        <circle cx="9" cy="9" r="2.3" fill="#eedcba"/><circle cx="27" cy="27" r="2.3" fill="#eedcba"/>
      </pattern>
    </defs>
    <g id="bg">
      <rect x="0" y="0" width="1200" height="86" fill="#fbf1da"/>
      <rect x="0" y="0" width="1200" height="86" fill="url(#wallPat)"/>
      <rect x="0" y="84" width="1200" height="666" fill="url(#woodG)"/>
      <path d="M0 252H1200M0 424H1200M0 596H1200" stroke="#c88d4f" stroke-width="3" opacity=".4"/>
      <path d="M0 258H1200M0 430H1200M0 602H1200" stroke="#fff3d6" stroke-width="2" opacity=".32"/>
      <g fill="none" stroke="#c68a4c" stroke-width="2.5" stroke-linecap="round" opacity=".26">${grains}</g>
      <rect x="0" y="80" width="1200" height="16" fill="#b47a45"/>
      <rect x="0" y="80" width="1200" height="5" fill="#8f5d33"/>
      <rect x="0" y="96" width="1200" height="20" fill="url(#edgeShade)"/>
      <rect x="0" y="96" width="1200" height="654" fill="url(#vig)"/>
      ${mat(MATS.book, '书架')}
      ${mat(MATS.notebook, '本子')}
      ${mat(MATS.ruler, '尺子')}
      ${pill(P.x, 292, '笔筒', 88)}
      ${pill(B.x, 582, '垃圾桶', 104)}
      <rect x="976" y="654" width="192" height="90" rx="24" fill="#dbe7ff" stroke="${INK}" stroke-width="4.5"/>
      <rect x="986" y="664" width="172" height="70" rx="16" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="2 11" stroke-linecap="round" opacity=".9"/>
      ${pill(1072, 654, '吸尘器', 108)}
      <circle id="sunGlow" cx="600" cy="430" r="680" fill="url(#sunG)"/>
    </g>`;
  }

  /* ---------- pulsing target rings ---------- */
  function ringMarkup() {
    return `<circle class="ring" id="ringPaper" cx="${B.x}" cy="${B.y}" r="92"/>
      <circle class="ring" id="ringPencil" cx="${P.x}" cy="${P.y}" r="82"/>`;
  }

  /* ---------- pen cup + trash bin ---------- */
  function targetsMarkup() {
    const ticks = [];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      ticks.push(`M${(Math.cos(a) * 59).toFixed(1)} ${(Math.sin(a) * 59).toFixed(1)}L${(Math.cos(a) * 70).toFixed(1)} ${(Math.sin(a) * 70).toFixed(1)}`);
    }
    return `
    <defs>
      <clipPath id="cupClip"><circle r="46"/></clipPath>
      <clipPath id="binClip"><circle r="56"/></clipPath>
    </defs>
    <g id="penCup" transform="translate(${P.x} ${P.y})">
      <ellipse cx="7" cy="11" rx="64" ry="60" fill="#2a1c0e" opacity=".2"/>
      <circle r="62" fill="#7fd8c0" stroke="${INK}" stroke-width="5"/>
      <circle r="47" fill="#2b3145" stroke="${INK}" stroke-width="4.5"/>
      <path d="M-36 -29A46 46 0 0 1 -4 -45.5" fill="none" stroke="#4a5570" stroke-width="5" stroke-linecap="round" opacity=".8"/>
      <g clip-path="url(#cupClip)"><g id="cupPencils"></g></g>
      <path d="M-46 -39A60 60 0 0 1 -10 -59" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
      <path d="${sparkle(-38, 38, 9)}" fill="#fffdf5" opacity=".9"/>
      <path d="${heart(40, -38, 9)}" fill="#ff9ab0" stroke="${INK}" stroke-width="2.5"/>
    </g>
    <g id="trashBin" transform="translate(${B.x} ${B.y})">
      <ellipse cx="7" cy="11" rx="75" ry="70" fill="#2a1c0e" opacity=".2"/>
      <circle r="72" fill="#74acf0" stroke="${INK}" stroke-width="5"/>
      <path d="${ticks.join('')}" stroke="#3f78c6" stroke-width="4" stroke-linecap="round" opacity=".5"/>
      <circle r="57" fill="#2f3b54" stroke="${INK}" stroke-width="4.5"/>
      <g clip-path="url(#binClip)"><g id="binPapers"></g></g>
      <path d="M-50 -48A70 70 0 0 1 -10 -69" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>
      <circle cx="-40" cy="46" r="7" fill="#fffdf5" opacity=".85"/>
      <path d="M30 50l11 5-10 5z" fill="#fffdf5" opacity=".85"/>
    </g>`;
  }

  /* ---------- ghost slots ---------- */
  function ghostMarkup(it) {
    const { w, h, slot, kind, color, dark, label } = it;
    const rx = kind === 'ruler' ? 8 : 10;
    let text = '';
    if (label) {
      if (kind === 'book') {
        text = vtext(0, 0, label, 20, `fill="${dark}" opacity=".72"`);
      } else {
        text = `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family='${FONT}' font-size="26" fill="${dark}" opacity=".72">${label}</text>`;
      }
    }
    return `<g class="ghost" data-id="${it.id}" transform="translate(${slot.x} ${slot.y}) rotate(${slot.rot})">
      <rect class="outline" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${rx}" fill="${color}" fill-opacity=".2" stroke="${dark}" stroke-width="3.5" stroke-opacity=".8"/>
      ${text}
    </g>`;
  }

  /* ---------- item art (local coords, centred on 0 0) ---------- */
  function bookMarkup(o) {
    const { w, h, color, dark, label } = o;
    const fs = label.length > 2 ? 24 : 27;
    const plateW = w >= 46 ? 38 : 31;
    const plateH = label.length * (fs + 3) + 14;
    const py = -h / 2 + (label.length > 2 ? 32 : 40);
    const cy = py + plateH / 2;
    return `
      <rect x="${-w / 2 + 5}" y="${-h / 2 + 8}" width="${w}" height="${h}" rx="10" fill="#2a1c0e" opacity=".22"/>
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="9" fill="${color}" stroke="${INK}" stroke-width="5"/>
      <rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="8" height="${h - 6}" rx="3" fill="${dark}" opacity=".7"/>
      <rect x="${-w / 2 + 14}" y="${-h / 2 + 13}" width="${w - 28}" height="13" rx="4" fill="${dark}" opacity=".65"/>
      <rect x="${-plateW / 2}" y="${py}" width="${plateW}" height="${plateH}" rx="7" fill="#fff8e6" stroke="${INK}" stroke-width="3.4"/>
      ${vtext(0, cy, label, fs, `fill="${INK}"`)}
      <g transform="translate(0 ${h / 2 - 28})">
        <path d="${sparkle(0, 0, 11)}" fill="#fff8e6" opacity=".92"/>
        <circle cx="0" cy="0" r="3.6" fill="${dark}"/>
      </g>`;
  }

  function notebookMarkup(o) {
    const { w, h, color, label, accent } = o;
    let coils = '';
    for (let i = 0; i < 9; i++) {
      const y = -h / 2 + 25 + i * ((h - 50) / 8);
      coils += `<rect x="${-w / 2 - 6}" y="${(y - 6).toFixed(1)}" width="20" height="12" rx="6" fill="#eef0f6" stroke="${INK}" stroke-width="3.2"/>`;
    }
    const accentSvg = accent === 'heart'
      ? `<path d="${heart(0, 0, 14)}" fill="#ff6f86" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round"/>`
      : `<circle cx="0" cy="0" r="15" fill="#fffdf5" stroke="${INK}" stroke-width="3.6"/><path d="M-7 1l5 5 9-11" fill="none" stroke="#2fa77e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `
      <rect x="${-w / 2 + 6}" y="${-h / 2 + 9}" width="${w}" height="${h}" rx="12" fill="#2a1c0e" opacity=".22"/>
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="11" fill="${color}" stroke="${INK}" stroke-width="5"/>
      <rect x="${-w / 2 + 21}" y="${-h / 2 + 15}" width="${w - 34}" height="${h - 30}" rx="8" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round" opacity=".85"/>
      ${coils}
      <rect x="-54" y="${-h / 2 + 38}" width="108" height="56" rx="12" fill="#fffdf5" stroke="${INK}" stroke-width="4"/>
      <text x="0" y="${-h / 2 + 67}" text-anchor="middle" dominant-baseline="central" font-family='${FONT}' font-size="31" fill="${INK}">${label}</text>
      <path d="M-22 16h44M-14 27h30" stroke="${INK}" stroke-width="3.4" stroke-linecap="round" opacity=".35"/>
      <g transform="translate(0 ${h / 2 - 34})">${accentSvg}</g>`;
  }

  function pencilMarkup(color) {
    return `
      <rect x="-58" y="-5" width="134" height="16" rx="7" fill="#2a1c0e" opacity=".2" transform="translate(5 7)"/>
      <path d="M-58 -8L-77 0L-58 8Z" fill="#f7d9a8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M-69 -3L-77 0L-69 3Z" fill="${INK}"/>
      <rect x="-59" y="-8" width="102" height="16" fill="${color}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <rect x="-55" y="-5" width="94" height="3.6" rx="1.8" fill="#fff" opacity=".4"/>
      <rect x="43" y="-8.5" width="12" height="17" fill="#cfd6e4" stroke="${INK}" stroke-width="4"/>
      <path d="M47 -8v16M51 -8v16" stroke="#8d97ad" stroke-width="2"/>
      <path d="M55 -8H64A8 8 0 0 1 64 8H55Z" fill="#f79ab1" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  }

  function cupPencilMarkup(color) {
    return `<rect x="0" y="-8" width="38" height="16" rx="4" fill="${color}" stroke="${INK}" stroke-width="4"/>
      <rect x="34" y="-9" width="13" height="18" rx="5" fill="#f79ab1" stroke="${INK}" stroke-width="4"/>
      <rect x="5" y="-4" width="27" height="3.5" rx="1.7" fill="#fff" opacity=".4"/>`;
  }

  function rulerMarkup() {
    let ticks = '';
    for (let i = 0; i <= 17; i++) {
      const x = -98 + i * 11;
      const long = i % 5 === 0;
      ticks += `<path d="M${x} -11v${long ? 13 : 7}" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
    return `
      <rect x="-108" y="-8" width="224" height="28" rx="8" fill="#2a1c0e" opacity=".18" transform="translate(4 7)"/>
      <rect x="-112" y="-14" width="224" height="28" rx="8" fill="#ffcf7d" fill-opacity=".82" stroke="${INK}" stroke-width="4"/>
      <rect x="-104" y="-9" width="168" height="5" rx="2.5" fill="#fff" opacity=".45"/>
      ${ticks}
      <circle cx="98" cy="0" r="5" fill="#eebc7d" stroke="${INK}" stroke-width="3"/>`;
  }

  const BALLS = [
    { d: 'M-2 -30L16 -25L28 -12L26 8L17 24L-2 30L-19 25L-29 9L-25 -10L-16 -25Z',
      creases: 'M-14 -8L-2 -2L7 -14M-2 -2L11 12L22 8M-2 -2L-12 14L-8 24M7 -14L18 -16' },
    { d: 'M0 -31L18 -22L30 -6L24 12L12 28L-8 29L-24 19L-30 2L-22 -16L-12 -27Z',
      creases: 'M-16 -10L-3 -3L8 -16M-3 -3L9 12L23 4M-3 -3L-14 14M-16 -10L-24 -4' }
  ];
  function paperMarkup(variant = 0) {
    const b = BALLS[variant % 2];
    return `
      <path d="${b.d}" fill="#2a1c0e" opacity=".2" transform="translate(5 7)"/>
      <path d="${b.d}" fill="#fbf6e8" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="${b.creases}" fill="none" stroke="#b7ae97" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-14 -14L-6 -20" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`;
  }

  const CRUMBS = [
    { d: 'M-7 -1Q-4 -7 2 -5Q8 -4 6 2Q4 7 -2 5Q-8 4 -7 -1Z' },
    { d: 'M-8 -1Q-2 -5 7 -2Q8 2 2 4Q-5 5 -8 1Z' },
    { d: 'M-6 3Q-8 -3 -1 -5Q6 -7 7 -1Q5 2 1 0Q-2 -2 -4 2Z' },
    { d: 'M-4 -2Q0 -5 4 -1Q2 4 -3 3Z' }
  ];
  function crumbMarkup(c) {
    return `<path d="${CRUMBS[c.shape].d}" fill="${c.color}" stroke="#c9708f" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M-3 -2Q-1 -3.4 1.5 -2.6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`;
  }

  /* ---------- little vacuum (mouth at 0 0, body to +x) ---------- */
  function vacuumMarkup() {
    return `
      <ellipse cx="80" cy="16" rx="58" ry="34" fill="#2a1c0e" opacity=".2"/>
      <path d="M8 -22L46 -26L46 26L8 22Z" fill="#ffd95a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <circle class="mouth" cx="2" cy="0" r="19" fill="#2b3145" stroke="${INK}" stroke-width="5"/>
      <circle cx="2" cy="0" r="11" fill="#171b28"/>
      <rect x="42" y="-37" width="88" height="74" rx="32" fill="#7fd8c0" stroke="${INK}" stroke-width="5"/>
      <path d="M58 -29H106" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/>
      <rect x="64" y="-13" width="46" height="26" rx="13" fill="#5cc3a8" stroke="${INK}" stroke-width="4"/>
      <rect x="74" y="-5" width="26" height="10" rx="5" fill="#2b3145"/>
      <circle cx="115" cy="-22" r="8" fill="#ff5a4f" stroke="${INK}" stroke-width="3.5"/>
      <circle cx="34" cy="-11" r="7.5" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <circle cx="31.5" cy="-11" r="3.2" fill="${INK}"/>
      <circle cx="34" cy="11" r="7.5" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <circle cx="31.5" cy="11" r="3.2" fill="${INK}"/>`;
  }

  function suctionMarkup() {
    return `<g id="suction">
      <circle class="spin" r="88" fill="none" stroke="#fffdf5" stroke-width="6" stroke-dasharray="14 20" stroke-linecap="round" opacity=".85"/>
      <circle class="spin rev" r="72" fill="none" stroke="#2fa98c" stroke-width="5" stroke-dasharray="4 18" stroke-linecap="round" opacity=".85"/>
      <circle r="93" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="3 14" stroke-linecap="round" opacity=".35"/>
    </g>`;
  }

  /* ---------- scene assembly ---------- */
  function buildScene(svg) {
    svg.insertAdjacentHTML('afterbegin', bgMarkup());
    const layer = id => {
      const g = document.createElementNS(SVGNS, 'g');
      g.setAttribute('id', id);
      svg.appendChild(g);
      return g;
    };
    const layers = {
      ghosts: layer('ghosts'),
      targets: layer('targets'),
      crumbs: layer('crumbs'),
      items: layer('items'),
      vac: layer('vacLayer'),
      fx: layer('fx')
    };
    layers.ghosts.insertAdjacentHTML('beforeend', ringMarkup());
    layers.targets.insertAdjacentHTML('beforeend', targetsMarkup());
    return layers;
  }

  return {
    P, B, DOCK, MATS,
    sparkle, buildScene, ghostMarkup,
    bookMarkup, notebookMarkup, pencilMarkup, cupPencilMarkup,
    rulerMarkup, paperMarkup, crumbMarkup, vacuumMarkup, suctionMarkup
  };
})();
