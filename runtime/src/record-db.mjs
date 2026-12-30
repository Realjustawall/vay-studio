import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {recordChange, recordExtension, recordLimits, recordPage, recordSchema, recordThreshold, validRecordValue} from './record-schema.mjs';

function definition(field, index) {
  const name = 'c' + index;
  const type = 'td'.includes(field.type) ? 'TEXT' : 'INTEGER';
  const checks = {
    t: "length(" + name + ") BETWEEN 1 AND " + recordLimits.text,
    i: name + ' BETWEEN -2147483648 AND 2147483647',
    q: name + ' BETWEEN 0 AND 2147483647',
    m: name + ' BETWEEN -' + recordLimits.money + ' AND ' + recordLimits.money,
    b: name + ' IN (0, 1)',
    d: 'length(' + name + ') = 10'
  };
  return name + ' ' + type + (field.optional ? '' : ' NOT NULL') + (field.unique ? ' UNIQUE' : '') +
    ' CHECK (' + checks[field.type] + ')';
}

function prepareTable(db, slot, schema, fields) {
  const table = 'records_' + slot;
  const names = fields.map((_, index) => 'c' + index);
  const values = names.join(', ');
  db.exec('CREATE TABLE IF NOT EXISTS ' + table + ' (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE,' +
    ' revision INTEGER NOT NULL CHECK (revision BETWEEN 0 AND 2147483647), ' +
    fields.map(definition).join(', ') + ') STRICT');
  for (const [index, field] of fields.entries()) {
    if (!field.unique) db.exec('CREATE INDEX IF NOT EXISTS ' + table + '_c' + index + ' ON ' + table + ' (c' + index + ', seq)');
  }
  const registered = db.prepare('SELECT schema FROM record_schemas WHERE slot = ?');
  const currentSchema = () => registered.get(slot)?.schema === schema;
  const lookup = db.prepare('SELECT id, revision, ' + values + ' FROM ' + table + ' WHERE id = ?');
  const allRows = db.prepare('SELECT id, revision, ' + values + ' FROM ' + table + ' ORDER BY seq');
  const clear = db.prepare('DELETE FROM ' + table);
  const count = db.prepare('SELECT COUNT(*) AS n FROM ' + table);
  const insert = db.prepare('INSERT INTO ' + table + '(id, revision, ' + values + ') VALUES (?, 0, ' + names.map(() => '?').join(', ') + ')');
  const update = db.prepare('UPDATE ' + table + ' SET revision = revision + 1, ' + names.map(name => name + ' = ?').join(', ') +
    ' WHERE id = ? AND revision = ?');
  const remove = db.prepare('DELETE FROM ' + table + ' WHERE id = ? AND revision = ?');
  const unique = fields.flatMap((field, index) => field.unique ? [{
    index, lookup: db.prepare('SELECT id FROM ' + table + ' WHERE c' + index + ' = ? AND id <> ?')
  }] : []);
  const searchColumns = fields.flatMap((field, index) => field.type === 't' ? ['c' + index] : []);
  const searchFilter = searchColumns.length ? ' WHERE ' +
    searchColumns.map(name => 'instr(lower(' + name + '), lower(?)) > 0').join(' OR ') : ' WHERE 0';
  const searchCount = db.prepare('SELECT COUNT(*) AS n FROM ' + table + searchFilter);
  const pages = new Map();
  const counters = new Map();
  function below(request) {
    const {column, limit} = recordThreshold(request, fields);
    if (!currentSchema()) return {state: 'schema-changed'};
    if (!counters.has(column)) counters.set(column, db.prepare('SELECT COUNT(*) AS n FROM ' + table + ' WHERE ' + names[column] + ' <= ?'));
    return {total: counters.get(column).get(limit).n};
  }

  function row(record) {
    return {id: record.id, revision: record.revision, values: names.map((name, index) =>
      fields[index].type === 'b' && record[name] !== null ? Boolean(record[name]) : record[name])};
  }
  function page(request) {
    const {page, sort, descending, search} = recordPage(request, fields);
    const order = sort < 0 ? 'seq DESC' : names[sort] + (descending ? ' DESC' : ' ASC') + ', seq DESC';
    const selection = search ? searchFilter : '';
    const key = order + selection;
    if (!pages.has(key)) pages.set(key, db.prepare('SELECT id, revision, ' + values + ' FROM ' + table + selection +
      ' ORDER BY ' + order + ' LIMIT ? OFFSET ?'));
    const params = search ? searchColumns.map(() => search) : [];
    db.exec('BEGIN');
    try {
      if (!currentSchema()) { db.exec('ROLLBACK'); return {state: 'schema-changed'}; }
      const total = (search ? searchCount : count).get(...params).n;
      const rows = pages.get(key).all(...params, recordLimits.page, page * recordLimits.page).map(row);
      db.exec('COMMIT');
      return {total, rows};
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }

  function change(request) {
    const {action, id, revision, values: input} = recordChange(request, fields);
    db.exec('BEGIN IMMEDIATE');
    try {
      if (!currentSchema()) { db.exec('ROLLBACK'); return {state: 'schema-changed'}; }
      const current = lookup.get(id);
      let result;
      if (action === 'delete') result = {state: remove.run(id, revision).changes ? 'saved' : 'conflict'};
      else if (action === 'create' && current) {
        result = {state: current.revision === 0 && JSON.stringify(row(current).values) === JSON.stringify(input) ? 'saved' : 'conflict'};
      } else if (action === 'update' && current?.revision !== revision) result = {state: 'conflict'};
      else if (action === 'create' && count.get().n >= recordLimits.rows) result = {state: 'full'};
      else {
        const bound = input.map(value => typeof value === 'boolean' ? Number(value) : value);
        const duplicate = unique.find(check => bound[check.index] !== null && check.lookup.get(bound[check.index], id));
        if (duplicate) result = {state: 'duplicate', field: duplicate.index};
        else {
          if (action === 'create') insert.run(id, ...bound);
          else update.run(...bound, id, revision);
          result = {state: 'saved'};
        }
      }
      db.exec('COMMIT');
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }
  function archive() {
    db.exec('BEGIN');
    try {
      if (!currentSchema()) throw new Error('The saved table schema has changed.');
      const rows = allRows.all().map(record => row(record).values);
      db.exec('COMMIT');
      return {schema, rows};
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }

  function restore(archive) {
    const source = recordSchema(archive?.schema);
    const additions = archive?.schema === schema ? [] : recordExtension(archive?.schema, schema);
    if (!source || !additions || !Array.isArray(archive.rows) || archive.rows.length > recordLimits.rows ||
        !archive.rows.every(values => Array.isArray(values) && values.length === source.length &&
          source.every((field, index) => validRecordValue(field, values[index])))) {
      throw new Error('The archive does not match the saved table schema.');
    }
    const empty = additions.map(() => null);
    db.exec('BEGIN IMMEDIATE');
    try {
      if (!currentSchema()) throw new Error('The saved table schema has changed.');
      clear.run();
      for (const values of archive.rows) {
        const bound = values.map(value => typeof value === 'boolean' ? Number(value) : value);
        insert.run(randomUUID().replaceAll('-', ''), ...bound, ...empty);
      }
      db.exec('COMMIT');
      return archive.rows.length;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }
  return {page, change, below, archive, restore};
}

export function openRecordDatabase(path, declarations) {
  if (!Array.isArray(declarations) || declarations.length > 32) throw new Error('Invalid records manifest.');
  const db = new DatabaseSync(path);
  const tables = new Map();
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
    db.exec('CREATE TABLE IF NOT EXISTS record_schemas (slot INTEGER PRIMARY KEY, schema TEXT NOT NULL) STRICT');
    const readSchema = db.prepare('SELECT schema FROM record_schemas WHERE slot = ?');
    const addSchema = db.prepare('INSERT INTO record_schemas (slot, schema) VALUES (?, ?)');
    const updateSchema = db.prepare('UPDATE record_schemas SET schema = ? WHERE slot = ?');
    db.exec('BEGIN IMMEDIATE');
    for (const {slot, schema} of declarations) {
      const fields = recordSchema(schema);
      if (!Number.isInteger(slot) || slot < 0 || slot >= 32 || tables.has(slot) || !fields) {
        throw new Error('Invalid record table declaration.');
      }
      const current = readSchema.get(slot);
      if (current && current.schema !== schema) {
        const newFields = recordExtension(current.schema, schema);
        if (!newFields) { tables.set(slot, null); continue; }
        newFields.forEach((field, index) => db.exec('ALTER TABLE records_' + slot + ' ADD COLUMN ' +
          definition(field, fields.length - newFields.length + index)));
        updateSchema.run(schema, slot);
      }
      if (!current) addSchema.run(slot, schema);
      tables.set(slot, prepareTable(db, slot, schema, fields));
    }
    db.exec('COMMIT');
  } catch (error) { db.close(); throw error; }
  function declared(slot) {
    const table = tables.get(slot);
    if (!table) throw new Error('The declared table is unavailable or its schema is incompatible.');
    return table;
  }
  return {
    archive: slot => declared(slot).archive(),
    restore: (slot, archive) => declared(slot).restore(archive),
    request(request) {
      const table = tables.get(request.slot);
      if (table === null) return {state: 'schema-changed'};
      if (!table) throw new Error('Undeclared record table.');
      return request.action === 'list' ? table.page(request) : request.action === 'below' ? table.below(request) : table.change(request);
    },
    close: () => db.close()
  };
}

