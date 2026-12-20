/**
 * The typed TS wrapper for the ceradoc-rs WASM build (#390 stage 3).
 *
 * The wasm module speaks JSON text; this wrapper loads the artifact
 * once and exposes typed parse functions. The browser/Node parse demo
 * (examples/parse-node.mjs) runs this end to end against the
 * repository's sealed artifact.
 */
import init, { parse as wasmParse, parseShape as wasmParseShape } from '../pkg/ceradoc.js';
import type { AdocModel, CoreModel, MdModel } from './models_gen.d';

/** A raw capture tree: engine terminals arrive position-annotated. */
export type RawTree = unknown;

/**
 * The inflated model tree: wire JSON matching one of the shared model
 * schema layers (AsciiDoc/CoreModel/Markdown format models).
 */
export type InflatedTree = AdocModel | CoreModel | MdModel;

export interface CeradocRs {
  /** The raw capture tree (the Ruby GrammarBackend.parse surface). */
  parseShape(entry: string, input: string): RawTree;
  /** Parse + inflate through the embedded model-bindings table. */
  parse(entry: string, input: string): InflatedTree;
}

/**
 * Initialize the WASM core against a sealed artifact's JSON text.
 * The text must be the original sealed bytes — the engine verifies
 * the byte checksum before executing.
 */
export async function initCeradoc(artifactJson: string): Promise<CeradocRs> {
  await init();
  return {
    parseShape(entry: string, input: string): RawTree {
      return JSON.parse(wasmParseShape(artifactJson, entry, input));
    },
    parse(entry: string, input: string): InflatedTree {
      return JSON.parse(wasmParse(artifactJson, entry, input));
    },
  };
}
