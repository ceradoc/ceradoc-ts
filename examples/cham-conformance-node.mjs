// Shared CHAM conformance corpus (hanologyorg/cham-format conformance/cham),
// replayed through the TypeScript/WASM validator.
//
// The corpus lives in the specification repository and is consumed by
// `@hanology/cham` and all ceradoc runtimes. Locate it through
// `CHAM_CONFORMANCE_DIR` or a sibling `cham-format` checkout; in CI set
// `REQUIRE_CHAM_CONFORMANCE=1` so a missing corpus fails instead of skipping.
//
// Run after `npm run build`:
//   node examples/cham-conformance-node.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initCeradoc } from '../dist/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');

function findCorpus() {
  const fromEnv = process.env.CHAM_CONFORMANCE_DIR;
  if (fromEnv) return resolve(fromEnv);
  const candidates = [
    join(repoRoot, 'cham-format', 'conformance', 'cham'),
    join(repoRoot, '..', 'cham-format', 'conformance', 'cham'),
  ];
  return candidates.find((candidate) => existsSync(join(candidate, 'manifest.yaml'))) ?? null;
}

function parseManifest(text) {
  const cases = [];
  let current = null;
  let pendingCode = null;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed.startsWith('- name: ')) {
      if (current) cases.push(current);
      current = {
        name: trimmed.slice('- name: '.length).trim(),
        path: '',
        valid: true,
        diagnostics: [],
      };
      pendingCode = null;
    } else if (current) {
      if (trimmed.startsWith('path: ')) {
        current.path = trimmed.slice('path: '.length).trim();
      } else if (trimmed.startsWith('valid: ')) {
        current.valid = trimmed.slice('valid: '.length).trim() === 'true';
      } else if (trimmed.startsWith('- code: ')) {
        pendingCode = trimmed.slice('- code: '.length).trim();
      } else if (trimmed.startsWith('severity: ')) {
        if (pendingCode !== null) {
          current.diagnostics.push({
            code: pendingCode,
            severity: trimmed.slice('severity: '.length).trim(),
          });
          pendingCode = null;
        }
      }
    }
  }
  if (current) cases.push(current);
  return cases;
}

const corpusDir = findCorpus();
if (!corpusDir) {
  if (process.env.REQUIRE_CHAM_CONFORMANCE === '1') {
    console.error('CHAM conformance corpus not found; set CHAM_CONFORMANCE_DIR');
    process.exit(1);
  }
  console.log('skipping: CHAM conformance corpus not found');
  process.exit(0);
}

const cases = parseManifest(readFileSync(join(corpusDir, 'manifest.yaml'), 'utf8'));
if (cases.length === 0) {
  console.error('conformance manifest has no cases');
  process.exit(1);
}

const ceradoc = await initCeradoc();
let failures = 0;

for (const testCase of cases) {
  const source = readFileSync(join(corpusDir, testCase.path), 'utf8');
  const actual = ceradoc.validateCham(source).map(({ code, severity }) => ({ code, severity }));
  const hasError = actual.some((d) => d.severity === 'error');
  if (hasError === testCase.valid) {
    console.error(
      `${testCase.name}: expected valid=${testCase.valid} but diagnostics=${JSON.stringify(actual)}`,
    );
    failures += 1;
    continue;
  }
  for (const expected of testCase.diagnostics) {
    if (!actual.some((d) => d.code === expected.code && d.severity === expected.severity)) {
      console.error(
        `${testCase.name}: missing expected ${expected.code} ${expected.severity} in ${JSON.stringify(actual)}`,
      );
      failures += 1;
    }
  }
}

if (failures > 0) {
  console.error(`CHAM conformance corpus: ${failures} failure(s) across ${cases.length} case(s)`);
  process.exit(1);
}
console.log(`CHAM conformance corpus: ${cases.length} case(s) passed`);
