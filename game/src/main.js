// Twinlight Atelier — canvas UI: the atelier wall, the twin framed
// paintings, HUD, menus and overlays. Logic lives in engine.js, the
// paintings in scenes.js, the synthesized sounds in audio.js.
import { SCENES } from './scenes.js';
import {
  PANEL_W, PANEL_H, createGame, createCampaign, clickAt, useHint, tick,
  togglePause, foundCount, remaining, starsFor, recordResult, campaignDone,
  rankTitle, formatTime,
} from './engine.js';
import { ensureAudio, sfx, isMuted, setMuted, setPad, padOn } from './audio.js';

const W = 1280, H = 720;
const PANEL_X = [36, 684];
const PANEL_Y = 122;
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const snapshot = document.createElement('canvas');
snapshot.width = W; snapshot.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot'); // cover | play | scene | complete (screenshots)
const frozen = Boolean(shot);

let screen = 'menu';            // menu | play | campaign
let game = null;
let campaign = loadCampaign();
let selected = 0;
let buttons = [];
let mouse = { x: -99, y: -99, down: false, shift: false };
let cross = { panel: 0, x: 280, y: 250, shown: false };
let ripples = [];               // wrong-click X marks {panel,x,y,until}
let sparks = [];                // golden particles {x,y,vx,vy,until,col}
let hintPulse = null;           // {index, until}
let toast = null;               // {text, until}
let streak = 0;
let recorded = false;
let loupeOn = false;
let hoverButton = null;
let startedAt = performance.now();

function loadCampaign() {
  try {
    const raw = localStorage.getItem('twinlight-atelier-v1');
    if (raw) {
      const c = JSON.parse(raw);
      if (Array.isArray(c.stars) && c.stars.length === SCENES.length) return { ...createCampaign(), ...c };
    }
  } catch { /* private mode: the night simply starts fresh */ }
  return createCampaign();
}
function saveCampaign() {
  if (frozen) return;
  try { localStorage.setItem('twinlight-atelier-v1', JSON.stringify(campaign)); } catch { /* ignore */ }
}

// ------------------------------------------------------------ text & bits
function text(str, x, y, { size = 18, col = '#f3e6cf', align = 'center', weight = 600, font = 'Georgia, "Times New Roman", serif', spacing = 0 } = {}) {
  ctx.fillStyle = col;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function button(x, y, w, h, label, action, { disabled = false, primary = false, size = 16 } = {}) {
  const hot = !disabled && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  if (hot) hoverButton = label;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { g.addColorStop(0, '#4a4238'); g.addColorStop(1, '#38312a'); }
  else if (primary) { g.addColorStop(0, hot ? '#e8b84a' : '#d9a83a'); g.addColorStop(1, hot ? '#c98f2a' : '#b07f24'); }
  else { g.addColorStop(0, hot ? '#5d5244' : '#4c4336'); g.addColorStop(1, hot ? '#463d31' : '#3a332a'); }
  rr(x, y, w, h, 9); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = primary ? '#f7d98a' : 'rgba(232,200,150,.55)';
  ctx.lineWidth = hot ? 2.2 : 1.4; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, {
    size, col: disabled ? '#8a7f6e' : primary ? '#2c1e08' : '#f3e6cf',
    weight: 700, font: 'Verdana, Geneva, sans-serif',
  });
  buttons.push({ x, y, w, h, action, disabled });
}
function star(x, y, r, filled, col = '#f7c948') {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.46 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? col : 'rgba(200,180,150,.22)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#c98f2a' : 'rgba(200,180,150,.4)';
  ctx.lineWidth = 1.6; ctx.stroke();
}

// ------------------------------------------------------------ the room
function drawRoom(t) {
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#2e3a3a');
  wall.addColorStop(0.55, '#26302f');
  wall.addColorStop(1, '#1a2222');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
  // damask diamonds, barely there
  ctx.strokeStyle = 'rgba(220,190,140,.055)';
  ctx.lineWidth = 1.4;
  for (let x = -H; x < W + H; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + H, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  // wainscot + floorboards at the foot of the wall
  ctx.fillStyle = '#3a2c20'; ctx.fillRect(0, 648, W, 72);
  ctx.fillStyle = '#54402c'; ctx.fillRect(0, 648, W, 6);
  for (let x = 0; x < W; x += 92) {
    ctx.strokeStyle = 'rgba(20,12,6,.5)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, 654); ctx.lineTo(x - 14, 720); ctx.stroke();
  }
  // twin lamps, breathing a little
  for (const x of [26, W - 26]) {
    const flick = 0.9 + Math.sin(t * 7 + x) * 0.05 + Math.sin(t * 13.7 + x * 2) * 0.035;
    const g = ctx.createRadialGradient(x, 300, 0, x, 300, 330 * flick);
    g.addColorStop(0, 'rgba(255,196,110,.30)');
    g.addColorStop(0.5, 'rgba(255,180,90,.10)');
    g.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2c2118'; ctx.fillRect(x - 3, 268, 6, 66);
    ctx.beginPath(); ctx.arc(x, 262, 13, 0, 7); ctx.fillStyle = '#ffdf9e'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, 262, 7, 0, 7); ctx.fillStyle = '#fff6d8'; ctx.fill();
  }
  // dust motes drifting in the lamplight
  for (let i = 0; i < 42; i++) {
    const seed = i * 137.5;
    const x = (seed * 7.3 + Math.sin(t * 0.24 + seed) * 26 + W) % W;
    const y = (seed * 3.1 + t * (4 + (i % 5)) + Math.cos(t * 0.4 + seed) * 12) % H;
    ctx.globalAlpha = 0.10 + (i % 4) * 0.05;
    ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3) * 0.7, 0, 7);
    ctx.fillStyle = '#ffe2ae'; ctx.fill();
  }
  ctx.globalAlpha = 1;
  const v = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 860);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(6,4,2,.5)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

function drawFrame(x, y, w, h, plaque) {
  // shadow, gilt moulding, inner lip
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  rr(x - 12, y - 8, w + 28, h + 30, 8); ctx.fill();
  const gilt = ctx.createLinearGradient(x, y - 14, x + w, y + h + 14);
  gilt.addColorStop(0, '#a87c34');
  gilt.addColorStop(0.3, '#e3bc6a');
  gilt.addColorStop(0.55, '#9a6f2c');
  gilt.addColorStop(0.8, '#dcb25e');
  gilt.addColorStop(1, '#8a6226');
  rr(x - 14, y - 14, w + 28, h + 28, 7); ctx.fillStyle = gilt; ctx.fill();
  rr(x - 6, y - 6, w + 12, h + 12, 4); ctx.fillStyle = '#4a3517'; ctx.fill();
  // corner rosettes
  for (const [cx, cy] of [[x - 14, y - 14], [x + w + 14, y - 14], [x - 14, y + h + 14], [x + w + 14, y + h + 14]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, 7); ctx.fillStyle = '#c9963c'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 5.4, 0, 7); ctx.fillStyle = '#8a6226'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, 7); ctx.fillStyle = '#f0d08a'; ctx.fill();
  }
  if (plaque) {
    const pw = 196;
    rr(x + w / 2 - pw / 2, y + h + 2, pw, 24, 5);
    const pg = ctx.createLinearGradient(0, y + h, 0, y + h + 26);
    pg.addColorStop(0, '#e8cf96'); pg.addColorStop(1, '#b08c4a');
    ctx.fillStyle = pg; ctx.fill();
    ctx.strokeStyle = '#7c5c26'; ctx.lineWidth = 1.4; ctx.stroke();
    text(plaque, x + w / 2, y + h + 15, { size: 13, col: '#3a2a10', weight: 700, spacing: 2.4, font: 'Verdana, Geneva, sans-serif' });
  }
}

function paintPanel(scene, altered, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath(); ctx.rect(0, 0, PANEL_W, PANEL_H); ctx.clip();
  scene.paint(ctx, altered);
  ctx.restore();
}

// ------------------------------------------------------------ menu
function drawMenu(t) {
  drawRoom(t);
  text('TWINLIGHT  ATELIER', W / 2, 52, { size: 47, col: '#f7e3b0', weight: 700, spacing: 5 });
  text('The Forger’s Alterations', W / 2, 92, { size: 23, col: '#e8c890', weight: 400 });
  text('Ring every alteration the forger made to the copy — before the gallery opens at dawn.',
    W / 2, 120, { size: 16.5, col: '#cfc0a4', weight: 400 });

  const scene = SCENES[selected];
  const pw = 356, ph = 318, scale = pw / PANEL_W;
  const lx = W / 2 - pw - 34, rx = W / 2 + 34, py = 148;
  drawFrame(lx, py, pw, ph, 'ORIGINAL');
  paintPanel(scene, false, lx, py, scale);
  drawFrame(rx, py, pw, ph, 'ALTERED COPY');
  paintPanel(scene, true, rx, py, scale);
  // a sample golden ring on both, so the idea reads at a glance
  const d0 = scene.diffs[0];
  for (const px of [lx, rx]) {
    ctx.beginPath();
    ctx.arc(px + d0.x * scale, py + d0.y * scale, 30 + Math.sin(t * 2.6) * 3, 0, 7);
    ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + d0.x * scale, py + d0.y * scale, 36 + Math.sin(t * 2.6) * 3, 0, 7);
    ctx.strokeStyle = 'rgba(255,217,94,.4)'; ctx.lineWidth = 2; ctx.stroke();
  }
  text(scene.title, W / 2, py + ph + 44, { size: 21, col: '#f7e3b0', weight: 700 });
  text(`${scene.place} · ${scene.diffs.length} alterations · ${scene.blurb}`,
    W / 2, py + ph + 68, { size: 14.5, col: '#bfb096', weight: 400 });

  // scene cards
  const cw = 192, ch = 100, gap = 12, x0 = (W - (cw * 6 + gap * 5)) / 2, y0 = 552;
  SCENES.forEach((s, i) => {
    const x = x0 + i * (cw + gap);
    const locked = i >= campaign.unlocked;
    const hot = mouse.x >= x && mouse.x <= x + cw && mouse.y >= y0 && mouse.y <= y0 + ch;
    rr(x, y0, cw, ch, 10);
    ctx.fillStyle = locked ? 'rgba(24,26,24,.88)' : hot || i === selected ? 'rgba(66,54,36,.95)' : 'rgba(40,36,30,.92)';
    ctx.fill();
    ctx.strokeStyle = i === selected ? '#f7c948' : 'rgba(220,190,140,.4)';
    ctx.lineWidth = i === selected ? 2.6 : 1.4; ctx.stroke();
    ctx.save();
    rr(x + 6, y0 + 6, cw - 12, 52, 7); ctx.clip();
    ctx.globalAlpha = locked ? 0.32 : 1;
    ctx.translate(x + 6, y0 + 6);
    const thumbScale = (cw - 12) / PANEL_W;
    ctx.scale(thumbScale, thumbScale);
    ctx.translate(0, -168);
    s.paint(ctx, false);
    ctx.restore();
    ctx.globalAlpha = 1;
    text(`${i + 1}. ${s.title}`, x + cw / 2, y0 + 70, { size: 14.5, col: locked ? '#8a7f6e' : '#f3e6cf', weight: 700 });
    if (locked) {
      text('🔒 locked — finish the last', x + cw / 2, y0 + 90, { size: 12.5, col: '#8a7f6e', weight: 400, font: 'Verdana, Geneva, sans-serif' });
    } else {
      for (let k = 0; k < 3; k++) star(x + 34 + k * 28, y0 + 90, 10, campaign.stars[i] > k);
      text(`${s.diffs.length} to find`, x + cw - 14, y0 + 90, { size: 12.5, col: '#bfb096', align: 'right', weight: 400, font: 'Verdana, Geneva, sans-serif' });
    }
    buttons.push({ x, y: y0, w: cw, h: ch, disabled: locked, action: () => { selected = i; startScene(i); } });
  });
  text('Click a painting to begin · keys 1–6 choose · in the gallery: click either panel, H hint, P pause, R restart, M mute, hold Shift for the loupe',
    W / 2, 682, { size: 14, col: '#a99a7e', weight: 400, font: 'Verdana, Geneva, sans-serif' });
  if (campaign.total > 0)
    text(`Night’s score: ${campaign.total.toLocaleString()} · ${rankTitle(campaign.total)}`,
      36, 26, { size: 14, col: '#e8c890', align: 'left', weight: 400, font: 'Verdana, Geneva, sans-serif' });
}

// ------------------------------------------------------------ playing
function drawPlay(t, now) {
  drawRoom(t);
  const g = game;
  const scene = g.scene;
  // header plaque
  rr(196, 8, 888, 100, 14);
  const hg = ctx.createLinearGradient(0, 8, 0, 108);
  hg.addColorStop(0, 'rgba(46,40,30,.96)'); hg.addColorStop(1, 'rgba(32,28,22,.96)');
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = 'rgba(232,200,150,.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(`PAINTING ${g.sceneIndex + 1} OF ${SCENES.length} · ${scene.place.toUpperCase()}`,
    W / 2, 28, { size: 12.5, col: '#c9b088', weight: 700, spacing: 2, font: 'Verdana, Geneva, sans-serif' });
  text(scene.title, W / 2, 54, { size: 27, col: '#f7e3b0', weight: 700 });
  const found = foundCount(g), left = remaining(g);
  text(left === 0 ? `All ${found} alterations ringed — the copy is honest again`
    : `${found} of ${g.found.length} alterations found — ${left} remain`,
  W / 2, 84, { size: 18, col: left <= 2 ? '#ffd95e' : '#f3e6cf', weight: 700, font: 'Verdana, Geneva, sans-serif' });
  // pips
  const pipW = 26, px0 = W / 2 - (g.found.length * pipW) / 2 + pipW / 2;
  g.found.forEach((f, i) => {
    ctx.beginPath(); ctx.arc(px0 + i * pipW, 100, 6.4, 0, 7);
    ctx.fillStyle = f ? '#ffd95e' : 'rgba(220,200,170,.18)'; ctx.fill();
    ctx.strokeStyle = f ? '#c98f2a' : 'rgba(220,200,170,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  // clock + score, flanking the plaque
  const urgent = g.timeLeft <= 30 && g.status === 'playing';
  text('UNTIL DAWN', 96, 30, { size: 11.5, col: '#c9b088', weight: 700, spacing: 2, font: 'Verdana, Geneva, sans-serif' });
  text(formatTime(g.timeLeft), 96, 62, {
    size: 38, col: urgent && Math.sin(t * 8) > 0 ? '#ff8a6a' : '#f7e3b0', weight: 700,
    font: 'Verdana, Geneva, sans-serif',
  });
  text(g.mistakes ? `${g.mistakes} false ring${g.mistakes > 1 ? 's' : ''}` : 'no false rings yet',
    96, 92, { size: 13, col: '#bfb096', weight: 400, font: 'Verdana, Geneva, sans-serif' });
  text('SCORE', W - 96, 30, { size: 11.5, col: '#c9b088', weight: 700, spacing: 2, font: 'Verdana, Geneva, sans-serif' });
  text(g.score.toLocaleString(), W - 96, 62, { size: 34, col: '#f7e3b0', weight: 700, font: 'Verdana, Geneva, sans-serif' });
  text(`hints left: ${'✦'.repeat(g.hintsLeft)}${'·'.repeat(3 - g.hintsLeft)}`,
    W - 96, 92, { size: 14, col: '#e8c890', weight: 400, font: 'Verdana, Geneva, sans-serif' });

  // the twin paintings
  drawFrame(PANEL_X[0], PANEL_Y, PANEL_W, PANEL_H, 'ORIGINAL');
  paintPanel(scene, false, PANEL_X[0], PANEL_Y);
  drawFrame(PANEL_X[1], PANEL_Y, PANEL_W, PANEL_H, 'ALTERED COPY');
  paintPanel(scene, true, PANEL_X[1], PANEL_Y);
  // centre divider ornament
  text('✦', W / 2, PANEL_Y + PANEL_H / 2 - 18, { size: 22, col: 'rgba(247,201,72,.8)' });
  text('vs', W / 2, PANEL_Y + PANEL_H / 2 + 12, { size: 17, col: '#c9b088', weight: 400 });
  text('✦', W / 2, PANEL_Y + PANEL_H / 2 + 42, { size: 22, col: 'rgba(247,201,72,.8)' });

  // golden rings on both panels for every find
  scene.diffs.forEach((d, i) => {
    if (!g.found[i]) return;
    const r = Math.max(24, d.r * 0.78) + Math.sin(t * 3 + i) * 1.6;
    for (const px of PANEL_X) {
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, r, 0, 7);
      ctx.strokeStyle = 'rgba(60,36,4,.55)'; ctx.lineWidth = 7; ctx.stroke();
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, r, 0, 7);
      ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, r + 6, 0, 7);
      ctx.strokeStyle = 'rgba(255,217,94,.35)'; ctx.lineWidth = 2; ctx.stroke();
      // a little tick at the top of the ring
      ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + d.x - 6, PANEL_Y + d.y - r - 2);
      ctx.lineTo(px + d.x - 1, PANEL_Y + d.y - r + 4);
      ctx.lineTo(px + d.x + 8, PANEL_Y + d.y - r - 7);
      ctx.stroke();
    }
  });
  // hint pulse
  if (hintPulse && now < hintPulse.until) {
    const d = scene.diffs[hintPulse.index];
    const phase = ((now / 620) % 1);
    for (const px of PANEL_X) {
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, 18 + phase * 52, 0, 7);
      ctx.strokeStyle = `rgba(150,230,255,${0.85 * (1 - phase)})`; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.arc(px + d.x, PANEL_Y + d.y, 10, 0, 7);
      ctx.strokeStyle = 'rgba(200,245,255,.9)'; ctx.lineWidth = 2.6; ctx.stroke();
    }
  }
  // wrong-click ripples
  ripples = ripples.filter((r) => now < r.until);
  for (const r of ripples) {
    const age = 1 - (r.until - now) / 750;
    const x = PANEL_X[r.panel] + r.x, y = PANEL_Y + r.y;
    ctx.globalAlpha = 1 - age;
    ctx.beginPath(); ctx.arc(x, y, 12 + age * 30, 0, 7);
    ctx.strokeStyle = '#ff6a5c'; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = '#ff5040'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 9); ctx.lineTo(x + 9, y + 9);
    ctx.moveTo(x + 9, y - 9); ctx.lineTo(x - 9, y + 9);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // sparkles
  sparks = sparks.filter((s) => now < s.until);
  for (const s of sparks) {
    const life = (s.until - now) / 900;
    ctx.globalAlpha = Math.max(0, life);
    star(s.x, s.y, 4 + (1 - life) * 5, true, s.col);
  }
  ctx.globalAlpha = 1;
  // keyboard crosshair (+ faint mirror on the other panel)
  if (cross.shown && g.status === 'playing') {
    PANEL_X.forEach((px, i) => {
      const x = px + cross.x, y = PANEL_Y + cross.y;
      ctx.globalAlpha = i === cross.panel ? 1 : 0.38;
      ctx.strokeStyle = '#9ae8ff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 26, y); ctx.lineTo(x - 8, y);
      ctx.moveTo(x + 8, y); ctx.lineTo(x + 26, y);
      ctx.moveTo(x, y - 26); ctx.lineTo(x, y - 8);
      ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 26);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fillStyle = '#9ae8ff'; ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  // mouse hover ring
  const hoverPanel = panelAt(mouse.x, mouse.y);
  if (hoverPanel >= 0 && g.status === 'playing' && !cross.shown) {
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 15, 0, 7);
    ctx.strokeStyle = 'rgba(255,240,200,.75)'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 2, 0, 7);
    ctx.fillStyle = 'rgba(255,240,200,.9)'; ctx.fill();
  }

  // bottom bar: buttons + guidance
  const by = 656, bh = 42;
  button(36, by, 168, bh, `✦ Hint (${g.hintsLeft})`, doHint, { disabled: g.hintsLeft <= 0 || g.status !== 'playing', size: 15.5 });
  button(214, by, 128, bh, g.status === 'paused' ? '▶ Resume' : '❚❚ Pause', doPause, { size: 15.5 });
  button(352, by, 128, bh, '↺ Restart', () => startScene(g.sceneIndex), { size: 15.5 });
  button(490, by, 128, bh, '▦ Gallery', goMenu, { size: 15.5 });
  button(628, by, 150, bh, loupeOn ? '⌕ Loupe on' : '⌕ Loupe', () => { loupeOn = !loupeOn; sfx.click(); }, { size: 15.5 });
  button(788, by, 128, bh, isMuted() ? '♪ Muted' : '♪ Sound', toggleMute, { size: 15.5 });
  text('Wrong ring: −75 pts, −5 seconds',
    1244, by + 21, { size: 14.5, col: '#cdbb98', align: 'right', weight: 400, font: 'Verdana, Geneva, sans-serif' });

  if (toast && now < toast.until) {
    ctx.globalAlpha = Math.min(1, (toast.until - now) / 350);
    const w = Math.min(760, 34 + toast.text.length * 9.4);
    rr(W / 2 - w / 2, 624, w, 34, 17);
    ctx.fillStyle = 'rgba(30,24,14,.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,94,.65)'; ctx.lineWidth = 1.6; ctx.stroke();
    text(toast.text, W / 2, 642, { size: 16, col: '#ffe9a8', weight: 700, font: 'Verdana, Geneva, sans-serif' });
    ctx.globalAlpha = 1;
  }

  if (g.status === 'paused') overlayCard('The lamp is trimmed', 'Paused — the forger waits, politely.', [
    ['Resume', doPause, true], ['Restart painting', () => startScene(g.sceneIndex)], ['Back to gallery', goMenu],
  ]);
  else if (g.status === 'timeup') drawTimeup();
  else if (g.status === 'complete') drawComplete(t);

  drawLoupe();
}

function dimRoom() {
  ctx.fillStyle = 'rgba(10,8,6,.62)';
  ctx.fillRect(0, 0, W, H);
}
function card(x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,.5)'; rr(x + 6, y + 10, w, h, 18); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#43382a'); g.addColorStop(1, '#2e261c');
  rr(x, y, w, h, 18); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 2.4; ctx.stroke();
  rr(x + 9, y + 9, w - 18, h - 18, 13);
  ctx.strokeStyle = 'rgba(232,200,150,.35)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function overlayCard(title, sub, actions) {
  dimRoom();
  const w = 520, h = 330, x = W / 2 - w / 2, y = H / 2 - h / 2;
  card(x, y, w, h);
  text(title, W / 2, y + 66, { size: 34, col: '#f7e3b0', weight: 700 });
  text(sub, W / 2, y + 106, { size: 16.5, col: '#cfc0a4', weight: 400 });
  actions.forEach(([label, action, primary], i) => {
    button(W / 2 - 150, y + 142 + i * 58, 300, 46, label, action, { primary: Boolean(primary), size: 17 });
  });
}
function drawTimeup() {
  const g = game;
  dimRoom();
  const w = 560, h = 386, x = W / 2 - w / 2, y = H / 2 - h / 2;
  card(x, y, w, h);
  text('☀ Dawn breaks', W / 2, y + 58, { size: 36, col: '#f7e3b0', weight: 700 });
  text(`The gallery opens with ${remaining(g)} alteration${remaining(g) > 1 ? 's' : ''} still hiding in “${g.scene.title}”.`,
    W / 2, y + 102, { size: 16.5, col: '#cfc0a4', weight: 400 });
  text(`You ringed ${foundCount(g)} of ${g.found.length} · score ${g.score.toLocaleString()} · ${g.mistakes} false rings`,
    W / 2, y + 132, { size: 16, col: '#e8c890', weight: 400, font: 'Verdana, Geneva, sans-serif' });
  text('The forger slips out with the milkman. Tomorrow night, then.',
    W / 2, y + 164, { size: 15.5, col: '#bfb096', weight: 400 });
  button(W / 2 - 160, y + 196, 320, 50, '↺ Try this painting again', () => startScene(g.sceneIndex), { primary: true, size: 17 });
  button(W / 2 - 160, y + 258, 320, 46, '▦ Back to gallery', goMenu, { size: 16 });
}
function drawComplete(t) {
  const g = game;
  dimRoom();
  const w = 600, h = 452, x = W / 2 - w / 2, y = H / 2 - h / 2;
  card(x, y, w, h);
  text('✦ Painting restored ✦', W / 2, y + 52, { size: 34, col: '#f7e3b0', weight: 700 });
  text(`“${g.scene.title}” is honest again — every alteration ringed.`,
    W / 2, y + 88, { size: 16.5, col: '#cfc0a4', weight: 400 });
  const stars = starsFor(g);
  for (let i = 0; i < 3; i++) {
    const bob = frozen ? 0 : Math.sin(t * 3 + i * 1.1) * 3;
    star(W / 2 - 74 + i * 74, y + 140 + bob, i === 1 ? 36 : 29, stars > i);
  }
  const rows = [
    ['Alterations ringed', `${foundCount(g)} of ${g.found.length}`],
    ['Time to spare', formatTime(g.timeLeft)],
    ['Dawn bonus', `+${g.bonus.toLocaleString()}`],
    ['False rings', String(g.mistakes)],
    ['Hints used', String(g.hintsUsed)],
    ['Painting score', g.score.toLocaleString()],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 196 + i * 27;
    text(k, x + 92, ry, { size: 16, col: '#bfb096', align: 'left', weight: 400, font: 'Verdana, Geneva, sans-serif' });
    text(v, x + w - 92, ry, { size: 16, col: '#f3e6cf', align: 'right', weight: 700, font: 'Verdana, Geneva, sans-serif' });
    if (i < rows.length - 1) {
      ctx.strokeStyle = 'rgba(220,190,140,.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 92, ry + 13); ctx.lineTo(x + w - 92, ry + 13); ctx.stroke();
    }
  });
  const last = g.sceneIndex >= SCENES.length - 1;
  button(x + 52, y + h - 72, 238, 50, last ? '☀ Dawn verdict' : 'Next painting →',
    () => (last ? showCampaign() : startScene(g.sceneIndex + 1)), { primary: true, size: 17 });
  button(x + 310, y + h - 72, 110, 50, '↺ Replay', () => startScene(g.sceneIndex), { size: 16 });
  button(x + 432, y + h - 72, 116, 50, '▦ Gallery', goMenu, { size: 16 });
}
function drawCampaign(t) {
  drawRoom(t);
  text('☀ THE GALLERY OPENS', W / 2, 84, { size: 42, col: '#f7e3b0', weight: 700, spacing: 3 });
  text('Every copy honest, every forger foiled. The twin light did its work.',
    W / 2, 126, { size: 18, col: '#cfc0a4', weight: 400 });
  const w = 640, h = 372, x = W / 2 - w / 2, y = 162;
  card(x, y, w, h);
  SCENES.forEach((s, i) => {
    const ry = y + 46 + i * 40;
    text(`${i + 1}. ${s.title}`, x + 70, ry, { size: 17, col: '#f3e6cf', align: 'left', weight: 600 });
    for (let k = 0; k < 3; k++) star(x + 392 + k * 34, ry, 12, campaign.stars[i] > k);
    text(campaign.best[i] ? campaign.best[i].toLocaleString() : '—',
      x + w - 70, ry, { size: 16, col: '#e8c890', align: 'right', weight: 700, font: 'Verdana, Geneva, sans-serif' });
  });
  ctx.strokeStyle = 'rgba(220,190,140,.3)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x + 70, y + 286); ctx.lineTo(x + w - 70, y + 286); ctx.stroke();
  text('Night’s total', x + 70, y + 318, { size: 18, col: '#bfb096', align: 'left', weight: 400, font: 'Verdana, Geneva, sans-serif' });
  text(campaign.total.toLocaleString(), x + w - 70, y + 318,
    { size: 24, col: '#ffd95e', align: 'right', weight: 700, font: 'Verdana, Geneva, sans-serif' });
  text(`Rank: ${rankTitle(campaign.total)}`, W / 2, y + h + 40, { size: 24, col: '#f7e3b0', weight: 700 });
  button(W / 2 - 252, y + h + 72, 240, 50, '↺ Another night', () => startScene(0), { primary: true, size: 17 });
  button(W / 2 + 12, y + h + 72, 240, 50, '▦ Gallery', goMenu, { size: 17 });
}
function drawLoupe() {
  if (!game || game.status !== 'playing') return;
  if (!(loupeOn || mouse.shift)) return;
  if (panelAt(mouse.x, mouse.y) < 0) return;
  const sctx = snapshot.getContext('2d');
  sctx.clearRect(0, 0, W, H);
  sctx.drawImage(canvas, 0, 0);
  const R = 112, zoom = 2.1, src = (R * 2) / zoom;
  ctx.save();
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, R, 0, 7); ctx.clip();
  ctx.drawImage(snapshot, mouse.x - src / 2, mouse.y - src / 2, src, src,
    mouse.x - R, mouse.y - R, R * 2, R * 2);
  ctx.restore();
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, R, 0, 7);
  ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, R + 5, 0, 7);
  ctx.strokeStyle = 'rgba(60,40,14,.8)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 3, 0, 7);
  ctx.fillStyle = 'rgba(255,217,94,.95)'; ctx.fill();
  text('loupe ×2', mouse.x, mouse.y + R + 22, { size: 13, col: '#e8c890', weight: 700, font: 'Verdana, Geneva, sans-serif' });
}

// ------------------------------------------------------------ actions
function panelAt(x, y) {
  if (y < PANEL_Y || y > PANEL_Y + PANEL_H) return -1;
  if (x >= PANEL_X[0] && x <= PANEL_X[0] + PANEL_W) return 0;
  if (x >= PANEL_X[1] && x <= PANEL_X[1] + PANEL_W) return 1;
  return -1;
}
function startScene(i) {
  ensureAudio();
  game = createGame(i, (Math.random() * 1e9) | 0);
  selected = i;
  screen = 'play';
  ripples = []; sparks = []; hintPulse = null; toast = null;
  streak = 0; recorded = false;
  cross = { panel: 0, x: 280, y: 250, shown: false };
  sfx.click();
}
function goMenu() { screen = 'menu'; game = null; sfx.click(); }
function showCampaign() { screen = 'campaign'; sfx.complete(); }
function doPause() {
  if (!game) return;
  togglePause(game);
  sfx.click();
}
function toggleMute() {
  ensureAudio();
  setMuted(!isMuted());
  if (!isMuted()) sfx.click();
}
function doHint() {
  if (!game || game.status !== 'playing') return;
  const hint = useHint(game);
  if (!hint) { showToast('No hints left — trust the twin light.'); return; }
  hintPulse = { index: hint.index, until: performance.now() + 2800 };
  showToast(`The lamp leans toward ${hint.diff.kind === 'missing' ? 'an absence' : 'something altered'}… (−100)`);
  sfx.hint();
}
function showToast(textStr) { toast = { text: textStr, until: performance.now() + 2600 }; }

function markAt(panel, x, y) {
  if (!game || game.status !== 'playing') return;
  const verdict = clickAt(game, x, y);
  const now = performance.now();
  if (verdict.result === 'hit') {
    streak += 1;
    sfx.found(streak);
    showToast(`Ringed: ${verdict.diff.label}  (+${verdict.gained})`);
    for (const px of PANEL_X) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
        sparks.push({
          x: px + verdict.diff.x, y: PANEL_Y + verdict.diff.y,
          vx: Math.cos(a) * (0.4 + Math.random() * 1.1),
          vy: Math.sin(a) * (0.4 + Math.random() * 1.1) - 0.35,
          until: now + 700 + Math.random() * 350,
          col: i % 3 ? '#ffd95e' : '#fff3c4',
        });
      }
    }
    if (game.status === 'complete' && !recorded) {
      recorded = true;
      const before = campaign.unlocked;
      recordResult(campaign, game);
      saveCampaign();
      sfx.complete();
      if (campaign.unlocked > before && !campaignDone(campaign)) setTimeout(() => sfx.unlock(), 650);
    }
  } else if (verdict.result === 'miss') {
    streak = 0;
    ripples.push({ panel, x, y, until: now + 750 });
    sfx.wrong();
    showToast(game.status === 'timeup' ? 'Dawn!' : 'Nothing altered there — −75 pts, −5 seconds');
    if (game.status === 'timeup') sfx.timeup();
  } else if (verdict.result === 'already') {
    showToast('Already ringed — that one is honest now.');
    sfx.click();
  }
}

// ------------------------------------------------------------ input
function toStage(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}
canvas.addEventListener('pointermove', (e) => {
  const p = toStage(e);
  mouse.x = p.x; mouse.y = p.y; mouse.shift = e.shiftKey;
  if (panelAt(p.x, p.y) >= 0) cross.shown = false;
});
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  if (!frozen && !padOn() && !isMuted()) setPad(true);
  const p = toStage(e);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.shift = e.shiftKey;
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      b.action();
      return;
    }
  }
  if (screen === 'play') {
    const panel = panelAt(p.x, p.y);
    if (panel >= 0) markAt(panel, p.x - PANEL_X[panel], p.y - PANEL_Y);
  }
});
window.addEventListener('pointerup', () => { mouse.down = false; });
window.addEventListener('keydown', (e) => {
  ensureAudio();
  const key = e.key.toLowerCase();
  mouse.shift = e.shiftKey;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
  if (key === 'm') { toggleMute(); return; }
  if (screen === 'menu') {
    if (/^[1-6]$/.test(key)) {
      const i = Number(key) - 1;
      if (i < campaign.unlocked) { selected = i; startScene(i); }
    } else if (key === 'enter' || key === ' ') startScene(selected);
    else if (key === 'arrowright' || key === 'd') selected = Math.min(campaign.unlocked - 1, selected + 1);
    else if (key === 'arrowleft' || key === 'a') selected = Math.max(0, selected - 1);
    return;
  }
  if (screen === 'campaign') {
    if (key === 'escape' || key === 'enter') goMenu();
    return;
  }
  if (!game) return;
  const step = e.shiftKey ? 30 : 15;
  const move = (dx, dy) => {
    cross.shown = true;
    cross.x = Math.max(4, Math.min(PANEL_W - 4, cross.x + dx));
    cross.y = Math.max(4, Math.min(PANEL_H - 4, cross.y + dy));
  };
  switch (key) {
    case 'arrowleft': case 'a': move(-step, 0); break;
    case 'arrowright': case 'd': move(step, 0); break;
    case 'arrowup': case 'w': move(0, -step); break;
    case 'arrowdown': case 's': move(0, step); break;
    case 'tab': e.preventDefault(); cross.panel = 1 - cross.panel; cross.shown = true; break;
    case ' ': case 'enter':
      if (game.status === 'complete') {
        if (game.sceneIndex >= SCENES.length - 1) showCampaign();
        else startScene(game.sceneIndex + 1);
      } else if (game.status === 'timeup') startScene(game.sceneIndex);
      else { cross.shown = true; markAt(cross.panel, cross.x, cross.y); }
      break;
    case 'h': doHint(); break;
    case 'p': doPause(); break;
    case 'r': startScene(game.sceneIndex); break;
    case 'l': loupeOn = !loupeOn; break;
    case 'escape':
      if (game.status === 'playing') doPause();
      else goMenu();
      break;
    default: break;
  }
});
window.addEventListener('keyup', (e) => { mouse.shift = e.shiftKey; });

// ------------------------------------------------------------ shot modes
// Deterministic scenes for the four screenshots: settled animation, no audio.
function setupShot() {
  campaign = { ...createCampaign(), unlocked: 4, stars: [3, 2, 3, 0, 0, 0], best: [1980, 1640, 2110, 0, 0, 0], total: 5730 };
  if (shot === 'cover') { screen = 'menu'; selected = 0; return; }
  if (shot === 'play') {
    game = createGame(0, 42);
    game.found = game.found.map((_, i) => i < 3);
    game.score = 845; game.mistakes = 1; game.hintsLeft = 2; game.hintsUsed = 1;
    game.timeLeft = 187;
    screen = 'play';
    toast = { text: 'Ringed: an extra gull joins the sky  (+246)', until: Infinity };
    return;
  }
  if (shot === 'scene') {
    game = createGame(2, 42);
    game.found = game.found.map((_, i) => i === 0 || i === 3);
    game.score = 620; game.mistakes = 0; game.hintsLeft = 3;
    game.timeLeft = 167;
    screen = 'play';
    toast = { text: 'Ringed: the crescent sign is painted out  (+241)', until: Infinity };
    return;
  }
  if (shot === 'complete') {
    game = createGame(0, 42);
    game.found = game.found.map(() => true);
    game.mistakes = 1; game.hintsUsed = 1; game.hintsLeft = 2;
    game.timeLeft = 156; game.bonus = 312; game.score = 1984;
    game.status = 'complete';
    screen = 'play';
  }
}
if (shot) setupShot();

// ------------------------------------------------------------ main loop
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const t = frozen ? 1.35 : (now - startedAt) / 1000;
  if (!frozen && screen === 'play' && game && game.status === 'playing') {
    if (tick(game, dt)) sfx.timeup();
    for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.012; }
  }
  buttons = [];
  hoverButton = null;
  if (screen === 'menu') drawMenu(t);
  else if (screen === 'campaign') drawCampaign(t);
  else if (game) drawPlay(t, frozen ? 1e12 : now);
  canvas.style.cursor = hoverButton ? 'pointer' : screen === 'play' ? 'crosshair' : 'default';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
