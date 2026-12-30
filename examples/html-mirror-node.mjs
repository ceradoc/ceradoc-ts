// HTML and Mirror lane parity for the TypeScript/WASM binding (ceradoc-rs#31).
//
// HTML has no format-model lane: the engine parses HTML through moxml-rs +
// leptris-rs straight to the CoreModel hub and serializes the hub back.
// Mirror is serializer-side only: `coreToMirror` projects the CoreModel hub
// to the ProseMirror-compatible Mirror node tree. The sealed vectors, when
// present under `roundtrip/vectors`, are replayed through the binding.
//
// Run after `npm run build`:
//   node examples/html-mirror-node.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { initCeradoc } from '../dist/index.js';

const here = fileURLToPath(import.meta.url);
const CRATE_ROOT = resolve(here, '..', '..');
const VECTORS_DIR = join(CRATE_ROOT, 'roundtrip', 'vectors');

function jsonFiles(dir) {
  const out = [];
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries.sort()) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      out.push(...jsonFiles(path));
    } else if (entry.endsWith('.json')) {
      out.push(path);
    }
  }
  return out;
}

const engine = await initCeradoc();

// HTML has no format-model lane: parse goes straight to the hub, and the hub
// serializes back through the same moxml/leptris lane.
const html = '<h1>Title</h1><p>Hello <strong>world</strong>.</p>';
const hub = engine.parseHtmlToCore(html);
assert.equal(hub.type, 'DocumentElement', 'HTML parse should yield a DocumentElement');
assert.equal(hub.title, 'Title');
assert.equal(hub.children[0].type, 'ParagraphBlock');
assert.equal(hub.children[0].children[1].type, 'BoldElement');
const rendered = engine.coreToHtml(hub);
assert.ok(rendered.includes('<strong>') && rendered.includes('world'));

// Bytes-in/bytes-out HTML conversions (ceradoc-rs#71): every lane converts
// through its parse -> CoreModel -> HTML route, so the output equals
// coreToHtml of the lane's hub parse.
const HTML_CONVERSIONS = [
  {
    lane: 'asciidoc',
    input: '= Title\n\nHello *world*.\n',
    convert: (text) => engine.convertAsciidocToHtml(text),
    hub: (text) => engine.parseToCore(text),
    needle: 'world',
  },
  {
    lane: 'markdown',
    input: '# Title\n\nHello **world**.\n',
    convert: (text) => engine.convertMarkdownToHtml(text),
    hub: (text) => engine.parseMarkdownToCore(text),
    needle: 'world',
  },
  {
    lane: 'selagraph',
    input: '= Title\n\nHello world.\n',
    convert: (text) => engine.convertSelagraphToHtml(text),
    hub: (text) => engine.parseSelagraphToCore(text),
    needle: 'Hello world',
  },
  {
    lane: 'latex',
    input: '\\documentclass{article}\n\\begin{document}\n\nHello world.\n\\end{document}\n',
    convert: (text) => engine.convertLatexToHtml(text),
    hub: (text) => engine.parseLatexToCore(text),
    needle: 'Hello world',
  },
  {
    lane: 'rst',
    input: 'Title\n=====\n\nHello world.\n',
    convert: (text) => engine.convertRstToHtml(text),
    hub: (text) => engine.parseRstToCore(text),
    needle: 'Hello world',
  },
  {
    lane: 'cham',
    input: 'Just text\n',
    convert: (text) => engine.convertChamToHtml(text),
    hub: (text) => engine.parseChamToCore(text),
    needle: 'Just text',
  },
];
for (const { lane, input, convert, hub: parseHub, needle } of HTML_CONVERSIONS) {
  const converted = convert(input);
  assert.equal(
    converted,
    engine.coreToHtml(parseHub(input)),
    `${lane} -> html should equal coreToHtml of its hub parse`,
  );
  assert.ok(converted.includes(needle), `${lane} -> html should include ${needle}: ${converted}`);
}

// Mirror: serializer-side only, over any hub CoreModel.
const adocHub = engine.parseToCore('Some *bold* text.\n');
const mirror = engine.coreToMirror(adocHub);
assert.equal(mirror.type, 'doc');
assert.equal(mirror.content[0].type, 'paragraph');
assert.deepEqual(mirror.content[0].content[1].marks, [{ type: 'strong' }]);

// Replay the sealed vectors when the vendored corpus carries them.
let htmlChecked = 0;
for (const sealed of jsonFiles(join(VECTORS_DIR, 'html', 'hub'))) {
  const source = readFileSync(sealed.replace(/\.json$/, '.input'), 'utf8');
  const expected = JSON.parse(readFileSync(sealed, 'utf8'));
  assert.deepEqual(JSON.parse(JSON.stringify(engine.parseHtmlToCore(source))), expected, sealed);
  htmlChecked += 1;
}

const HUB_PARSERS = {
  asciidoc: (text) => engine.parseToCore(text),
  markdown: (text) => engine.parseMarkdownToCore(text),
  html: (text) => engine.parseHtmlToCore(text),
};

let mirrorChecked = 0;
for (const [format, parseHub] of Object.entries(HUB_PARSERS)) {
  for (const sealed of jsonFiles(join(VECTORS_DIR, format, 'mirror'))) {
    const source = readFileSync(sealed.replace(/\.json$/, '.input'), 'utf8');
    const expected = JSON.parse(readFileSync(sealed, 'utf8'));
    assert.deepEqual(JSON.parse(JSON.stringify(engine.coreToMirror(parseHub(source)))), expected, sealed);
    mirrorChecked += 1;
  }
}

console.log(
  `html/mirror lane parity OK (${htmlChecked} html hub, ${mirrorChecked} mirror sealed vectors replayed, ` +
    `${HTML_CONVERSIONS.length} lane -> html conversions)`
);
