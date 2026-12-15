// Twinlight Atelier — pure game logic. No DOM, no canvas: the smoke tests
// import this file directly and drive a whole night at the atelier headlessly.
import { SCENES } from './scenes.js';

export const PANEL_W = 560;
export const PANEL_H = 500;
export const SCENE_TIME = 240; // four generous minutes per painting
export const HINTS_PER_SCENE = 3;
export const HIT_POINTS = 200;
export const MISS_POINTS = 75;
export const MISS_SECONDS = 5;
export const HINT_POINTS = 100;

/** Deterministic PRNG (mulberry32) so layouts and hints repeat exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A fresh attempt at one painting. `seed` only steers which diff a hint names. */
export function createGame(sceneIndex, seed = 1234) {
  const scene = SCENES[sceneIndex];
  if (!scene) throw new Error(`no scene ${sceneIndex}`);
  return {
    sceneIndex,
    scene,
    found: scene.diffs.map(() => false),
    score: 0,
    mistakes: 0,
    hintsLeft: HINTS_PER_SCENE,
    hintsUsed: 0,
    timeLeft: SCENE_TIME,
    elapsed: 0,
    status: 'playing', // playing | paused | complete | timeup
    bonus: 0,
    lastHint: -1,
    rng: mulberry32(seed + sceneIndex * 7919),
  };
}

export const foundCount = (g) => g.found.filter(Boolean).length;
export const remaining = (g) => g.found.length - foundCount(g);
export const isComplete = (g) => remaining(g) === 0;

/** Index of the unfound alteration nearest (x, y) in panel space, or -1. */
export function diffAt(g, x, y) {
  let best = -1;
  let bestDist = Infinity;
  g.scene.diffs.forEach((d, i) => {
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r && dist < bestDist) { best = i; bestDist = dist; }
  });
  return best;
}

/**
 * Mark a point (panel-space coordinates, either painting). Returns a verdict
 * object the UI turns into rings, ripples and chimes.
 */
export function clickAt(g, x, y) {
  if (g.status !== 'playing') return { result: 'ignored' };
  if (x < 0 || y < 0 || x > PANEL_W || y > PANEL_H) return { result: 'outside' };
  const i = diffAt(g, x, y);
  if (i >= 0 && g.found[i]) return { result: 'already', index: i, diff: g.scene.diffs[i] };
  if (i >= 0) {
    g.found[i] = true;
    // A small speed bonus rewards a restorer who works while the lamp is warm.
    const gained = HIT_POINTS + Math.min(60, Math.floor(g.timeLeft / 4));
    g.score += gained;
    if (isComplete(g)) finishScene(g);
    return { result: 'hit', index: i, diff: g.scene.diffs[i], gained };
  }
  g.mistakes += 1;
  g.score = Math.max(0, g.score - MISS_POINTS);
  g.timeLeft = Math.max(0, g.timeLeft - MISS_SECONDS);
  if (g.timeLeft <= 0) g.status = 'timeup';
  return { result: 'miss', x, y };
}

function finishScene(g) {
  g.status = 'complete';
  g.bonus = Math.ceil(g.timeLeft) * 2;
  g.score += g.bonus;
}

/** Spend a hint: names one still-hidden alteration (seeded, so tests repeat). */
export function useHint(g) {
  if (g.status !== 'playing' || g.hintsLeft <= 0) return null;
  const open = g.scene.diffs.map((d, i) => i).filter((i) => !g.found[i]);
  if (open.length === 0) return null;
  const pick = open[Math.floor(g.rng() * open.length)];
  g.hintsLeft -= 1;
  g.hintsUsed += 1;
  g.score = Math.max(0, g.score - HINT_POINTS);
  g.lastHint = pick;
  return { index: pick, diff: g.scene.diffs[pick] };
}

/** Advance the gallery clock. Returns true when time runs out on this tick. */
export function tick(g, dt) {
  if (g.status !== 'playing' || dt <= 0) return false;
  g.elapsed += dt;
  g.timeLeft -= dt;
  if (g.timeLeft <= 0) {
    g.timeLeft = 0;
    g.status = 'timeup';
    return true;
  }
  return false;
}

export function togglePause(g) {
  if (g.status === 'playing') g.status = 'paused';
  else if (g.status === 'paused') g.status = 'playing';
  return g.status;
}

/** 1–3 stars: a clean, quick, hint-free restoration earns the full trio. */
export function starsFor(g) {
  if (!isComplete(g)) return 0;
  let stars = 3;
  if (g.mistakes >= 3 || g.hintsUsed >= 2 || g.timeLeft < 45) stars -= 1;
  if (g.mistakes >= 6 || g.hintsUsed >= 3 || g.timeLeft < 15) stars -= 1;
  return Math.max(1, stars);
}

// ------------------------------------------------------------- campaign

export function createCampaign() {
  return { unlocked: 1, stars: SCENES.map(() => 0), best: SCENES.map(() => 0), total: 0 };
}

/** Fold a finished scene into the campaign; unlocks the next painting. */
export function recordResult(campaign, g) {
  if (g.status !== 'complete') return campaign;
  const i = g.sceneIndex;
  campaign.stars[i] = Math.max(campaign.stars[i], starsFor(g));
  campaign.best[i] = Math.max(campaign.best[i], g.score);
  campaign.unlocked = Math.max(campaign.unlocked, Math.min(SCENES.length, i + 2));
  campaign.total = campaign.best.reduce((a, b) => a + b, 0);
  return campaign;
}

export const campaignDone = (c) => c.stars.every((s) => s > 0);

export function rankTitle(total) {
  if (total >= 9000) return 'Master of the Twin Light';
  if (total >= 7000) return 'Chief Restorer';
  if (total >= 5000) return 'Forger’s Bane';
  if (total >= 3000) return 'Steady Hand';
  if (total >= 1200) return 'Night Apprentice';
  return 'Lamp Lighter';
}
