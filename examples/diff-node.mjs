// Semantic diff parity (#50, ceradoc-ruby#707): `diffCore` replays the
// shared diff fixture the Rust engine and Python runtime use.
//
// The fixture (`tests/fixtures/diff_semantic.json`, copied from ceradoc-rs)
// carries two Ruby-parsed CoreModel documents and the report `ceradoc diff
// --format json` emitted: all four change kinds (added, removed, changed,
// moved) at the Ruby paths, with the volatile `source_line` ignored.
//
// Usage (after `npm run build`):
//   node examples/diff-node.mjs

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initCeradoc } from '../dist/index.js';

const here = fileURLToPath(import.meta.url);
const CRATE_ROOT = resolve(here, '..', '..');
const FIXTURE_PATH = join(CRATE_ROOT, 'tests', 'fixtures', 'diff_semantic.json');

function firstDifference(actual, expected, path = '$') {
  if (actual === expected) return null;
  if (actual && expected && typeof actual === 'object' && typeof expected === 'object') {
    if (Array.isArray(actual) && Array.isArray(expected)) {
      const length = Math.max(actual.length, expected.length);
      for (let i = 0; i < length; i += 1) {
        const diff = firstDifference(actual[i], expected[i], `${path}[${i}]`);
        if (diff) return diff;
      }
      return null;
    }
    const keys = [...new Set([...Object.keys(actual), ...Object.keys(expected)])].sort();
    for (const key of keys) {
      const diff = firstDifference(actual[key], expected[key], `${path}.${key}`);
      if (diff) return diff;
    }
    return null;
  }
  return `${path}: ts=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`;
}

async function main() {
  const fixture = JSON.parse(readFileSync(FIXTURE_PATH, 'utf-8'));
  const aCore = fixture.a.core;
  const bCore = fixture.b.core;
  const expected = fixture.report;
  const ceradoc = await initCeradoc();
  const failures = [];

  // 1. The shared fixture replays: the CoreModel documents in, Ruby's
  //    report out.
  const report = ceradoc.diffCore(aCore, bCore);
  const diff = firstDifference(report, expected);
  if (diff) {
    failures.push(`fixture: ${diff}`);
  } else {
    console.log(`diff fixture parity OK: ${expected.changes.length} changes`);
  }

  // 2. The same report from the source texts through the wrapper, and the
  //    parsed CoreModel documents equal the fixture's.
  const parsedA = ceradoc.parseToCore(fixture.a.input);
  const parsedB = ceradoc.parseToCore(fixture.b.input);
  const coreDiff = firstDifference(parsedA, aCore) ?? firstDifference(parsedB, bCore);
  if (coreDiff) {
    failures.push(`parseToCore diverged from the fixture's CoreModel documents: ${coreDiff}`);
  }
  const fromText = ceradoc.diffCore(parsedA, parsedB);
  const textDiff = firstDifference(fromText, expected);
  if (textDiff) {
    failures.push(`report from source text diverged: ${textDiff}`);
  }

  // 3. A document against itself: the changes collection is on the wire,
  //    empty.
  const equal = ceradoc.diffCore(aCore, aCore);
  const equalDiff = firstDifference(equal, { changes: [] });
  if (equalDiff) {
    failures.push(`equal documents did not report an empty changes list: ${equalDiff}`);
  }

  // 4. All four kinds are in the fixture report.
  const kinds = new Set((report.changes ?? []).map((change) => change.kind));
  for (const kind of ['added', 'removed', 'changed', 'moved']) {
    if (!kinds.has(kind)) failures.push(`fixture report is missing kind ${kind}`);
  }

  // 5. Invalid input throws (not silently).
  let threw = false;
  try {
    ceradoc.diffCore('not json', JSON.stringify(bCore));
  } catch {
    threw = true;
  }
  if (!threw) failures.push('invalid JSON input did not throw');

  if (failures.length > 0) {
    console.error(`\n${failures.length} failure(s):`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exitCode = 1;
    return;
  }
  console.log('result: PASS');
}

await main();
