# ceradoc-ts

TypeScript/WASM package for Ceradoc, published to npm as `ceradoc`.
Built with wasm-bindgen/wasm-pack from the `ceradoc-rs` engine.

```ts
import { initCeradoc } from 'ceradoc';

const artifact = await (await fetch('./ceradoc-adoc.artifact.json')).text();
const core = await initCeradoc(artifact);
console.log(core.parse('document', '= Title\n\nhello\n'));
```
