/**
 * Typed TypeScript wrapper for the ceradoc-rs WASM engine.
 *
 * The wasm module exchanges JSON text; this wrapper loads the sealed
 * artifact once and exposes typed parse, transform, serialize, and
 * convert methods for AsciiDoc and Markdown.
 */
import init, {
  defaultArtifact as wasmDefaultArtifact,
  markdownFromCore as wasmMarkdownFromCore,
  markdownToCore as wasmMarkdownToCore,
  parse as wasmParse,
  parseMarkdown as wasmParseMarkdown,
  parseMarkdownToCore as wasmParseMarkdownToCore,
  parseShape as wasmParseShape,
  parseToCore as wasmParseToCore,
  parseSelagraph as wasmParseSelagraph,
  parseSelagraphToCore as wasmParseSelagraphToCore,
  serializeCoreToSelagraph as wasmSerializeCoreToSelagraph,
  convertSelagraphToMarkdown as wasmConvertSelagraphToMarkdown,
  convertSelagraphToAsciidoc as wasmConvertSelagraphToAsciidoc,
  parseLatex as wasmParseLatex,
  parseLatexToCore as wasmParseLatexToCore,
  serializeCoreToLatex as wasmSerializeCoreToLatex,
  convertLatexToMarkdown as wasmConvertLatexToMarkdown,
  convertLatexToAsciidoc as wasmConvertLatexToAsciidoc,
  parseRst as wasmParseRst,
  parseRstToCore as wasmParseRstToCore,
  serializeCoreToRst as wasmSerializeCoreToRst,
  convertRstToMarkdown as wasmConvertRstToMarkdown,
  convertRstToAsciidoc as wasmConvertRstToAsciidoc,
  parseCham as wasmParseCham,
  parseChamToCore as wasmParseChamToCore,
  chamToCore as wasmChamToCore,
  chamFromCore as wasmChamFromCore,
  serializeChamModel as wasmSerializeChamModel,
  serializeCoreToCham as wasmSerializeCoreToCham,
  toCham as wasmToCham,
  convertChamToMarkdown as wasmConvertChamToMarkdown,
  convertChamToAsciidoc as wasmConvertChamToAsciidoc,
  oscalFromCore as wasmOscalFromCore,
  coreToOscal as wasmCoreToOscal,
  parseOdtToCore as wasmParseOdtToCore,
  parseDocxToCore as wasmParseDocxToCore,
  coreToDocx as wasmCoreToDocx,
  parseHtmlToCore as wasmParseHtmlToCore,
  coreToHtml as wasmCoreToHtml,
  convertAsciidocToHtml as wasmConvertAsciidocToHtml,
  convertMarkdownToHtml as wasmConvertMarkdownToHtml,
  convertSelagraphToHtml as wasmConvertSelagraphToHtml,
  convertLatexToHtml as wasmConvertLatexToHtml,
  convertRstToHtml as wasmConvertRstToHtml,
  convertChamToHtml as wasmConvertChamToHtml,
  coreToMirror as wasmCoreToMirror,
  serializeCoreToAdoc as wasmSerializeCoreToAdoc,
  serializeCoreToAsciidoc as wasmSerializeCoreToAsciidoc,
  serializeCoreToMarkdown as wasmSerializeCoreToMarkdown,
  serializeMarkdown as wasmSerializeMarkdown,
  convertAsciidocToMarkdown as wasmConvertAsciidocToMarkdown,
  convertMarkdownToAsciidoc as wasmConvertMarkdownToAsciidoc,
  convertMany as wasmConvertMany,
  toAdoc as wasmToAdoc,
  needsProvides as wasmNeedsProvides,
  nodeNeedsProvides as wasmNodeNeedsProvides,
  diffCore as wasmDiffCore,
  lmlImport as wasmLmlImport,
  lmlDescribe as wasmLmlDescribe,
  lmlFill as wasmLmlFill,
  lmlMaterialize as wasmLmlMaterialize,
  lmlValidate as wasmLmlValidate,
  lmlSchemaJson as wasmLmlSchemaJson,
  conformanceManifest as wasmConformanceManifest,
  conformanceCompare as wasmConformanceCompare,
  conformanceCanonical as wasmConformanceCanonical,
} from '../pkg/ceradoc.js';
import type { InitInput } from '../pkg/ceradoc.js';
import type {
  AdocModel,
  ChamModel,
  CoreModel,
  LatexModel,
  MdModel,
  RstModel,
  SelagraphModel,
} from './models_gen.d';

/** Optional override for loading `ceradoc_bg.wasm` (browser URL, bytes, module). */
export type WasmInit =
  | InitInput
  | { module_or_path: InitInput | Promise<InitInput> };

/** A raw capture tree: engine terminals arrive position-annotated. */
export type RawTree = unknown;

/**
 * The inflated model tree: wire JSON matching one of the shared model
 * schema layers (AsciiDoc/CoreModel/Markdown/Selagraph/LaTeX/reStructuredText/
 * CHAM format models).
 */
export type InflatedTree = AdocModel | CoreModel | MdModel | LaneModel;

/**
 * A format-model document from one of the four PARG-backed extra lanes
 * (Selagraph, LaTeX, reStructuredText, CHAM), typed from the shared model
 * schema by `ceradoc/codegen/generate_models.rb`.
 */
export type LaneModel = SelagraphModel | LatexModel | RstModel | ChamModel;

/** A Mirror node tree: the ProseMirror-compatible JSON projection of the
 * CoreModel hub (`coreToMirror`). Serializer-side only — there is no Mirror
 * parse lane. */
export type MirrorModel = { type: string } & Record<string, unknown>;

/** Formats this build converts between. */
export type Format = 'asciidoc' | 'markdown' | 'selagraph' | 'latex' | 'rst';

/** One batch conversion request: a document, its source format and its
 * target format. Every pair of the five formats converts. */
export interface ConvertRequest {
  input: string;
  from: Format;
  to: Format;
}

/** A per-item batch failure: a machine-readable code (`unsupported_conversion`
 * for an unknown format, `conversion_failed` for a failed conversion) and a
 * message. */
export interface ConvertError {
  code: string;
  message: string;
}

/** One batch conversion result: `ok` plus the output, or the error. */
export type ConvertResult =
  | { ok: true; output: string }
  | { ok: false; error: ConvertError };

/** A model object or its JSON text, accepted by every serialize/transform call. */
export type ModelInput<T> = T | string;

/** One vector entry listed in the sealed vector corpus manifest. */
export interface ConformanceEntry {
  id: string;
  layer: 'hub' | 'format-model';
  format: string;
  input: string;
  sealed: { json: string; yaml: string };
  sha256: { input: string; json: string; yaml: string };
}

/** One format's native reach: whether the engine reaches each layer
 * (`parse` names the format-model lane, `hub` the CoreModel lane, `mirror`
 * the serializer-only CoreModel -> Mirror lane; present only for the formats
 * that seal Mirror vectors). */
export interface ConformanceReach {
  parse: boolean;
  hub: boolean;
  mirror?: boolean;
}

/** Coverage of one (format, layer) lane, generated from the manifest's
 * `native_reach`. A lane that is not covered is never a pass. */
export interface ConformanceLane {
  format: string;
  layer: 'hub' | 'format-model' | 'mirror';
  covered: boolean;
  vectors: number;
}

/** The parsed sealed vector corpus manifest with its generated coverage statement. */
export interface ConformanceManifest {
  schema: number;
  /** Native reach per format (`parse` = format-model, `hub` = CoreModel). */
  native_reach: Record<string, ConformanceReach>;
  /** The derived per-format view: formats whose every layer is native. */
  native_lane_formats: string[];
  lanes: ConformanceLane[];
  coverage: string[];
  entries: ConformanceEntry[];
}

/** The first diverging node between the sealed model and a runtime's model. */
export interface ConformanceDiff {
  equal: boolean;
  path?: string;
  runtime?: string;
  sealed?: string;
}

/** A bibliography citation need: target anchor id and optional clause locator. */
export interface BibNeed {
  id: string;
  clause?: string | null;
}

/** What a node references. */
export interface Needs {
  anchors?: string[] | null;
  bib?: BibNeed[] | null;
}

/** A clause a node provides: canonical id and document-local ordered key. */
export interface ProvidesClause {
  id: string;
  clause: string;
}

/** What a node anchors. */
export interface Provides {
  clause?: ProvidesClause[] | null;
}

/** One node's entry in the needs/provides view. */
export interface NeedsProvidesEntry {
  id?: string;
  needs: Needs;
  provides: Provides;
}

/** Document-level needs/provides view, keyed by node id. */
export interface NeedsProvides {
  nodes: NeedsProvidesEntry[];
}

/** The OSCAL catalog model (`Ceradoc::Oscal.to_catalog(core).to_hash`):
 * the deterministic `uuid` plus the catalog's metadata, groups and controls. */
export interface OscalCatalog {
  uuid: string;
  metadata?: Record<string, unknown>;
  groups?: unknown[];
  controls?: unknown[];
  [key: string]: unknown;
}

/** Options for `coreToOscal`: the output serialization format (`yaml`
 * default), pretty-printed vs compact JSON, and an explicit catalog
 * `uuid` overriding the document-derived one. */
export interface OscalSerializeOptions {
  format?: 'yaml' | 'json' | 'xml';
  pretty?: boolean;
  uuid?: string;
}

/** One semantic-diff change (#50): where it sits, what happened, the
 * CoreModel class and the before/after summaries (text where the element
 * has text). `from_path` carries the old path of a `moved` element. */
export interface DiffChange {
  path: string;
  kind: 'added' | 'removed' | 'changed' | 'moved';
  element_class: string;
  before?: string;
  after?: string;
  from_path?: string;
}

/** The semantic diff report: the ordered changes; `changes` is always
 * present, empty when the documents are semantically equal. */
export interface DiffReport {
  changes: DiffChange[];
}

/** One attribute slot of an imported LML class. */
export interface LmlAttribute {
  name: string;
  type?: string | null;
  resolved_type?: { kind: string; name: string; element?: unknown } | null;
  required?: boolean;
  optional?: boolean;
  collection?: boolean;
  cardinality?: { min?: string; max?: string } | null;
  literal?: boolean;
  default?: unknown;
  values?: string[];
  pattern?: string | null;
  xml_role?: string | null;
  render_nil?: boolean;
  definition?: string | null;
  [key: string]: unknown;
}

/** One class of an imported LML vocabulary (`lmlDescribe`). */
export interface LmlClass {
  name: string;
  parent?: string | null;
  abstract?: boolean;
  attributes: LmlAttribute[];
  xml_mappings?: unknown[];
  key_value_mappings?: unknown[];
  [key: string]: unknown;
}

/** The sealed vocabulary table (`lmlImport`) of one LML model schema. */
export interface LmlVocabulary {
  format: string;
  model?: string | null;
  checksum?: string;
  namespaces?: { name?: string | null; uri?: string | null; prefix?: string | null }[];
  classes: LmlClass[];
  enums?: unknown[];
  data_types?: unknown[];
  primitives?: unknown[];
  document?: unknown;
  [key: string]: unknown;
}

/** One validation diagnostic (`lmlValidate`). */
export interface LmlDiagnostic {
  code: string;
  severity: string;
  message: string;
  path?: string | null;
  attribute?: string | null;
}

export interface CeradocEngine {
  /** The raw capture tree (the Ruby GrammarBackend.parse surface). */
  parseShape(entry: string, input: string): RawTree;
  /** Parse + inflate through the embedded model-bindings table. */
  parse(entry: string, input: string): InflatedTree;
  /** Parse AsciiDoc input into the AsciiDoc format model. */
  parseAsciidoc(input: string): AdocModel;
  /** Parse Markdown input into the Markdown format model. */
  parseMarkdown(input: string): MdModel;
  /** Parse AsciiDoc input into the CoreModel hub. */
  parseToCore(input: string): CoreModel;
  /** Parse Markdown input into the CoreModel hub. */
  parseMarkdownToCore(input: string): CoreModel;
  /** Parse AsciiDoc input and serialize back to AsciiDoc. */
  toAdoc(input: string): string;
  /** Transform a Markdown format model to the CoreModel hub. */
  markdownToCore(formatModel: ModelInput<MdModel>): CoreModel;
  /** Transform a CoreModel hub to the Markdown format model. */
  markdownFromCore(core: ModelInput<CoreModel>): MdModel;
  /** Serialize a Markdown format model to Markdown text. */
  serializeMarkdown(formatModel: ModelInput<MdModel>): string;
  /** Serialize a CoreModel hub to AsciiDoc text. */
  serializeCoreToAdoc(core: ModelInput<CoreModel>): string;
  /** Serialize a CoreModel hub to AsciiDoc text (artifact-free lane). */
  serializeCoreToAsciidoc(core: ModelInput<CoreModel>): string;
  /** Serialize a CoreModel hub to Markdown text. */
  serializeCoreToMarkdown(core: ModelInput<CoreModel>): string;
  /** AsciiDoc -> Markdown bytes-in/bytes-out conversion. */
  convertAsciidocToMarkdown(input: string): string;
  /** Markdown -> AsciiDoc bytes-in/bytes-out conversion. */
  convertMarkdownToAsciidoc(input: string): string;
  /** Convert between AsciiDoc and Markdown text. */
  convert(input: string, from: Format, to: Format): string;
  /** Batch conversion: one result per request, in request order (#47). */
  convertMany(requests: ConvertRequest[]): ConvertResult[];
  /** Parse Selagraph input into the Selagraph format model. */
  parseSelagraph(input: string): SelagraphModel;
  /** Parse Selagraph input into the CoreModel hub. */
  parseSelagraphToCore(input: string): CoreModel;
  /** Serialize a CoreModel hub to Selagraph text. */
  serializeCoreToSelagraph(core: ModelInput<CoreModel>): string;
  /** Selagraph -> Markdown bytes-in/bytes-out conversion. */
  convertSelagraphToMarkdown(input: string): string;
  /** Selagraph -> AsciiDoc bytes-in/bytes-out conversion. */
  convertSelagraphToAsciidoc(input: string): string;
  /** Parse LaTeX input into the LaTeX format model. */
  parseLatex(input: string): LatexModel;
  /** Parse LaTeX input into the CoreModel hub. */
  parseLatexToCore(input: string): CoreModel;
  /** Serialize a CoreModel hub to LaTeX text. */
  serializeCoreToLatex(core: ModelInput<CoreModel>): string;
  /** LaTeX -> Markdown bytes-in/bytes-out conversion. */
  convertLatexToMarkdown(input: string): string;
  /** LaTeX -> AsciiDoc bytes-in/bytes-out conversion. */
  convertLatexToAsciidoc(input: string): string;
  /** Parse reStructuredText input into the RST format model. */
  parseRst(input: string): RstModel;
  /** Parse reStructuredText input into the CoreModel hub. */
  parseRstToCore(input: string): CoreModel;
  /** Serialize a CoreModel hub to reStructuredText text. */
  serializeCoreToRst(core: ModelInput<CoreModel>): string;
  /** reStructuredText -> Markdown bytes-in/bytes-out conversion. */
  convertRstToMarkdown(input: string): string;
  /** reStructuredText -> AsciiDoc bytes-in/bytes-out conversion. */
  convertRstToAsciidoc(input: string): string;
  /** Parse CHAM input into the CHAM format model. */
  parseCham(input: string): ChamModel;
  /** Parse CHAM input into the CoreModel hub. */
  parseChamToCore(input: string): CoreModel;
  /** Transform a CHAM format model to the CoreModel hub. */
  chamToCore(formatModel: ModelInput<ChamModel>): CoreModel;
  /** Transform a CoreModel hub to the CHAM format model. */
  chamFromCore(core: ModelInput<CoreModel>): ChamModel;
  /** Serialize a CHAM format model to CHAM text. */
  serializeChamModel(formatModel: ModelInput<ChamModel>): string;
  /** Serialize a CoreModel hub to CHAM text. */
  serializeCoreToCham(core: ModelInput<CoreModel>): string;
  /** Parse CHAM input and serialize back to CHAM text. */
  toCham(input: string): string;
  /** CHAM -> Markdown bytes-in/bytes-out conversion. */
  convertChamToMarkdown(input: string): string;
  /** CHAM -> AsciiDoc bytes-in/bytes-out conversion. */
  convertChamToAsciidoc(input: string): string;
  /** Project a CoreModel hub to the OSCAL catalog model. */
  oscalFromCore(core: ModelInput<CoreModel>): OscalCatalog;
  /** Serialize a CoreModel hub to OSCAL text (`yaml` default, `json`, `xml`). */
  coreToOscal(core: ModelInput<CoreModel>, options?: OscalSerializeOptions): string;
  /** Parse an ODT package (ZIP bytes) into the CoreModel hub. */
  parseOdtToCore(input: Uint8Array): CoreModel;
  /** Parse a DOCX package (ZIP bytes) into the CoreModel hub. */
  parseDocxToCore(input: Uint8Array): CoreModel;
  /** Serialize a CoreModel hub to DOCX package bytes. */
  coreToDocx(core: ModelInput<CoreModel>): Uint8Array;
  /** Parse HTML input into the CoreModel hub (moxml/leptris; HTML has no
   * format-model layer). */
  parseHtmlToCore(input: string): CoreModel;
  /** Serialize a CoreModel hub to HTML (moxml/leptris). */
  coreToHtml(core: ModelInput<CoreModel>): string;
  /** AsciiDoc -> HTML bytes-in/bytes-out conversion (moxml/leptris). */
  convertAsciidocToHtml(input: string): string;
  /** Markdown -> HTML bytes-in/bytes-out conversion (moxml/leptris). */
  convertMarkdownToHtml(input: string): string;
  /** Selagraph -> HTML bytes-in/bytes-out conversion (moxml/leptris). */
  convertSelagraphToHtml(input: string): string;
  /** LaTeX -> HTML bytes-in/bytes-out conversion (moxml/leptris). */
  convertLatexToHtml(input: string): string;
  /** reStructuredText -> HTML bytes-in/bytes-out conversion (moxml/leptris). */
  convertRstToHtml(input: string): string;
  /** CHAM -> HTML bytes-in/bytes-out conversion (moxml/leptris). */
  convertChamToHtml(input: string): string;
  /** Serialize a CoreModel hub to the Mirror node JSON (ProseMirror-compatible;
   * serializer-side only). */
  coreToMirror(core: ModelInput<CoreModel>): MirrorModel;
  /** Needs/provides view over a CoreModel hub. */
  needsProvides(core: ModelInput<CoreModel>): NeedsProvides;
  /** Needs/provides view over a single CoreModel node subtree. */
  nodeNeedsProvides(node: ModelInput<CoreModel>): NeedsProvidesEntry;
  /** Semantic diff of two CoreModel documents (#50): the ordered changes,
   * the same ones at the same paths as Ruby's `Ceradoc::Diff.compare`. */
  diffCore(a: ModelInput<CoreModel>, b: ModelInput<CoreModel>): DiffReport;
  /** Compile LML schema text into the sealed vocabulary table (#33). */
  lmlImport(lmlText: string): LmlVocabulary;
  /** One class's definition from an LML vocabulary table. */
  lmlDescribe(importTable: LmlVocabulary | string, className: string): LmlClass;
  /** Hydrate an instance of the class from a data JSON (the metadata block /
   * attribute map) and return its JSON wire. */
  lmlFill(
    importTable: LmlVocabulary | string,
    className: string,
    data: unknown,
  ): Record<string, unknown>;
  /** Fill an instance and serialize it through the model's own mappings as
   * `json`, `yaml`, `toml` or `xml`. */
  lmlMaterialize(
    importTable: LmlVocabulary | string,
    className: string,
    data: unknown,
    format: 'json' | 'yaml' | 'toml' | 'xml',
  ): string;
  /** Validate a data JSON against the imported class schema; `[]` when valid. */
  lmlValidate(
    importTable: LmlVocabulary | string,
    className: string,
    data: unknown,
  ): LmlDiagnostic[];
  /** The runtime's JSON Schema for the imported vocabulary (`root` empty for
   * the inferred root). */
  lmlSchemaJson(importTable: LmlVocabulary | string, root?: string): Record<string, unknown>;
}

function asJson<T>(value: ModelInput<T>): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function parseModel<T>(text: string): T {
  return JSON.parse(text) as T;
}

function isNodeRuntime(): boolean {
  const proc = (globalThis as { process?: { versions?: { node?: string } } }).process;
  return typeof proc?.versions?.node === 'string';
}

async function loadNodeWasm(): Promise<Uint8Array> {
  const dynamicImport = (specifier: string): Promise<Record<string, unknown>> =>
    import(/* webpackIgnore: true */ /* @vite-ignore */ specifier);
  const fs = (await dynamicImport('node:fs/promises')) as {
    readFile(path: string): Promise<Uint8Array>;
  };
  const url = (await dynamicImport('node:url')) as {
    fileURLToPath(fileUrl: string): string;
  };
  const path = (await dynamicImport('node:path')) as {
    dirname(path: string): string;
    join(...parts: string[]): string;
  };
  const dir = path.dirname(url.fileURLToPath(import.meta.url));
  return fs.readFile(path.join(dir, '..', 'pkg', 'ceradoc_bg.wasm'));
}

/**
 * Initialize the WASM core against a sealed artifact's JSON text.
 * The text must be the original sealed bytes — the engine verifies
 * the byte checksum before executing.
 *
 * In browsers the wasm binary is fetched relative to the module; in
 * Node it is read from the installed package's `pkg/` directory. Pass
 * `wasmInit` to supply a custom URL, bytes, or compiled module.
 */
/** Wrap a custom wasm handle in the `{ module_or_path }` form wasm-bindgen's
 * `init` expects (passing an `InitInput` directly is deprecated there). */
function toWasmInitArg(
  wasmInit: WasmInit,
): { module_or_path: InitInput | Promise<InitInput> } {
  if (
    typeof wasmInit === 'object' &&
    wasmInit !== null &&
    'module_or_path' in wasmInit
  ) {
    return wasmInit;
  }
  return { module_or_path: wasmInit };
}

export async function initCeradoc(
  artifactJson?: string,
  wasmInit?: WasmInit,
): Promise<CeradocEngine> {
  if (wasmInit !== undefined) {
    await init(toWasmInitArg(wasmInit));
  } else if (isNodeRuntime()) {
    await init({ module_or_path: await loadNodeWasm() });
  } else {
    await init();
  }
  const artifact = artifactJson ?? wasmDefaultArtifact();

  const engine: CeradocEngine = {
    parseShape(entry: string, input: string): RawTree {
      return JSON.parse(wasmParseShape(artifact, entry, input));
    },
    parse(entry: string, input: string): InflatedTree {
      return JSON.parse(wasmParse(artifact, entry, input));
    },
    parseAsciidoc(input: string): AdocModel {
      return JSON.parse(wasmParse(artifact, 'document', input)) as AdocModel;
    },
    parseMarkdown(input: string): MdModel {
      return parseModel<MdModel>(wasmParseMarkdown(input));
    },
    parseToCore(input: string): CoreModel {
      return parseModel<CoreModel>(wasmParseToCore(artifact, input));
    },
    parseMarkdownToCore(input: string): CoreModel {
      return parseModel<CoreModel>(wasmParseMarkdownToCore(input));
    },
    toAdoc(input: string): string {
      return wasmToAdoc(artifact, input);
    },
    markdownToCore(formatModel: ModelInput<MdModel>): CoreModel {
      return parseModel<CoreModel>(wasmMarkdownToCore(asJson(formatModel)));
    },
    markdownFromCore(core: ModelInput<CoreModel>): MdModel {
      return parseModel<MdModel>(wasmMarkdownFromCore(asJson(core)));
    },
    serializeMarkdown(formatModel: ModelInput<MdModel>): string {
      return wasmSerializeMarkdown(asJson(formatModel));
    },
    serializeCoreToAdoc(core: ModelInput<CoreModel>): string {
      return wasmSerializeCoreToAdoc(artifact, asJson(core));
    },
    serializeCoreToAsciidoc(core: ModelInput<CoreModel>): string {
      return wasmSerializeCoreToAsciidoc(asJson(core));
    },
    serializeCoreToMarkdown(core: ModelInput<CoreModel>): string {
      return wasmSerializeCoreToMarkdown(asJson(core));
    },
    convertAsciidocToMarkdown(input: string): string {
      return wasmConvertAsciidocToMarkdown(artifact, input);
    },
    convertMarkdownToAsciidoc(input: string): string {
      return wasmConvertMarkdownToAsciidoc(input);
    },
    parseSelagraph(input: string): SelagraphModel {
      return parseModel<SelagraphModel>(wasmParseSelagraph(input));
    },
    parseSelagraphToCore(input: string): CoreModel {
      return parseModel<CoreModel>(wasmParseSelagraphToCore(input));
    },
    serializeCoreToSelagraph(core: ModelInput<CoreModel>): string {
      return wasmSerializeCoreToSelagraph(asJson(core));
    },
    convertSelagraphToMarkdown(input: string): string {
      return wasmConvertSelagraphToMarkdown(input);
    },
    convertSelagraphToAsciidoc(input: string): string {
      return wasmConvertSelagraphToAsciidoc(input);
    },
    parseLatex(input: string): LatexModel {
      return parseModel<LatexModel>(wasmParseLatex(input));
    },
    parseLatexToCore(input: string): CoreModel {
      return parseModel<CoreModel>(wasmParseLatexToCore(input));
    },
    serializeCoreToLatex(core: ModelInput<CoreModel>): string {
      return wasmSerializeCoreToLatex(asJson(core));
    },
    convertLatexToMarkdown(input: string): string {
      return wasmConvertLatexToMarkdown(input);
    },
    convertLatexToAsciidoc(input: string): string {
      return wasmConvertLatexToAsciidoc(input);
    },
    parseRst(input: string): RstModel {
      return parseModel<RstModel>(wasmParseRst(input));
    },
    parseRstToCore(input: string): CoreModel {
      return parseModel<CoreModel>(wasmParseRstToCore(input));
    },
    serializeCoreToRst(core: ModelInput<CoreModel>): string {
      return wasmSerializeCoreToRst(asJson(core));
    },
    convertRstToMarkdown(input: string): string {
      return wasmConvertRstToMarkdown(input);
    },
    convertRstToAsciidoc(input: string): string {
      return wasmConvertRstToAsciidoc(input);
    },
    parseCham(input: string): ChamModel {
      return parseModel<ChamModel>(wasmParseCham(input));
    },
    parseChamToCore(input: string): CoreModel {
      return parseModel<CoreModel>(wasmParseChamToCore(input));
    },
    chamToCore(formatModel: ModelInput<ChamModel>): CoreModel {
      return parseModel<CoreModel>(wasmChamToCore(asJson(formatModel)));
    },
    chamFromCore(core: ModelInput<CoreModel>): ChamModel {
      return parseModel<ChamModel>(wasmChamFromCore(asJson(core)));
    },
    serializeChamModel(formatModel: ModelInput<ChamModel>): string {
      return wasmSerializeChamModel(asJson(formatModel));
    },
    serializeCoreToCham(core: ModelInput<CoreModel>): string {
      return wasmSerializeCoreToCham(asJson(core));
    },
    toCham(input: string): string {
      return wasmToCham(input);
    },
    convertChamToMarkdown(input: string): string {
      return wasmConvertChamToMarkdown(input);
    },
    convertChamToAsciidoc(input: string): string {
      return wasmConvertChamToAsciidoc(input);
    },
    oscalFromCore(core: ModelInput<CoreModel>): OscalCatalog {
      return parseModel<OscalCatalog>(wasmOscalFromCore(asJson(core)));
    },
    coreToOscal(core: ModelInput<CoreModel>, options: OscalSerializeOptions = {}): string {
      return wasmCoreToOscal(
        asJson(core),
        options.format ?? 'yaml',
        options.pretty ?? true,
        options.uuid ?? '',
      );
    },
    parseOdtToCore(input: Uint8Array): CoreModel {
      return parseModel<CoreModel>(wasmParseOdtToCore(input));
    },
    parseDocxToCore(input: Uint8Array): CoreModel {
      return parseModel<CoreModel>(wasmParseDocxToCore(input));
    },
    coreToDocx(core: ModelInput<CoreModel>): Uint8Array {
      return wasmCoreToDocx(asJson(core));
    },
    parseHtmlToCore(input: string): CoreModel {
      return parseModel<CoreModel>(wasmParseHtmlToCore(input));
    },
    coreToHtml(core: ModelInput<CoreModel>): string {
      return wasmCoreToHtml(asJson(core));
    },
    convertAsciidocToHtml(input: string): string {
      return wasmConvertAsciidocToHtml(artifact, input);
    },
    convertMarkdownToHtml(input: string): string {
      return wasmConvertMarkdownToHtml(input);
    },
    convertSelagraphToHtml(input: string): string {
      return wasmConvertSelagraphToHtml(input);
    },
    convertLatexToHtml(input: string): string {
      return wasmConvertLatexToHtml(input);
    },
    convertRstToHtml(input: string): string {
      return wasmConvertRstToHtml(input);
    },
    convertChamToHtml(input: string): string {
      return wasmConvertChamToHtml(input);
    },
    coreToMirror(core: ModelInput<CoreModel>): MirrorModel {
      return parseModel<MirrorModel>(wasmCoreToMirror(asJson(core)));
    },
    needsProvides(core: ModelInput<CoreModel>): NeedsProvides {
      return parseModel<NeedsProvides>(wasmNeedsProvides(asJson(core)));
    },
    nodeNeedsProvides(node: ModelInput<CoreModel>): NeedsProvidesEntry {
      return parseModel<NeedsProvidesEntry>(wasmNodeNeedsProvides(asJson(node)));
    },
    diffCore(a: ModelInput<CoreModel>, b: ModelInput<CoreModel>): DiffReport {
      return parseModel<DiffReport>(wasmDiffCore(asJson(a), asJson(b)));
    },
    lmlImport(lmlText: string): LmlVocabulary {
      return parseModel<LmlVocabulary>(wasmLmlImport(lmlText));
    },
    lmlDescribe(importTable: LmlVocabulary | string, className: string): LmlClass {
      return parseModel<LmlClass>(wasmLmlDescribe(asJson(importTable), className));
    },
    lmlFill(
      importTable: LmlVocabulary | string,
      className: string,
      data: unknown,
    ): Record<string, unknown> {
      return parseModel<Record<string, unknown>>(
        wasmLmlFill(asJson(importTable), className, asJson(data)),
      );
    },
    lmlMaterialize(
      importTable: LmlVocabulary | string,
      className: string,
      data: unknown,
      format: 'json' | 'yaml' | 'toml' | 'xml',
    ): string {
      return wasmLmlMaterialize(asJson(importTable), className, asJson(data), format);
    },
    lmlValidate(
      importTable: LmlVocabulary | string,
      className: string,
      data: unknown,
    ): LmlDiagnostic[] {
      return parseModel<LmlDiagnostic[]>(
        wasmLmlValidate(asJson(importTable), className, asJson(data)),
      );
    },
    lmlSchemaJson(
      importTable: LmlVocabulary | string,
      root = '',
    ): Record<string, unknown> {
      return parseModel<Record<string, unknown>>(
        wasmLmlSchemaJson(asJson(importTable), root),
      );
    },
    convert(input: string, from: Format, to: Format): string {
      if (from === 'asciidoc' && to === 'markdown') {
        return engine.convertAsciidocToMarkdown(input);
      }
      if (from === 'markdown' && to === 'asciidoc') {
        return engine.convertMarkdownToAsciidoc(input);
      }
      if (from === 'asciidoc' && to === 'asciidoc') {
        return engine.toAdoc(input);
      }
      if (from === 'markdown' && to === 'markdown') {
        return engine.serializeMarkdown(engine.parseMarkdown(input));
      }
      if (from === 'selagraph' && to === 'markdown') {
        return engine.convertSelagraphToMarkdown(input);
      }
      if (from === 'selagraph' && to === 'asciidoc') {
        return engine.convertSelagraphToAsciidoc(input);
      }
      if (from === 'latex' && to === 'markdown') {
        return engine.convertLatexToMarkdown(input);
      }
      if (from === 'latex' && to === 'asciidoc') {
        return engine.convertLatexToAsciidoc(input);
      }
      if (from === 'rst' && to === 'markdown') {
        return engine.convertRstToMarkdown(input);
      }
      if (from === 'rst' && to === 'asciidoc') {
        return engine.convertRstToAsciidoc(input);
      }
      throw new Error(`unsupported conversion: ${from} -> ${to}`);
    },
    convertMany(requests: ConvertRequest[]): ConvertResult[] {
      return parseModel<ConvertResult[]>(wasmConvertMany(artifact, JSON.stringify(requests)));
    },
  };
  return engine;
}

/** Parse the sealed vector corpus manifest (`manifest.yml`) and return it
 * with the coverage statement generated from `native_reach`, per (format,
 * layer) (#670, ceradoc-ruby#689). Call after `initCeradoc()`. */
export function conformanceManifest(manifestYml: string): ConformanceManifest {
  return parseModel<ConformanceManifest>(wasmConformanceManifest(manifestYml));
}

/** Compare a runtime's materialized model with the sealed model; reports
 * the first diverging node path (`equal: true` when they agree) (#670).
 * Call after `initCeradoc()`. */
export function conformanceCompare(expectedJson: string, actualJson: string): ConformanceDiff {
  return parseModel<ConformanceDiff>(wasmConformanceCompare(expectedJson, actualJson));
}

/** Canonical form of a model JSON text: sorted-key compact JSON, the shared
 * canonical output compared against the sealed vectors (#670).
 * Call after `initCeradoc()`. */
export function conformanceCanonical(jsonText: string): string {
  return wasmConformanceCanonical(jsonText);
}
