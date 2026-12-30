# ceradoc

TypeScript/WASM binding for the Ceradoc document engine. It parses AsciiDoc,
Markdown, Selagraph, LaTeX, reStructuredText, CHAM and HTML through the shared
sealed-PARG engine (`ceradoc-rs`), exposes the typed format models and
CoreModel hub, and converts between the lanes and to HTML in the browser,
Node or an edge runtime.

The package is published to npm as `ceradoc`. The Rust engine lives in
[`ceradoc/ceradoc-rs`](https://github.com/ceradoc/ceradoc-rs); the Ruby and
Python bindings are [`ceradoc-ruby`](https://github.com/ceradoc/ceradoc-ruby)
and [`ceradoc-py`](https://github.com/ceradoc/ceradoc-py).

## Install

```bash
npm install ceradoc
```

The package ships the compiled WebAssembly binary; no Rust toolchain is
needed.

## Quick start

`initCeradoc()` needs no arguments: the sealed AsciiDoc grammar artifact is
bundled into the package.

```ts
import { initCeradoc } from 'ceradoc';

const ceradoc = await initCeradoc();

const core = ceradoc.parseToCore('= Title\n\nHello world.\n');
console.log(core.type); // "DocumentElement"

const markdown = ceradoc.convertAsciidocToMarkdown('= Title\n\nHello world.\n');
console.log(markdown); // "# Title\n\n\n\nHello world."
```

The same API works in Node and browsers. The wrapper fetches `ceradoc_bg.wasm`
relative to the module in browsers and reads it from the installed package in
Node. To pin a different sealed artifact, pass its JSON text as the first
argument; the engine verifies the artifact checksum before running:

```ts
const ceradoc = await initCeradoc(customArtifactText);
```

To control wasm loading yourself, pass a custom init input as the second
argument:

```ts
import wasmUrl from 'ceradoc/pkg/ceradoc_bg.wasm?url';
const ceradoc = await initCeradoc(undefined, wasmUrl);
```

## Browser and edge runtimes

`initCeradoc(artifactJson?, wasmInit?)` decides how `ceradoc_bg.wasm` is
loaded:

- with `wasmInit` given: `wasmInit` is wrapped as `{ module_or_path }` (its
  current wasm-bindgen form) and passed to `init`, after which the first
  argument is the artifact JSON text (`undefined` for the bundled AsciiDoc
  artifact); a `{ module_or_path }` object is passed through as-is;
- without `wasmInit` under Node: `ceradoc_bg.wasm` is read from the installed
  package's `pkg/` directory;
- without `wasmInit` in a browser: the wasm binary is fetched relative to the
  module.

`WasmInit` accepts a URL, a `RequestInfo`, a `Response`, bytes
(`BufferSource` / `Uint8Array`), a compiled `WebAssembly.Module`, or
`{ module_or_path }` wrapping any of those (or a promise of one).

**Bundlers (Vite, webpack, Rollup).** Let the bundler emit the wasm as an
asset and pass its URL:

```ts
import wasmUrl from 'ceradoc/pkg/ceradoc_bg.wasm?url'; // Vite
import { initCeradoc } from 'ceradoc';

const ceradoc = await initCeradoc(undefined, wasmUrl);
```

or import the bytes (`?arrayBuffer` / `new URL(..., import.meta.url)` +
`fetch`) and pass the `Uint8Array`.

**Cloudflare Workers.** Import the wasm as a compiled module (wrangler's
`CompiledWasm` rule turns the import into a `WebAssembly.Module`) and pass it
as `wasmInit`:

```toml
# wrangler.toml
rules = [
  { type = "CompiledWasm", globs = ["**/*.wasm"], fallthrough = true }
]
```

```ts
import wasmModule from 'ceradoc/pkg/ceradoc_bg.wasm';
import { initCeradoc } from 'ceradoc';

export default {
  async fetch(): Promise<Response> {
    const ceradoc = await initCeradoc(undefined, wasmModule);
    const html = ceradoc.convertAsciidocToHtml('= Hello\n\nWorld.\n');
    return new Response(html, { headers: { 'content-type': 'text/html' } });
  },
};
```

Pass `wasmInit` explicitly in Workers even when `nodejs_compat` is enabled:
the no-`wasmInit` loader checks for a Node runtime (`process.versions.node`)
and would otherwise try to read the wasm from the filesystem.

## API

`initCeradoc(artifactJson?, wasmInit?)` returns an engine object:

| Method | Input | Output |
| --- | --- | --- |
| `parseShape(entry, input)` | grammar entry + source text | raw capture tree |
| `parse(entry, input)` | grammar entry + source text | inflated format model |
| `parseAsciidoc(input)` | AsciiDoc text | `AdocModel` |
| `parseMarkdown(input)` | Markdown text | `MdModel` |
| `parseToCore(input)` | AsciiDoc text | `CoreModel` |
| `parseMarkdownToCore(input)` | Markdown text | `CoreModel` |
| `toAdoc(input)` | AsciiDoc text | AsciiDoc text |
| `markdownToCore(model)` | `MdModel` or JSON text | `CoreModel` |
| `markdownFromCore(core)` | `CoreModel` or JSON text | `MdModel` |
| `serializeMarkdown(model)` | `MdModel` or JSON text | Markdown text |
| `serializeCoreToAdoc(core)` | `CoreModel` or JSON text | AsciiDoc text |
| `serializeCoreToAsciidoc(core)` | `CoreModel` or JSON text | AsciiDoc text (artifact-free) |
| `serializeCoreToMarkdown(core)` | `CoreModel` or JSON text | Markdown text |
| `convertAsciidocToMarkdown(input)` | AsciiDoc text | Markdown text |
| `convertMarkdownToAsciidoc(input)` | Markdown text | AsciiDoc text |
| `convert(input, from, to)` | text + `'asciidoc' \| 'markdown' \| 'selagraph' \| 'latex' \| 'rst'` | converted text |
| `convertMany(requests)` | list of `{input, from, to}` | list of `{ok: true, output}` or `{ok: false, error: {code, message}}` |
| `diffCore(a, b)` | two `CoreModel`s or JSON texts | `DiffReport`: `{changes: DiffChange[]}` |
| `lmlImport(lmlText)` | LML schema text | `LmlVocabulary`: sealed vocabulary table (`format`, `checksum`, `classes`, …) |
| `lmlDescribe(import, className)` | vocabulary table or JSON, class name | `LmlClass` |
| `lmlFill(import, className, data)` | vocabulary table, class, data object or JSON | the hydrated JSON wire object |
| `lmlMaterialize(import, className, data, format)` | as above + `'json' \| 'yaml' \| 'toml' \| 'xml'` | serialized instance text |
| `lmlValidate(import, className, data)` | vocabulary table, class, data | `LmlDiagnostic[]` (`[]` when valid) |
| `lmlSchemaJson(import, root?)` | vocabulary table, schema root | the runtime's JSON Schema object |

The four PARG-backed lanes each parse through their own grammar, so their
methods build the engine from the artifact bundled for that lane:

| Method | Input | Output |
| --- | --- | --- |
| `parseSelagraph(input)` | Selagraph text | `SelagraphModel` |
| `parseSelagraphToCore(input)` | Selagraph text | `CoreModel` |
| `serializeCoreToSelagraph(core)` | `CoreModel` or JSON text | Selagraph text |
| `convertSelagraphToMarkdown(input)` | Selagraph text | Markdown text |
| `convertSelagraphToAsciidoc(input)` | Selagraph text | AsciiDoc text |
| `convertSelagraphToHtml(input)` | Selagraph text | HTML text |
| `parseLatex(input)` | LaTeX text | `LatexModel` |
| `parseLatexToCore(input)` | LaTeX text | `CoreModel` |
| `serializeCoreToLatex(core)` | `CoreModel` or JSON text | LaTeX text |
| `convertLatexToMarkdown(input)` | LaTeX text | Markdown text |
| `convertLatexToAsciidoc(input)` | LaTeX text | AsciiDoc text |
| `convertLatexToHtml(input)` | LaTeX text | HTML text |
| `parseRst(input)` | reStructuredText text | `RstModel` |
| `parseRstToCore(input)` | reStructuredText text | `CoreModel` |
| `serializeCoreToRst(core)` | `CoreModel` or JSON text | reStructuredText text |
| `convertRstToMarkdown(input)` | reStructuredText text | Markdown text |
| `convertRstToAsciidoc(input)` | reStructuredText text | AsciiDoc text |
| `convertRstToHtml(input)` | reStructuredText text | HTML text |
| `parseCham(input)` | CHAM text | `ChamModel` |
| `parseChamToCore(input)` | CHAM text | `CoreModel` |
| `chamToCore(model)` | `ChamModel` or JSON text | `CoreModel` |
| `chamFromCore(core)` | `CoreModel` or JSON text | `ChamModel` |
| `serializeChamModel(model)` | `ChamModel` or JSON text | CHAM text |
| `serializeCoreToCham(core)` | `CoreModel` or JSON text | CHAM text |
| `toCham(input)` | CHAM text | CHAM text |
| `convertChamToMarkdown(input)` | CHAM text | Markdown text |
| `convertChamToAsciidoc(input)` | CHAM text | AsciiDoc text |
| `convertChamToHtml(input)` | CHAM text | HTML text |
| `parseHtmlToCore(input)` | HTML text | `CoreModel` |
| `coreToHtml(core)` | `CoreModel` or JSON text | HTML text |
| `convertAsciidocToHtml(input)` | AsciiDoc text | HTML text |
| `convertMarkdownToHtml(input)` | Markdown text | HTML text |
| `coreToMirror(core)` | `CoreModel` or JSON text | `MirrorModel` (ProseMirror-compatible JSON) |

OSCAL catalog serialization (CoreModel hub in, OSCAL text out):

| Method | Input | Output |
| --- | --- | --- |
| `oscalFromCore(core)` | `CoreModel` or JSON text | `OscalCatalog` |
| `coreToOscal(core, options?)` | `CoreModel` or JSON text + `{ format?: 'yaml' \| 'json' \| 'xml', pretty?: boolean, uuid?: string }` | OSCAL text |

`coreToOscal` mirrors `Ceradoc.serialize(core, to: :oscal, format:, pretty:,
uuid:)`: the catalog `uuid` is the explicit `uuid` when given, else read from
the document's `uuid` attribute, else seeded deterministically from the
document; `pretty` selects compact or indented JSON (default `true`). OSCAL is
a serializer-only lane — there is no OSCAL parser.

The two container formats parse their OPC ZIP package directly to CoreModel
(ceradoc-rs#31); ODT is input-only, DOCX also serializes a package:

| Method | Input | Output |
| --- | --- | --- |
| `parseOdtToCore(input)` | ODT package bytes | `CoreModel` |
| `parseDocxToCore(input)` | DOCX package bytes | `CoreModel` |
| `coreToDocx(core)` | `CoreModel` or JSON text | DOCX package bytes |

HTML has no format-model lane: the engine parses HTML through moxml-rs +
leptris-rs straight to the `CoreModel` hub and serializes the hub back with
the same lane (ceradoc/ceradoc-rs#31, available on `wasm32`). Every lane
also converts to HTML bytes-in/bytes-out (`convertAsciidocToHtml`,
`convertMarkdownToHtml`, `convertSelagraphToHtml`, `convertLatexToHtml`,
`convertRstToHtml`, `convertChamToHtml`) through the same hub → HTML
serializer. Mirror is serializer-side only: `coreToMirror` projects the
`CoreModel` hub to the Mirror node tree, and there is no Mirror parse lane.

Batch conversion (#47, ceradoc-ruby#674): `convertMany(requests)` converts a
list of `{input, from, to}` documents in one call and returns one
`ConvertResult` per request, in request order. `from` and `to` name the five
format lanes (`asciidoc`, `markdown`, `selagraph`, `latex`, `rst`, matched
case-insensitively with the Ruby format catalog's aliases `adoc`,
`md`/`mdown`/`mkd`, `sel`, `tex`, `restructuredtext`); every pair of the five
is routed through the CoreModel hub. A request naming an unknown format is an
`unsupported_conversion` item error and a document the target lane cannot
model is a `conversion_failed` item error: a failing item is plain data
(`{ok: false, error: {code, message}}`), never an exception. `html` stays a
single-document lane and is not a batch format.

Semantic diff (#50, ceradoc-ruby#707): `diffCore(a, b)` compares two
CoreModel documents by meaning and returns a `DiffReport` — the same
changes at the same paths as Ruby's `Ceradoc::Diff.compare`
(`ceradoc diff --format json`). Each `DiffChange` is
`{path, kind, element_class, before?, after?, from_path?}` with `kind` one of
`added`, `removed`, `changed` or `moved` (nil/empty fields are omitted;
`from_path` only for `moved`). The children of every container are aligned
with an LCS over element class + summary text + container-child count:
identical keys left out of order are `moved`, the remaining same-class pairs
in order are `changed`, the rest `added`/`removed`. `changed` compares the
element's own declared attributes with the volatile `source_line` excluded,
so a reformatted document has no changes. Paths are `/`-separated `name[n]`
segments in the query-selector spelling (`section[1]/paragraph[2]`,
`table[1]/table_row[2]/table_cell[1]`), indexing the new document (`removed`
indexes the old one). `changes` is always present, empty when the documents
are semantically equal; invalid JSON throws.

LML model-schema lane (#33, ceradoc-ruby#635): `lmlImport(lmlText)` compiles
LML schema text through the engine's LML runtime (lutaml-rs; no LML is parsed
in TypeScript) into the sealed vocabulary table — namespaces, classes with
their attributes, enums, data types, mappings, the LML transfer document and
a `sha256:` `checksum`. `lmlDescribe(import, className)` reads one class's
entry from that same table; `lmlFill` hydrates a data object as the class;
`lmlMaterialize` serializes it through the model's own mappings (`json`,
`yaml`, `toml`, `xml`); `lmlValidate` returns `LmlDiagnostic[]` with stable
codes (`unknown_class`, `unknown_attribute`, `required_attribute`,
`cardinality_violation`, `enum_violation`, `pattern_mismatch`,
`type_mismatch`), `[]` when valid; `lmlSchemaJson` exposes the runtime's JSON
Schema. The shared fixture `tests/fixtures/lml_import.json` is replayed by
`examples/lml-node.mjs`.

Model types live in `ceradoc`'s generated declarations
(`src/models_gen.d.ts`, generated from the shared model schema by
`ceradoc/codegen/generate_models.rb`): `CoreModel`, `AdocModel`, `MdModel`,
and the four lane models `SelagraphModel`, `LatexModel`, `RstModel` and
`ChamModel` (each a discriminated union of its layer's node interfaces).
`LaneModel` is the union of the four lane models. Every model-returning
method returns the parsed TypeScript objects, while serialize/convert methods
return strings.

Module-level conformance helpers (shared with the Rust and Python runners,
#670; call them after `initCeradoc()`):

| Function | Input | Output |
| --- | --- | --- |
| `conformanceManifest(manifestYml)` | corpus `manifest.yml` text | `ConformanceManifest` + generated coverage |
| `conformanceCompare(expectedJson, actualJson)` | sealed + runtime model JSON | `ConformanceDiff` (first diverging node path) |
| `conformanceCanonical(jsonText)` | model JSON | sorted-key canonical JSON |

## Cross-runtime conformance

`examples/conformance-node.mjs` replays the sealed parity vector corpus from
`ceradoc-ruby` through the WASM package under Node at each sealed layer
(`hub`, `format-model` and the serializer-only `mirror`). Coverage is decided per (format, layer) from the
manifest's `native_reach`, and a lane without a native lane is reported as
"not covered", never as a pass:

```bash
npm run build
node examples/conformance-node.mjs --ref main --report conformance-report.json
node examples/conformance-node.mjs --vectors /path/to/ceradoc-ruby/roundtrip/vectors
```

Every native lane is replayed through the WASM engine: AsciiDoc, Markdown,
Selagraph, LaTeX and reStructuredText at both the format-model and hub layers,
CHAM at both layers, the `mirror` lane for AsciiDoc/Markdown/HTML, HTML at
the hub layer, and the DOCX/ODT container lanes (1020 sealed vectors in the
vendored corpus). The `roundtrip/vectors/` directory in this repository is
the corpus vendored from `ceradoc-ruby` (manifest and checksums included), so
`node examples/conformance-node.mjs` with no arguments replays it directly.

`--ref <commit|tag|branch>` fetches `roundtrip/vectors/` from `ceradoc-ruby`
at that ref so every runtime tests the identical corpus. The coverage
statement is generated from the manifest's `native_reach` (`parse` names the
format-model lane, `hub` the CoreModel lane, `mirror` the CoreModel -> Mirror
serializer lane): a parse-only format runs its format-model vectors and has
its hub vectors reported as not covered. A
failure names the vector id and the diverging node path, and the JSON report
is the nightly drift artifact (`conformance-nightly.yml`).

## Examples

- `examples/parse-node.mjs` — parse a small document through the raw wasm API.
- `examples/parity-node.mjs` — full cross-runtime parity against the sealed
  AsciiDoc vector corpus (raw trees, inflated models, and AsciiDoc/Markdown
  conversion).
- `examples/conformance-node.mjs` — replay the sealed parity vector corpus
  cross-runtime.
- `examples/lane-parity-node.mjs` — sealed-vector parity for the Selagraph,
  LaTeX, reStructuredText and CHAM lanes (hub vectors: `to_core`, canonical
  serialize and the canonical `parse -> CoreModel -> serialize -> parse`
  fixed point; format-model vectors: `parseSelagraph` / `parseLatex` /
  `parseRst` / `parseCham`) and the ODT/DOCX container lanes.
- `examples/html-mirror-node.mjs` — HTML and Mirror lane parity: HTML parse
  and serialize, the per-lane HTML conversions, and the Mirror projection.
- `examples/wasm-init-node.mjs` — custom wasm loading paths for edge runtimes
  and bundlers: a compiled `WebAssembly.Module`, raw bytes, and
  `{ module_or_path }` passed as `wasmInit`.
- `examples/oscal-parity-node.mjs` — OSCAL catalog serializer parity.
- `examples/convert-node.mjs` — use the typed wrapper to parse, transform, and
  convert documents.
- `examples/batch-node.mjs` — replay the shared mixed-batch fixture through
  `convertMany` (#47).
- `examples/diff-node.mjs` — replay the shared semantic-diff fixture through
  `diffCore` (#50).
- `examples/lml-node.mjs` — replay the shared LML fixture through `lmlImport`
  / `lmlDescribe` / `lmlFill` / `lmlMaterialize` / `lmlValidate` /
  `lmlSchemaJson` (#33).

## Development

```bash
npm install
npm run build      # wasm-pack (wasm32-unknown-unknown) + tsc
npm run parity     # full-vector parity against the sealed fixtures
npm run conformance -- --ref main
```

The generated wasm bindings are in `pkg/`, the TypeScript output in `dist/`.
The CI workflow runs the same build and parity suite.
