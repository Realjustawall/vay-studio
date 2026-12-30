import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {createReadStream, createWriteStream} from 'node:fs';
import {mkdir, mkdtemp, rename, rm, stat} from 'node:fs/promises';
import {join} from 'node:path';
import {Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {clipRange} from './media-range.mjs';
import {inspectMedia, convertMedia, mediaPresets} from './media-tools.mjs';

export const maxUpload = 128 * 1024 * 1024;
const libraryLimit = 1024 * 1024 * 1024;
const maxMedia = 1500;
const mediaId = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';

function displayName(header) {
  try {
    const raw = decodeURIComponent(typeof header === 'string' ? header : '');
    return raw.split(/[\\/]/).at(-1).replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 144) || 'Untitled media';
  } catch { return 'Untitled media'; }
}
export function byteRange(header, length) {
  if (header === undefined) return null;
  const match = /^bytes=(\d{0,16})-(\d{0,16})$/.exec(header);
  if (!match || (!match[1] && !match[2]) || length <= 0) return false;
  const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), length - 1) : length - 1;
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start <= end && start < length ?
    {start, end} : false;
}

export async function openMediaLibrary(directory) {
  const blobs = join(directory, 'files');
  const work = join(directory, 'scratch');
  await Promise.all([mkdir(blobs, {recursive: true}), mkdir(work, {recursive: true})]);
  const db = new DatabaseSync(join(directory, 'library.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=2500;');
  db.exec(`CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('audio','video','image')),
    mime TEXT NOT NULL, size INTEGER NOT NULL CHECK(size > 0),
    duration REAL, codec TEXT NOT NULL, width INTEGER, height INTEGER,
    added INTEGER NOT NULL, favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1))
  ) STRICT`);
  db.exec('CREATE TABLE IF NOT EXISTS media_deletions (id TEXT PRIMARY KEY) STRICT');
  const deleted = db.prepare('SELECT id FROM media_deletions LIMIT 1500');
  const queueRemoval = db.prepare('INSERT INTO media_deletions (id) VALUES (?)');
  const forgetRemoval = db.prepare('DELETE FROM media_deletions WHERE id = ?');
  const remove = db.prepare('DELETE FROM media WHERE id = ?');
  async function discardFile(id) {
    try { await rm(join(blobs, id), {force: true}); forgetRemoval.run(id); }
    catch { /* Leave the tombstone for a later cleanup. */ }
  }
  for (const {id} of deleted.all()) await discardFile(id);
  const select = db.prepare('SELECT * FROM media WHERE id = ?');
  const listings = db.prepare('SELECT * FROM media ORDER BY added DESC, id LIMIT 1500');
  const totals = db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(size),0) AS size FROM media');
  const insert = db.prepare('INSERT INTO media (id,title,kind,mime,size,duration,codec,width,height,added) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const favorite = db.prepare('UPDATE media SET favorite = ? WHERE id = ?');
  let active = 0;
  let activeReads = 0;

  async function importFile(request, scratch, signal) {
    const length = Number(request.headers['content-length']);
    if (!Number.isSafeInteger(length) || length < 1 || length > maxUpload) throw new Error('Choose a local file up to 128 MiB.');
    const title = displayName(request.headers['x-xny-filename']);
    const transfer = join(scratch, 'selected-input');
    let bytes = 0;
    await pipeline(request, new Transform({transform(chunk, _, callback) {
      bytes += chunk.length;
      if (bytes > maxUpload) return callback(new Error('File exceeds the upload limit.'));
      callback(null, chunk);
    }}), createWriteStream(transfer, {flags: 'wx'}), {signal});
    if (bytes !== length) throw new Error('The transfer was incomplete.');
    const info = await inspectMedia(transfer, signal);
    const id = randomUUID();
    const destination = join(blobs, id);
    await rename(transfer, destination);
    try {
      db.exec('BEGIN IMMEDIATE');
      const current = totals.get();
      if (current.count >= maxMedia || current.size + bytes > libraryLimit) throw new Error('The library size limit has been reached.');
      insert.run(id, title, info.kind, info.mime, bytes, info.duration, info.codec, info.width, info.height, Date.now());
      db.exec('COMMIT');
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      await rm(destination, {force: true});
      throw error;
    }
    return select.get(id);
  }

  return async function media(request, response, path, origin) {
    const common = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'};
    const json = (code, payload) => response.writeHead(code, {...common, 'Content-Type': 'application/json; charset=utf-8'}).end(JSON.stringify(payload));
    const read = new RegExp('^file/(' + mediaId + ')$').exec(path);
    if ((request.method === 'GET' || request.method === 'HEAD') && read) {
      const row = select.get(read[1]);
      if (!row) return json(404, {error: 'File unavailable.'});
      const file = join(blobs, row.id);
      if ((await stat(file).catch(() => null))?.size !== row.size) return json(410, {error: 'The stored media file is unavailable.'});
      const range = byteRange(request.headers.range, row.size);
      if (range === false) return response.writeHead(416, {...common, 'Content-Range': 'bytes */' + row.size}).end();
      if (activeReads >= 8) return json(429, {error: 'Too many playback requests.'});
      const headers = {...common, 'Content-Type': row.mime, 'Accept-Ranges': 'bytes',
        'Content-Length': range ? range.end - range.start + 1 : row.size};
      if (range) headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + row.size;
      response.writeHead(range ? 206 : 200, headers);
      if (request.method === 'HEAD') return response.end();
      activeReads++;
      try { await pipeline(createReadStream(file, range ?? {}), response); } catch { response.destroy(); }
      finally { activeReads--; }
      return;
    }
    if (request.method !== 'POST' || request.headers.origin !== origin) return json(404, {error: 'Unavailable.'});
    if (path === 'list') { request.resume(); return json(200, {items: listings.all()}); }
    const flag = new RegExp('^favorite/(' + mediaId + ')/([01])$').exec(path);
    if (flag) {
      request.resume();
      if (!favorite.run(Number(flag[2]), flag[1]).changes) return json(404, {error: 'Item unavailable.'});
      return json(200, {item: select.get(flag[1])});
    }
    const removal = new RegExp('^remove/(' + mediaId + ')$').exec(path);
    if (removal) {
      request.resume();
      db.exec('BEGIN IMMEDIATE');
      try {
        if (!remove.run(removal[1]).changes) {
          db.exec('ROLLBACK');
          return json(404, {error: 'Item unavailable.'});
        }
        queueRemoval.run(removal[1]);
        db.exec('COMMIT');
      } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK');
        throw error;
      }
      await discardFile(removal[1]);
      return json(200, {removed: true});
    }
    const conversion = new RegExp('^convert/(' + mediaId + ')/(wav|mp4|jpg)$').exec(path);
    const cut = new RegExp('^clip/(' + mediaId + ')/(\\d{1,8})/(\\d{1,8})$').exec(path);
    if (path !== 'import' && !conversion && !cut) return json(404, {error: 'Unavailable.'});
    if (path === 'import' && request.headers['content-type'] !== 'application/octet-stream') {
      request.resume(); return json(415, {error: 'Choose a local file.'});
    }
    if (active >= 2) { request.resume(); return json(429, {error: 'Wait for one of the active media jobs.'}); }
    active++;
    const abort = new AbortController();
    const cancel = () => { if (!response.writableFinished) abort.abort(); };
    response.once('close', cancel);
    let scratch;
    try {
      scratch = await mkdtemp(join(work, 'job-'));
      if (path === 'import') return json(201, {item: await importFile(request, scratch, abort.signal)});
      request.resume();
      const id = (cut ?? conversion)[1];
      const preset = cut ? 'mp4' : conversion[2];
      const row = select.get(id);
      if (!row) return json(404, {error: 'Item unavailable.'});
      const clip = cut && row.kind === 'video' && clipRange(Number(cut[2]), Number(cut[3]), row.duration);
      if (cut && !clip) return json(422, {error: 'Choose a video range of 0.10 seconds to 15 minutes within the file.'});
      if (!clip && preset !== 'jpg' && row.duration > 900) return json(422, {error: 'This preset accepts at most 15 minutes.'});
      const output = join(scratch, 'conversion.' + preset);
      const result = await convertMedia(join(blobs, id), output, preset, abort.signal, clip);
      response.writeHead(200, {...common, 'Content-Type': mediaPresets[preset].mime, 'Content-Length': result.length,
        'Content-Disposition': 'attachment; filename="xny-conversion.' + preset + '"'});
      await pipeline(createReadStream(output), response);
    } catch (error) {
      if (!response.headersSent && !response.destroyed) {
        const message = error.code ? 'A local media operation failed.' : error.message;
        json(422, {error: message});
      } else response.destroy();
    } finally {
      response.off('close', cancel);
      active--;
      if (scratch) await rm(scratch, {recursive: true, force: true, maxRetries: 3}).catch(() => {});
    }
  };
}
