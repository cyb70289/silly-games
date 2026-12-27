/* ============================================================
   Art — food drawings. Every item is drawn around (0, 0),
   with state-driven variants (bites left, sips left...).
   ============================================================ */
const Art = (() => {
  const INK = '#2A2338';
  const ST = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const ST4 = `stroke="${INK}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"`;
  const SHADOW = (rx = 42, on = true) => on ? `<ellipse cx="0" cy="46" rx="${rx}" ry="9" fill="${INK}" opacity=".14"/>` : '';

  /* ---------- burger ---------- */
  function burgerBody(sh = true) {
    return `
      ${SHADOW(46, sh)}
      <path d="M-44 30 Q-44 42 -30 42 H30 Q44 42 44 30 V22 H-44 Z" fill="#e8a04c" ${ST}/>
      <rect x="-49" y="8" width="98" height="19" rx="9" fill="#7a3b22" ${ST}/>
      <path d="M-30 15 h9 M-4 21 h9 M20 14 h9" stroke="#9c5330" stroke-width="4" stroke-linecap="round"/>
      <path d="M-47 7 L-36 9 L-28 15 L-18 9 L-6 9 L2 16 L12 9 L24 9 L34 15 L44 8 L46 4 H-46 Z" fill="#ffcf3f" ${ST4}/>
      <path d="M-50 6 Q-55 -4 -42 -2 Q-36 -10 -26 -4 Q-18 -10 -10 -3 Q0 -10 10 -3 Q18 -10 28 -3 Q38 -9 44 -1 Q54 -2 50 6 Z" fill="#7cc45a" ${ST4}/>
      <path d="M-46 0 Q-48 -40 -4 -44 Q4 -52 12 -44 Q48 -40 46 0 Z" fill="#edaa55" ${ST}/>
      <g fill="#fff3d9">
        <ellipse cx="-22" cy="-24" rx="6" ry="3.5" transform="rotate(-24 -22 -24)"/>
        <ellipse cx="4" cy="-34" rx="6" ry="3.5" transform="rotate(8 4 -34)"/>
        <ellipse cx="26" cy="-22" rx="6" ry="3.5" transform="rotate(26 26 -22)"/>
        <ellipse cx="-4" cy="-14" rx="5" ry="3" transform="rotate(-6 -4 -14)"/>
      </g>
      <path d="M-34 -28 Q-24 -36 -12 -38" fill="none" stroke="#ffd08a" stroke-width="5" stroke-linecap="round" opacity=".7"/>
    `;
  }
  function burger(rem, uid, sh = true) {
    if (rem >= 2) return burgerBody(sh);
    if (rem === 1) {
      // three overlapping round bites chomped out of the right side
      return `
        ${SHADOW(40, sh)}
        <defs>
          <mask id="bhm-${uid}" maskUnits="userSpaceOnUse" x="-70" y="-70" width="140" height="140">
            <rect x="-70" y="-70" width="140" height="140" fill="#ffffff"/>
            <circle cx="30" cy="-28" r="29" fill="#000000"/>
            <circle cx="35" cy="6" r="32" fill="#000000"/>
            <circle cx="29" cy="38" r="28" fill="#000000"/>
          </mask>
        </defs>
        <g transform="translate(12 0)" mask="url(#bhm-${uid})">${burgerBody(false)}</g>
      `;
    }
    return `
      ${SHADOW(44, sh)}
      <path d="M-40 36 Q-52 16 -30 10 L-34 -4 Q-14 -14 2 -6 Q20 -16 36 -2 L32 12 Q48 22 38 38 Q20 44 0 40 Q-20 46 -40 36 Z" fill="#f3e2bd" ${ST}/>
      <path d="M-18 4 Q-4 18 16 8" fill="none" stroke="#d9c193" stroke-width="4" stroke-linecap="round"/>
      <circle cx="-26" cy="28" r="4" fill="#e8a04c"/><circle cx="28" cy="26" r="3.5" fill="#e8a04c"/><circle cx="8" cy="34" r="3" fill="#e8a04c"/>
    `;
  }

  /* ---------- chicken wing ---------- */
  function wing(rem, sh = true) {
    if (rem >= 1) {
      return `
        ${SHADOW(44, sh)}
        <rect x="-56" y="-8" width="46" height="16" rx="8" fill="#fff1d0" ${ST}/>
        <circle cx="-58" cy="-9" r="8.5" fill="#fff1d0" ${ST}/>
        <circle cx="-58" cy="9" r="8.5" fill="#fff1d0" ${ST}/>
        <rect x="-56" y="-4" width="36" height="8" fill="#fff1d0"/>
        <path d="M-18 -18 Q0 -40 30 -34 Q58 -28 56 2 Q54 32 26 36 Q0 40 -16 24 Q-30 8 -18 -18 Z" fill="#e88d3c" ${ST}/>
        <path d="M-8 -12 Q10 -28 34 -22" fill="none" stroke="#ffc37a" stroke-width="6" stroke-linecap="round" opacity=".8"/>
        <path d="M10 24 Q30 26 44 12" fill="none" stroke="#c96f25" stroke-width="5" stroke-linecap="round" opacity=".6"/>
        <g fill="#a8581c"><circle cx="10" cy="-4" r="3"/><circle cx="30" cy="8" r="2.6"/><circle cx="20" cy="18" r="2.4"/></g>
      `;
    }
    return `
      ${SHADOW(40, sh)}
      <g transform="rotate(-16)">
        <circle cx="-42" cy="-8" r="9.5" fill="#fff1d0" ${ST}/>
        <circle cx="-42" cy="8" r="9.5" fill="#fff1d0" ${ST}/>
        <circle cx="42" cy="-8" r="9.5" fill="#fff1d0" ${ST}/>
        <circle cx="42" cy="8" r="9.5" fill="#fff1d0" ${ST}/>
        <rect x="-42" y="-8" width="84" height="16" rx="8" fill="#fff1d0" ${ST}/>
        <rect x="-40" y="-4" width="80" height="8" fill="#fff1d0"/>
        <path d="M-12 -3 H12 M-8 3 H10" stroke="#e2cfa2" stroke-width="4" stroke-linecap="round"/>
      </g>
    `;
  }

  /* ---------- cola ---------- */
  function cola(rem, total, uid, sh = true) {
    const frac = Math.max(0, Math.min(1, rem / total));
    const topY = -22, botY = 38;
    const liqH = (botY - topY) * frac;
    const liqY = botY - liqH;
    return `
      ${SHADOW(28, sh)}
      <defs><clipPath id="cup-${uid}"><path d="M-26 -24 L-18 34 Q-17 39 -11 39 H11 Q17 39 18 34 L26 -24 Z"/></clipPath></defs>
      <path d="M10 -34 L24 -64" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>
      <path d="M10 -34 L24 -64" stroke="#E8433F" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M10 -34 L24 -64" stroke="#fffdf5" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="5 12"/>
      <path d="M-29 -28 L-20 35 Q-19 42 -11 42 H11 Q19 42 20 35 L29 -28 Z" fill="#fffdf5" ${ST}/>
      <g clip-path="url(#cup-${uid})">
        <rect x="-34" y="-6" width="68" height="16" fill="#E8433F"/>
        <rect x="-34" y="28" width="68" height="8" fill="#E8433F" opacity=".85"/>
        ${frac > 0 ? `
          <rect x="-34" y="${liqY}" width="68" height="${liqH + 8}" fill="#5a2a17"/>
          <rect x="-34" y="${liqY}" width="68" height="6" fill="#8a4a28"/>
          ${frac >= 0.5 ? `
            <g fill="#dff3ff" opacity=".72">
              <rect x="-16" y="${Math.max(liqY + 5, -2)}" width="13" height="12" rx="2" transform="rotate(-12 -10 4)"/>
              <rect x="4" y="${Math.max(liqY + 14, 8)}" width="12" height="11" rx="2" transform="rotate(14 10 13)"/>
            </g>` : ''}
          <g fill="#b97a52" opacity=".55"><circle cx="-6" cy="${liqY + 20}" r="2.4"/><circle cx="7" cy="${liqY + 30}" r="2"/><circle cx="-9" cy="${liqY + 37}" r="1.8"/></g>
        ` : ''}
        <path d="M-11 -2 V3 M-11 -2 Q-8 -6 -5 -2 V3 M-5 -2 Q-2 -6 1 -2 V3" fill="none" stroke="#fffdf5" stroke-width="3" stroke-linecap="round"/>
      </g>
      <path d="M-29 -28 L-20 35 Q-19 42 -11 42 H11 Q19 42 20 35 L29 -28 Z" fill="none" ${ST}/>
      <rect x="-33" y="-40" width="66" height="14" rx="6" fill="#fffdf5" ${ST}/>
      <path d="M-20 -40 Q-12 -50 0 -48 Q12 -50 20 -40" fill="#fffdf5" ${ST}/>
    `;
  }

  /* ---------- fries ---------- */
  function fries(rem, sh = true) {
    const sticks = rem >= 2
      ? [[-22, -34, -12, 48], [-10, -46, -4, 56], [2, -42, 0, 52], [14, -38, 5, 50], [26, -30, 11, 46], [-28, -22, -18, 40]]
      : [[-16, -18, -14, 36], [0, -24, -2, 40], [16, -16, 12, 34]];
    return `
      ${SHADOW(38, sh)}
      ${rem > 0 ? sticks.map(([x, y, rot, len]) => `<rect x="${x - 6}" y="${y}" width="12" height="${len}" rx="4.5" fill="#ffd23f" ${ST4} transform="rotate(${rot} ${x} ${y + len - 4})"/>`).join('') : ''}
      <g ${rem === 0 ? 'transform="rotate(-8)"' : ''}>
        <path d="M-30 6 H30 L24 42 Q23 46 18 46 H-18 Q-23 46 -24 42 Z" fill="#E8433F" ${ST}/>
        <path d="M-33 6 H33 L31 15 H-31 Z" fill="#f05a50" ${ST4}/>
        <path d="M-11 36 V25 Q-11 17 -5.5 17 Q-1 17 0 23 Q1 17 5.5 17 Q11 17 11 25 V36" fill="none" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/>
      </g>
    `;
  }

  /* ---------- nuggets ---------- */
  function nuggets(rem, sh = true) {
    const pos = [[0, -22], [-22, -10], [22, -10]];
    return `
      ${SHADOW(40, sh)}
      <rect x="-38" y="-8" width="76" height="44" rx="8" fill="#c93832" ${ST}/>
      ${pos.slice(0, rem).map(([x, y]) => `
        <g transform="translate(${x} ${y})">
          <path d="M-16 4 Q-20 -8 -10 -12 Q-8 -22 4 -18 Q16 -20 18 -8 Q22 2 12 8 Q0 14 -10 10 Z" fill="#f0a63f" ${ST4}/>
          <path d="M-8 -8 Q0 -14 10 -8" fill="none" stroke="#ffc97a" stroke-width="4" stroke-linecap="round"/>
        </g>`).join('')}
      <path d="M-40 8 L-30 -2 H30 L40 8 L34 42 Q33 46 28 46 H-28 Q-33 46 -34 42 Z" fill="#E8433F" ${ST}/>
      <path d="M-22 31 V19 Q-22 10 -11 10 Q-2 10 0 20 Q2 10 11 10 Q22 10 22 19 V31" fill="none" stroke="#ffd23f" stroke-width="6" stroke-linecap="round"/>
    `;
  }

  /* ---------- mcflurry ---------- */
  function mcflurry(rem, sh = true) {
    return `
      ${SHADOW(26, sh)}
      ${rem > 0
        ? `<path d="M8 -40 L17 -60" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M8 -40 L17 -60" stroke="#fffdf5" stroke-width="4.5" stroke-linecap="round"/>`
        : `<path d="M6 -16 L20 -52" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M6 -16 L20 -52" stroke="#fffdf5" stroke-width="4.5" stroke-linecap="round"/>`}
      <path d="M-25 -12 L-18 35 Q-17 42 -10 42 H10 Q17 42 18 35 L25 -12 Z" fill="#eaf4ff" ${ST}/>
      <path d="M-21 8 Q0 18 21 8" fill="none" stroke="#5a86d8" stroke-width="5" stroke-linecap="round"/>
      <path d="M-19 26 Q0 34 19 26" fill="none" stroke="#E8433F" stroke-width="4" stroke-linecap="round" opacity=".8"/>
      ${rem === 2 ? `
        <path d="M-30 -12 Q-40 -30 -22 -36 Q-18 -56 2 -50 Q14 -62 26 -46 Q42 -40 32 -22 Q34 -12 24 -10 Z" fill="#fff6e0" ${ST}/>
        <path d="M-14 -22 Q0 -36 18 -26" fill="none" stroke="#ffd08a" stroke-width="5" stroke-linecap="round" opacity=".7"/>
        <g fill="#5a3a28"><circle cx="-8" cy="-40" r="3.5"/><circle cx="12" cy="-46" r="3"/><circle cx="22" cy="-30" r="3.5"/><circle cx="2" cy="-28" r="2.8"/></g>
      ` : rem === 1 ? `
        <path d="M-26 -12 Q-34 -28 -16 -30 Q-8 -44 8 -36 Q24 -36 26 -20 Q26 -12 18 -10 Z" fill="#fff6e0" ${ST}/>
        <path d="M-12 -22 Q0 -32 14 -24" fill="none" stroke="#ffd08a" stroke-width="5" stroke-linecap="round" opacity=".7"/>
        <g fill="#5a3a28"><circle cx="-2" cy="-30" r="3"/><circle cx="12" cy="-26" r="3"/><circle cx="-12" cy="-22" r="2.6"/></g>
      ` : ''}
      <rect x="-29" y="-18" width="58" height="12" rx="6" fill="#fffdf5" ${ST}/>
    `;
  }

  const BODY = {
    burger: (rem, uid, total, sh) => burger(rem, uid, sh),
    wing: (rem, uid, total, sh) => wing(rem, sh),
    cola: (rem, uid, total, sh) => cola(rem, total, uid, sh),
    fries: (rem, uid, total, sh) => fries(rem, sh),
    nuggets: (rem, uid, total, sh) => nuggets(rem, sh),
    mcflurry: (rem, uid, total, sh) => mcflurry(rem, sh)
  };

  return {
    /** Returns the inner markup of a food item (wrapped in <g class="art">). */
    food(kind, rem, total, uid, shadow = true) {
      return `<g class="art">${BODY[kind](rem, uid, total || rem, shadow)}</g>`;
    },
    /** Menu-card thumbnail. */
    icon(kind, frame) {
      const rem = kind === 'cola' ? 4 : 3;
      const full = { burger: 2, wing: 1, fries: 2, nuggets: 3, mcflurry: 2 }[kind];
      return `<svg viewBox="-66 -70 132 128" aria-hidden="true">${this.food(kind, full, rem, `icon-${kind}-${frame}`)}</svg>`;
    }
  };
})();
