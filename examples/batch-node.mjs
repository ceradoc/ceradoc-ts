// Batch conversion parity (#47, ceradoc-ruby#674): `convertMany` replays the
// shared mixed-batch fixture the Rust engine and Python runtime use.
//
// The fixture (`tests/fixtures/batch_mixed.json`, copied from ceradoc-rs)
// carries good items on several format lanes plus an unknown target format,
// with the exact per-item results: same order, same ok/output and error
// code/message.
//
// Usage (after `npm run build`):
//   node examples/batch-node.mjs

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initCeradoc } from '../dist/index.js';

const here = fileURLToPath(import.meta.url);
const CRATE_ROOT = resolve(here, '..', '..');
const FIXTURE_PATH = join(CRATE_ROOT, 'tests', 'fixtures', 'batch_mixed.json');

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
  const requests = fixture.requests;
  const expected = fixture.results;
  const ceradoc = await initCeradoc();
  const failures = [];

  // 1. The shared fixture replays item for item, in request order.
  const results = ceradoc.convertMany(requests);
  const diff = firstDifference(results, expected);
  if (diff) {
    failures.push(`fixture: ${diff}`);
  } else {
    console.log(`batch fixture parity OK: ${requests.length}/${requests.length} items`);
  }

  // 2. An empty batch returns an empty array.
  const empty = ceradoc.convertMany([]);
  if (!Array.isArray(empty) || empty.length !== 0) {
    failures.push(`empty batch returned ${JSON.stringify(empty)}`);
  }

  // 3. A failing item is data: the good items around it still convert.
  const mixed = ceradoc.convertMany([requests[0], requests[4], requests[1]]);
  const mixedDiff = firstDifference(mixed, [expected[0], expected[4], expected[1]]);
  if (mixedDiff) {
    failures.push(`per-item failure not isolated: ${mixedDiff}`);
  }

  // 4. Format aliases resolve to the same lane as the canonical names.
  const aliased = ceradoc.convertMany([{ input: requests[0].input, from: 'adoc', to: 'md' }]);
  const aliasDiff = firstDifference(aliased, [expected[0]]);
  if (aliasDiff) {
    failures.push(`format alias diverged: ${aliasDiff}`);
  }

  // 5. A batch item's output equals the single-document conversion.
  if (results[0]?.output !== ceradoc.convertAsciidocToMarkdown(requests[0].input)) {
    failures.push('asciidoc -> markdown output differs from convertAsciidocToMarkdown');
  }

  // 6. CHAM is a batch lane in both directions (#101).
  const chamRequest = {
    input: "---\nid: '85'\ntitle: 小池\ngenre: poetry\n---\n\n{1}泉眼{/1}無聲惜細流。\n",
    from: 'cham',
    to: 'markdown',
  };
  const chamBatch = ceradoc.convertMany([
    chamRequest,
    { input: '# T\n\nHello.\n', from: 'markdown', to: 'cham' },
  ]);
  if (!chamBatch[0]?.ok || !chamBatch[0].output.includes('泉眼無聲惜細流')) {
    failures.push(`cham -> markdown batch item failed: ${JSON.stringify(chamBatch[0])}`);
  }
  if (!chamBatch[1]?.ok || !chamBatch[1].output.includes('Hello.')) {
    failures.push(`markdown -> cham batch item failed: ${JSON.stringify(chamBatch[1])}`);
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} failure(s):`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exitCode = 1;
    return;
  }
  console.log('result: PASS');
}

await main();
