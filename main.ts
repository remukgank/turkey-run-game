// Gobble Run — the entrypoint for make.fun's turkey-run-game-01 bounty.
//
// The game itself lives in game/: plain static files (game/index.html plus
// its ES modules) that any desktop browser can load offline, with no build
// step, no library and no network request. This program is only the hand-in:
// it copies game/ and screenshots/ from beside this file into the output
// directory and writes /output/dossier.json, the summary the judge reads,
// using the vendored make.fun library (vendor/makefun-game.ts, kept as the
// kit shipped it).
//
// The game in one line: you are a turkey sprinting 1000 m from the farmyard,
// through the harvest orchard and into the Thanksgiving kitchen, outrunning
// the farmer, jumping fences, hay bales, pumpkins and ovens, ducking thrown
// carving knives and hiding in haystacks, until Freedom Forest — or dinner.
//
// Run it like the grader does (Node 22, standard library only):
//   node main.ts
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The scorer's own caps (from the kit's reference/gate.json). Only
 * text_max_bytes shapes the bytes the dossier reports; the rest refuse an
 * entry the scorer would refuse anyway: more than 4 screenshots or one over
 * 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or
 * a path under game/ over 1000 bytes. (game/ also counts beside /output's
 * own 1000-entry cap, next to its screenshots/ and dossier.json.)
 */
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy a directory that must exist; fail loudly instead of handing in a half-entry. */
function copyRequired(source, destination) {
  if (!existsSync(source)) throw new Error(`missing required directory: ${source}`);
  cpSync(source, destination, { recursive: true });
}

function countFiles(directory) {
  let total = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(directory, entry.name)) : 1;
  }
  return total;
}

function main() {
  // The one file the whole entry hangs on: without it there is no game to judge.
  if (!existsSync(join(here, 'game', 'index.html'))) {
    throw new Error('game/index.html is missing — refusing to hand in an empty game');
  }

  mkdirSync(out, { recursive: true });
  copyRequired(join(here, 'game'), join(out, 'game'));
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  writeFileSync(join(out, 'dossier.json'), buildDossier(out, DOSSIER_LIMITS));

  const gameFiles = countFiles(join(out, 'game'));
  const shotFiles = readdirSync(join(out, 'screenshots')).length;
  console.log(
    `Gobble Run entry written to ${out}: ${gameFiles} game files, ${shotFiles} screenshots, dossier.json`,
  );
}

main();
