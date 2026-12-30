import {readFile} from 'node:fs/promises';

const directory = new URL('../assets/fonts/', import.meta.url);
const pending = new Map();

async function load(profile) {
  const sources = JSON.parse(await readFile(new URL('sources.json', directory), 'utf8'));
  const root = new URL(profile.key + '/', directory);
  const fonts = await Promise.all(Object.entries(sources[profile.key].subsets).map(async ([name, {ranges, weight = '400 700'}]) => {
    const file = await readFile(new URL(name + '.woff2', root));
    return '@font-face{font-family:"XNY Text";font-style:normal;font-weight:' + weight + ';font-display:swap;' +
      'src:url(data:font/woff2;base64,' + file.toString('base64') + ') format("woff2");unicode-range:' + ranges + '}';
  }));
  return {css: fonts.join(''), license: await readFile(new URL('OFL.txt', root), 'utf8')};
}

export function fontAssets(profile) {
  if (!profile) return {css: '', license: ''};
  if (!pending.has(profile.key)) {
    const loading = load(profile).catch(error => {
      pending.delete(profile.key);
      throw error;
    });
    pending.set(profile.key, loading);
  }
  return pending.get(profile.key);
}
