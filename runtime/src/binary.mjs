import {byId, limits, isText} from './registry.mjs';
import {fail, validate} from './language.mjs';

const header = [88, 78, 89, 1];
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
function appendUnsigned(output, value) {
  while (value >= 128) {
    output.push((value & 127) | 128);
    value >>= 7;
  }
  output.push(value);
}
export function encode(ir) {
  const data = [...header];
  for (const {id, args} of ir.instructions) {
    data.push(id);
    for (const value of args) {
      if (typeof value === 'string') {
        const bytes = encoder.encode(value);
        appendUnsigned(data, bytes.length);
        data.push(...bytes);
      } else appendUnsigned(data, value < 0 ? -2 * value - 1 : 2 * value);
    }
  }
  data.push(0);
  return Uint8Array.from(data);
}
export function decode(data, allowed) {
  let cursor = header.length;
  const invalid = message => fail('009', message, cursor);
  if (!header.every((byte, i) => data[i] === byte)) invalid('Invalid binary header or version');
  function read() {
    if (cursor >= data.length) invalid('Truncated binary');
    return data[cursor++];
  }
  function unsigned() {
    let value = 0;
    for (let shift = 0; shift <= 14; shift += 7) {
      const byte = read();
      value |= (byte & 127) << shift;
      if (byte < 128) {
        if ((shift && byte === 0) || value > 65535) invalid('Invalid variable-length integer');
        return value;
      }
    }
    invalid('Invalid variable-length integer');
  }
  const nodes = [];
  for (let id = read(); id !== 0; id = read()) {
    const offset = cursor - 1;
    const op = byId.get(id);
    if (!op) invalid('Unknown binary opcode');
    if (nodes.length >= limits.nodes) invalid('Too many instructions');
    const args = op.operands.map(type => {
      const value = unsigned();
      if (!isText(type)) return value & 1 ? -(value + 1) / 2 : value / 2;
      if (value > limits.textBytes || cursor + value > data.length) invalid('Invalid text length');
      const slice = data.subarray(cursor, cursor + value);
      cursor += value;
      try { return decoder.decode(slice); } catch { invalid('Invalid UTF-8'); }
    });
    nodes.push({mnemonic: op.mnemonic, args, offset, end: cursor});
  }
  if (cursor !== data.length) invalid('Trailing binary data');
  return validate(nodes, allowed);
}

