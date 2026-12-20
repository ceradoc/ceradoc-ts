// Packaging gate: verify the npm tarball contains the built wasm package,
// TypeScript declarations, and metadata, and excludes generated ignore files.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const out = execFileSync('npm', ['pack', '--dry-run', '--json'], {
  encoding: 'utf8',
});
const [pack] = JSON.parse(out);
assert.ok(pack && Array.isArray(pack.files), 'npm pack --json returned no file list');
const files = new Set(pack.files.map((entry) => entry.path));
const required = [
  'LICENSE',
  'README.md',
  'package.json',
  'dist/index.js',
  'dist/index.d.ts',
  'dist/models_gen.d.ts',
  'pkg/ceradoc.js',
  'pkg/ceradoc_bg.wasm',
  'pkg/ceradoc.d.ts',
];
for (const path of required) {
  assert.ok(files.has(path), `npm package missing required file: ${path}`);
}
for (const path of files) {
  assert.ok(!path.endsWith('.gitignore'), `npm package should not ship ${path}`);
}
console.log(`npm package contents OK: ${files.size} files`);
