import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import {extname} from 'node:path';
import {fail, parse} from './language.mjs';
import {limits} from './registry.mjs';
import {expandProject} from './component-project.mjs';
import {decode} from './binary.mjs';
import {canonicalExtension} from './project-rules.mjs';

const maxBytes = limits.source * 4;
export async function readBounded(path, limit = maxBytes) {
  const file = await open(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > limit) fail('006', 'Expected a bounded input file', 0);
    const buffer = Buffer.alloc(Math.min(limit + 1, info.size + 1));
    let offset = 0;
    while (offset < buffer.length) {
      const {bytesRead} = await file.read(buffer, offset, buffer.length - offset, offset);
      if (bytesRead === 0) return buffer.subarray(0, offset);
      offset += bytesRead;
    }
    fail('006', 'Input changed during read or exceeds limit', 0);
  } finally { await file.close(); }
}
function utf8(data) {
  try { return new TextDecoder('utf-8', {fatal: true}).decode(data); }
  catch { fail('001', 'Source must be UTF-8', 0); }
}
export async function readUtf8(path, limit) {
  return utf8(await readBounded(path, limit));
}
export async function loadProgram(path,{report}={}) {
  const extension = canonicalExtension(extname(path));
  if (['.vayc','.vays','.vaya','.vaylib','.vayjslib'].includes(extension)) {
    fail('010', 'Compile the .vay entry that declares this companion.', null, {path});
  }
  const data = await readBounded(path);
  if (extension === '.vayb') return decode(data);
  const source = utf8(data);
  return extension === '.vay' ? expandProject(path, source, readUtf8, report) : parse(source);
}

