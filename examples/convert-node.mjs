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

// CHAM validator, piece-folder loader, and format conversion (#101, #103).
const cham = [
  "---",
  "id: '85'",
  'title: 小池',
  'genre: poetry',
  '---',
  '',
  '{1}泉眼{/1}無聲惜細流。',
  '',
  '## 注釋',
  '',
  '{1} meaning [泉眼][泉水的出口。]',
  '',
].join('\n');
const diagnostics = ceradoc.validateCham(cham);
console.log('CHAM diagnostics:', diagnostics.length);
const gapDiagnostics = ceradoc.validateCham(
  cham.replace('{1}泉眼{/1}無聲惜細流。', '{1}泉眼{/1} {3}無聲{/3}惜細流。')
      .replace('{1} meaning [泉眼][泉水的出口。]', '{1} meaning [泉眼][泉水的出口。]\n\n{3} meaning [x]'),
);
if (!gapDiagnostics.some((d) => d.code === 'CHAM012' && d.severity === 'warning')) {
  throw new Error(`CHAM012 gap warning missing: ${JSON.stringify(gapDiagnostics)}`);
} else {
  console.log('CHAM012 gap warning present');
}

const chamMarkdown = ceradoc.convert(cham, 'cham', 'markdown');
console.log('CHAM -> Markdown keeps annotations:', chamMarkdown.includes('## 注釋'));
const chamAsciidoc = ceradoc.convert(cham, 'cham', 'asciidoc');
console.log('CHAM -> AsciiDoc keeps annotations:', chamAsciidoc.includes('== 注釋'));
const markdownToCham = ceradoc.convert('# 小池\n\n泉眼無聲惜細流。', 'markdown', 'cham');
console.log('Markdown -> CHAM bytes:', markdownToCham.length);

const piece = ceradoc.loadChamPiece({
  'book.yaml': 'id: b1\ntitle: 詩集\ngenre: poetry\ncontributors:\n  - ref: p1\n    role: author\n',
  'text.cham.md':
    '---\nid: 1\ntitle: 小池\n---\n\n{1}泉眼{/1}無聲惜細流。\n\n## 注釋\n\n{1} meaning [泉眼][泉水的出口。]\n',
  'zhu.cham.md':
    '---\nbase: text.cham.md\ncontributor: 某人\nrole: annotator\n---\n\n## 注釋\n\n{1} commentary [註釋內容。]\n',
  'part-01.cham.md': '---\nid: p1\npart: 1\ntitle: 卷一\n---\n\n一。\n',
});
if ((piece.sections?.length ?? 0) !== 2) {
  throw new Error(`CHAM piece merge lost a section: ${piece.sections?.length}`);
}
if (piece.frontmatter?.genre !== 'poetry') {
  throw new Error(`CHAM piece did not inherit book.yaml genre: ${JSON.stringify(piece.frontmatter)}`);
}
if ((piece.parts?.length ?? 0) !== 1) {
  throw new Error(`CHAM piece lost its part: ${piece.parts?.length}`);
}
console.log('CHAM piece loader merged', piece.sections?.length, 'sections and', piece.parts?.length, 'part');
