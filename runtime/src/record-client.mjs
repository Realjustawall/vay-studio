import {recordChange, recordExtension, recordLimits, recordPage, recordSchema, recordThreshold} from './record-schema.mjs';

function openRecords(name) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('xny-records:' + name, 1);
    open.onerror = () => reject(new Error('The local records database is unavailable.'));
    open.onblocked = () => reject(new Error('Close other windows using this database and try again.'));
    open.onupgradeneeded = () => {
      open.result.createObjectStore('schemas', {keyPath: 'slot'});
      const rows = open.result.createObjectStore('rows', {keyPath: ['slot', 'id']});
      rows.createIndex('by-slot', 'slot');
    };
    open.onsuccess = () => resolve(open.result);
  });
}

function runTransaction(db, slot, mode, operation) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['schemas', 'rows'], mode);
    const schemas = tx.objectStore('schemas');
    const rows = tx.objectStore('rows');
    let result;
    let fault;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(fault ?? new Error('The local records database operation failed.'));
    const guard = action => event => {
      try { result = action(event.target.result); }
      catch (error) { fault = error; tx.abort(); }
    };
    schemas.get(slot).onsuccess = guard(schema => operation(schema, schemas, rows, guard));
  });
}
const searchable = text => text.replace(/[A-Z]/g, char => char.toLowerCase());

export async function connectRecords({slot, schema, appId, storage}) {
  if (storage.records) return {request: body => storage.records({...body, slot})};
  const fields = recordSchema(schema);
  const db = await openRecords(appId);
  db.onversionchange = () => db.close();
  const close = () => db.close();
  try {
    await runTransaction(db, slot, 'readwrite', (stored, schemas, rows, guard) => {
      if (!stored) { schemas.add({slot, schema, sequence: 0}); return; }
      const newFields = recordExtension(stored.schema, schema);
      if (!newFields) return;
      rows.index('by-slot').getAll(slot).onsuccess = guard(entries => {
        for (const row of entries) rows.put({...row, values: [...row.values, ...newFields.map(() => null)]});
        schemas.put({...stored, schema});
      });
    });
  } catch (error) { close(); throw error; }
  return {
    close,
    request(query) {
      const reading = query.action === 'list' || query.action === 'below';
      return runTransaction(db, slot, reading ? 'readonly' : 'readwrite', (stored, schemas, rows, guard) => {
        if (stored?.schema !== schema) return {state: 'schema-changed'};
        rows.index('by-slot').getAll(slot).onsuccess = guard(entries => {
          if (query.action === 'below') {
            const {column, limit} = recordThreshold(query, fields);
            return {total: entries.filter(row => row.values[column] !== null && row.values[column] <= limit).length};
          }
          if (reading) {
            const {page, sort, descending, search} = recordPage(query, fields);
            const filter = searchable(search);
            const matches = !filter ? entries : entries.filter(row => row.values.some((item, index) =>
              fields[index].type === 't' && item !== null && searchable(item).includes(filter)));
            matches.sort((a, b) => {
              if (sort < 0 || a.values[sort] === b.values[sort]) return b.sequence - a.sequence;
              const [left, right] = [a.values[sort], b.values[sort]];
              const direction = descending ? -1 : 1;
              return direction * (left === null || (right !== null && left < right) ? -1 : 1);
            });
            return {total: matches.length, rows: matches.slice(page * recordLimits.page, (page + 1) * recordLimits.page)
              .map(({id, revision, values}) => ({id, revision, values}))};
          }
          const {action, id, revision, values} = recordChange(query, fields);
          const current = entries.find(record => record.id === id);
          if (action === 'create' && current) return {state: current.revision === 0 &&
            JSON.stringify(current.values) === JSON.stringify(values) ? 'saved' : 'conflict'};
          if (action !== 'create' && current?.revision !== revision) return {state: 'conflict'};
          if (action === 'delete') { rows.delete([slot, id]); return {state: 'saved'}; }
          if (action === 'create' && entries.length >= recordLimits.rows) return {state: 'full'};
          const duplicate = fields.findIndex((field, index) => field.unique && entries.some(other =>
            other.id !== id && other.values[index] === values[index]));
          if (duplicate >= 0) return {state: 'duplicate', field: duplicate};
          const sequence = current?.sequence ?? stored.sequence + 1;
          if (!current) schemas.put({...stored, sequence});
          rows.put({slot, id, sequence, revision: current ? current.revision + 1 : 0, values});
          return {state: 'saved'};
        });
      });
    }
  };
}

