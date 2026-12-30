import {access, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {nativeManifest} from './native-manifest.mjs';
import {openRecordDatabase} from './record-db.mjs';
import {openAppDatabase} from './native-db.mjs';
import {fail} from './language.mjs';

export async function appData(action, ir, path) {
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA) {
    fail('017', 'The Windows native application database is unavailable.', null);
  }
  const manifest = nativeManifest(ir);
  const databasePath = join(process.env.LOCALAPPDATA, 'XNY', manifest.appId, 'data.sqlite');
  await access(databasePath).catch(() => fail('017', 'Start the Windows application before accessing its database.', null));
  let backup;
  if (action === 'restore') {
    const {readUtf8} = await import('./input.mjs');
    try { backup = JSON.parse(await readUtf8(path, 8 * 1024 * 1024)); }
    catch (error) { if (error.code) throw error; fail('017', 'Invalid backup JSON.', null); }
    if (![1, 2].includes(backup?.version) || backup.appId !== manifest.appId) fail('017', 'Backup app identity or version differs.', null);
  }
  const database = openAppDatabase(databasePath, manifest);
  try {
    if (action === 'backup') {
      await writeFile(path, JSON.stringify({version: 2, appId: manifest.appId, ...database.archive()}) + '\n', {flag: 'wx'});
    } else database.restore(backup.values, backup.version === 2 ? backup.history ?? null : undefined);
    return {action, appId: manifest.appId, file: path, slots: manifest.slots.length};
  } finally { database.close(); }
}

export async function tableData(action, ir, slot, path) {
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA) {
    fail('017', 'The Windows native application database is unavailable.', null);
  }
  const manifest = nativeManifest(ir);
  if (!manifest.records.some(table => table.slot === slot)) fail('017', 'The application does not declare this table.', null);
  const databasePath = join(process.env.LOCALAPPDATA, 'XNY', manifest.appId, 'records.sqlite');
  await access(databasePath).catch(() => fail('017', 'Start the Windows application before accessing its database.', null));
  let archive;
  if (action === 'restore-table') {
    const {readUtf8} = await import('./input.mjs');
    try { archive = JSON.parse(await readUtf8(path, 96 * 1024 * 1024)); }
    catch (error) {
      if (error.code) throw error;
      fail('017', 'Invalid table archive JSON.', null);
    }
    if (archive?.version !== 1 || archive.appId !== manifest.appId || archive.slot !== slot) {
      fail('017', 'The archive app identity, table slot or format version differs.', null);
    }
  }
  const db = openRecordDatabase(databasePath, manifest.records);
  try {
    let count;
    if (action === 'backup-table') {
      const snapshot = db.archive(slot);
      await writeFile(path, JSON.stringify({version: 1, appId: manifest.appId, slot, ...snapshot}) + '\n', {flag: 'wx'});
      count = snapshot.rows.length;
    } else count = db.restore(slot, archive);
    return {action, appId: manifest.appId, slot, file: path, rows: count};
  } finally { db.close(); }
}
