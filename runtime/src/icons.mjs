import {readFile} from 'node:fs/promises';
import {namedIconReference} from './icon-pattern.mjs';
import {iconCount, tablerIconCount} from './icon-range.mjs';

const directory = new URL('../assets/design-packs/', import.meta.url);
const roots = new Map([
  ['tabler', 'tabler/package/'], ['lucide', 'lucide/'], ['heroicons', 'heroicons/'],
  ['bootstrap', 'bootstrap/'], ['simple', 'simple/'], ['xny', 'xny/']
]);
const svgTags = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polygon', 'polyline', 'rect', 'title']);
const suspect = /<!|<\?|\b(?:href|style|on[a-z]+)\s*=|\burl\s*\(/i;

export function safeIcon(xml) {
  if (typeof xml !== 'string' || Buffer.byteLength(xml) > 32768 || !/^\s*<svg[\s>]/.test(xml) ||
      !/<\/svg>\s*$/.test(xml) || suspect.test(xml)) return false;
  return [...xml.matchAll(/<\/?([A-Za-z][\w:-]*)\b/g)].every(tag => svgTags.has(tag[1]));
}

let catalog;
export function loadIconIndex() {
  const read = name => readFile(new URL(name, directory), 'utf8').then(JSON.parse);
  catalog ??= Promise.all([read('icon-index.json'), read('extra-index.json')]).then(([original, extra]) => {
    if (!Array.isArray(original) || original.length !== tablerIconCount || !Array.isArray(extra)) {
      throw new Error('Invalid pinned icon index.');
    }
    const entries = [...original.map(icon => ({...icon, pack: 'tabler'})), ...extra];
    if (entries.length !== iconCount || !entries.every((icon, index) =>
      icon.id === index && roots.has(icon.pack) && /^(outline|filled|brand)$/.test(icon.style) &&
      /^[a-z0-9][a-z0-9-]*$/.test(icon.name) && Array.isArray(icon.tags))) {
      throw new Error('Invalid pinned icon index.');
    }
    return entries;
  }).catch(error => { catalog = undefined; throw error; });
  return catalog;
}

const cache = new Map();
const licenseCache = new Map();
const iconOperand = new Map([['Ic', 0], ['Hi', 0], ['Dc', 0], ['Pn', 0], ['Bt', 0], ['Ni', 0]]);
const rootFor = pack => new URL(roots.get(pack), directory);

async function iconData(entry) {
  if (!cache.has(entry.id)) {
    const path = new URL('icons/' + entry.style + '/' + entry.name + '.svg', rootFor(entry.pack));
    const xml = await readFile(path, 'utf8');
    if (!safeIcon(xml)) throw new Error('Unsafe icon ' + entry.name);
    cache.set(entry.id, 'data:image/svg+xml;base64,' + Buffer.from(xml).toString('base64'));
  }
  return cache.get(entry.id);
}

async function iconLicense(entry) {
  const {pack} = entry;
  if (pack === 'xny') return '';
  if (!licenseCache.has(pack)) {
    const root = rootFor(pack);
    const license = await readFile(new URL('LICENSE', root), 'utf8');
    const trademark = pack === 'simple' ? await readFile(new URL('TRADEMARKS.md', root), 'utf8') : '';
    licenseCache.set(pack, [license, trademark].filter(Boolean).join('\n\n'));
  }
  return licenseCache.get(pack);
}

export async function iconAssets(ir) {
  const ids = [...new Set(ir.instructions.flatMap(op =>
    iconOperand.has(op.mnemonic) ? [op.args[iconOperand.get(op.mnemonic)]] : []))];
  const names = [...new Set(ir.instructions.flatMap(op =>
    op.mnemonic === 'Ix' ? [op.args[1]] : op.mnemonic === 'Bi' ? [op.args[2]] : []))];
  if (!ids.length && !names.length) return {icons: null, licenses: []};
  const index = await loadIconIndex();
  const entries = ids.map(id => [id,index[id]]);
  for (const name of names) {
    const [pack, icon, style] = namedIconReference(name);
    const matching = index.filter(entry=>entry.pack===pack && entry.name===icon && (!style || entry.style===style));
    const entry = matching.find(item=>item.style==='outline') ?? matching[0];
    if (!entry) {
      const error = new Error('Named icon not found: ' + name + '.');
      error.code = 'XNY-E020';
      throw error;
    }
    entries.push([name,entry]);
  }
  const packs = new Map(entries.map(([,entry]) => [entry.pack, entry]));
  const [images, licenses] = await Promise.all([
    Promise.all(entries.map(async ([key,entry]) => [key, await iconData(entry)])),
    Promise.all([...packs.values()].map(iconLicense))
  ]);
  return {icons: Object.fromEntries(images), licenses: licenses.filter(Boolean)};
}
