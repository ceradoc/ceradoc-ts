// Typed-wrapper demo: parse, transform, serialize, and convert through
// the full TypeScript API. Run after `npm run build`:
//   node examples/convert-node.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { initCeradoc } from '../dist/index.js';

// No artifact needed: initCeradoc() uses the sealed AsciiDoc artifact
// bundled into the wasm package.
const ceradoc = await initCeradoc();

const adoc = "= Demo\n\n== Section\n\nHello *world*.\n";

const adocModel = ceradoc.parseAsciidoc(adoc);
console.log('AsciiDoc model:', adocModel.model, 'sections:', adocModel.sections?.length);

const core = ceradoc.parseToCore(adoc);
console.log('CoreModel type:', core.type);

const markdown = ceradoc.convert(adoc, 'asciidoc', 'markdown');
console.log('Markdown:\n---\n' + markdown + '\n---');

const mdModel = ceradoc.parseMarkdown(markdown);
console.log('Markdown model:', mdModel.model);

const backToCore = ceradoc.parseMarkdownToCore(markdown);
console.log('Markdown -> CoreModel type:', backToCore.type);

const backToAdoc = ceradoc.convertMarkdownToAsciidoc(markdown);
console.log('Markdown -> AsciiDoc:\n---\n' + backToAdoc + '\n---');

const serialized = ceradoc.serializeCoreToMarkdown(core);
console.log('CoreModel -> Markdown matches:', serialized === markdown);
