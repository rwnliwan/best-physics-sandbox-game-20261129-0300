// RUBE DRAFT — the hand-in program (Node 22, standard library only). It copies
// this repository's game/ and screenshots/ into the grader's output directory
// and writes /output/dossier.json with buildDossier from the kit's vendored
// library, so the sealed scorer can check the entry against the same dossier
// the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The caps below are the scorer's own: more than 4 screenshots, a screenshot
// over 256 KiB, more than 993 entries or 48 MiB under game/, or a game path
// over 1000 bytes all refuse the entry, so buildDossier refuses first and
// this program prints every refusal instead of a bare stack trace.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, INDEX_HTML_MAX_BYTES, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isFile(path: string): boolean {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Walk `dir` and return every entry under it as a relative path, so the
 * refusal report can count files, sum bytes and spot long paths without
 * trusting buildDossier's first refusal alone.
 */
function walkTree(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  let entries: ReturnType<typeof readdirSync>;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    found.push(rel);
    if (entry.isDirectory()) found.push(...walkTree(join(dir, entry.name), rel));
  }
  return found;
}

/** Every reason buildDossier would refuse this output, one line each. */
function listRefusals(outDir: string): string[] {
  const reasons: string[] = [];
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');
  const gameEntries = walkTree(gameDir);
  if (!isDirectory(gameDir)) {
    reasons.push('dossier: game/ is missing or not a directory');
  } else {
    if (gameEntries.length > caps.game_max_files!) {
      reasons.push(`dossier cap: game/ has ${gameEntries.length} files and directories (max ${caps.game_max_files})`);
    }
    let gameBytes = 0;
    let indexBytes: number | undefined;
    for (const rel of gameEntries) {
      if (Buffer.byteLength(rel) > caps.game_path_max_bytes!) {
        reasons.push(`dossier cap: game/${rel} is a path of ${Buffer.byteLength(rel)} bytes (max ${caps.game_path_max_bytes})`);
      }
      const path = join(gameDir, rel);
      if (isFile(path)) {
        const size = lstatSync(path).size;
        gameBytes += size;
        if (rel === 'index.html') indexBytes = size;
      } else if (!isDirectory(path)) {
        reasons.push(`dossier: game/${rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
    if (gameBytes > caps.game_max_bytes!) reasons.push(`dossier cap: game/ files come to ${gameBytes} bytes (max ${caps.game_max_bytes})`);
    if (indexBytes === undefined) reasons.push('dossier: game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) reasons.push(`dossier cap: game/index.html is ${indexBytes} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  }
  if (!isDirectory(shotsDir)) {
    reasons.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => isFile(join(shotsDir, name)) && !name.startsWith('.')).sort();
    if (shots.length === 0) reasons.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > Math.min(caps.screenshots!.max, DOSSIER_MAX_IMAGES)) {
      reasons.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots!.max})`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        reasons.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (lstatSync(path).size > Math.min(caps.screenshots!.max_bytes, DOSSIER_MAX_BYTES)) {
        reasons.push(`dossier cap: screenshots/${name} is ${lstatSync(path).size} bytes (max ${caps.screenshots!.max_bytes})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        reasons.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return reasons;
}

mkdirSync(outputDir, { recursive: true });
const gameSource = join(repoRoot, 'game');
const shotsSource = join(repoRoot, 'screenshots');
if (!isDirectory(gameSource)) {
  console.error('main.ts: game/ is missing from the repository — nothing to hand in');
  process.exitCode = 1;
} else {
  cpSync(gameSource, join(outputDir, 'game'), { recursive: true });
}
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(shotsSource)) {
  cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
} else {
  console.error('main.ts: screenshots/ is missing from the repository — the dossier will refuse the entry');
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log(`main.ts: dossier.json written (${outputDir})`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const reasons = listRefusals(outputDir);
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
  for (const reason of reasons.length > 0 ? reasons : ['(no refusal found by the local walk)']) {
    console.error(`  ${reason}`);
  }
  console.error(`(buildDossier stopped at the first it met: ${error.message})`);
  process.exitCode = 1;
}
