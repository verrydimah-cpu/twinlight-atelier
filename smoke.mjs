// Headless smoke tests for Twinlight Atelier: drive the pure engine and
// scene data through a whole night without a browser.
//   node smoke.mjs
import { SCENES } from './game/src/scenes.js';
import {
  PANEL_W, PANEL_H, SCENE_TIME, createGame, createCampaign, clickAt, useHint,
  tick, togglePause, foundCount, remaining, isComplete, starsFor,
  recordResult, campaignDone, rankTitle, formatTime, mulberry32, diffAt,
} from './game/src/engine.js';

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) { passed += 1; console.log(`ok   ${name}`); }
  else { failed += 1; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
}

// ---- scene data ----------------------------------------------------------
check('six paintings hang in the gallery', SCENES.length === 6);
check('every painting has a painter and a blurb',
  SCENES.every((s) => typeof s.paint === 'function' && s.title && s.blurb));
for (const scene of SCENES) {
  check(`${scene.title}: 5-8 alterations`, scene.diffs.length >= 5 && scene.diffs.length <= 8,
    `got ${scene.diffs.length}`);
  check(`${scene.title}: every alteration in bounds with a sane radius`,
    scene.diffs.every((d) => d.x > 0 && d.x < PANEL_W && d.y > 0 && d.y < PANEL_H && d.r >= 28 && d.r <= 56));
  const kinds = new Set(scene.diffs.map((d) => d.kind));
  check(`${scene.title}: varied forgery kinds`, kinds.size >= 3, [...kinds].join(','));
  let distinct = true;
  scene.diffs.forEach((a, i) => scene.diffs.forEach((b, j) => {
    if (j > i && Math.hypot(a.x - b.x, a.y - b.y) < 52) distinct = false;
  }));
  check(`${scene.title}: alterations are distinct places`, distinct);
  check(`${scene.title}: every alteration is labelled`,
    scene.diffs.every((d) => typeof d.label === 'string' && d.label.length > 8));
}

// ---- a fresh attempt ------------------------------------------------------
const g = createGame(0, 42);
check('fresh game: playing, full clock, three hints',
  g.status === 'playing' && g.timeLeft === SCENE_TIME && g.hintsLeft === 3);
check('fresh game: nothing found, all remain',
  foundCount(g) === 0 && remaining(g) === g.scene.diffs.length && !isComplete(g));
check('clock formats as m:ss', formatTime(187) === '3:07' && formatTime(240) === '4:00' && formatTime(9) === '0:09');

// ---- clicking: hit, already, miss, outside --------------------------------
const first = g.scene.diffs[0];
const hit = clickAt(g, first.x, first.y);
check('clicking an alteration rings it', hit.result === 'hit' && hit.index === 0 && g.found[0]);
check('a find scores points', hit.gained >= 200 && g.score === hit.gained);
check('counter moves after a find', foundCount(g) === 1 && remaining(g) === g.found.length - 1);
check('clicking a ringed alteration is not a mistake',
  clickAt(g, first.x, first.y).result === 'already' && g.mistakes === 0);
check('clicks outside the panel are ignored', clickAt(g, -5, 100).result === 'outside'
  && clickAt(g, PANEL_W + 5, 100).result === 'outside');
// a point far from every alteration
let empty = null;
outer: for (let x = 12; x < PANEL_W; x += 16) {
  for (let y = 12; y < PANEL_H; y += 16) {
    if (diffAt(g, x, y) === -1) { empty = { x, y }; break outer; }
  }
}
const beforeMiss = { score: g.score, time: g.timeLeft };
const miss = clickAt(g, empty.x, empty.y);
check('clicking honest paint is a false ring', miss.result === 'miss' && g.mistakes === 1);
check('a false ring costs points and seconds',
  g.score === Math.max(0, beforeMiss.score - 75) && g.timeLeft === beforeMiss.time - 5);

// ---- hints -----------------------------------------------------------------
const hintGame = createGame(2, 7);
const hint = useHint(hintGame);
check('hint names an unfound alteration',
  hint && !hintGame.found[hint.index] && hint.diff === hintGame.scene.diffs[hint.index]);
check('hint spends one of three', hintGame.hintsLeft === 2 && hintGame.hintsUsed === 1);
clickAt(hintGame, hint.diff.x, hint.diff.y);
const hint2 = useHint(hintGame);
check('next hint never repeats a found alteration', hint2 && hint2.index !== hint.index && !hintGame.found[hint2.index]);
useHint(hintGame);
check('hints run out', useHint(hintGame) === null && hintGame.hintsLeft === 0);

// ---- clock, pause, time-up --------------------------------------------------
const clock = createGame(1, 3);
tick(clock, 10);
check('clock ticks down', clock.timeLeft === SCENE_TIME - 10 && clock.elapsed === 10);
togglePause(clock);
check('pause freezes the clock', clock.status === 'paused' && tick(clock, 30) === false && clock.timeLeft === SCENE_TIME - 10);
check('paused clicks do nothing', clickAt(clock, clock.scene.diffs[0].x, clock.scene.diffs[0].y).result === 'ignored');
togglePause(clock);
check('resume restarts play', clock.status === 'playing');
check('running out of time ends the attempt', tick(clock, SCENE_TIME) === true && clock.status === 'timeup' && clock.timeLeft === 0);

// ---- completing a painting ---------------------------------------------------
const win = createGame(3, 99);
for (const d of win.scene.diffs) clickAt(win, d.x, d.y);
check('ringing everything completes the painting', win.status === 'complete' && isComplete(win));
check('completion pays a dawn bonus', win.bonus === Math.ceil(win.timeLeft) * 2 && win.bonus > 0);
check('a clean quick restoration earns three stars', starsFor(win) === 3);
const sloppy = createGame(3, 99);
sloppy.mistakes = 7; sloppy.hintsUsed = 3;
for (const d of sloppy.scene.diffs) clickAt(sloppy, d.x, d.y);
check('a sloppy restoration still earns a star, but only one', starsFor(sloppy) === 1);

// ---- campaign progression ------------------------------------------------------
const campaign = createCampaign();
check('campaign starts with one painting unlocked', campaign.unlocked === 1 && campaign.total === 0);
for (let i = 0; i < SCENES.length; i++) {
  const attempt = createGame(i, 1000 + i);
  for (const d of attempt.scene.diffs) clickAt(attempt, d.x, d.y);
  recordResult(campaign, attempt);
  check(`finishing painting ${i + 1} unlocks the next`,
    campaign.unlocked === Math.min(SCENES.length, i + 2) && campaign.stars[i] > 0);
}
check('campaign completes after all six', campaignDone(campaign));
check('campaign total is the sum of best scores',
  campaign.total === campaign.best.reduce((a, b) => a + b, 0) && campaign.total > 0);
check('rank titles rise with score',
  rankTitle(0) !== rankTitle(9500) && rankTitle(9500).includes('Master'));

// ---- determinism ----------------------------------------------------------------
const a = mulberry32(20261215);
const b = mulberry32(20261215);
check('seeded layout stream repeats exactly',
  [a(), a(), a()].join() === [b(), b(), b()].join());
const h1 = useHint(createGame(4, 555));
const h2 = useHint(createGame(4, 555));
check('same seed, same first hint', h1.index === h2.index);
// every diff is reachable: clicking its centre always resolves to itself
let reachable = true;
SCENES.forEach((scene, i) => {
  scene.diffs.forEach((d, j) => {
    const probe = createGame(i, 1);
    const verdict = clickAt(probe, d.x, d.y);
    if (verdict.result !== 'hit' || verdict.index !== j) reachable = false;
  });
});
check('every alteration centre rings that alteration', reachable);

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
