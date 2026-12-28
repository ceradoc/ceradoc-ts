// OSCAL serializer parity over Ruby-sealed outputs
// (`tests/fixtures/oscal_expected.json`).
//
// The fixture carries ten CoreModel hub documents with the outputs Ruby's
// `Ceradoc::Oscal` and `Ceradoc.serialize(core, to: :oscal, ...)` produced:
//
// * `oscalFromCore(core)` returns the catalog model whose `uuid` matches
//   Ruby's `Oscal.to_catalog(core).to_hash` (the deterministic catalog UUID is
//   seeded on `"#{title}:#{document.to_json}"`);
// * `coreToOscal(core, { format: 'json', pretty: false | true })` equals
//   Ruby's compact / pretty JSON byte for byte;
// * `coreToOscal(core)` (default `yaml`) equals Ruby's YAML output;
// * `coreToOscal(core, { format: 'xml' })` equals Ruby's XML output;
// * an explicit `uuid` overrides the seeded UUID;
// * an unknown output format and an unprojectable CoreModel node throw.
//
// Usage (after `npm run build`):
//   node examples/oscal-parity-node.mjs

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initCeradoc } from '../dist/index.js';

const here = fileURLToPath(import.meta.url);
const CRATE_ROOT = resolve(here, '..', '..');
const FIXTURE_PATH = join(CRATE_ROOT, 'tests', 'fixtures', 'oscal_expected.json');

const EXPLICIT_UUID = '11111111-1111-5111-8111-111111111111';

function firstByteDifference(actual, expected) {
  let offset = 0;
  while (
    offset < actual.length &&
    offset < expected.length &&
    actual[offset] === expected[offset]
  ) {
    offset += 1;
  }
  return (
    `byte ${offset}: ts=${JSON.stringify(actual.slice(offset, offset + 60))} ` +
    `expected=${JSON.stringify(expected.slice(offset, offset + 60))}`
  );
}

function errorMessage(error) {
  if (typeof error === 'string') return error;
  if (error && typeof error.message === 'string') return error.message;
  return String(error);
}

async function main() {
  const cases = JSON.parse(readFileSync(FIXTURE_PATH, 'utf8'));
  const engine = await initCeradoc();
  const failures = [];
  let checked = 0;

  for (const [name, entry] of Object.entries(cases).sort(([a], [b]) => a.localeCompare(b))) {
    const core = entry.core;

    try {
      const catalog = engine.oscalFromCore(core);
      if (catalog.uuid !== entry.uuid) {
        failures.push(`${name}: uuid ts=${JSON.stringify(catalog.uuid)} expected=${JSON.stringify(entry.uuid)}`);
        continue;
      }
    } catch (error) {
      failures.push(`${name}: oscalFromCore failed: ${errorMessage(error)}`);
      continue;
    }

    const outputs = [
      ['json_compact', { format: 'json', pretty: false }, 'json_compact'],
      ['json_pretty', { format: 'json', pretty: true }, 'json_pretty'],
      ['yaml', {}, 'yaml'],
      ['xml', { format: 'xml' }, 'xml'],
    ];
    if (entry.json_pretty_explicit_uuid !== undefined) {
      outputs.push([
        'json_pretty_explicit_uuid',
        { format: 'json', pretty: true, uuid: EXPLICIT_UUID },
        'json_pretty_explicit_uuid',
      ]);
    }
    for (const [label, options, field] of outputs) {
      let actual;
      try {
        actual = engine.coreToOscal(core, options);
      } catch (error) {
        failures.push(`${name}: ${label} failed: ${errorMessage(error)}`);
        continue;
      }
      if (actual !== entry[field]) {
        failures.push(`${name}: ${label} differs: ${firstByteDifference(actual, entry[field])}`);
      }
    }
    checked += 1;
  }

  // Error surfaces: an unknown format and a node without a correspondence
  // hook are refused, never projected to an empty catalog.
  try {
    engine.coreToOscal({ type: 'DocumentElement', children: [] }, { format: 'toml' });
    failures.push('unknown format was accepted');
  } catch (error) {
    if (!errorMessage(error).includes('Unsupported OSCAL output format')) {
      failures.push(`unknown format error changed: ${errorMessage(error)}`);
    }
  }

  try {
    engine.oscalFromCore({ type: 'BoldElement', children: [] });
    failures.push('unprojectable node was accepted');
  } catch (error) {
    if (!errorMessage(error).includes('Unsupported CoreModel node for OSCAL')) {
      failures.push(`unprojectable node error changed: ${errorMessage(error)}`);
    }
  }

  console.log(`oscal: ${checked}/${Object.keys(cases).length} cases conform (model + json + yaml + xml)`);
  if (failures.length > 0) {
    console.error(`\n${failures.length} failure(s):`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exitCode = 1;
    return;
  }
  console.log('result: PASS');
}

await main();
