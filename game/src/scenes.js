// Twinlight Atelier — the six paintings. Every scene is drawn procedurally
// on canvas (no images, no fonts, no network). Each painter receives
// (ctx, altered, rng) in a 560x500 panel space; when `altered` is true it
// applies exactly the forgeries listed in that scene's `diffs`, each diff
// carrying the panel-space x/y/radius a player must ring.

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- small painter's kit -------------------------------------------------
const grad = (c, x0, y0, x1, y1, stops) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, col] of stops) g.addColorStop(at, col);
  return g;
};
const rad = (c, x, y, r, stops) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, col] of stops) g.addColorStop(at, col);
  return g;
};
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
const circ = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const ell = (c, x, y, rx, ry, col, rot = 0) => {
  c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill();
};
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const poly = (c, pts, col) => {
  c.fillStyle = col; c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
};
function line(c, x0, y0, x1, y1, col, w = 2) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
function speckle(c, rng, n, x, y, w, h, cols, aMax = 0.16, sMax = 2.4) {
  for (let i = 0; i < n; i++) {
    c.globalAlpha = 0.05 + rng() * aMax;
    circ(c, x + rng() * w, y + rng() * h, 0.6 + rng() * sMax, cols[(rng() * cols.length) | 0]);
  }
  c.globalAlpha = 1;
}
function glow(c, x, y, r, col = 'rgba(255,196,96,') {
  c.fillStyle = rad(c, x, y, r, [[0, col + '0.55)'], [0.4, col + '0.18)'], [1, col + '0)']]);
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
function lantern(c, x, y, s, col = '#ffb84d') {
  glow(c, x, y, 34 * s);
  rect(c, x - 2 * s, y - 16 * s, 4 * s, 6 * s, '#3a2a1c');
  rr(c, x - 9 * s, y - 11 * s, 18 * s, 24 * s, 5 * s);
  c.fillStyle = col; c.fill();
  c.strokeStyle = 'rgba(90,50,10,.55)'; c.lineWidth = 1.4 * s; c.stroke();
  line(c, x - 9 * s, y - 3 * s, x + 9 * s, y - 3 * s, 'rgba(90,50,10,.4)', 1.2 * s);
  line(c, x - 9 * s, y + 5 * s, x + 9 * s, y + 5 * s, 'rgba(90,50,10,.4)', 1.2 * s);
  circ(c, x, y + 1 * s, 4.5 * s, '#fff3c4');
}
function gull(c, x, y, s, col = '#fdf6e9') {
  c.strokeStyle = col; c.lineWidth = 2.6 * s; c.lineCap = 'round';
  c.beginPath(); c.arc(x - 9 * s, y, 9 * s, Math.PI * 1.15, Math.PI * 1.95); c.stroke();
  c.beginPath(); c.arc(x + 9 * s, y, 9 * s, Math.PI * 1.05, Math.PI * 1.85); c.stroke();
  ell(c, x, y + 1 * s, 5 * s, 3 * s, col);
}
function pine(c, x, y, s, dark = '#1d4638', snow = null) {
  rect(c, x - 3 * s, y - 14 * s, 6 * s, 16 * s, '#4a3220');
  for (let i = 0; i < 3; i++) {
    const w = (34 - i * 8) * s, top = y - (86 - i * 24) * s;
    poly(c, [[x - w, top + 34 * s], [x + w, top + 34 * s], [x, top]], dark);
    if (snow) poly(c, [[x - w * 0.55, top + 22 * s], [x + w * 0.55, top + 22 * s], [x, top]], snow);
  }
}
function cat(c, x, y, s, fur = '#e8913a', bow = null) {
  ell(c, x, y, 26 * s, 16 * s, fur);                       // curled body
  circ(c, x - 20 * s, y - 12 * s, 13 * s, fur);            // head
  poly(c, [[x - 31 * s, y - 20 * s], [x - 27 * s, y - 33 * s], [x - 20 * s, y - 23 * s]], fur);
  poly(c, [[x - 18 * s, y - 24 * s], [x - 11 * s, y - 34 * s], [x - 8 * s, y - 21 * s]], fur);
  c.strokeStyle = fur; c.lineWidth = 6 * s; c.lineCap = 'round';
  c.beginPath(); c.arc(x + 22 * s, y - 4 * s, 14 * s, -0.4, 2.2); c.stroke(); // tail
  for (let i = -1; i < 2; i++) line(c, x + i * 10 * s, y - 14 * s, x + i * 10 * s - 3 * s, y - 4 * s, 'rgba(120,60,10,.5)', 2.4 * s);
  circ(c, x - 24 * s, y - 13 * s, 1.8 * s, '#2a1a10');
  circ(c, x - 15 * s, y - 13 * s, 1.8 * s, '#2a1a10');
  if (bow) {
    poly(c, [[x - 20 * s, y - 26 * s], [x - 31 * s, y - 33 * s], [x - 30 * s, y - 20 * s]], bow);
    poly(c, [[x - 20 * s, y - 26 * s], [x - 9 * s, y - 33 * s], [x - 10 * s, y - 20 * s]], bow);
    circ(c, x - 20 * s, y - 26 * s, 3.4 * s, bow);
  }
}
function vignette(c) {
  c.fillStyle = rad(c, 280, 240, 420, [[0.62, 'rgba(0,0,0,0)'], [1, 'rgba(20,8,4,0.34)']]);
  c.fillRect(0, 0, 560, 500);
}

// ---- 1 · Harbor at Dusk --------------------------------------------------
function paintHarbor(c, alt) {
  const rng = mulberry(101);
  rect(c, 0, 0, 560, 500, grad(c, 0, 0, 0, 300, [[0, '#2e2a5e'], [0.45, '#8a4a7d'], [0.78, '#e07a4e'], [1, '#f7b267']]));
  speckle(c, rng, 70, 0, 0, 560, 150, ['#ffffff', '#ffd9a0'], 0.5, 1.4);
  glow(c, 196, 252, 120, 'rgba(255,170,80,');
  circ(c, 196, 252, 34, '#ffd98a'); circ(c, 196, 252, 27, '#ffe9b0');
  for (const [x, y, w, col] of [[90, 70, 150, 'rgba(70,44,96,.75)'], [330, 52, 190, 'rgba(60,38,88,.7)'], [210, 118, 130, 'rgba(140,70,100,.55)'], [470, 128, 120, 'rgba(150,80,105,.5)']]) {
    // puffy dusk clouds: a row of overlapping billows over a lit under-edge
    for (let i = 0; i < 6; i++) {
      const bx = x - w / 2 + (i / 5) * w;
      const br = 13 + Math.sin((i / 5) * Math.PI) * 15;
      circ(c, bx, y + Math.cos(i * 1.7) * 4, br, col);
    }
    ell(c, x, y + 13, w / 2.1, 6, 'rgba(255,170,110,.38)');
  }
  gull(c, 96, 120, 1); gull(c, 150, 96, 0.8); gull(c, 392, 78, 0.9);
  if (alt) gull(c, 300, 88, 1.05, '#ffe9c9');                       // diff: extra gull
  poly(c, [[0, 268], [120, 232], [250, 262], [380, 238], [560, 266], [560, 300], [0, 300]], '#4a3566');
  // sea
  rect(c, 0, 288, 560, 150, grad(c, 0, 288, 0, 438, [[0, '#b95f63'], [0.25, '#6d4a7a'], [1, '#2c2c5c']]));
  for (let i = 0; i < 46; i++) {
    const y = 296 + rng() * 132, x = rng() * 560, w = 12 + rng() * 42;
    const nearSun = Math.abs(x - 196) < 70;
    line(c, x, y, x + w, y, nearSun ? 'rgba(255,196,110,.65)' : 'rgba(200,180,230,.35)', 2);
  }
  // lighthouse on its rocks
  poly(c, [[428, 330], [470, 292], [522, 296], [548, 332], [548, 352], [428, 352]], '#3d2c50');
  poly(c, [[452, 300], [500, 300], [492, 168], [460, 168]], '#f2e4ce');
  poly(c, [[455, 262], [497, 262], [494, 226], [458, 226]], '#c8452c');
  poly(c, [[459, 196], [493, 196], [492, 168], [460, 168]], '#c8452c');
  rect(c, 470, 282, 13, 18, '#5a3a22');
  circ(c, 476, 240, 6, '#ffd98a');
  rect(c, 452, 150, 48, 10, '#33304e');
  rect(c, 462, 118, 28, 34, '#2c2a44');
  if (!alt) { // warm beam sweeping the water
    poly(c, [[476, 134], [250, 300], [330, 330]], 'rgba(255,214,130,.20)');
    glow(c, 476, 134, 52);
    circ(c, 476, 134, 11, '#ffe9a8');
  } else {    // diff: forger doused the lamp to a cold green
    glow(c, 476, 134, 40, 'rgba(90,255,170,');
    circ(c, 476, 134, 11, '#7dffb0');
  }
  poly(c, [[458, 118], [494, 118], [476, 94]], '#c8452c');
  // big sailboat, left of centre
  line(c, 150, 352, 150, 208, '#4a3220', 5);
  poly(c, [[156, 214], [156, 338], [224, 338]], alt ? '#2e8f86' : '#f6ead2');   // diff: sail dyed teal
  if (alt) for (let i = 0; i < 3; i++) line(c, 156, 250 + i * 30, 196 - i * 14, 250 + i * 30, 'rgba(255,255,255,.5)', 5);
  poly(c, [[144, 228], [144, 338], [92, 338]], '#e8d3ae');
  if (!alt) poly(c, [[150, 208], [186, 218], [150, 230]], '#e04a3a');           // diff: pennant stolen
  poly(c, [[78, 352], [238, 352], [214, 384], [102, 384]], '#7a4a2a');
  rect(c, 78, 344, 160, 10, '#96603a');
  circ(c, 128, 366, 6, '#ffd98a'); circ(c, 162, 366, 6, '#ffd98a'); circ(c, 196, 366, 6, '#ffd98a');
  // little fishing boat
  line(c, 348, 380, 348, 306, '#4a3220', 4);
  poly(c, [[352, 312], [352, 372], [392, 372]], '#d9c49a');
  poly(c, [[300, 384], [404, 384], [384, 408], [318, 408]], '#5d6e8c');
  rect(c, 300, 376, 104, 9, '#7488a8');
  if (!alt) { glow(c, 348, 368, 26); circ(c, 348, 368, 7, '#ffe9a8'); }        // diff: cabin light out
  else circ(c, 348, 368, 7, '#39435c');
  // dock foreground
  rect(c, 0, 424, 560, 76, grad(c, 0, 424, 0, 500, [[0, '#6b4630'], [1, '#402818']]));
  for (let x = 6; x < 560; x += 46) line(c, x, 426, x - 8, 500, 'rgba(30,16,8,.5)', 3);
  line(c, 0, 424, 560, 424, '#8a5f3d', 4);
  for (const x of [40, 180, 330, 500]) rect(c, x, 404, 12, 34, '#4a3220');
  // crates, barrel, rope
  rect(c, 382, 404, 52, 44, '#9a6c40'); rect(c, 396, 372, 44, 36, '#ab7c4c');
  c.strokeStyle = 'rgba(60,36,16,.6)'; c.lineWidth = 3;
  c.strokeRect(382, 404, 52, 44); c.strokeRect(396, 372, 44, 36);
  line(c, 382, 404, 434, 448, 'rgba(60,36,16,.45)', 3); line(c, 434, 404, 382, 448, 'rgba(60,36,16,.45)', 3);
  ell(c, 486, 448, 24, 30, alt ? '#3a5f9e' : '#b03a2e');                        // diff: barrel repainted
  ell(c, 486, 424, 24, 8, alt ? '#5a80bc' : '#d05a4a');
  line(c, 463, 438, 509, 438, 'rgba(30,16,8,.55)', 4); line(c, 463, 458, 509, 458, 'rgba(30,16,8,.55)', 4);
  c.strokeStyle = '#c9a86a'; c.lineWidth = 4;
  c.beginPath(); c.arc(268, 458, 22, 0, 7); c.stroke();
  c.beginPath(); c.arc(268, 458, 13, 0, 7); c.stroke();
  if (!alt) { line(c, 92, 452, 92, 404, '#3a2a1c', 5); lantern(c, 92, 392, 1.15); } // diff: dock lantern gone
  else { line(c, 92, 452, 92, 404, '#3a2a1c', 5); circ(c, 92, 400, 4, '#3a2a1c'); }
  lantern(c, 528, 398, 1);
  line(c, 528, 452, 528, 410, '#3a2a1c', 5);
  speckle(c, rng, 260, 0, 0, 560, 500, ['#ffffff', '#ffb27a', '#2c2a5e'], 0.08, 1.8);
  vignette(c);
}

// ---- 2 · Conservatory Tea ------------------------------------------------
function paintTea(c, alt) {
  const rng = mulberry(202);
  rect(c, 0, 0, 560, 500, grad(c, 0, 0, 0, 500, [[0, '#f3e2c2'], [0.7, '#e5c99a'], [1, '#c9a06c']]));
  for (let x = 0; x < 560; x += 56) line(c, x, 0, x, 392, 'rgba(160,116,64,.18)', 2);
  // arched window onto the garden
  rr(c, 56, 44, 230, 300, 110); c.fillStyle = grad(c, 0, 44, 0, 344, [[0, '#bfe3ef'], [0.6, '#e8f2d8'], [1, '#9cc47e']]); c.fill();
  c.save(); rr(c, 56, 44, 230, 300, 110); c.clip();
  circ(c, 232, 104, 26, '#fff3b0'); glow(c, 232, 104, 70, 'rgba(255,240,170,');
  ell(c, 110, 300, 90, 56, '#7fae62'); ell(c, 240, 316, 96, 50, '#93bd72'); ell(c, 170, 336, 120, 42, '#6d9c54');
  for (let i = 0; i < 26; i++) circ(c, 66 + rng() * 210, 262 + rng() * 72, 3 + rng() * 3, ['#e86a8a', '#f7c948', '#ffffff', '#c86ae8'][i % 4]);
  pine(c, 96, 268, 0.85, '#4a7c4e'); pine(c, 262, 258, 0.7, '#4a7c4e');
  if (alt) { // diff: a butterfly the forger painted in
    ell(c, 152, 140, 19, 11, '#e86ae8', -0.55); ell(c, 188, 140, 19, 11, '#e86ae8', 0.55);
    ell(c, 156, 160, 14, 9, '#b04ad0', 0.5); ell(c, 184, 160, 14, 9, '#b04ad0', -0.5);
    circ(c, 150, 138, 4, '#fdf3e0'); circ(c, 190, 138, 4, '#fdf3e0');
    ell(c, 170, 152, 4, 15, '#3a2a4a');
    line(c, 170, 140, 158, 124, '#3a2a4a', 2.4); line(c, 170, 140, 182, 124, '#3a2a4a', 2.4);
  }
  c.restore();
  c.strokeStyle = '#8a5f36'; c.lineWidth = 9; rr(c, 56, 44, 230, 300, 110); c.stroke();
  line(c, 171, 48, 171, 344, '#8a5f36', 6); line(c, 58, 196, 284, 196, '#8a5f36', 6);
  // curtains
  for (const [x, flip] of [[44, 1], [298, -1]]) {
    poly(c, [[x, 36], [x + 34 * flip, 36], [x + 22 * flip, 330], [x - 4 * flip, 330]], '#a84a5e');
    for (let i = 0; i < 3; i++) line(c, x + (8 + i * 9) * flip, 44, x + (6 + i * 7) * flip, 322, 'rgba(90,20,36,.45)', 3);
  }
  // wall clock
  circ(c, 452, 96, 44, '#7a4a2a'); circ(c, 452, 96, 37, '#fdf6e3');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circ(c, 452 + Math.sin(a) * 30, 96 - Math.cos(a) * 30, i % 3 ? 2 : 3.4, '#7a4a2a');
  }
  const hourA = alt ? 4.6 : 1.05, minA = alt ? 0.4 : 5.5;                       // diff: clock reset
  line(c, 452, 96, 452 + Math.sin(hourA) * 19, 96 - Math.cos(hourA) * 19, '#3a2a1c', 5);
  line(c, 452, 96, 452 + Math.sin(minA) * 28, 96 - Math.cos(minA) * 28, '#3a2a1c', 3.4);
  circ(c, 452, 96, 4, '#c8452c');
  // bookshelf right
  rect(c, 486, 176, 64, 170, '#7a4a2a');
  const spineCols = ['#b03a2e', '#2e6e8e', '#3e7c4f', '#e0a83a', '#7a4a9e', '#c86a3a'];
  for (let shelf = 0; shelf < 3; shelf++) {
    let x = 492;
    for (let i = 0; i < 5; i++) {
      const w = 8 + ((i * 7 + shelf * 3) % 5);
      let col = spineCols[(i + shelf * 2) % 6];
      if (shelf === 1 && i === 2) col = alt ? '#e86ae8' : '#2e6e8e';            // diff: one spine repainted
      rect(c, x, 190 + shelf * 54, w, 40, col);
      line(c, x + 2, 198 + shelf * 54, x + w - 2, 198 + shelf * 54, 'rgba(255,240,200,.6)', 2);
      x += w + 2;
    }
    rect(c, 486, 232 + shelf * 54, 64, 6, '#5d3a20');
  }
  // hanging plant, top left
  line(c, 92, 0, 92, 104, '#6b4a2a', 3);
  poly(c, [[66, 132], [118, 132], [106, 168], [78, 168]], alt ? '#2e8f86' : '#c85a3a'); // diff: pot reglazed
  for (let i = 0; i < 9; i++) {
    const a = -2.6 + i * 0.42;
    ell(c, 92 + Math.cos(a) * 30, 118 + Math.sin(a) * 16, 17, 7, i % 2 ? '#4a8c52' : '#5da862', a);
  }
  for (let i = 0; i < 4; i++) { line(c, 74 + i * 12, 150, 68 + i * 14, 196 + (i % 2) * 22, '#4a8c52', 3); circ(c, 68 + i * 14, 200 + (i % 2) * 22, 6, '#5da862'); }
  // string lights
  c.strokeStyle = 'rgba(90,60,30,.6)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(310, 30); c.quadraticCurveTo(420, 84, 548, 36); c.stroke();
  for (let i = 0; i < 7; i++) {
    const t = i / 6, x = 310 + t * 238, y = 30 + Math.sin(t * Math.PI) * 34 + t * 6;
    glow(c, x, y + 8, 20); circ(c, x, y + 8, 5, '#ffe9a8');
  }
  // floor + rug
  rect(c, 0, 392, 560, 108, grad(c, 0, 392, 0, 500, [[0, '#a9764a'], [1, '#7c5330']]));
  for (let x = 0; x < 560; x += 70) line(c, x, 392, x - 26, 500, 'rgba(70,42,18,.4)', 3);
  ell(c, 280, 452, 216, 40, '#a84a5e'); ell(c, 280, 452, 188, 31, '#c86a7a'); ell(c, 280, 452, 150, 22, '#e0a0a8');
  for (let i = 0; i < 12; i++) circ(c, 130 + i * 27, 452 + (i % 2 ? 8 : -8), 4, '#f3e2c2');
  // tea table
  ell(c, 262, 392, 128, 26, '#fdf3e0'); ell(c, 262, 386, 128, 26, '#fffaf0');
  for (let i = 0; i < 9; i++) circ(c, 156 + i * 26, 400 + Math.sin(i) * 4, 4, '#e8b8c4');
  rect(c, 252, 398, 18, 62, '#7a4a2a'); ell(c, 261, 464, 44, 9, '#5d3a20');
  // teapot (the diff: rose porcelain swapped for mint)
  const pot = alt ? '#7fc8b8' : '#e88aa8';
  ell(c, 238, 356, 38, 30, pot);
  poly(c, [[204, 348], [178, 332], [186, 358], [206, 364]], pot);
  c.strokeStyle = pot; c.lineWidth = 9;
  c.beginPath(); c.arc(278, 354, 17, -1.2, 1.3); c.stroke();
  ell(c, 238, 330, 17, 8, pot); circ(c, 238, 321, 7, '#c85a7a');
  for (let i = 0; i < 5; i++) circ(c, 216 + i * 12, 356 + (i % 2) * 9 - 4, 4.4, 'rgba(255,255,255,.75)');
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
  c.beginPath(); c.arc(196, 306, 10, 0.4, 3.4); c.stroke();
  c.beginPath(); c.arc(222, 296, 12, 0.4, 3.4); c.stroke();
  // cups (diff: a third cup appears)
  const cup = (x, y) => {
    ell(c, x, y + 12, 17, 5, '#e8d8c0');
    poly(c, [[x - 13, y - 6], [x + 13, y - 6], [x + 9, y + 10], [x - 9, y + 10]], '#fdf6e9');
    ell(c, x, y - 6, 13, 4, '#8a5a34');
  };
  cup(322, 384); cup(176, 390);
  if (alt) cup(322, 350);
  // cake stand
  line(c, 392, 392, 392, 360, '#b08a4a', 5); ell(c, 392, 360, 40, 9, '#e8d8c0');
  poly(c, [[364, 358], [420, 358], [412, 330], [372, 330]], '#f3d8e2');
  ell(c, 392, 330, 20, 7, '#e88aa8'); circ(c, 392, 322, 7, '#c82e4a');
  // armchair + cat (diff: her bow is stolen)
  rr(c, 424, 330, 104, 104, 22); c.fillStyle = '#5d7c8c'; c.fill();
  rr(c, 438, 300, 76, 66, 20); c.fillStyle = '#6d8c9c'; c.fill();
  ell(c, 434, 404, 17, 30, '#52707f'); ell(c, 518, 404, 17, 30, '#52707f');
  cat(c, 472, 398, 1.05, '#e8913a', alt ? null : '#c82e6e');
  // floor plant left
  poly(c, [[26, 452], [78, 452], [68, 494], [36, 494]], '#b05a3a');
  for (let i = 0; i < 8; i++) {
    const a = -2.8 + i * 0.4;
    ell(c, 52 + Math.cos(a) * 42, 420 + Math.sin(a) * 34, 26, 9, i % 2 ? '#3e7c4f' : '#52965e', a);
  }
  speckle(c, rng, 200, 0, 0, 560, 500, ['#ffffff', '#c98a4a'], 0.06, 1.6);
  vignette(c);
}

// ---- 3 · Night Market ----------------------------------------------------
function paintMarket(c, alt) {
  const rng = mulberry(303);
  rect(c, 0, 0, 560, 500, grad(c, 0, 0, 0, 500, [[0, '#171233'], [0.5, '#33204e'], [1, '#4a2a44']]));
  speckle(c, rng, 130, 0, 0, 560, 210, ['#ffffff', '#ffd9a0'], 0.7, 1.5);
  circ(c, 500, 56, 24, '#f7ead0'); circ(c, 490, 50, 20, '#241840');
  // rooftops silhouette
  poly(c, [[0, 210], [0, 140], [70, 112], [140, 140], [140, 210]], '#241638');
  poly(c, [[400, 210], [400, 128], [480, 100], [560, 132], [560, 210]], '#201330');
  for (const [x, y] of [[34, 162], [84, 176], [440, 152], [510, 168], [472, 186]]) rect(c, x, y, 13, 17, '#ffca7a');
  // lantern strings (diff: one bulb snuffed on the right string)
  const string = (x0, y0, x1, y1, sag, n, skipAt = -1) => {
    c.strokeStyle = 'rgba(255,220,170,.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); c.stroke();
    const cols = ['#ff7a5c', '#ffb84d', '#ff5c8a', '#7ad0c8', '#f7e07a'];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag * 0.62;
      if (i === skipAt) { circ(c, x, y + 10, 5, '#3a3050'); continue; }
      lantern(c, x, y + 12, 0.62, cols[i % 5]);
    }
  };
  string(-6, 58, 282, 34, 56, 6);
  string(282, 34, 566, 64, 56, 6, alt ? 2 : -1);
  // big centre lantern (diff: repainted violet)
  line(c, 280, 30, 280, 62, '#c9a86a', 3);
  glow(c, 280, 96, 66, alt ? 'rgba(170,110,255,' : 'rgba(255,120,80,');
  ell(c, 280, 96, 34, 30, alt ? '#9a6ae8' : '#e84a3a');
  for (let i = -2; i < 3; i++) {
    c.strokeStyle = 'rgba(90,20,20,.4)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(280, 96, Math.abs(i) * 13 + 4, 30, 0, 0, 7); c.stroke();
  }
  rect(c, 264, 62, 32, 8, '#c9a86a'); rect(c, 264, 122, 32, 8, '#c9a86a');
  line(c, 280, 130, 280, 150, '#e8b84a', 4);
  for (let i = -2; i < 3; i++) line(c, 280 + i * 5, 150, 280 + i * 7, 172, '#e8b84a', 2.4);
  circ(c, 280, 96, 13, 'rgba(255,240,200,.85)');
  // banner left (diff: sun motif swapped for stripes)
  line(c, 58, 128, 182, 128, '#6b4a2a', 5);
  rect(c, 66, 128, 108, 74, '#2e6e8e');
  if (!alt) { circ(c, 120, 160, 20, '#f7c948'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(c, 120 + Math.cos(a) * 24, 160 + Math.sin(a) * 24, 120 + Math.cos(a) * 31, 160 + Math.sin(a) * 31, '#f7c948', 3.4); } }
  else for (let i = 0; i < 4; i++) rect(c, 66, 138 + i * 17, 108, 8, i % 2 ? '#f7c948' : '#e86a8a');
  for (let i = 0; i < 6; i++) poly(c, [[70 + i * 18, 202], [86 + i * 18, 202], [78 + i * 18, 218]], '#2e6e8e');
  // hanging sign right (diff: crescent painted out)
  line(c, 452, 116, 452, 132, '#6b4a2a', 4);
  rr(c, 408, 132, 88, 62, 10); c.fillStyle = '#3a2a5e'; c.fill();
  c.strokeStyle = '#c9a86a'; c.lineWidth = 3; c.stroke();
  if (!alt) { circ(c, 452, 158, 17, '#f7e07a'); circ(c, 443, 152, 14, '#3a2a5e'); }
  for (let i = 0; i < 3; i++) circ(c, 428 + i * 24, 184, 3.4, '#ffd9a0');
  // pennant bunting and far rooftops fill the middle distance
  poly(c, [[196, 300], [196, 258], [252, 240], [312, 258], [312, 300]], '#2c1c44');
  poly(c, [[312, 300], [312, 266], [356, 250], [400, 266], [400, 300]], '#261838');
  for (const [x, y] of [[222, 272], [272, 282], [338, 278]]) rect(c, x, y, 11, 14, '#ffca7a');
  c.strokeStyle = 'rgba(255,220,170,.45)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(8, 222); c.quadraticCurveTo(280, 268, 552, 218); c.stroke();
  const buntCols = ['#e84a5c', '#f7c948', '#2e8f86', '#e86a8a', '#7ad0c8'];
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13;
    const x = 8 + t * 544;
    const y = 222 + Math.sin(t * Math.PI) * 26 - t * 4;
    poly(c, [[x - 11, y], [x + 11, y], [x, y + 20]], buntCols[i % 5]);
  }
  // cobbled ground (drawn before the stalls so nothing sinks into it)
  rect(c, 0, 432, 560, 68, grad(c, 0, 432, 0, 500, [[0, '#3d2a4a'], [1, '#241638']]));
  for (let i = 0; i < 40; i++) ell(c, rng() * 560, 442 + rng() * 52, 16 + rng() * 18, 5 + rng() * 4, 'rgba(200,170,230,.13)');
  // stalls
  const stall = (x, w, awnA, awnB) => {
    rect(c, x, 300, w, 128, '#5d3a26');
    rect(c, x + 8, 318, w - 16, 62, '#2c1c34');
    for (let i = 0; i < 7; i++) poly(c, [[x - 8 + i * (w + 16) / 7, 252], [x - 8 + (i + 1) * (w + 16) / 7, 252], [x - 2 + (i + 1) * (w + 16) / 7, 292], [x - 14 + i * (w + 16) / 7, 292]], i % 2 ? awnA : awnB);
    for (let i = 0; i < 7; i++) circ(c, x - 8 + (i + 0.5) * (w + 16) / 7, 294, 9, i % 2 ? awnA : awnB);
    line(c, x + 6, 292, x + 6, 428, '#4a3220', 6); line(c, x + w - 6, 292, x + w - 6, 428, '#4a3220', 6);
    rect(c, x - 4, 378, w + 8, 14, '#7a4f30');
  };
  stall(18, 196, '#c8452c', '#f2e4ce');
  stall(346, 196, alt ? '#2e8f86' : '#7a4a9e', '#f2e4ce');                       // diff: awning re-dyed
  // spice jars on the left counter (diff: middle jar's spice changed)
  const jar = (x, y, col) => {
    rr(c, x - 15, y - 34, 30, 40, 7); c.fillStyle = 'rgba(230,240,245,.28)'; c.fill();
    rr(c, x - 13, y - 22, 26, 26, 6); c.fillStyle = col; c.fill();
    ell(c, x, y - 24, 13, 6, col);
    rect(c, x - 11, y - 42, 22, 9, '#8a5f36');
  };
  jar(62, 378, '#e0a83a'); jar(108, 378, alt ? '#4a9e5c' : '#c82e3a'); jar(154, 378, '#e87a2e'); jar(196, 378, '#7a4a9e');
  // fruit pyramid centre (diff: extra layer of oranges)
  rect(c, 224, 392, 112, 40, '#7a4f30');
  c.strokeStyle = 'rgba(50,30,14,.6)'; c.lineWidth = 3; c.strokeRect(224, 392, 112, 40);
  const fruitRow = (y, n, col) => { for (let i = 0; i < n; i++) { circ(c, 280 + (i - (n - 1) / 2) * 24, y, 12, col); circ(c, 276 + (i - (n - 1) / 2) * 24, y - 4, 3.6, 'rgba(255,255,255,.5)'); } };
  fruitRow(382, 4, '#e87a2e'); fruitRow(360, 3, '#f29a3a');
  if (alt) fruitRow(338, 2, '#f7b84d'); else fruitRow(340, 2, '#c82e4a');
  // right counter: teapots and bowls
  for (let i = 0; i < 3; i++) {
    const x = 392 + i * 56;
    const potCol = ['#2e8f86', '#c86a3a', '#3a5f9e'][i];
    ell(c, x, 362, 19, 15, potCol);
    ell(c, x, 349, 10, 5, potCol);
    circ(c, x, 344, 4.4, '#f7c948');
    poly(c, [[x - 16, 356], [x - 29, 346], [x - 25, 362], [x - 15, 364]], potCol);
    c.strokeStyle = potCol; c.lineWidth = 5;
    c.beginPath(); c.arc(x + 20, 360, 9, -1.25, 1.25); c.stroke();
    circ(c, x - 5, 358, 3.4, 'rgba(255,255,255,.55)');
  }
  for (let i = 0; i < 4; i++) ell(c, 384 + i * 44, 402, 17, 8, ['#e86a8a', '#7ad0c8', '#f7c948', '#b48ae8'][i]);
  // drum bottom-left (diff: carried away)
  if (!alt) {
    ell(c, 86, 452, 34, 15, '#f2e4ce');
    poly(c, [[52, 452], [120, 452], [112, 492], [60, 492]], '#b03a2e');
    for (let i = 0; i < 5; i++) line(c, 58 + i * 14, 456, 64 + i * 13, 488, 'rgba(255,230,190,.6)', 2.4);
    line(c, 108, 430, 132, 408, '#c9a86a', 4); circ(c, 134, 406, 5, '#e84a3a');
  }
  // shopper silhouettes
  for (const [x, col, hat] of [[248, '#6e4460', '#e8b84a'], [486, '#2e5a6e', '#7ad0c8']]) {
    circ(c, x, 428, 11, '#caa27e');
    poly(c, [[x - 16, 492], [x + 16, 492], [x + 10, 440], [x - 10, 440]], col);
    ell(c, x, 418, 17, 5, hat); rect(c, x - 9, 404, 18, 14, hat);
  }
  glow(c, 120, 360, 130, 'rgba(255,170,90,'); glow(c, 448, 360, 130, 'rgba(255,170,90,');
  speckle(c, rng, 200, 0, 0, 560, 500, ['#ffffff', '#ffb27a'], 0.06, 1.6);
  vignette(c);
}

// ---- 4 · Observatory Roof ------------------------------------------------
function paintObservatory(c, alt) {
  const rng = mulberry(404);
  rect(c, 0, 0, 560, 500, grad(c, 0, 0, 0, 500, [[0, '#0d1233'], [0.55, '#27306b'], [1, '#4a3a72']]));
  for (let i = 0; i < 170; i++) {
    c.globalAlpha = 0.35 + rng() * 0.65;
    circ(c, rng() * 560, rng() * 330, rng() * 1.7 + 0.5, rng() > 0.85 ? '#ffd9a0' : '#ffffff');
  }
  c.globalAlpha = 1;
  // milky way band
  for (let i = 0; i < 90; i++) {
    const t = rng();
    c.globalAlpha = 0.10 + rng() * 0.16;
    circ(c, 40 + t * 420 + (rng() - 0.5) * 54, 300 - t * 260 + (rng() - 0.5) * 40, 3 + rng() * 7, '#cfd8ff');
  }
  c.globalAlpha = 1;
  // moon (diff: craters rearranged / phase nibbled)
  glow(c, 468, 84, 84, 'rgba(240,240,210,');
  circ(c, 468, 84, 38, '#f4ecd4');
  if (!alt) { circ(c, 452, 72, 8, '#ddd2b2'); circ(c, 482, 96, 6, '#ddd2b2'); circ(c, 462, 102, 5, '#e4dabf'); }
  else { circ(c, 440, 84, 30, '#1a2050'); circ(c, 482, 72, 6, '#ddd2b2'); }
  // bright star (diff: forger added one, with sparkle)
  const star4 = (x, y, s, col = '#fff6d8') => {
    poly(c, [[x, y - s], [x + s * 0.22, y - s * 0.22], [x + s, y], [x + s * 0.22, y + s * 0.22], [x, y + s], [x - s * 0.22, y + s * 0.22], [x - s, y], [x - s * 0.22, y - s * 0.22]], col);
  };
  star4(88, 66, 13); star4(356, 52, 10); star4(520, 196, 9);
  if (alt) { glow(c, 160, 96, 40, 'rgba(255,240,190,'); star4(160, 96, 19); }
  // comet (diff: painted in)
  if (alt) {
    for (let i = 0; i < 5; i++) line(c, 320 - i * 4, 130 - i * 3, 238 - i * 6, 82 - i * 8, `rgba(150,220,255,${0.5 - i * 0.09})`, 5 - i * 0.7);
    glow(c, 322, 132, 34, 'rgba(170,230,255,');
    circ(c, 322, 132, 9, '#eaf8ff');
  }
  // distant city
  poly(c, [[0, 356], [0, 316], [46, 316], [46, 300], [92, 300], [92, 328], [150, 328], [150, 306], [206, 306], [206, 356]], '#1a1c40');
  poly(c, [[392, 356], [392, 312], [442, 312], [442, 294], [492, 294], [492, 324], [560, 324], [560, 356]], '#171a3c');
  for (let i = 0; i < 42; i++) rect(c, rng() * 560, 302 + rng() * 48, 4, 5, rng() > 0.4 ? '#ffca7a' : '#9ad0e8');
  // observatory dome, left
  rect(c, 26, 300, 128, 92, '#3a3f6e');
  c.fillStyle = grad(c, 26, 200, 154, 300, [[0, '#8a93c4'], [1, '#4a5088']]);
  c.beginPath(); c.arc(90, 302, 66, Math.PI, 0); c.fill();
  for (let i = 0; i < 4; i++) { c.strokeStyle = 'rgba(30,34,70,.5)'; c.lineWidth = 2.4; c.beginPath(); c.arc(90, 302, 66 - i * 15, Math.PI, 0); c.stroke(); }
  poly(c, [[108, 244], [168, 208], [178, 222], [120, 262]], '#2c3060'); // slit telescope silhouette
  rect(c, 74, 336, 30, 56, '#2c3060'); circ(c, 90, 322, 10, '#ffca7a');
  // roof terrace
  poly(c, [[0, 392], [560, 392], [560, 500], [0, 500]], grad(c, 0, 392, 0, 500, [[0, '#4a4066'], [1, '#2c2444']]));
  for (let x = 0; x < 560; x += 56) line(c, x, 394, x - 20, 500, 'rgba(16,12,34,.5)', 3);
  line(c, 0, 392, 560, 392, '#6a5f8c', 4);
  // railing
  for (let x = 186; x < 556; x += 26) line(c, x, 392, x, 352, '#22204a', 4);
  line(c, 180, 354, 558, 354, '#2c2860', 5);
  // great telescope (diff: brass tube swapped for teal)
  const tube = alt ? '#2e8f86' : '#c9963c';
  c.save(); c.translate(262, 330); c.rotate(-0.62);
  rr(c, -14, -118, 30, 150, 12); c.fillStyle = tube; c.fill();
  rr(c, -18, -132, 38, 26, 8); c.fillStyle = '#8a5f2a'; c.fill();
  circ(c, 1, -124, 12, '#bfe3ef');
  rect(c, -14, -66, 30, 10, '#8a5f2a'); rect(c, -14, -18, 30, 10, '#8a5f2a');
  rr(c, -6, 32, 14, 30, 5); c.fillStyle = '#5d3a20'; c.fill();
  c.restore();
  line(c, 262, 344, 216, 448, '#5d4630', 9); line(c, 262, 344, 312, 448, '#5d4630', 9); line(c, 262, 344, 264, 452, '#4a3826', 9);
  circ(c, 262, 342, 15, '#8a5f2a'); circ(c, 262, 342, 7, '#5d3a20');
  // star chart easel (diff: constellation redrawn)
  poly(c, [[404, 448], [430, 330], [456, 448]], '#5d4630');
  rr(c, 388, 252, 92, 104, 6); c.fillStyle = '#efe3c4'; c.fill();
  c.strokeStyle = '#8a6a42'; c.lineWidth = 4; c.stroke();
  const chartStars = alt
    ? [[404, 282], [428, 268], [452, 288], [440, 318], [412, 326]]
    : [[404, 282], [424, 300], [448, 276], [462, 306], [430, 332]];
  c.strokeStyle = '#3a4a8c'; c.lineWidth = 2.4; c.beginPath();
  chartStars.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  for (const [x, y] of chartStars) star4(x, y, 7, '#c9963c');
  circ(c, 462, 272, 9, '#e8d8a8');
  for (let i = 0; i < 3; i++) line(c, 398, 340 + i * 6, 446 - i * 12, 340 + i * 6, 'rgba(90,70,40,.55)', 2.4);
  // owl on a post (diff: given a scarf)
  line(c, 92, 452, 92, 306, '#4a3826', 9);
  line(c, 62, 318, 122, 318, '#5d4630', 8);
  ell(c, 92, 272, 27, 36, '#8a6a4a');
  ell(c, 92, 284, 18, 25, '#d8c09a');
  circ(c, 80, 250, 11, '#f2e4ce'); circ(c, 104, 250, 11, '#f2e4ce');
  circ(c, 80, 250, 5.4, '#241a10'); circ(c, 104, 250, 5.4, '#241a10');
  circ(c, 82, 248, 1.8, '#ffffff'); circ(c, 106, 248, 1.8, '#ffffff');
  poly(c, [[86, 260], [98, 260], [92, 269]], '#e8a83a');
  poly(c, [[68, 232], [76, 214], [84, 232]], '#8a6a4a');
  poly(c, [[100, 232], [108, 214], [116, 232]], '#8a6a4a');
  for (let i = 0; i < 4; i++) ell(c, 82 + (i % 2) * 20, 276 + ((i / 2) | 0) * 16, 6, 4, 'rgba(120,86,50,.6)');
  if (alt) { rr(c, 66, 292, 52, 13, 6); c.fillStyle = '#c82e4a'; c.fill(); rect(c, 104, 300, 13, 34, '#c82e4a'); line(c, 104, 318, 117, 318, '#f7c948', 4); }
  // globe + books + lantern on a crate (diff: globe repainted)
  rect(c, 330, 428, 92, 52, '#5d4630');
  c.strokeStyle = 'rgba(30,20,10,.55)'; c.lineWidth = 3; c.strokeRect(330, 428, 92, 52);
  line(c, 330, 428, 422, 480, 'rgba(30,20,10,.4)', 3);
  circ(c, 380, 392, 30, alt ? '#c86ae8' : '#3a7ca8');
  ell(c, 368, 382, 13, 9, alt ? '#e8a8f7' : '#5da862', -0.5);
  ell(c, 394, 404, 11, 8, alt ? '#e8a8f7' : '#7ab86a', 0.4);
  c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(380, 392, 30, 11, 0, 0, 7); c.stroke();
  line(c, 380, 422, 380, 434, '#8a5f2a', 6); ell(c, 380, 436, 20, 5, '#8a5f2a');
  lantern(c, 500, 430, 1.05);
  rect(c, 452, 452, 34, 10, '#b03a2e'); rect(c, 456, 442, 30, 10, '#2e6e8e'); rect(c, 460, 432, 26, 10, '#3e7c4f');
  speckle(c, rng, 160, 0, 340, 560, 160, ['#ffffff', '#8a93c4'], 0.07, 1.6);
  vignette(c);
}

// ---- 5 · Bakery Window ---------------------------------------------------
function paintBakery(c, alt) {
  const rng = mulberry(505);
  rect(c, 0, 0, 560, 500, grad(c, 0, 0, 0, 500, [[0, '#f7d9b0'], [1, '#e8b887']]));
  // neighbouring houses
  rect(c, 0, 60, 52, 380, '#c98a6a'); rect(c, 508, 44, 52, 396, '#b87a8c');
  for (const [x, y] of [[14, 110], [14, 190], [522, 100], [522, 180], [522, 260]]) {
    rect(c, x, y, 24, 34, '#fdf3d8'); c.strokeStyle = '#8a5f42'; c.lineWidth = 3; c.strokeRect(x, y, 24, 34);
  }
  // shopfront
  rect(c, 52, 44, 456, 396, grad(c, 0, 44, 0, 440, [[0, '#fdf0d8'], [1, '#f3d3a4']]));
  for (let y = 60; y < 440; y += 34) line(c, 52, y, 508, y, 'rgba(190,140,90,.22)', 2);
  // sign board (diff: golden croissant swapped for a pink one)
  rr(c, 128, 56, 304, 62, 14); c.fillStyle = '#6b3a2a'; c.fill();
  c.strokeStyle = '#c9963c'; c.lineWidth = 4; c.stroke();
  const croissant = (x, y, s, col) => {
    c.strokeStyle = col; c.lineWidth = 13 * s; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, 17 * s, Math.PI * 0.15, Math.PI * 0.95); c.stroke();
    c.lineWidth = 9 * s;
    c.beginPath(); c.arc(x, y, 17 * s, Math.PI * 0.95, Math.PI * 1.25); c.stroke();
    c.beginPath(); c.arc(x, y, 17 * s, Math.PI * -0.15, Math.PI * 0.15); c.stroke();
    for (let i = 0; i < 3; i++) line(c, x - 10 * s + i * 10 * s, y + 12 * s, x - 6 * s + i * 10 * s, y + 20 * s, 'rgba(120,60,10,.55)', 2.4 * s);
  };
  croissant(280, 80, 1.15, alt ? '#f28ab8' : '#e8a83a');
  for (const x of [176, 384]) { circ(c, x, 87, 7, '#f7c948'); star4mini(c, x, 87); }
  function star4mini(c2, x, y) {
    poly(c2, [[x, y - 13], [x + 3, y - 3], [x + 13, y], [x + 3, y + 3], [x, y + 13], [x - 3, y + 3], [x - 13, y], [x - 3, y - 3]], '#f7c948');
  }
  // awning (diff: left stripes re-dyed green)
  for (let i = 0; i < 9; i++) {
    const x = 66 + i * 48;
    const a = i < 4 && alt ? '#3e8c5c' : '#c8452c';
    poly(c, [[x, 132], [x + 48, 132], [x + 42, 184], [x + 6, 184]], i % 2 ? '#fdf3e0' : a);
    circ(c, x + 24, 186, 13, i % 2 ? '#fdf3e0' : a);
  }
  line(c, 60, 130, 502, 130, '#8a5f36', 5);
  // big window
  rr(c, 76, 204, 300, 216, 10); c.fillStyle = grad(c, 0, 204, 0, 420, [[0, '#ffe9c4'], [1, '#f7c98a']]); c.fill();
  c.save(); rr(c, 76, 204, 300, 216, 10); c.clip();
  glow(c, 226, 300, 190, 'rgba(255,200,110,');
  // shelves of bread
  for (const sy of [286, 356, 414]) { rect(c, 84, sy, 284, 9, '#8a5f36'); }
  const loaf = (x, y, s, col = '#d9963c') => {
    ell(c, x, y, 26 * s, 15 * s, col);
    for (let i = -1; i < 2; i++) line(c, x + i * 13 * s - 5 * s, y - 9 * s, x + i * 13 * s + 3 * s, y - 2 * s, 'rgba(255,240,210,.8)', 3 * s);
  };
  loaf(126, 268, 1); loaf(190, 268, 0.9, '#c9822e'); loaf(252, 268, 1); loaf(316, 268, 0.92, '#e0a84a');
  // baguettes in a basket
  poly(c, [[92, 356], [150, 356], [140, 318], [102, 318]], '#a9764a');
  for (let i = 0; i < 3; i++) { c.save(); c.translate(108 + i * 15, 330); c.rotate(-0.32 + i * 0.3); ell(c, 0, -22, 8, 30, '#e0a84a'); c.restore(); }
  // cat asleep in the window (diff: bow stolen) — on a cushion
  ell(c, 116, 404, 44, 13, '#a84a5e');
  cat(c, 118, 392, 1.05, '#5d5d6e', alt ? null : '#f7c948');
  // middle shelf loaves (diff: one loaf taken)
  loaf(196, 340, 0.95);
  if (!alt) loaf(262, 340, 0.95, '#c9822e');
  loaf(326, 340, 0.9, '#e0a84a');
  // cupcakes bottom shelf (diff: frosting changed)
  for (let i = 0; i < 4; i++) {
    const x = 196 + i * 44;
    poly(c, [[x - 14, 398], [x + 14, 398], [x + 10, 420], [x - 10, 420]], '#c86a8a');
    const frost = i === 2 ? (alt ? '#7ad0c8' : '#f28ab8') : ['#fdf3e0', '#8a5a34', '#f28ab8', '#b48ae8'][i];
    circ(c, x, 394, 13, frost); circ(c, x, 384, 9, frost); circ(c, x, 384, 4, '#c82e4a');
  }
  // pretzels hanging
  for (const x of [120, 168, 330]) {
    line(c, x, 204, x, 222, '#8a5f36', 2.4);
    c.strokeStyle = '#b87a34'; c.lineWidth = 6;
    c.beginPath(); c.arc(x, 238, 13, 0, 7); c.stroke();
    line(c, x - 9, 248, x + 9, 228, '#b87a34', 5); line(c, x + 9, 248, x - 9, 228, '#b87a34', 5);
  }
  c.restore();
  c.strokeStyle = '#6b3a2a'; c.lineWidth = 8; rr(c, 76, 204, 300, 216, 10); c.stroke();
  line(c, 226, 204, 226, 420, '#6b3a2a', 5);
  poly(c, [[96, 420], [196, 204], [238, 204], [138, 420]], 'rgba(255,255,255,.16)');
  // door with cake stand beside it
  rr(c, 404, 204, 88, 236, 10); c.fillStyle = '#7a4a5e'; c.fill();
  rr(c, 418, 220, 60, 92, 8); c.fillStyle = '#ffe9c4'; c.fill();
  circ(c, 478, 336, 6, '#f7c948');
  line(c, 448, 312, 448, 404, 'rgba(60,30,40,.4)', 4);
  // tiered cake in the door window (diff: extra tier + cherries)
  const tiers = alt ? 4 : 3;
  for (let i = 0; i < tiers; i++) {
    const w = 46 - i * 9, y = 300 - i * 17;
    rect(c, 448 - w / 2, y - 15, w, 16, i % 2 ? '#f3d8e2' : '#fdf3e0');
    ell(c, 448, y - 15, w / 2, 5, '#e88aa8');
  }
  circ(c, 448, 300 - tiers * 17 - 6, 6, '#c82e4a');
  if (alt) { circ(c, 434, 252, 5, '#c82e4a'); circ(c, 462, 252, 5, '#c82e4a'); }
  // street lamp beside the shop (diff: its lantern was removed)
  line(c, 522, 442, 522, 306, '#3a2a1c', 6);
  line(c, 522, 306, 506, 292, '#3a2a1c', 5);
  ell(c, 522, 446, 16, 6, '#3a2a1c');
  if (!alt) lantern(c, 504, 300, 1.05);
  // planters + street
  rect(c, 0, 440, 560, 60, grad(c, 0, 440, 0, 500, [[0, '#a88a72'], [1, '#7c6650']]));
  for (let x = 0; x < 560; x += 64) line(c, x, 442, x - 18, 500, 'rgba(70,54,38,.45)', 3);
  for (const x of [96, 452]) {
    poly(c, [[x - 30, 452], [x + 30, 452], [x + 22, 486], [x - 22, 486]], '#b05a3a');
    for (let i = 0; i < 7; i++) {
      const a = -2.7 + i * 0.45;
      ell(c, x + Math.cos(a) * 26, 440 + Math.sin(a) * 18, 17, 7, i % 2 ? '#4a8c52' : '#5da862', a);
      if (i % 2 === 0) circ(c, x + Math.cos(a) * 34, 436 + Math.sin(a) * 20, 5, '#e86a8a');
    }
  }
  // chalkboard menu
  rr(c, 300, 442, 62, 52, 5); c.fillStyle = '#33413c'; c.fill();
  c.strokeStyle = '#8a5f36'; c.lineWidth = 4; c.stroke();
  for (let i = 0; i < 3; i++) line(c, 310, 456 + i * 12, 352 - i * 10, 456 + i * 12, 'rgba(253,246,227,.75)', 3);
  speckle(c, rng, 180, 0, 0, 560, 500, ['#ffffff', '#c98a4a'], 0.06, 1.6);
  vignette(c);
}

// ---- 6 · Alpine Cabin ----------------------------------------------------
function paintAlpine(c, alt) {
  const rng = mulberry(606);
  rect(c, 0, 0, 560, 500, grad(c, 0, 0, 0, 500, [[0, '#1c2a5e'], [0.45, '#5a5a9e'], [0.72, '#c98a9e'], [1, '#f2c49a']]));
  speckle(c, rng, 110, 0, 0, 560, 200, ['#ffffff'], 0.65, 1.4);
  circ(c, 84, 62, 24, '#f7ead0'); circ(c, 74, 56, 20, '#2a3468');
  // mountains
  poly(c, [[-20, 300], [110, 130], [230, 300]], '#5a6396');
  poly(c, [[150, 300], [310, 104], [470, 300]], '#4a5488');
  poly(c, [[380, 300], [500, 160], [590, 300]], '#5a6396');
  const cap = (x, y, s) => poly(c, [[x - 34 * s, y + 44 * s], [x - 12 * s, y + 30 * s], [x, y + 42 * s], [x + 14 * s, y + 28 * s], [x + 34 * s, y + 44 * s], [x, y]], '#f4f6fc');
  cap(110, 130, 1); cap(310, 104, 1.25); cap(500, 160, 0.85);
  // birds (diff: one more joins the skein)
  gull(c, 210, 84, 0.75, '#2c2c50'); gull(c, 252, 66, 0.65, '#2c2c50'); gull(c, 398, 74, 0.7, '#2c2c50');
  if (alt) gull(c, 180, 104, 0.85, '#2c2c50');
  // snowy ground
  poly(c, [[0, 316], [180, 296], [400, 310], [560, 298], [560, 500], [0, 500]], grad(c, 0, 300, 0, 500, [[0, '#eef2fc'], [1, '#c4d2ee']]));
  ell(c, 120, 420, 150, 34, 'rgba(255,255,255,.65)');
  ell(c, 460, 452, 160, 36, 'rgba(255,255,255,.55)');
  // pines (diff: the tall left pine gains a golden star)
  pine(c, 52, 392, 1.9, '#1d4638', 'rgba(244,246,252,.85)');
  pine(c, 512, 378, 1.6, '#1d4638', 'rgba(244,246,252,.85)');
  pine(c, 142, 348, 1.05, '#24503e', 'rgba(244,246,252,.8)');
  pine(c, 462, 336, 0.95, '#24503e', 'rgba(244,246,252,.8)');
  pine(c, 540, 430, 1.25, '#183c30', 'rgba(244,246,252,.85)');
  if (alt) {
    glow(c, 52, 222, 42, 'rgba(255,220,130,');
    poly(c, [[52, 202], [57, 216], [72, 216], [60, 225], [65, 240], [52, 231], [39, 240], [44, 225], [32, 216], [47, 216]], '#f7c948');
  }
  // cabin
  rect(c, 212, 300, 176, 118, '#7a5232');
  for (let y = 316; y < 418; y += 17) line(c, 212, y, 388, y, 'rgba(50,30,14,.5)', 3.4);
  poly(c, [[192, 306], [408, 306], [368, 238], [232, 238]], '#5d3a26');
  poly(c, [[192, 306], [408, 306], [396, 288], [204, 288]], '#f4f6fc');
  poly(c, [[232, 238], [368, 238], [352, 254], [248, 254]], '#eef2fc');
  // chimney + smoke (diff: an extra smoke ring)
  rect(c, 348, 196, 30, 58, '#8a6a5a');
  rect(c, 342, 188, 42, 12, '#6e5244');
  ell(c, 363, 188, 22, 7, '#f4f6fc');
  const rings = alt ? 4 : 3;
  for (let i = 0; i < rings; i++) {
    c.globalAlpha = 0.75 - i * 0.14;
    circ(c, 368 + i * 17, 164 - i * 26, 11 + i * 5, '#eef0f8');
  }
  c.globalAlpha = 1;
  // windows (diff: left window darkened)
  const win = (x, lit) => {
    if (lit) glow(c, x + 22, 350, 52);
    rr(c, x, 326, 44, 48, 5); c.fillStyle = lit ? '#ffca7a' : '#2c3460'; c.fill();
    c.strokeStyle = '#4a3220'; c.lineWidth = 5; c.stroke();
    line(c, x + 22, 326, x + 22, 374, '#4a3220', 4);
    line(c, x, 350, x + 44, 350, '#4a3220', 4);
    rect(c, x - 3, 374, 50, 8, '#f4f6fc');
  };
  win(232, !alt);
  win(326, true);
  // door + wreath
  rr(c, 284, 342, 40, 76, 6); c.fillStyle = '#5d3a4a'; c.fill();
  circ(c, 304, 366, 13, '#2e6e46');
  circ(c, 304, 366, 7, '#5d3a4a');
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; circ(c, 304 + Math.cos(a) * 11, 366 + Math.sin(a) * 11, 3, '#e84a5c'); }
  circ(c, 316, 386, 4, '#f7c948');
  lantern(c, 268, 322, 0.8);
  // path + footprints
  poly(c, [[292, 418], [322, 418], [360, 500], [252, 500]], 'rgba(210,222,246,.8)');
  for (let i = 0; i < 6; i++) ell(c, 300 + (i % 2 ? 12 : -6) + i * 3, 432 + i * 12, 5, 8, 'rgba(140,160,205,.55)', 0.2);
  // deer, left (diff: given a red scarf)
  const deer = '#a9764a';
  ell(c, 116, 414, 36, 21, deer);
  poly(c, [[86, 404], [66, 366], [84, 358], [100, 396]], deer);
  ell(c, 74, 358, 16, 11, deer, -0.4);
  ell(c, 60, 366, 8, 6, '#caa27e');
  circ(c, 72, 354, 3, '#241a10');
  poly(c, [[84, 348], [96, 340], [92, 354]], deer);
  c.strokeStyle = '#7c5330'; c.lineWidth = 4; c.lineCap = 'round';
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(82 + s * 4, 348); c.quadraticCurveTo(78 + s * 16, 318, 66 + s * 22, 306); c.stroke();
    line(c, 76 + s * 12, 326, 62 + s * 18, 320, '#7c5330', 3);
    line(c, 72 + s * 16, 314, 60 + s * 20, 304, '#7c5330', 3);
  }
  for (const x of [92, 108, 128, 142]) { line(c, x, 428, x - 3, 470, deer, 7); rect(c, x - 8, 468, 11, 6, '#5d3a20'); }
  ell(c, 150, 402, 9, 12, '#f4f6fc');
  for (let i = 0; i < 5; i++) circ(c, 104 + (i % 3) * 16, 404 + ((i / 3) | 0) * 14, 4, 'rgba(255,246,230,.8)');
  if (alt) { rr(c, 70, 378, 30, 12, 6); c.fillStyle = '#c82e4a'; c.fill(); rect(c, 88, 386, 11, 30, '#c82e4a'); line(c, 88, 404, 99, 404, '#f7c948', 4); }
  // snowman (diff: hat repainted)
  circ(c, 438, 448, 34, '#fbfcff'); circ(c, 438, 398, 24, '#fbfcff'); circ(c, 438, 362, 17, '#fbfcff');
  ell(c, 438, 478, 42, 10, 'rgba(160,180,220,.5)');
  rect(c, 420, 330, 36, 8, alt ? '#2e8f86' : '#33304e');
  rect(c, 426, 304, 24, 28, alt ? '#2e8f86' : '#33304e');
  rect(c, 426, 324, 24, 7, '#c82e4a');
  circ(c, 432, 358, 2.6, '#241a10'); circ(c, 444, 358, 2.6, '#241a10');
  poly(c, [[438, 364], [462, 368], [438, 370]], '#e87a2e');
  for (let i = 0; i < 3; i++) circ(c, 438, 390 + i * 15, 3.4, '#33304e');
  line(c, 416, 396, 384, 372, '#6b4a2a', 5); line(c, 460, 396, 492, 368, '#6b4a2a', 5);
  line(c, 384, 372, 372, 360, '#6b4a2a', 3.4); line(c, 492, 368, 506, 358, '#6b4a2a', 3.4);
  rr(c, 420, 376, 36, 11, 5); c.fillStyle = '#c82e4a'; c.fill();
  // sled (diff: repainted blue)
  const sled = alt ? '#3a5f9e' : '#c8452c';
  for (let i = 0; i < 4; i++) rect(c, 196 + i * 4, 452 + i * 7, 92, 6, sled);
  line(c, 192, 486, 300, 486, '#6b4a2a', 5);
  c.strokeStyle = '#6b4a2a'; c.lineWidth = 5;
  c.beginPath(); c.arc(304, 478, 12, Math.PI * 0.9, Math.PI * 1.9); c.stroke();
  line(c, 210, 478, 210, 486, '#6b4a2a', 5); line(c, 282, 478, 282, 486, '#6b4a2a', 5);
  // woodpile + axe (diff: axe taken)
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - (row === 2 ? 1 : 0); i++) {
    const x = 478 + i * 20 + row * 8, y = 470 - row * 17;
    circ(c, x, y, 10, '#a9764a'); circ(c, x, y, 6, '#caa27e'); circ(c, x, y, 2.6, '#8a5f36');
  }
  if (!alt) {
    line(c, 470, 452, 446, 416, '#c9a86a', 6);
    poly(c, [[446, 416], [424, 424], [434, 442], [452, 432]], '#9aa4b8');
  }
  // falling snow
  for (let i = 0; i < 90; i++) { c.globalAlpha = 0.35 + rng() * 0.6; circ(c, rng() * 560, rng() * 500, 1 + rng() * 2.2, '#ffffff'); }
  c.globalAlpha = 1;
  speckle(c, rng, 120, 0, 300, 560, 200, ['#ffffff', '#b8c8ec'], 0.1, 1.8);
  vignette(c);
}

// ---- the gallery ---------------------------------------------------------
export const SCENES = [
  {
    id: 'harbor', title: 'Harbor at Dusk', place: 'Gallery I · the west wall',
    blurb: 'The last ferry has gone. Someone has been at the lighthouse lamp.',
    paint: paintHarbor,
    diffs: [
      { x: 476, y: 134, r: 40, kind: 'colour', label: 'the lighthouse lamp burns green' },
      { x: 186, y: 282, r: 44, kind: 'colour', label: 'the great sail is dyed teal' },
      { x: 300, y: 88, r: 32, kind: 'added', label: 'an extra gull joins the sky' },
      { x: 92, y: 396, r: 34, kind: 'missing', label: 'the dock lantern is gone' },
      { x: 486, y: 440, r: 36, kind: 'colour', label: 'the barrel is repainted blue' },
      { x: 166, y: 218, r: 30, kind: 'missing', label: 'the red pennant is stolen' },
      { x: 348, y: 368, r: 30, kind: 'missing', label: 'the fishing boat’s light is out' },
    ],
  },
  {
    id: 'tea', title: 'Conservatory Tea', place: 'Gallery II · the glass room',
    blurb: 'Tea for two, poured at four. The clock disagrees.',
    paint: paintTea,
    diffs: [
      { x: 452, y: 96, r: 46, kind: 'moved', label: 'the clock hands were reset' },
      { x: 238, y: 352, r: 46, kind: 'colour', label: 'the rose teapot turned mint' },
      { x: 452, y: 374, r: 44, kind: 'missing', label: 'the cat’s bow is stolen' },
      { x: 92, y: 148, r: 42, kind: 'colour', label: 'the hanging pot is reglazed' },
      { x: 170, y: 152, r: 34, kind: 'added', label: 'a butterfly was painted in' },
      { x: 322, y: 356, r: 30, kind: 'added', label: 'a third cup appeared' },
      { x: 518, y: 264, r: 34, kind: 'colour', label: 'one book spine is repainted' },
    ],
  },
  {
    id: 'market', title: 'Night Market', place: 'Gallery III · the arcade',
    blurb: 'Lanterns, spice and oranges — and a drum that walked away.',
    paint: paintMarket,
    diffs: [
      { x: 280, y: 96, r: 46, kind: 'colour', label: 'the great lantern turned violet' },
      { x: 120, y: 164, r: 46, kind: 'pattern', label: 'the banner’s sun became stripes' },
      { x: 108, y: 362, r: 34, kind: 'colour', label: 'the middle spice jar changed' },
      { x: 452, y: 162, r: 42, kind: 'missing', label: 'the crescent sign is painted out' },
      { x: 444, y: 272, r: 50, kind: 'colour', label: 'the right awning is re-dyed' },
      { x: 280, y: 352, r: 40, kind: 'count', label: 'the fruit pyramid grew a layer' },
      { x: 86, y: 458, r: 42, kind: 'missing', label: 'the drum was carried away' },
      { x: 400, y: 90, r: 34, kind: 'missing', label: 'one string lantern is snuffed' },
    ],
  },
  {
    id: 'observatory', title: 'Observatory Roof', place: 'Gallery IV · under the dome',
    blurb: 'The astronomer swears the comet was not there at supper.',
    paint: paintObservatory,
    diffs: [
      { x: 468, y: 84, r: 44, kind: 'pattern', label: 'the moon’s phase was nibbled' },
      { x: 228, y: 282, r: 46, kind: 'colour', label: 'the brass telescope turned teal' },
      { x: 92, y: 296, r: 42, kind: 'added', label: 'the owl was given a scarf' },
      { x: 160, y: 96, r: 34, kind: 'added', label: 'a bright star was added' },
      { x: 434, y: 302, r: 48, kind: 'pattern', label: 'the constellation was redrawn' },
      { x: 380, y: 394, r: 40, kind: 'colour', label: 'the globe is repainted violet' },
      { x: 300, y: 118, r: 44, kind: 'added', label: 'a comet was painted in' },
    ],
  },
  {
    id: 'bakery', title: 'Bakery Window', place: 'Gallery V · the high street',
    blurb: 'Warm bread, a sleeping cat, and one loaf short of a dozen.',
    paint: paintBakery,
    diffs: [
      { x: 280, y: 86, r: 44, kind: 'colour', label: 'the sign’s croissant turned pink' },
      { x: 140, y: 162, r: 50, kind: 'colour', label: 'the awning stripes turned green' },
      { x: 448, y: 272, r: 44, kind: 'count', label: 'the cake gained a tier' },
      { x: 98, y: 368, r: 44, kind: 'missing', label: 'the window cat’s bow is gone' },
      { x: 262, y: 340, r: 36, kind: 'missing', label: 'a loaf was taken from the shelf' },
      { x: 284, y: 394, r: 34, kind: 'colour', label: 'one cupcake’s frosting changed' },
      { x: 504, y: 300, r: 36, kind: 'missing', label: 'the street lamp was removed' },
    ],
  },
  {
    id: 'alpine', title: 'Alpine Cabin', place: 'Gallery VI · the cold room',
    blurb: 'Snow, woodsmoke, and a deer dressed for the weather.',
    paint: paintAlpine,
    diffs: [
      { x: 438, y: 338, r: 40, kind: 'colour', label: 'the snowman’s hat turned teal' },
      { x: 414, y: 92, r: 42, kind: 'count', label: 'an extra smoke ring rises' },
      { x: 86, y: 392, r: 44, kind: 'added', label: 'the deer was given a scarf' },
      { x: 244, y: 466, r: 46, kind: 'colour', label: 'the sled is repainted blue' },
      { x: 254, y: 350, r: 40, kind: 'missing', label: 'the left window went dark' },
      { x: 52, y: 222, r: 40, kind: 'added', label: 'a star crowns the tall pine' },
      { x: 180, y: 104, r: 32, kind: 'added', label: 'another bird joins the skein' },
      { x: 452, y: 434, r: 42, kind: 'missing', label: 'the axe was taken from the woodpile' },
    ],
  },
];
