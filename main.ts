// Twinlight Atelier — hand-in program (Node 22, standard library only).
//
// The game is the static site in game/ beside this file: game/index.html plus
// its ES modules, drawn entirely on canvas, with no library and no network
// request. This program copies game/ and screenshots/ into the output
// directory and writes dossier.json there with the vendored make.fun
// library, so the judge reads exactly what a local run produces.
//
//   node serve.ts                                  play it locally
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   rehearse the hand-in

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer applies. Only text_max_bytes shapes the dossier bytes;
// the rest make this program refuse, locally and loudly, anything the scorer
// would refuse later: more than four screenshots or one over 256 KiB, a
// game/ tree over 993 entries or 48 MiB, or a path over 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function hintFor(err: DossierError): string {
  switch (err.limit) {
    case 'screenshots.max':
      return 'Keep at most four images in screenshots/ (the first by name is the cover); move extras such as shots.json beside the folder, not inside it.';
    case 'screenshots.max_bytes':
      return 'Re-export the oversized screenshot as a JPEG at quality ~82, 1280x720, so each stays under 262144 bytes.';
    case 'game_max_files':
      return 'game/ holds too many files and directories; prune build leftovers and vendored clutter.';
    case 'game_max_bytes':
      return 'game/ is too large in total; shrink or drop the biggest assets.';
    case 'game_path_max_bytes':
      return 'A path under game/ is too long; shorten directory and file names.';
    case 'text_max_bytes':
      return 'The dossier text cap is too small for the game block; this is a caps problem, not a game problem.';
    default:
      return 'Check that game/index.html exists and screenshots/ holds PNG or JPEG renders.';
  }
}

try {
  if (!existsSync(join(here, 'game', 'index.html'))) {
    throw new DossierError('game/index.html is missing beside main.ts');
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Twinlight Atelier: game/, screenshots/ and dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error(`  hint: ${hintFor(err)}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
