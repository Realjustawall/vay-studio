import {byId, registry, domain, limits, createScope, declare, fits, canFinish, isText, identityChars, identityLimit, isIdentity} from './registry.mjs';
import {fail, validate} from './language.mjs';
import {recordSchema, recordSchemaNext} from './record-schema.mjs';

export const vocabulary = Object.freeze({
  version: 19, resourceFormat: 1, mixedResourceFormat: 2, pad: 21, root: 0, end: 1, wide: 12, textEnd: 13, shortBase: 32, byteBase: 256, size: 512, resourceLimit: 480
});
const {root, end, wide, textEnd, shortBase, byteBase} = vocabulary;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {ignoreBOM: true, fatal: true});
const shortMin = -32;
const shortMax = 95;
const resourceStart = shortBase - shortMin;
const firstResourceRun = vocabulary.size - resourceStart;
const resourceToken = index => index < firstResourceRun ? resourceStart + index : shortBase + index - firstResourceRun;
const resourceIndex = token => token >= resourceStart ? token - resourceStart : firstResourceRun + token - shortBase;
function bytes(low, high, base = byteBase) {
  return Array.from({length: Math.max(0, high - low + 1)}, (_, i) => base + low + i);
}
function wideIntersects(low, high, range) {
  if (range.values) return range.values.some(value => value >= low && value <= high &&
    (value < shortMin || value > shortMax));
  low = Math.max(low, range.min);
  high = Math.min(high, range.max);
  return low <= high && (low < shortMin || high > shortMax);
}

function resourceTable(resources) {
  if (resources === undefined) return undefined;
  if (!Array.isArray(resources) || resources.length > vocabulary.resourceLimit ||
      new Set(resources).size !== resources.length || Array.from(resources).some(value =>
        typeof value !== 'string' || !value.isWellFormed() || encoder.encode(value).length > limits.textBytes)) {
    fail('008', 'Invalid model resource table', 0);
  }
  return resources.slice();
}

export function createDecoder(allowed = [], resources, mixed = false) {
  const table = resourceTable(resources);
  const referenceIds = table?.map((_, index) => resourceToken(index));
  const identityIds = referenceIds?.filter((_, index) => isIdentity(table[index]));
  const schemaIds = referenceIds?.filter((_, index) => recordSchema(table[index]));
  const availableText = type => type === 'identity' ? identityIds : type === 'schema' ? schemaIds : referenceIds;
  const scope = createScope();
  allowed = [...allowed];
  const nodes = [];
  let phase = 'root';
  let op;
  let args;
  let high;
  let text = [];
  let remaining = 0;
  let continuation = [128, 191];

  function options() {
    const type = op?.operands[args.length];
    switch (phase) {
      case 'root': return [root];
      case 'done': return [];
      case 'op': return [
        ...(canFinish(scope) ? [end] : []),
        ...registry.filter(candidate => nodes.length < limits.nodes &&
          fits(candidate, scope) && (!candidate.capability || allowed.includes(candidate.capability)) &&
          candidate.operands.every(kind => isText(kind) && table ?
            mixed || availableText(kind).length > 0 : domain(kind, scope)?.values?.length !== 0))
          .map(candidate => candidate.id)
      ];
      case 'resource': return [...availableText(type), ...(mixed ? [textEnd] : [])];
      case 'text': {
        if (type === 'schema') {
          const {chars, complete} = recordSchemaNext(decoder.decode(Uint8Array.from(text)));
          return [...(complete ? [textEnd] : []), ...[...chars].map(char => byteBase + char.charCodeAt(0))];
        }
        if (type === 'identity') return [
          ...(text.length ? [textEnd] : []),
          ...(text.length < identityLimit ? [...identityChars].map(char => byteBase + char.charCodeAt(0)) : [])
        ];
        if (remaining) return bytes(...continuation);
        const capacity = limits.textBytes - text.length;
        return [textEnd, ...(capacity >= 1 ? bytes(0, 127) : []),
          ...(capacity >= 2 ? bytes(194, 223) : []),
          ...(capacity >= 3 ? bytes(224, 239) : []),
          ...(capacity >= 4 ? bytes(240, 244) : [])];
      }
      default: {
        const range = domain(type, scope, args);
        if (phase === 'high') return bytes(0, 255).filter(token => {
          const first = (token - byteBase) * 256 - 32768;
          return wideIntersects(first, first + 255, range);
        });
        if (phase === 'low') return bytes(0, 255).filter(token => {
          const value = high * 256 + token - byteBase - 32768;
          return wideIntersects(value, value, range);
        });
        if (range.values) return [
          ...range.values.filter(value => value >= shortMin && value <= shortMax).map(value => shortBase + value - shortMin),
          ...(wideIntersects(-32768, 32767, range) ? [wide] : [])
        ];
        return [
          ...bytes(Math.max(shortMin, range.min), Math.min(shortMax, range.max), shortBase - shortMin),
          ...(wideIntersects(-32768, 32767, range) ? [wide] : [])
        ];
      }
    }
  }
  function advance() {
    if (args.length < op.arity) {
      phase = isText(op.operands[args.length]) ? (table ? 'resource' : 'text') : 'number';
    } else {
      nodes.push({mnemonic: op.mnemonic, args});
      declare(op, args, scope);
      phase = 'op';
    }
  }
  let position = 0;
  return {
    next: options,
    get canEnd() { return phase === 'op' && canFinish(scope); },
    get complete() { return phase === 'done'; },
    push(token) {
      if (!options().includes(token)) fail('008', 'Invalid model token', position);
      position++;
      switch (phase) {
        case 'root': phase = 'op'; break;
        case 'op':
          if (token === end) { phase = 'done'; break; }
          op = byId.get(token);
          args = [];
          advance();
          break;
        case 'number':
          if (token === wide) { phase = 'high'; break; }
          args.push(token - shortBase + shortMin);
          advance();
          break;
        case 'high': high = token - byteBase; phase = 'low'; break;
        case 'low':
          args.push(high * 256 + token - byteBase - 32768);
          advance();
          break;
        case 'resource':
          if (mixed && token === textEnd) { phase = 'text'; break; }
          args.push(table[resourceIndex(token)]);
          advance();
          break;
        case 'text': {
          if (token === textEnd) {
            args.push(decoder.decode(Uint8Array.from(text)));
            text = [];
            advance();
            break;
          }
          const byte = token - byteBase;
          text.push(byte);
          if (remaining) {
            remaining--;
            continuation = [128, 191];
          } else if (byte >= 194) {
            remaining = byte < 224 ? 1 : byte < 240 ? 2 : 3;
            continuation = [
              byte === 224 ? 160 : byte === 240 ? 144 : 128,
              byte === 237 ? 159 : byte === 244 ? 143 : 191
            ];
          }
          break;
        }
      }
    },
    result() {
      if (phase !== 'done') fail('008', 'Missing end token', position);
      return validate(nodes, allowed);
    }
  };
}
function programTokens(ir, reference) {
  return [root, ...ir.instructions.flatMap(({id, args}) => [
    id, ...args.flatMap(value => {
      if (typeof value === 'string') {
        const index = reference?.(value);
        if (index !== undefined) return [resourceToken(index)];
        const inline = [...encoder.encode(value)].map(byte => byte + byteBase).concat(textEnd);
        return reference ? [textEnd, ...inline] : inline;
      }
      if (value >= shortMin && value <= shortMax) return [value - shortMin + shortBase];
      const unsigned = value + 32768;
      return [wide, byteBase + (unsigned >> 8), byteBase + (unsigned & 255)];
    })
  ]), end];
}
export function toTokens(ir) {
  return programTokens(ir);
}
export function toModelBundle(ir) {
  const resources = [];
  const indexes = new Map();
  let mixed = false;
  const ids = programTokens(validate(ir.instructions), value => {
    if (!indexes.has(value) && resources.length < vocabulary.resourceLimit) {
      indexes.set(value, resources.push(value) - 1);
    }
    const index = indexes.get(value);
    if (index === undefined) mixed = true;
    return index;
  });
  return {version: mixed ? vocabulary.mixedResourceFormat : vocabulary.resourceFormat, resources, ids};
}
export function fromModelBundle(bundle, allowed) {
  const mixed = bundle?.version === vocabulary.mixedResourceFormat;
  const maxTokens = 2 + limits.nodes * (mixed ? 1 + 5 * (limits.textBytes + 2) : 13);
  if ((!mixed && bundle?.version !== vocabulary.resourceFormat) || !Array.isArray(bundle.resources) ||
      !Array.isArray(bundle.ids) || bundle.ids.length > maxTokens) {
    fail('008', 'Invalid model bundle', 0);
  }
  const decoder = createDecoder(allowed, bundle.resources, mixed);
  for (const token of bundle.ids) decoder.push(token);
  return decoder.result();
}
export function fromTokens(tokens, allowed) {
  const decoder = createDecoder(allowed);
  for (const token of tokens) decoder.push(token);
  return decoder.result();
}



