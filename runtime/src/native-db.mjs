import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {isCents} from './math.mjs';
import {isStock, readList} from './runtime.mjs';

export const BODY_LIMIT = 220000;
function validValue(kind, value) {
  if (typeof value !== 'string' || value.length > 200000) return false;
  try {
    if (kind === 'stock') return /^(0|[1-9][0-9]{0,4})$/.test(value) && isStock(Number(value));
    if (kind === 'savings') return /^(0|[1-9][0-9]{0,12})$/.test(value) && isCents(Number(value));
    if (kind !== 'tasks') return false;
    readList({getItem: () => value}, '');
    return true;
  } catch { return false; }
}
export function openAppDatabase(path, manifest) {
  if (manifest.version !== 1 || !Array.isArray(manifest.slots) || manifest.slots.length > 32) {
    throw new Error('Unsupported XNY storage manifest.');
  }
  const slots = new Map(manifest.slots.map(({key, kind}) => [key, kind]));
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
    db.exec('CREATE TABLE IF NOT EXISTS cells (key TEXT PRIMARY KEY, kind TEXT NOT NULL, value TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision >= 0)) STRICT');
    db.exec('CREATE TABLE IF NOT EXISTS receipts (sequence INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, key TEXT NOT NULL, expected INTEGER NOT NULL, value TEXT NOT NULL) STRICT');
    db.exec('CREATE TABLE IF NOT EXISTS savings_history (sequence INTEGER PRIMARY KEY, key TEXT NOT NULL, before_cents INTEGER NOT NULL, after_cents INTEGER NOT NULL, created_ms INTEGER NOT NULL) STRICT; CREATE INDEX IF NOT EXISTS savings_history_key ON savings_history(key, sequence)');
    const historyClear = db.prepare('DELETE FROM savings_history WHERE key = ?');
    const historyAdd = db.prepare('INSERT INTO savings_history (key, before_cents, after_cents, created_ms) VALUES (?, ?, ?, ?)');
    const historyList = db.prepare('SELECT before_cents AS before, after_cents AS after, created_ms AS time FROM savings_history WHERE key = ? ORDER BY sequence DESC LIMIT 100');
    const historyTrim = db.prepare('DELETE FROM savings_history WHERE key = ? AND sequence <= (SELECT sequence FROM savings_history WHERE key = ? ORDER BY sequence DESC LIMIT 1 OFFSET 100)');
    const receipt = db.prepare('SELECT key, expected, value FROM receipts WHERE id = ?');
    const storeReceipt = db.prepare('INSERT INTO receipts (id, key, expected, value) VALUES (?, ?, ?, ?)');
    const trimReceipts = db.prepare('DELETE FROM receipts WHERE sequence <= (SELECT sequence FROM receipts ORDER BY sequence DESC LIMIT 1 OFFSET 2048)');
    const insert = db.prepare('INSERT OR IGNORE INTO cells(key, kind, value, revision) VALUES (?, ?, ?, 0)');
    const restoreCell = db.prepare('UPDATE cells SET value = ?, revision = revision + 1 WHERE key = ? AND kind = ? AND revision < 9007199254740991');
    const select = db.prepare('SELECT kind, value, revision FROM cells WHERE key = ?');
    const swap = db.prepare('UPDATE cells SET value = ?, revision = revision + 1 WHERE key = ? AND kind = ? AND revision = ? AND revision < 9007199254740991 RETURNING value, revision');
    db.exec('BEGIN IMMEDIATE');
    for (const {key, kind, initial} of manifest.slots) {
      if (!['stock', 'savings', 'tasks'].includes(kind) || !validValue(kind, initial)) throw new Error('Invalid slot definition.');
      insert.run(key, kind, initial);
    }
    db.exec('COMMIT');
    function read(key) {
      const row = select.get(key);
      if (!row || row.kind !== slots.get(key) || !validValue(row.kind, row.value) || !Number.isSafeInteger(row.revision)) {
        throw new Error('Invalid or undeclared storage slot.');
      }
      return {value: row.value, revision: row.revision};
    }
    const savings = [...slots].flatMap(([key, kind]) => kind === 'savings' ? [key] : []);
    function collect(includeHistory) {
      db.exec('BEGIN');
      try {
        const versioned = Object.fromEntries([...slots.keys()].map(key => [key, read(key)]));
        const values = includeHistory ? Object.fromEntries(Object.entries(versioned).map(([key, row]) => [key, row.value])) : versioned;
        const result = includeHistory ? {values, history: Object.fromEntries(savings.map(key => [key, historyList.all(key)]))} : values;
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }
    const balance = value => isCents(value) && value >= 0;
    return {
      restore(values, histories) {
        if (!values || typeof values !== 'object' || Array.isArray(values) ||
            Object.keys(values).length !== slots.size || [...slots].some(([key, kind]) =>
              !Object.hasOwn(values, key) || !validValue(kind, values[key]))) {
          throw new Error('Backup does not match the application storage schema.');
        }
        if (histories !== undefined && (!histories || typeof histories !== 'object' ||
            Array.isArray(histories) || Object.keys(histories).length !== savings.length ||
            savings.some(key => !Object.hasOwn(histories, key) || !Array.isArray(histories[key]) ||
              histories[key].length > 100 || histories[key].some(row =>
                !row || !balance(row.before) || !balance(row.after) || row.before === row.after ||
                !Number.isSafeInteger(row.time) || row.time < 0 || row.time > 8640000000000000)))) {
          throw new Error('Backup contains invalid savings history.');
        }
        db.exec('BEGIN IMMEDIATE');
        try {
          for (const [key, kind] of slots) {
            if (restoreCell.run(values[key], key, kind).changes !== 1) throw new Error('Could not restore a storage slot.');
          }
          if (histories !== undefined) for (const key of savings) {
            historyClear.run(key);
            for (const row of histories[key].slice().reverse()) historyAdd.run(key, row.before, row.after, row.time);
          }
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      },
      snapshot: () => collect(false),
      archive: () => collect(true),
      history(key) {
        if (slots.get(key) !== 'savings') throw new Error('Invalid savings slot.');
        return historyList.all(key);
      },
      commit(key, expected, value, id) {
        const kind = slots.get(key);
        if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id) || !kind || !Number.isSafeInteger(expected) || expected < 0 || !validValue(kind, value)) {
          throw new Error('Invalid storage update.');
        }
        const digest = createHash('sha256').update(value).digest('hex');
        db.exec('BEGIN IMMEDIATE');
        try {
          const previous = receipt.get(id);
          let result;
          if (previous) {
            if (previous.key !== key || previous.expected !== expected || previous.value !== digest) {
              throw new Error('Storage request ID was already used.');
            }
            result = {saved: true, ...read(key)};
          } else {
            const before = kind === 'savings' ? read(key).value : null;
            const updated = swap.get(value, key, kind, expected);
            if (updated) {
              if (kind === 'savings' && before !== value) {
                historyAdd.run(key, Number(before), Number(value), Date.now());
                historyTrim.run(key, key);
              }
              const {lastInsertRowid} = storeReceipt.run(id, key, expected, digest);
              if (Number(lastInsertRowid) % 128 === 0) trimReceipts.run();
            }
            result = updated ? {saved: true, ...updated} : {saved: false, ...read(key)};
          }
          db.exec('COMMIT');
          return result;
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      },
      close: () => db.close()
    };
  } catch (error) {
    db.close();
    throw error;
  }
}







