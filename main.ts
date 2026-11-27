// Island Hop — Seaplane Mail Run. The entry program (Node 22, standard
// library only): it copies game/ and screenshots/ from this repository into
// the output directory and writes /output/dossier.json with buildDossier
// from vendor/makefun-game.ts, exactly as the gate rebuilds it.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const gameSource = join(repoRoot, 'game');
const shotsSource = join(repoRoot, 'screenshots');

function requireDirectory(path: string, what: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`main.ts: ${what} is missing: ${path} (a game is a directory of static files)`);
  }
}

function copyTree(source: string, target: string): void {
  mkdirSync(target, { recursive: true });
  for (const name of readdirSync(source)) {
    const from = join(source, name);
    const to = join(target, name);
    if (statSync(from).isDirectory()) {
      copyTree(from, to);
    } else {
      cpSync(from, to);
    }
  }
}

function main(): void {
  requireDirectory(gameSource, 'game/');
  requireDirectory(shotsSource, 'screenshots/');

  // Fail early, with a plain error, when the screenshots are not the 3 or 4
  // real renders the gate allows — buildDossier would refuse them later,
  // but naming the problem here saves a wasted grading round.
  const shotNames = readdirSync(shotsSource)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shotNames.length < 3 || shotNames.length > 4) {
    throw new Error(
      `main.ts: screenshots/ holds ${shotNames.length} images, the gate allows 3 or 4`,
    );
  }
  for (const name of shotNames) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      throw new Error(`main.ts: screenshot name ${JSON.stringify(name)} is not a gate-legal name`);
    }
  }

  // Start from a clean output directory so a second run writes the same
  // bytes as the first (the grader runs the program twice). Empty the
  // CONTENTS of the output directory only — never remove the directory
  // itself: on the grader /output is a mounted volume and deleting it
  // fails with EBUSY ("Device or resource busy").
  mkdirSync(outputDir, { recursive: true });
  for (const name of readdirSync(outputDir)) {
    rmSync(join(outputDir, name), { recursive: true, force: true });
  }

  copyTree(gameSource, join(outputDir, 'game'));
  copyTree(shotsSource, join(outputDir, 'screenshots'));

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  console.log(`main.ts: wrote ${outputDir} (game/, ${shotNames.length} screenshots, dossier.json ${dossier.length} bytes)`);
}

main();
