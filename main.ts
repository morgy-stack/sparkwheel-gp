// Sparkwheel GP hand-in (Node 22, standard library only). The game is the static files in game/;
// this program copies game/ and screenshots/ to /output and writes /output/dossier.json with the
// kit's vendored makefun-game library. Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: 4 screenshots of at most 256 KiB, game/ within 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) throw new Error(`${name}/ is missing beside main.ts`);
  cpSync(from, join(outDir, name), { recursive: true });
}

function preflight(): string[] {
  const problems: string[] = [];
  const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > caps.screenshots!.max!) problems.push(`screenshots/ holds ${shots.length} images (3 to 4 wanted)`);
  for (const name of shots) {
    const bytes = statSync(join(outDir, 'screenshots', name)).size;
    if (bytes > caps.screenshots!.max_bytes!) problems.push(`screenshots/${name} is ${bytes} bytes (max ${caps.screenshots!.max_bytes})`);
  }
  if (!existsSync(join(outDir, 'game', 'index.html'))) problems.push('game/index.html is missing');
  return problems;
}

mkdirSync(outDir, { recursive: true });
copyInto('game');
copyInto('screenshots');

const problems = preflight();
if (problems.length > 0) {
  console.error(`main.ts: not handing in:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: buildDossier refused the entry: ${err.message}`);
    process.exitCode = 1;
  }
}
