// LML model-schema lane parity (ceradoc-rs#33): replays the shared fixture
// `tests/fixtures/lml_import.json` — the Ceramics LML schema and data
// document with the expected import / describe / fill / materialize /
// validate / schema outputs — through the TypeScript wrapper. JSON values
// compare equal modulo key order; YAML and XML strings compare exactly.
//
// Usage (after `npm run build`):
//   node examples/lml-node.mjs

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { initCeradoc } from '../dist/index.js';

const here = fileURLToPath(import.meta.url);
const CRATE_ROOT = resolve(here, '..', '..');
const FIXTURE_PATH = join(CRATE_ROOT, 'tests', 'fixtures', 'lml_import.json');

const fixture = JSON.parse(readFileSync(FIXTURE_PATH, 'utf-8'));
const ceradoc = await initCeradoc();
const { lml } = fixture;
const className = fixture.class_name;
const data = fixture.data;

const vocabulary = ceradoc.lmlImport(lml);
assert.deepEqual(vocabulary, fixture.import, 'vocabulary table');
assert.equal(vocabulary.format, 'ceradoc.lml.vocabulary/1');
assert.ok(vocabulary.checksum.startsWith('sha256:'));
assert.equal(ceradoc.lmlImport(lml).checksum, vocabulary.checksum, 'deterministic');

const described = ceradoc.lmlDescribe(vocabulary, className);
assert.deepEqual(described, fixture.describe, 'describe');

const filled = ceradoc.lmlFill(vocabulary, className, data);
assert.deepEqual(filled, fixture.fill, 'fill');

const materialized = ceradoc.lmlMaterialize(vocabulary, className, data, 'json');
assert.deepEqual(JSON.parse(materialized), fixture.materialize.json, 'materialize json');
assert.deepEqual(JSON.parse(materialized), filled, 'materialize json == fill');
assert.equal(
  ceradoc.lmlMaterialize(vocabulary, className, data, 'yaml'),
  fixture.materialize.yaml,
  'yaml',
);
assert.equal(
  ceradoc.lmlMaterialize(vocabulary, className, data, 'xml'),
  fixture.materialize.xml,
  'xml',
);

for (const [index, entry] of fixture.validate.entries()) {
  const target = entry.class_name ?? className;
  const diagnostics = ceradoc.lmlValidate(vocabulary, target, entry.data);
  assert.deepEqual(diagnostics, entry.diagnostics, `validate ${entry.name} (${index})`);
}

const schema = ceradoc.lmlSchemaJson(vocabulary);
assert.deepEqual(schema, fixture.schema, 'schema');
assert.deepEqual(ceradoc.lmlSchemaJson(vocabulary, className), schema);

assert.throws(() => ceradoc.lmlImport('not lml at all'), /parse\/LML/);
assert.throws(() => ceradoc.lmlDescribe(vocabulary, 'Nope'), /unknown class/);
assert.throws(() => ceradoc.lmlFill(vocabulary, 'Nope', {}), /unknown model class/);

console.log('LML fixture parity OK: import / describe / fill / materialize / validate / schema');
