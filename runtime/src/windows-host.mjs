import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {mkdir, readFile} from 'node:fs/promises';
import {join, dirname} from 'node:path';
import {openRecordDatabase} from './record-db.mjs';
import {openMediaLibrary} from './media-library.mjs';
import {openAppDatabase, BODY_LIMIT} from './native-db.mjs';

const root = dirname(process.execPath);
const base = process.env.LOCALAPPDATA;
if (!base) throw new Error('LOCALAPPDATA is unavailable.');
const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
if (!/^(app-[a-z0-9-]{1,48}|ir-[a-f0-9]{64})$/.test(manifest.appId)) throw new Error('Invalid application identity.');
const dir = join(base, 'XNY', manifest.appId);
await mkdir(dir, {recursive: true});
const page = await readFile(join(root, 'index.html'));
const database = openAppDatabase(join(dir, 'data.sqlite'), manifest);
const records = manifest.records?.length ? openRecordDatabase(join(dir, 'records.sqlite'), manifest.records) : null;
const media = manifest.mediaLocal ? await openMediaLibrary(join(dir, 'media')) : null;
const session = '/' + randomBytes(24).toString('hex') + '/';
const server = createServer({requestTimeout: 5000, headersTimeout: 5000, maxHeaderSize: 8192}, async (req, res) => {
  const host = '127.0.0.1:' + server.address().port;
  const send = (status, type, content) => res.writeHead(status, {'Content-Type': type,
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'}).end(content);
  if (req.headers.host !== host) return send(404, 'text/plain', 'Missing');
  if (req.method === 'GET' && req.url === session) return send(200, 'text/html; charset=utf-8', page);
  const mediaPath = session + 'media/';
  if (media && req.url?.startsWith(mediaPath)) {
    try { return await media(req, res, req.url.slice(mediaPath.length), 'http://' + host); }
    catch {
      if (res.headersSent) return res.destroy();
      return send(500, 'text/plain', 'The media library request failed.');
    }
  }
  if (req.method !== 'POST' || req.url !== session + 'db' || req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json') return send(404, 'text/plain', 'Missing');
  try {
    let count = 0;
    const chunks = [];
    for await (const chunk of req) {
      count += chunk.length;
      if (count > BODY_LIMIT) return send(413, 'text/plain', 'Request too large');
      chunks.push(chunk);
    }
    const request = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks)));
    const data = request.method === 'snapshot' ? database.snapshot() :
      request.method === 'records' && records ? records.request(request) :
      request.method === 'history' ? database.history(request.key) :
      request.method === 'commit' ? database.commit(request.key, request.revision, request.value, request.id) : null;
    if (data === null) return send(400, 'text/plain', 'Unsupported operation');
    return send(200, 'application/json; charset=utf-8', JSON.stringify(data));
  } catch {
    return send(400, 'text/plain', 'The database operation could not be completed.');
  }
});
server.listen(0, '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + session);
});
const parent = Number(process.env.XNY_LAUNCHER_PID);
if (Number.isSafeInteger(parent) && parent > 0) setInterval(() => {
  try { process.kill(parent, 0); } catch { server.close(() => process.exit(0)); }
}, 2000).unref();


