// Custom wasm loading paths (ceradoc-rs#71): edge runtimes and bundlers
// supply their own `ceradoc_bg.wasm` handle to `initCeradoc` instead of the
// default Node file read.
//
// * a compiled `WebAssembly.Module` — the shape Cloudflare Workers' wrangler
//   `CompiledWasm` rule imports (`import wasmModule from '.../*.wasm'`);
// * raw bytes (`Uint8Array` / `BufferSource`) — the shape a bundler's
//   `?arrayBuffer` or a `fetch(...).then(r => r.arrayBuffer())` produces;
// * `{ module_or_path }` wrapping either.
//
// Usage (after `npm run build`):
//   node examples/wasm-init-node.mjs
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { initCeradoc } from '../dist/index.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const wasmPath = join(here, '..', 'pkg', 'ceradoc_bg.wasm');
const bytes = await readFile(wasmPath);
const compiled = new WebAssembly.Module(bytes);

// Workers-shaped: a precompiled module passed straight as wasmInit.
const viaModule = await initCeradoc(undefined, compiled);
assert.equal(viaModule.parseToCore('= Title\n\nHello.\n').type, 'DocumentElement');
assert.ok(
  viaModule.convertSelagraphToHtml('= Title\n\nHello world.\n').includes('Hello world'),
  'compiled module init should reach the HTML lane',
);

// Bundler-shaped: raw bytes passed as wasmInit.
const viaBytes = await initCeradoc(undefined, new Uint8Array(bytes));
assert.equal(viaBytes.parseSelagraphToCore('= Title\n\nHello.\n').type, 'DocumentElement');

// Wrapped form: `{ module_or_path }`, as wasm-bindgen's init accepts.
const viaWrapped = await initCeradoc(undefined, { module_or_path: bytes });
assert.equal(viaWrapped.parseRstToCore('Title\n=====\n\nHello.\n').type, 'DocumentElement');

console.log('custom wasm init OK (compiled module, raw bytes, wrapped bytes)');
