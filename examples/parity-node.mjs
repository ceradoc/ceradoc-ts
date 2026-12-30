// Full-vector WASM cross-runtime parity (#390 deliverable 4):
// executes the sealed ceradoc-adoc artifact through the wasm32 build
// against every Ruby-generated fixture under tests/fixtures/ and
// asserts identical raw capture trees under the slice-to-string contract.
//
// Run after `npm run build:wasm`:
//   node examples/parity-node.mjs
import { readdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const crateRoot = join(here, '..');
const pkg = join(crateRoot, 'pkg');
const fixturesDir = join(crateRoot, 'tests', 'fixtures');

const wasm = await import(join(pkg, 'ceradoc.js'));
await wasm.default({ module_or_path: await readFile(join(pkg, 'ceradoc_bg.wasm')) });

const artifact = await readFile(
  join(crateRoot, 'grammar', 'ceradoc-adoc.artifact.json'),
  'utf8'
);

function isTerminal(obj) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const keys = Object.keys(obj);
  return (
    keys.length === 5 &&
    Object.hasOwn(obj, 'value') &&
    Object.hasOwn(obj, 'line') &&
    Object.hasOwn(obj, 'column') &&
    Object.hasOwn(obj, 'offset') &&
    Object.hasOwn(obj, 'length')
  );
}

function normalizeTerminals(value) {
  if (Array.isArray(value)) return value.map(normalizeTerminals);
  if (isTerminal(value)) return value.value ?? null;
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = normalizeTerminals(v);
    }
    return out;
  }
  return value;
}

const files = (await readdir(fixturesDir)).filter((f) => f.endsWith('.input.adoc')).sort();
assert(files.length > 100, `expected > 100 fixtures, found ${files.length}`);

const failures = [];
for (const file of files) {
  const name = file.slice(0, -'.input.adoc'.length);
  const input = await readFile(join(fixturesDir, file), 'utf8');
  const expected = JSON.parse(await readFile(join(fixturesDir, `${name}.raw.json`), 'utf8'));
  try {
    const actual = normalizeTerminals(JSON.parse(wasm.parseShape(artifact, 'document', input)));
    assert.deepStrictEqual(actual, expected);
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
  }
}

assert.equal(failures.length, 0, `${failures.length} divergent fixtures:\n${failures.join('\n')}`);
console.log(`WASM raw-tree parity OK: ${files.length}/${files.length} sealed vectors match Ruby`);

// Inflated-tree parity (#541): parse (raw tree + native Rust bindings
// hooks + schema materialization) equals the sealed format-model vector
// JSON, frontmatter handling included.
async function collectJson(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await collectJson(path)));
    else if (entry.name.endsWith('.json')) out.push(path);
  }
  return out;
}

const vectorsRoot = join(crateRoot, 'roundtrip', 'vectors', 'asciidoc', 'format-model');
const vectorFiles = (await collectJson(vectorsRoot)).sort();
assert(vectorFiles.length >= 100, `expected the sealed vector set, found ${vectorFiles.length}`);

const inflatedFailures = [];
for (const jsonPath of vectorFiles) {
  const inputPath = jsonPath.replace(/\.json$/, '.input');
  const input = await readFile(inputPath, 'utf8');
  const expected = JSON.parse(await readFile(jsonPath, 'utf8'));
  const name = jsonPath.slice(vectorsRoot.length + 1);
  try {
    const actual = JSON.parse(wasm.parse(artifact, 'document', input));
    assert.deepStrictEqual(actual, expected);
  } catch (err) {
    inflatedFailures.push(`${name}: ${err.message.slice(0, 300)}`);
  }
}
assert.equal(
  inflatedFailures.length,
  0,
  `${inflatedFailures.length} divergent inflated vectors:\n${inflatedFailures.join('\n')}`
);
console.log(`WASM inflated-tree parity OK: ${vectorFiles.length}/${vectorFiles.length} vectors match Ruby`);


// Full-pipeline parity (#544): AsciiDoc parse -> CoreModel, Ash -> CoreModel -> AsciiDoc,
// and AsciiDoc -> Markdown bytes-in/bytes-out, all through the WASM projection.
const fixturesDir2 = join(crateRoot, 'tests', 'fixtures');
const hubRoot = join(crateRoot, 'roundtrip', 'vectors', 'asciidoc', 'hub');
const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'));
const roundtripExpected = await readJson(join(fixturesDir2, 'adoc_roundtrip_expected.json'));
const toMdExpected = await readJson(join(fixturesDir2, 'adoc_to_markdown_expected.json'));
const hubFiles = (await collectJson(hubRoot)).sort();
assert.equal(hubFiles.length, 127, `expected 127 hub vectors, found ${hubFiles.length}`);
// Both lanes refuse a table cell holding nested block content with the
// `MDTBL001` policy error (ceradoc-ruby#704), so the conversion fixture
// excludes these vectors — exactly as in ceradoc-rs
// (`tests/adoc_to_markdown_parity.rs`, ceradoc-rs#49).
const nestedCellRefused = new Set([
  'roundtrip/corpus/iso/rice2023/body/body-fr.adoc',
  'roundtrip/corpus/iso/rice2023/sections-en/04-specifications.adoc',
  'roundtrip/corpus/iso/rice2023/sections-fr/04-specifications.adoc',
]);

const pipelineFailures = [];
for (const hubPath of hubFiles) {
  const rel = hubPath.slice(hubRoot.length + 1).replace(/\.json$/, '');
  const input = await readFile(hubPath.replace(/\.json$/, '.input'), 'utf8');
  const expectedHub = await readJson(hubPath);
  try {
    const actualHub = JSON.parse(wasm.parseToCore(artifact, input));
    assert.deepStrictEqual(actualHub, expectedHub);

    const adocOut = wasm.toAdoc(artifact, input);
    assert.equal(adocOut, roundtripExpected[rel]);

    const coreOut = wasm.serializeCoreToAdoc(artifact, JSON.stringify(expectedHub));
    assert.equal(coreOut, roundtripExpected[rel]);

    const coreFreeOut = wasm.serializeCoreToAsciidoc(JSON.stringify(expectedHub));
    assert.equal(coreFreeOut, roundtripExpected[rel]);

    if (nestedCellRefused.has(rel)) {
      // The wasm surface throws the policy error as a plain string.
      assert.throws(
        () => wasm.convertAsciidocToMarkdown(artifact, input),
        (err) => String(err?.message ?? err).includes('MDTBL001')
      );
    } else {
      const mdOut = wasm.convertAsciidocToMarkdown(artifact, input);
      assert.equal(mdOut, toMdExpected[rel]);
    }
  } catch (err) {
    pipelineFailures.push(`${rel}: ${String(err?.message ?? err).slice(0, 300)}`);
  }
}
assert.equal(
  pipelineFailures.length,
  0,
  `${pipelineFailures.length} full-pipeline divergences:\n${pipelineFailures.join('\n')}`
);
console.log(`WASM full-pipeline parity OK: ${hubFiles.length}/${hubFiles.length} AsciiDoc vectors`);

// Markdown parity: parse, hub transforms, and serialization through the
// shared WASM engine against the sealed Markdown vectors.
const mdRoot = join(crateRoot, 'roundtrip', 'vectors', 'markdown');
const mdFormatRoot = join(mdRoot, 'format-model');
const mdHubRoot = join(mdRoot, 'hub');
const mdFiles = (await collectJson(mdFormatRoot)).sort();
assert.equal(mdFiles.length, 250, `expected 250 markdown vectors, found ${mdFiles.length}`);
const mdSerialized = await readJson(join(fixturesDir2, 'markdown_serialized.json'));
const mdFromCoreExpected = await readJson(join(fixturesDir2, 'markdown_from_core.json'));

const mdFailures = [];
for (const mdPath of mdFiles) {
  const rel = mdPath.slice(mdFormatRoot.length + 1);
  const input = await readFile(mdPath.replace(/\.json$/, '.input'), 'utf8');
  const expectedModel = await readJson(mdPath);
  const expectedHub = await readJson(join(mdHubRoot, rel));
  try {
    const model = JSON.parse(wasm.parseMarkdown(input));
    assert.deepStrictEqual(model, expectedModel);

    const hub = JSON.parse(wasm.parseMarkdownToCore(input));
    assert.deepStrictEqual(hub, expectedHub);

    const toCore = JSON.parse(wasm.markdownToCore(JSON.stringify(expectedModel)));
    assert.deepStrictEqual(toCore, expectedHub);

    const fromCore = JSON.parse(wasm.markdownFromCore(JSON.stringify(expectedHub)));
    assert.deepStrictEqual(fromCore, mdFromCoreExpected[rel]);

    assert.equal(wasm.serializeMarkdown(JSON.stringify(expectedModel)), mdSerialized[rel]);
    assert.equal(
      wasm.serializeCoreToMarkdown(JSON.stringify(expectedHub)),
      wasm.serializeMarkdown(wasm.markdownFromCore(JSON.stringify(expectedHub))),
    );
  } catch (err) {
    mdFailures.push(`${rel}: ${err.message.slice(0, 300)}`);
  }
}
assert.equal(
  mdFailures.length,
  0,
  `${mdFailures.length} Markdown divergences:\n${mdFailures.join('\n')}`
);
console.log(`WASM Markdown parity OK: ${mdFiles.length}/${mdFiles.length} vectors`);

const mdToAdocExpected = await readJson(join(fixturesDir2, 'markdown_to_asciidoc_expected.json'));
const conversionFailures = [];
for (const [rel, want] of Object.entries(mdToAdocExpected)) {
  const input = await readFile(join(mdHubRoot, `${rel}.input`), 'utf8');
  try {
    const actual = wasm.convertMarkdownToAsciidoc(input);
    assert.equal(actual, want);
  } catch (err) {
    conversionFailures.push(`${rel}: ${err.message.slice(0, 200)}`);
  }
}
assert.equal(
  conversionFailures.length,
  0,
  `${conversionFailures.length} Markdown -> AsciiDoc divergences:\n${conversionFailures.join('\n')}`
);
console.log(
  `WASM Markdown -> AsciiDoc parity OK: ${Object.keys(mdToAdocExpected).length}/${Object.keys(mdToAdocExpected).length} vectors`
);

const npCore = JSON.parse(
  wasm.parseToCore(
    artifact,
    '== title\n\nusing an anchor like <<external-anchor>>, external <<bib,clause=123>>\n'
  )
);
const npView = JSON.parse(wasm.needsProvides(JSON.stringify(npCore)));
const npSection = npView.nodes.find((n) => n.id === '_title');
assert.deepStrictEqual(npSection.needs, {
  anchors: ['external-anchor'],
  bib: [{ id: 'bib', clause: '123' }],
});
assert.deepStrictEqual(npSection.provides, {
  clause: [{ id: 'title', clause: '_title' }],
});
const npNode = JSON.parse(wasm.nodeNeedsProvides(JSON.stringify(npCore.children[0])));
assert.deepStrictEqual(npNode.needs, npSection.needs);
console.log('WASM needs/provides OK');
