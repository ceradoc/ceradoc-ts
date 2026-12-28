// Cross-runtime conformance runner over the sealed parity vector corpus
// (#670), through the TypeScript/WASM package under Node.
//
// Replays every vector whose (format, layer) has a native lane
// (`native_reach` in the corpus manifest) through the WASM engine:
//
//   model      the materialized model equals the sealed `.json`
//              (a failure names the vector id and the diverging node path);
//   canonical  the canonical serialization (sorted-key compact JSON) equals
//              the sealed canonical output;
//   integrity  the input and sealed files match the manifest checksums.
//
// Reach is decided per layer, not per format: `parse` names the format-model
// lane, `hub` the CoreModel lane and `mirror` the serializer-only CoreModel ->
// Mirror lane. A lane without a native lane is reported
// as "not covered", never as a pass — a parse-only format runs its
// format-model vectors and has its hub vectors reported as not covered. The
// coverage statement is generated from the manifest. The manifest reading,
// node-path diff and canonicalization are shared with the Rust and Python
// runners through the binding's conformance exports.
//
// Run after `npm run build`:
//   node examples/conformance-node.mjs --vectors /path/to/roundtrip/vectors
//   node examples/conformance-node.mjs --ref main --report conformance-report.json
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  initCeradoc,
  conformanceManifest,
  conformanceCompare,
  conformanceCanonical,
} from '../dist/index.js';

const RUNTIME = 'ceradoc-ts';
const here = dirname(fileURLToPath(import.meta.url));
// The reach key that names each layer of `native_reach`.
const REACH_KEY = { 'format-model': 'parse', hub: 'hub', mirror: 'mirror' };

// Formats whose vector inputs are container packages (ZIP bytes), not
// UTF-8 text: the input is handed to the lane as raw bytes.
const BINARY_FORMATS = new Set(['odt', 'docx']);

function usage() {
  return (
    'usage: conformance-node.mjs [--vectors <dir>] [--ref <ceradoc-ruby-ref>] [--report <json>]\n' +
    '\n' +
    'Replays the sealed parity vector corpus through the ceradoc-ts WASM engine.\n' +
    '--vectors <dir>  directory holding manifest.yml (default: roundtrip/vectors)\n' +
    '--ref <ref>      fetch ceradoc-ruby\'s roundtrip/vectors at <ref> (commit, tag or branch)\n' +
    '--report <path>  write the JSON report (drift artifact) to <path>\n' +
    '\n' +
    'Coverage is decided per (format, layer) from the manifest\'s native_reach;\n' +
    'a lane without a native lane is reported as not covered, never as a pass.'
  );
}

function parseArgs(argv) {
  const options = { vectors: null, ref: null, report: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '-h' || arg === '--help') {
      console.log(usage());
      process.exit(0);
    } else if (arg === '--vectors' || arg === '--ref' || arg === '--report') {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error(`${arg} needs a value`);
      }
      index += 1;
      options[arg.slice(2)] = value;
    } else {
      throw new Error(`unknown argument \`${arg}\``);
    }
  }
  if (options.vectors && options.ref) {
    throw new Error('--vectors and --ref are mutually exclusive');
  }
  return options;
}

function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex');
}

function firstByteDifference(actual, sealed) {
  const left = Buffer.from(actual, 'utf8');
  const right = Buffer.from(sealed, 'utf8');
  const common = Math.min(left.length, right.length);
  for (let index = 0; index < common; index += 1) {
    if (left[index] !== right[index]) return index;
  }
  return common;
}

function errorMessage(error) {
  if (typeof error === 'string') return error;
  if (error && typeof error.message === 'string') return error.message;
  return String(error);
}

async function fetchCorpus(reference) {
  if (
    !reference ||
    reference.startsWith('-') ||
    reference.includes('..') ||
    /\s/.test(reference)
  ) {
    throw new Error(`invalid ref \`${reference}\``);
  }
  const root = await mkdtemp(join(tmpdir(), 'ceradoc-conformance-'));
  try {
    const url = `https://codeload.github.com/ceradoc/ceradoc-ruby/tar.gz/${reference}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`cannot download corpus at ${reference}: HTTP ${response.status}`);
    }
    const archive = join(root, 'corpus.tar.gz');
    await writeFile(archive, Buffer.from(await response.arrayBuffer()));
    const top = `ceradoc-ruby-${reference.replaceAll('/', '-')}`;
    const member = `${top}/roundtrip/vectors`;
    execFileSync('tar', ['-xzf', archive, '-C', root, '--strip-components=2', member], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    const vectors = join(root, 'vectors');
    if (!existsSync(join(vectors, 'manifest.yml'))) {
      throw new Error(`corpus at ${reference} does not contain roundtrip/vectors/manifest.yml`);
    }
    return { root, vectors };
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
}

async function readBytes(vectorsDir, relative, messages, kind) {
  try {
    return await readFile(join(vectorsDir, relative));
  } catch (error) {
    messages.push(`integrity: cannot read ${kind} \`${relative}\`: ${error.message}`);
    return null;
  }
}

function decodeText(data, relative, messages, kind) {
  if (data === null) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch (error) {
    messages.push(`integrity: ${kind} \`${relative}\` is not UTF-8: ${error.message}`);
    return null;
  }
}

function checkChecksum(messages, kind, relative, data, expected) {
  if (data === null) return;
  const actual = sha256Hex(data);
  if (actual !== expected) {
    messages.push(
      `integrity: sha256 mismatch for ${kind} \`${relative}\` (manifest ${expected}, actual ${actual})`
    );
  }
}

// Parse one source format to the CoreModel hub JSON text.
function parseHub(engine, format, input) {
  if (format === 'asciidoc') return JSON.stringify(engine.parseToCore(input));
  if (format === 'markdown') return JSON.stringify(engine.parseMarkdownToCore(input));
  if (format === 'selagraph') return JSON.stringify(engine.parseSelagraphToCore(input));
  if (format === 'latex') return JSON.stringify(engine.parseLatexToCore(input));
  if (format === 'rst') return JSON.stringify(engine.parseRstToCore(input));
  if (format === 'html') return JSON.stringify(engine.parseHtmlToCore(input));
  throw new Error(`no native lane parse for hub/${format}`);
}

function parseModel(engine, entry, input) {
  const { layer, format } = entry;
  if (layer === 'hub' && format === 'odt') {
    return JSON.stringify(engine.parseOdtToCore(input));
  }
  if (layer === 'hub' && format === 'docx') {
    return JSON.stringify(engine.parseDocxToCore(input));
  }
  if (layer === 'hub') {
    return parseHub(engine, format, input);
  }
  if (layer === 'mirror') {
    // Serializer-side lane: parse the source format to the hub, then project
    // the CoreModel through the engine's Mirror serializer.
    return JSON.stringify(engine.coreToMirror(parseHub(engine, format, input)));
  }
  if (layer === 'format-model') {
    if (format === 'asciidoc') return JSON.stringify(engine.parseAsciidoc(input));
    if (format === 'markdown') return JSON.stringify(engine.parseMarkdown(input));
    if (format === 'selagraph') return JSON.stringify(engine.parseSelagraph(input));
    if (format === 'latex') return JSON.stringify(engine.parseLatex(input));
    if (format === 'rst') return JSON.stringify(engine.parseRst(input));
  }
  if (layer === 'hub' && format === 'cham') {
    return JSON.stringify(engine.parseChamToCore(input));
  }
  if (layer === 'format-model' && format === 'cham') {
    return JSON.stringify(engine.parseCham(input));
  }
  throw new Error(`no native lane parse for ${layer}/${format}`);
}

function checkModel(engine, entry, input, sealedText, messages) {
  let actualText;
  try {
    actualText = parseModel(engine, entry, input);
  } catch (error) {
    messages.push(`parse failed: ${errorMessage(error)}`);
    return;
  }
  let diff = null;
  try {
    diff = conformanceCompare(sealedText, actualText);
  } catch (error) {
    messages.push(`compare failed: ${errorMessage(error)}`);
  }
  if (diff && !diff.equal) {
    messages.push(
      `model diverges at ${diff.path}: runtime=${diff.runtime} sealed=${diff.sealed}`
    );
  }
  let actualCanonical;
  let sealedCanonical;
  try {
    actualCanonical = conformanceCanonical(actualText);
    sealedCanonical = conformanceCanonical(sealedText);
  } catch (error) {
    messages.push(`canonicalization failed: ${errorMessage(error)}`);
    return;
  }
  if (actualCanonical !== sealedCanonical) {
    const offset = firstByteDifference(actualCanonical, sealedCanonical);
    messages.push(
      `canonical serialization differs from the sealed output at byte ${offset} ` +
        `(runtime ${Buffer.byteLength(actualCanonical)} bytes, sealed ${Buffer.byteLength(sealedCanonical)} bytes)`
    );
  }
}

async function evaluate(engine, vectorsDir) {
  const manifestPath = join(vectorsDir, 'manifest.yml');
  let manifestText;
  try {
    manifestText = await readFile(manifestPath, 'utf8');
  } catch (error) {
    throw new Error(`cannot read ${manifestPath}: ${error.message}`);
  }
  let manifest;
  try {
    manifest = conformanceManifest(manifestText);
  } catch (error) {
    throw new Error(`${manifestPath}: ${errorMessage(error)}`);
  }
  const nativeReach = manifest.native_reach;
  const covers = (entry) =>
    Boolean(nativeReach[entry.format]?.[REACH_KEY[entry.layer]]);
  if (!manifest.entries.some(covers)) {
    throw new Error(
      `manifest lists no vectors for a native lane (native_reach: ${JSON.stringify(nativeReach)})`
    );
  }

  const perLane = new Map();
  const failures = [];
  let checked = 0;
  let passed = 0;
  let failed = 0;
  for (const entry of manifest.entries) {
    const messages = [];
    const inputBytes = await readBytes(vectorsDir, entry.input, messages, 'input');
    const sealedBytes = await readBytes(vectorsDir, entry.sealed.json, messages, 'sealed json');
    const yamlBytes = await readBytes(vectorsDir, entry.sealed.yaml, messages, 'sealed yaml');
    const inputPayload = BINARY_FORMATS.has(entry.format)
      ? inputBytes
      : decodeText(inputBytes, entry.input, messages, 'input');
    const sealedText = decodeText(sealedBytes, entry.sealed.json, messages, 'sealed json');
    checkChecksum(messages, 'input', entry.input, inputBytes, entry.sha256.input);
    checkChecksum(messages, 'sealed json', entry.sealed.json, sealedBytes, entry.sha256.json);
    checkChecksum(messages, 'sealed yaml', entry.sealed.yaml, yamlBytes, entry.sha256.yaml);

    // Coverage is decided per (format, layer), from the manifest.
    if (covers(entry)) {
      checked += 1;
      if (inputPayload !== null && sealedText !== null) {
        checkModel(engine, entry, inputPayload, sealedText, messages);
      }
      const key = laneKey(entry.format, entry.layer);
      const counts = perLane.get(key) ?? [0, 0];
      if (messages.length > 0) {
        counts[1] += 1;
        failed += 1;
      } else {
        counts[0] += 1;
        passed += 1;
      }
      perLane.set(key, counts);
    }
    if (messages.length > 0) {
      failures.push({ vector: entry.id, messages });
    }
  }

  const lanes = manifest.lanes.map((coverage) => {
    const [lanePassed, laneFailed] = coverage.covered
      ? perLane.get(laneKey(coverage.format, coverage.layer)) ?? [0, 0]
      : [0, 0];
    return {
      format: coverage.format,
      layer: coverage.layer,
      covered: coverage.covered,
      vectors: coverage.vectors,
      passed: lanePassed,
      failed: laneFailed,
    };
  });

  return {
    runtime: RUNTIME,
    vectors: vectorsDir,
    schema: manifest.schema,
    native_reach: nativeReach,
    native_lane_formats: manifest.native_lane_formats,
    coverage: manifest.coverage,
    lanes,
    entries: manifest.entries.length,
    covered: checked,
    uncovered: manifest.entries.length - checked,
    passed,
    failed,
    failures,
    result: failures.length === 0 ? 'pass' : 'fail',
  };
}

function laneKey(format, layer) {
  return `${format}/${layer}`;
}

const yesNo = (flag) => (flag ? 'yes' : 'no');

function printReport(report) {
  console.log(
    `conformance: runtime=${report.runtime} vectors=${report.vectors} schema=${report.schema} entries=${report.entries}`
  );
  console.log(`native_reach (${report.native_lane_formats.join(', ')}):`);
  for (const [format, reach] of Object.entries(report.native_reach)) {
    let line = `  ${format}: parse=${yesNo(reach.parse)} hub=${yesNo(reach.hub)}`;
    if ('mirror' in reach) line += ` mirror=${yesNo(reach.mirror)}`;
    console.log(line);
  }
  console.log('coverage:');
  for (const line of report.coverage) console.log(`  ${line}`);
  for (const failure of report.failures) {
    for (const message of failure.messages) {
      console.log(`FAIL ${failure.vector}: ${message}`);
    }
  }
  for (const lane of report.lanes) {
    const key = laneKey(lane.format, lane.layer);
    if (lane.covered) {
      console.log(`lane ${key}: ${lane.passed} passed, ${lane.failed} failed`);
    } else {
      console.log(`lane ${key}: not covered (${lane.vectors} vectors)`);
    }
  }
  if (report.result === 'pass') {
    console.log(
      `result: PASS — ${report.passed}/${report.covered} native-lane vectors conform (${report.uncovered} not covered: no native lane)`
    );
  } else if (report.failed === 0) {
    console.log(
      `result: FAIL — ${report.failures.length} vector(s) failed integrity checks (${report.uncovered} not covered: no native lane)`
    );
  } else {
    console.log(
      `result: FAIL — ${report.failed}/${report.covered} native-lane vectors failed (${report.uncovered} not covered: no native lane)`
    );
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`conformance: ${error.message}`);
    console.error(usage());
    process.exit(2);
  }
  let fetched = null;
  let exitCode = 0;
  try {
    const vectorsDir = options.ref
      ? (fetched = await fetchCorpus(options.ref)).vectors
      : options.vectors ?? join(here, '..', 'roundtrip', 'vectors');
    const engine = await initCeradoc();
    const report = await evaluate(engine, vectorsDir);
    printReport(report);
    if (options.report) {
      try {
        await writeFile(options.report, `${JSON.stringify(report, null, 2)}\n`);
      } catch (error) {
        console.error(`conformance: cannot write report ${options.report}: ${error.message}`);
        exitCode = 2;
      }
    }
    if (exitCode === 0) exitCode = report.result === 'pass' ? 0 : 1;
  } catch (error) {
    console.error(`conformance: ${errorMessage(error)}`);
    exitCode = 2;
  } finally {
    if (fetched) await rm(fetched.root, { recursive: true, force: true });
  }
  process.exit(exitCode);
}

await main();
