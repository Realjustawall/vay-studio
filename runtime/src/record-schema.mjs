const letters = 'abcdefghijklmnopqrstuvwxyz';
const nameChars = letters + '0123456789-';
const types = 'tqimbd';
const fieldPattern = /^([a-z][a-z0-9-]{0,19}):([tqimbd])([?!]?)$/;
export const recordLimits = Object.freeze({fields: 8, rows: 10000, page: 25, text: 160, query: 100,
  number: 2147483647, money: 9000000000000, revision: 2147483647});

export function recordSchema(source) {
  if (typeof source !== 'string' || source.length > recordLimits.fields * 24) return null;
  const parts = source.split(',');
  if (parts.length > recordLimits.fields) return null;
  const names = new Set();
  const fields = [];
  for (const part of parts) {
    const match = fieldPattern.exec(part);
    if (!match || names.has(match[1])) return null;
    const [, name, type, marker] = match;
    names.add(name);
    fields.push({name, type, optional: marker === '?', unique: marker === '!'});
  }
  return fields;
}

export function recordExtension(previous, next) {
  const before = recordSchema(previous);
  const after = recordSchema(next);
  if (!before || !after || !next.startsWith(previous + ',')) return null;
  const additional = after.slice(before.length);
  return additional.every(field => field.optional) ? additional : null;
}

export function recordSchemaNext(prefix) {
  const parts = prefix.split(',');
  const tail = parts.pop();
  const earlier = parts.length ? recordSchema(parts.join(',')) : [];
  if (!earlier || earlier.length >= recordLimits.fields) return {chars: '', complete: false};
  const [name, type] = tail.split(':');
  const used = earlier.some(field => field.name === name);
  if (type !== undefined) {
    if (!name || used) return {chars: '', complete: false};
    if (!type) return {chars: types, complete: false};
    if (!fieldPattern.test(tail)) return {chars: '', complete: false};
    return {chars: (type.length === 1 ? '?!' : '') + (parts.length + 1 < recordLimits.fields ? ',' : ''), complete: true};
  }
  if (!name) return {chars: letters, complete: false};
  const further = name.length < 20 ? [...nameChars].filter(char =>
    name.length !== 19 || !earlier.some(field => field.name === name + char)).join('') : '';
  return {chars: further + (!used ? ':' : ''), complete: false};
}

export function validRecordDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validRecordValue(field, value) {
  if (value === null) return field.optional;
  switch (field.type) {
    case 't': return typeof value === 'string' && value.isWellFormed() && value.length > 0 &&
      value.length <= recordLimits.text && !value.includes('\0');
    case 'q': return Number.isInteger(value) && value >= 0 && value <= recordLimits.number;
    case 'i': return Number.isInteger(value) && value >= -recordLimits.number - 1 && value <= recordLimits.number;
    case 'm': return Number.isSafeInteger(value) && Math.abs(value) <= recordLimits.money;
    case 'b': return typeof value === 'boolean';
    case 'd': return validRecordDate(value);
    default: return false;
  }
}

export function numericRecordFields(fields) {
  return fields?.flatMap((field, index) => 'qim'.includes(field.type) ? [index] : []) ?? [];
}

export function recordThreshold(request, fields) {
  const {column, limit} = request;
  if (!numericRecordFields(fields).includes(column) || !Number.isInteger(limit) || limit < -32768 || limit > 32767) {
    throw new Error('Invalid numeric threshold.');
  }
  return {column, limit};
}

export function recordPage(query, fields) {
  const {page, sort, descending, search} = query;
  if (!Number.isInteger(page) || page < 0 || page >= Math.ceil(recordLimits.rows / recordLimits.page) ||
      !Number.isInteger(sort) || sort < -1 || sort >= fields.length || typeof descending !== 'boolean' ||
      typeof search !== 'string' || !search.isWellFormed() || search.length > recordLimits.query || search.includes('\0')) {
    throw new Error('Invalid records query.');
  }
  return {page, sort, descending, search};
}
export function recordChange(change, fields) {
  const {action, id, revision, values} = change;
  if (!['create', 'update', 'delete'].includes(action) || typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id) ||
      (action !== 'create' && (!Number.isInteger(revision) || revision < 0 || revision >= recordLimits.revision)) ||
      (action !== 'delete' && (!Array.isArray(values) || values.length !== fields.length ||
        !fields.every((field, index) => validRecordValue(field, values[index]))))) {
    throw new Error('Invalid record update.');
  }
  return {action, id, revision, values};
}

