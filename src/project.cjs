'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { createReadStream } = require('node:fs');
const { pathParts } = require('./y.cjs');

const vayEntry = new Set(['.vay', '.vayb', '.vey', '.xny', '.xty']);
const vayCompanion = new Set(['.vayc', '.vays', '.vaya', '.vaylib', '.vayjslib']);
const html = new Set(['.html', '.htm']);
const webSource = new Set([...html, '.js', '.mjs', '.cjs', '.css']);
const types = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.cjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8'
};
const ignored = new Set(['node_modules', 'dist', 'build', 'vendor', 'coverage', '.git', '.toolchain']);
const extension = file => path.extname(file).toLowerCase();
const relative = (root, file) => path.relative(root, file).split(path.sep).join('/');
const encode = value => value.split('/').map(encodeURIComponent).join('/');
const supported = file => [...vayEntry, ...vayCompanion, ...webSource].includes(extension(file));

async function localAsset(root, name) {
  const parts = pathParts(name);
  const target = await fs.realpath(path.join(root, ...parts));
  const rel = path.relative(root, target);
  if (!rel || path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep)) {
    throw new Error('The preview file is outside the project.');
  }
  pathParts(rel.split(path.sep).join('/'));
  const info = await fs.stat(target);
  if (!info.isFile() || !Object.hasOwn(types, extension(target))) throw new Error('This asset format cannot be previewed.');
  return { target, size: info.size, type: types[extension(target)] };
}

async function resolveInput(file, root, find, choose) {
  const ext = extension(file);
  if (vayEntry.has(ext)) return { kind: 'vay', entry: file };
  if (html.has(ext)) return { kind: 'web', entry: file };
  if (vayCompanion.has(ext)) {
    const neighbor = file.slice(0, -ext.length) + '.vay';
    const candidates = [...new Set([neighbor, ...await find('**/*.vay')])];
    const valid = [];
    for (const candidate of candidates) {
      try {
        const source = await fs.readFile(candidate, 'utf8');
        let ref = relative(path.dirname(candidate), file);
        if (!ref.startsWith('../')) ref = './' + ref;
        if (source.includes(JSON.stringify(ref)) || candidate === neighbor) valid.push(candidate);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    const matches = valid.length ? valid : candidates.filter(candidate => candidate !== neighbor);
    const target = matches.length > 1 ? await choose(matches) : matches[0];
    if (!target) throw new Error('Open a VAY entry that imports this companion file.');
    return { kind: 'vay', entry: target };
  }
  if (!webSource.has(ext)) throw new Error('Open a VAY, JavaScript, HTML, or CSS file.');
  const stem = file.slice(0, -ext.length);
  for (const candidate of [stem + '.html', path.join(path.dirname(file), 'index.html'), path.join(root, 'index.html')]) {
    if (await fs.stat(candidate).then(stat => stat.isFile(), () => false)) return { kind: 'web', entry: candidate };
  }
  return { kind: 'web', entry: file, standalone: true };
}

function standaloneHtml(file) {
  const url = encode(file);
  const stylesheet = extension(file) === '.css' ? '<link rel="stylesheet" href="' + url + '">' : '';
  const script = extension(file) === '.css' ? '' : '<script type="module" src="' + url + '"></script>';
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>VAY Studio Preview</title>' + stylesheet + '<body><main id="app">' +
    (stylesheet ? '<h1>Stylesheet Preview</h1><p>Text, controls and layout respond to your stylesheet.</p><button>Sample Button</button>' : '') +
    '</main>' + script + '</body></html>';
}

async function buildWeb(source, root) {
  const physical = await fs.realpath(root);
  let buildRoot = physical;
  for (const component of ['dist', 'studio-web']) {
    buildRoot = path.join(buildRoot, component);
    await fs.mkdir(buildRoot).catch(error => { if (error.code !== 'EEXIST') throw error; });
    const stat = await fs.lstat(buildRoot);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('The build folder must be local.');
  }
  const destination = await fs.mkdtemp(path.join(buildRoot, 'web-'));
  const entry = relative(root, source.entry);
  let count = 0;
  let total = 0;
  async function copy(dir) {
    for (const member of await fs.readdir(dir, { withFileTypes: true })) {
      if (member.name.startsWith('.') || ignored.has(member.name) || member.isSymbolicLink()) continue;
      const file = path.join(dir, member.name);
      if (member.isDirectory()) { await copy(file); continue; }
      if (!member.isFile() || !Object.hasOwn(types, extension(member.name))) continue;
      const name = relative(root, file);
      let asset;
      try { asset = await localAsset(physical, name); }
      catch { continue; }
      count++;
      total += asset.size;
      if (count > 3000 || total > 128 * 1024 * 1024) throw new Error('The web export exceeded 3,000 assets or 128 MiB.');
      const target = path.join(destination, ...name.split('/'));
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(asset.target, target);
    }
  }
  await copy(root);
  const output = source.standalone ? path.join(destination, 'index.html') : path.join(destination, ...entry.split('/'));
  if (source.standalone) await fs.writeFile(output, standaloneHtml(entry), { flag: 'wx' });
  await fs.access(output);
  return output;
}

async function hostPreview(project, standalone) {
  const root = await fs.realpath(project);
  const key = randomUUID();
  const prefix = '/' + key + '/';
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
  const server = http.createServer(async (request, response) => {
    try {
      if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, headers).end(); return; }
      const requestPath = new URL(request.url, 'http://127.0.0.1').pathname;
      const withToken = requestPath.startsWith(prefix);
      if (!withToken && request.headers['sec-fetch-site'] !== 'same-origin') { response.writeHead(404, headers).end(); return; }
      const name = decodeURIComponent(requestPath.slice(withToken ? prefix.length : 1));
      if ((!name || name === '__studio_preview__.html') && standalone) {
        const page = standaloneHtml(standalone);
        response.writeHead(200, { ...headers, 'Content-Type': types['.html'] });
        response.end(request.method === 'HEAD' ? undefined : page);
        return;
      }
      const asset = await localAsset(root, name || 'index.html');
      response.writeHead(200, { ...headers, 'Content-Type': asset.type, 'Content-Length': asset.size });
      if (request.method === 'HEAD') { response.end(); return; }
      const stream = createReadStream(asset.target);
      stream.on('error', () => response.destroy());
      response.on('close', () => stream.destroy());
      stream.pipe(response);
    } catch { if (!response.headersSent) response.writeHead(404, headers).end(); else response.destroy(); }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  return { base, close() { server.close(); server.closeAllConnections(); } };
}

module.exports = { relative, encode, supported, resolveInput, buildWeb, hostPreview };
