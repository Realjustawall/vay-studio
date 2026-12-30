import {constants} from 'node:fs';
import {open, realpath} from 'node:fs/promises';
import {isAbsolute, relative, resolve, sep} from 'node:path';
import {parseStyleRule} from './authored-css.mjs';
import {assetReference} from './asset-reference.mjs';
import {safeIcon} from './icons.mjs';
import {chartData, previewPaths, seriesNames} from './chart-data.mjs';
import {readTable} from './table.mjs';
import {fail} from './language.mjs';

const MiB = 1024 * 1024;
const budgets = {font: 2 * MiB, image: 4 * MiB, audio: 8 * MiB, video: 8 * MiB, table: 4 * MiB, text: 1 * MiB, document: 8 * MiB};
const storable = type => type !== 'font';

function inside(parent, child) {
  const part = relative(parent, child);
  return Boolean(part && part !== '..' && !part.startsWith('..' + sep) && !isAbsolute(part));
}

function matchingBytes(bytes, extension, type) {
  const at = (text, offset = 0) => bytes.subarray(offset, offset + text.length).equals(Buffer.from(text, 'ascii'));
  switch (extension) {
    case 'woff2': return at('wOF2');
    case 'woff': return at('wOFF');
    case 'ttf': return at('\0\x01\0\0') || at('true');
    case 'otf': return at('OTTO');
    case 'png': return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    case 'jpg':
    case 'jpeg': return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case 'gif': return at('GIF87a') || at('GIF89a');
    case 'avif': return at('ftyp', 4) && (at('avif', 8) || at('avis', 8));
    case 'bmp': return at('BM');
    case 'pdf': return at('%PDF-');
    case 'txt':
    case 'md':
    case 'log': return !new TextDecoder('utf-8', {fatal:true}).decode(bytes).includes('\0');
    case 'webp': return at('RIFF') && at('WEBP', 8);
    case 'csv':
    case 'tsv':
    case 'json': {
      const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
      if (text.includes('\0')) return false;
      if (type === 'text') JSON.parse(text);
      else readTable(text,extension);
      return true;
    }
    case 'svg': return safeIcon(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    case 'wav': return at('RIFF') && at('WAVE', 8);
    case 'mp3': return at('ID3') || (bytes[0] === 255 && (bytes[1] & 0xe0) === 0xe0);
    case 'ogg': return at('OggS');
    case 'flac': return at('fLaC');
    case 'm4a':
    case 'mp4': return at('ftyp', 4);
    case 'webm': return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    default: return false;
  }
}

async function assetBytes(documentRoot, relativePath, type, budget) {
  const root = await realpath(documentRoot);
  const assets = await realpath(resolve(root, 'assets'));
  if (!inside(root, assets)) throw new Error('the assets directory must be inside the source directory');
  const file = await realpath(resolve(root, relativePath));
  if (!inside(assets, file)) throw new Error('the asset resolves outside the assets directory');
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) |
    (constants.O_NONBLOCK ?? 0));
  try {
    const {size} = await handle.stat().then(info => {
      if (!info.isFile() || info.size < 4 || info.size > budgets[type] || info.size > budget) {
        throw new Error('the file is not regular, is empty, or exceeds its size budget');
      }
      return info;
    });
    const data = Buffer.alloc(size);
    let offset = 0;
    while (offset < size) {
      const {bytesRead} = await handle.read(data, offset, size - offset, offset);
      if (!bytesRead) throw new Error('the file changed during the build');
      offset += bytesRead;
    }
    if ((await handle.stat()).size !== size) throw new Error('the file changed during the build');
    return data;
  } finally {
    await handle.close();
  }
}

export async function collectProgramAssets(ir, {sourceDirectory, host}) {
  const requests = new Map();
  const fonts = [];
  const charts = new Map();
  for (const {mnemonic, args} of ir.instructions) {
    if (mnemonic === 'Ct') {
      requests.set(args[1], assetReference(args[1], 'table'));
      const references = charts.get(args[1]) ?? [];
      references.push(args);
      charts.set(args[1], references);
    } else if (mnemonic === 'Pv') {
      for (const path of previewPaths(args[1])) {
        if (!requests.has(path)) requests.set(path, assetReference(path, 'preview'));
      }
    } else if (mnemonic === 'An' && args[1]) {
      requests.set(args[1], assetReference(args[1], 'table'));
    } else if (mnemonic === 'Cs') {
      for (const {tokens} of parseStyleRule(args).declarations) {
        for (const token of tokens) {
          if (typeof token !== 'string') requests.set(token.asset, assetReference(token.asset, 'image'));
        }
      }
    } else if (mnemonic === 'Tf') {
      requests.set(args[0], assetReference(args[0], 'font', true));
      fonts.push(args);
    } else if (mnemonic === 'Nl' || mnemonic === 'Pi') {
      requests.set(args[0], assetReference(args[0], 'image', mnemonic === 'Pi'));
    } else if (mnemonic === 'Ux' && args[2]) {
      requests.set(args[2], assetReference(args[2], 'image'));
    } else if (mnemonic === 'Mu' && args[3]) {
      requests.set(args[3], assetReference(args[3], 'image'));
    } else if (['Tr', 'Ad'].includes(mnemonic)) {
      requests.set(args[0], assetReference(args[0], 'audio'));
      if (args[4]) requests.set(args[4], assetReference(args[4], 'image'));
    } else if (mnemonic === 'Av') {
      requests.set(args[0], assetReference(args[0], 'media', true));
      if (args[2]) requests.set(args[2], assetReference(args[2], 'image', true));
    }
  }
  if (requests.size > 24) fail('006', 'Expected at most 24 direct assets in a build.', null);
  const images = new Set();
  const media = new Set();
  const fontSources = new Set();
  const output = new Map();
  let budget = 16 * MiB;
  for (const [path, {mime, extension, type, remote}] of requests) {
    let source = remote;
    if (remote) {
      if (host !== 'web' && host !== 'gallery') {
        fail('011', 'Remote asset addresses require the web target.', null, {path});
      }
    } else {
      try {
        const bytes = await assetBytes(sourceDirectory, path, type, budget);
        if (!matchingBytes(bytes, extension, type)) throw new Error('file contents do not match the declared format');
        for (const [, , x, series, mode] of charts.get(path) ?? []) {
          chartData(new TextDecoder('utf-8', {fatal:true}).decode(bytes), extension, x, seriesNames(series), mode);
        }
        source = 'data:' + mime + ';base64,' + bytes.toString('base64');
        budget -= bytes.length;
      } catch (error) {
        const reason = error.code === 'ENOENT' ? 'file not found next to the source' :
          error.code ? 'the input file could not be opened' : error.message;
        fail('020', 'Could not embed asset: ' + reason + '.', null, {path});
      }
    }
    const permissions = {image: images, font: fontSources, video: media, audio: media}[type];
    permissions?.add(remote ? new URL(remote).origin : 'data:');
    output.set(path, {source, type, mime});
  }
  const fontCss = fonts.map(([path, min, max]) =>
    '@font-face{font-family:"XNY Authored";font-weight:' + (min === max ? min : min + ' ' + max) +
    ';font-style:normal;font-display:swap;src:url("' + output.get(path).source + '") format("' +
    ({woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype'})[requests.get(path).extension] + '")}').join('');
  return {
    items: Object.fromEntries([...output].filter(([, entry]) => storable(entry.type))),
    fontCss, images: [...images], media: [...media], fonts: [...fontSources]
  };
}
