import {fileURLToPath} from 'node:url';
import {readFile, readdir} from 'node:fs/promises';
import {arch, cpus, platform, release} from 'node:os';
import {performance} from 'node:perf_hooks';
import {web} from '../src/build.mjs';
import {decode, encode} from '../src/binary.mjs';
import {Diagnostic, parse} from '../src/language.mjs';
import {verify} from '../src/verification.mjs';

export async function benchmark(suite) {
  if (suite !== 'examples') {
    throw new Diagnostic('XNY-E010', 'Unknown benchmark suite. Use --suite examples.', null);
  }

  const directory = new URL('../examples/', import.meta.url);
  const files = (await readdir(directory)).filter(file => file.endsWith('.vay')).sort();
  if (files.length === 0) throw new Error('The benchmark suite has no XNY examples.');

  const cases = [];
  for (const file of files) {
    const source = await readFile(new URL(file, directory), 'utf8');
    const start = performance.now();
    const ir = parse(source);
    const verification = verify(ir, {policy: 'strict'});
    if (!verification.accepted) throw new Error('Strict verification rejected ' + file);
    const binary = encode(ir);
    decode(binary);
    const compiled = performance.now();
    const html = await web(ir, {sourceDirectory: fileURLToPath(directory)});
    cases.push({
      file,
      instructions: ir.instructions.length,
      binaryBytes: binary.length,
      htmlBytes: Buffer.byteLength(html),
      compileMs: compiled - start,
      webPackageMs: performance.now() - compiled
    });
  }

  return {
    suite,
    machine: {platform: platform(), release: release(), arch: arch(), cpu: cpus()[0]?.model, node: process.version},
    cases
  };
}
