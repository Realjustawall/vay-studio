export const fieldTypes = new Set(['text', 'search', 'email', 'number', 'range', 'date', 'color', 'checkbox']);
export const originTypes = new Set(['connect', 'font', 'img', 'media', 'style']);

const legacyExtensions = new Map([
  ['.vey', '.vay'], ['.veyc', '.vayc'], ['.veys', '.vays'], ['.veya', '.vaya'],
  ['.veylib', '.vaylib'], ['.veyjslib', '.vayjslib'], ['.veyb', '.vayb'],
  ['.xty', '.vay'], ['.xny', '.vay'],
  ['.xtyc', '.vayc'], ['.xnyc', '.vayc'],
  ['.xtys', '.vays'], ['.xnys', '.vays'],
  ['.xnya', '.vaya'], ['.xnylib', '.vaylib'],
  ['.xnyjslib', '.vayjslib'], ['.xnyb', '.vayb']
]);

export function canonicalExtension(extension) {
  return legacyExtensions.get(extension) ?? extension;
}

export function projectPath(value, extension) {
  return value.startsWith('./') && canonicalExtension(value.slice(value.lastIndexOf('.'))) === extension &&
    value.slice(2).split('/').every(segment =>
    /^[\p{L}\p{M}\p{N}_-][\p{L}\p{M}\p{N}_. -]*$/u.test(segment) && !segment.endsWith('.') && segment.trim() === segment);
}

export function projectOrigin(value) {
  const url = URL.parse(value);
  return url?.protocol === 'https:' && url.origin === value;
}
