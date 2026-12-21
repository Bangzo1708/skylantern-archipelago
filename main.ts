// Skylantern Archipelago entry point (Node 22, standard library only).
// Hands the static game in ./game and the renders in ./screenshots to the grader:
// both folders are copied under the output directory and a dossier.json summary
// for the judge is produced with the vendored make.fun helper. Locally, point
// MAKEFUN_OUTPUT_DIR at a scratch folder:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const folder of ['game', 'screenshots']) {
  const from = join(root, folder);
  if (!existsSync(from)) {
    console.error(`missing ${folder}/ beside main.ts — nothing to hand in`);
    process.exit(1);
  }
  mkdirSync(join(outDir, folder), { recursive: true });
  cpSync(from, join(outDir, folder), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, buildDossier(outDir, caps));
  chmodSync(dossierPath, 0o644);
  console.log('Skylantern Archipelago handed in: game/, screenshots/, dossier.json');
} catch (err) {
  console.error(`dossier refused: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
