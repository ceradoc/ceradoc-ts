// Browser/Node parse demo (#390 stage 3): runs the WASM core against
// the repository's sealed ceradoc-adoc artifact and prints the raw
// capture tree for a small document. Node 18+:
//   node examples/parse-node.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = join(here, '..', 'pkg');

// Node loads the wasm bytes from disk (the web-target module would
// fetch them over HTTP; browsers pass the URL instead).
const wasm = await import(join(pkg, 'ceradoc.js'));
await wasm.default({ module_or_path: await readFile(join(pkg, 'ceradoc_bg.wasm')) });

const artifact = await readFile(
  join(here, '..', 'grammar', 'ceradoc-adoc.artifact.json'),
  'utf8'
);

const input = '= Demo\n\n== Section\n\nbody text\n';
const raw = JSON.parse(wasm.parseShape(artifact, 'document', input));
const inflated = JSON.parse(wasm.parse(artifact, 'document', input));

console.log('raw capture tree:', JSON.stringify(raw, null, 2).slice(0, 400) + '…');
console.log('inflated:', JSON.stringify(inflated, null, 2).slice(0, 400) + '…');
