const MAX_ENTRIES = 2500;
const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
const imageTypes = Object.freeze({png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp'});
const textTypes = new Set(['txt', 'md', 'csv', 'json', 'log', 'xml', 'html', 'css', 'js', 'xny', 'ini', 'yaml', 'yml', 'tsv']);
export const maxPreview = 2 * 1024 * 1024;
export const maxTextPreview = 65536;

export function kindFor(name) {
  const extension = name.split('.').at(-1)?.toLowerCase();
  if (Object.hasOwn(imageTypes, extension)) return {kind: 'image', mime: imageTypes[extension]};
  if (textTypes.has(extension)) return {kind: 'text', mime: 'text/plain'};
  return {kind: 'unsupported', mime: null};
}
function segments(path) {
  if (typeof path !== 'string' || path.length > 1024) return null;
  const parts = path.split('/');
  return parts.length <= 13 && parts.every(piece => piece && piece !== '.' && piece !== '..' &&
    !piece.includes('\\') && !/[\x00-\x1f]/.test(piece)) ? parts : null;
}
export function browserFolder(files) {
  const original = new Map();
  const indexed = new Map();
  let label = '';
  let limited = files.length > MAX_ENTRIES;
  for (const file of Array.from(files).slice(0, MAX_ENTRIES)) {
    const path = segments(file.webkitRelativePath);
    if (!path || path.length < 2) continue;
    if (!label) label = path[0];
    if (path[0] !== label) continue;
    const relative = path.slice(1);
    for (let depth = 1; depth <= relative.length; depth++) {
      const current = relative.slice(0, depth).join('/');
      if (indexed.has(current)) continue;
      if (indexed.size >= MAX_ENTRIES) { limited = true; break; }
      const directory = depth < relative.length;
      const id = String(indexed.size);
      indexed.set(current, {id, path: current, name: relative[depth - 1], directory,
        size: directory ? null : file.size, modified: directory ? null : file.lastModified});
      if (!directory) original.set(id, file);
    }
  }
  return {label, entries: [...indexed.values()], limited, read: async (id, length) => {
    const file = original.get(id);
    if (!file) throw new Error('File is unavailable.');
    return file.slice(0, length).arrayBuffer();
  }};
}
export function visibleEntries(entries, folder, query, sort) {
  const needle = query.trim().toLocaleLowerCase();
  const prefix = folder ? folder + '/' : '';
  return entries.filter(entry => needle ? entry.path.toLocaleLowerCase().includes(needle) :
    entry.path.startsWith(prefix) && !entry.path.slice(prefix.length).includes('/')).sort((a, b) => {
    if (a.directory !== b.directory) return a.directory ? -1 : 1;
    const difference = sort === 'size' ? (b.size ?? 0) - (a.size ?? 0) :
      sort === 'modified' ? (b.modified ?? 0) - (a.modified ?? 0) : 0;
    return difference || collator.compare(a.name, b.name) || collator.compare(a.path, b.path);
  });
}
export function displaySize(size) {
  if (size == null) return '—';
  if (size >= 1024 * 1024) return (size / (1024 * 1024)).toFixed(1) + ' MiB';
  if (size >= 1024) return (size / 1024).toFixed(1) + ' KiB';
  return size + ' B';
}
