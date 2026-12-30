import React, {useEffect, useId, useMemo, useRef, useState} from 'react';
import {fromCents, toCents} from './math.mjs';
import {connectRecords} from './record-client.mjs';
import {recordLimits, recordSchema, validRecordValue} from './record-schema.mjs';

const h = React.createElement;
const labels = Object.freeze({fields: {sku: 'SKU', id: 'ID', url: 'URL'}});
const label = field => field.name.split('-').map(word =>
  Object.hasOwn(labels.fields, word) ? labels.fields[word] : word[0].toUpperCase() + word.slice(1)).join(' ');
const fieldKind = {t: 'text', q: 'quantity', i: 'whole number', m: 'amount with up to two decimals', d: 'date', b: 'yes or no'};
const makeId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');

function inputValue(field, value) {
  if (value === null || value === undefined) return '';
  return field.type === 'm' ? fromCents(value) : String(value);
}
function displayValue(field, value) {
  if (value === null) return h('span', {className: 'records-null', 'aria-label': 'Not entered'}, '—');
  if (field.type === 'b') return h('span', {className: 'records-flag', 'data-value': value}, value ? 'Yes' : 'No');
  if (field.type !== 't') return h('bdi', null, inputValue(field, value));
  return value;
}
function parseValue(field, text) {
  const clean = text.trim();
  if (!clean) return null;
  switch (field.type) {
    case 'm': return toCents(clean) ?? NaN;
    case 'i':
    case 'q': return /^-?\d+$/.test(clean) ? Number(clean) : NaN;
    case 'b': return clean === 'true';
    default: return clean;
  }
}
function RecordEditor({fields, selected, title, connection, close, saved}) {
  const [values, setValues] = useState(() => fields.map((field, index) => inputValue(field, selected?.values[index])));
  const [fault, setFault] = useState('');
  const [badIndex, setBadIndex] = useState(-1);
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [id] = useState(() => selected?.id ?? makeId());
  const dialog = useRef(null);
  const heading = useId();
  const errorId = useId();
  useEffect(() => {
    const opener = document.activeElement;
    const element = dialog.current;
    element.showModal();
    return () => { element.close(); opener?.focus({preventScroll: true}); };
  }, []);
  const update = (index, value) => {
    setValues(current => current.map((entry, pos) => pos === index ? value : entry));
    if (badIndex === index) { setBadIndex(-1); setFault(''); }
  };
  async function submit(action) {
    if (pending || conflict) return;
    const input = values.map((value, index) => parseValue(fields[index], value));
    if (action !== 'delete') {
      const bad = fields.findIndex((field, index) => !validRecordValue(field, input[index]));
      if (bad >= 0) {
        setBadIndex(bad);
        setFault('Enter a valid ' + fieldKind[fields[bad].type] + ' for ' + label(fields[bad]) + '.');
        return;
      }
    }
    setFault('');
    setBadIndex(-1);
    setPending(true);
    try {
      const result = await connection.request({action, id, revision: selected?.revision,
        ...(action === 'delete' ? {} : {values: input})});
      switch (result.state) {
        case 'saved': saved(action); break;
        case 'duplicate':
          setBadIndex(result.field);
          setFault('A record already uses that ' + label(fields[result.field]) + '.');
          break;
        case 'conflict':
          setConflict(true);
          setFault('This record changed in another window. Close the editor and reopen the latest version.');
          break;
        case 'full': setFault('This table is full.'); break;
        default: setFault('The table is temporarily unavailable.');
      }
    } catch { setFault('The database could not save this change.'); }
    finally { setPending(false); }
  }
  return h('dialog', {ref: dialog, className: 'records-dialog', 'aria-labelledby': heading,
    onCancel: event => { event.preventDefault(); if (!pending) close(conflict); }},
    h('header', null, h('p', null, title), h('h2', {id: heading}, selected ? 'Edit record' : 'Add record')),
    h('form', {noValidate: true, onSubmit: event => { event.preventDefault(); submit(selected ? 'update' : 'create'); }},
      h('div', {className: 'records-fields'}, fields.map((field, index) => {
        const fieldLabel = heading + '-field-' + index;
        const input = {'aria-labelledby': fieldLabel, value: values[index], required: !field.optional, disabled: pending || conflict,
          onChange: event => update(index, event.target.value), 'aria-invalid': badIndex === index || undefined,
          'aria-describedby': badIndex === index ? errorId : undefined, autoFocus: index === 0};
        return h('label', {key: field.name, 'data-wide': field.type === 't' && !field.unique},
          h('span', {id: fieldLabel}, label(field)), field.optional && h('small', null, 'Optional'),
          field.type === 'b' ? h('select', input, h('option', {value: ''}, 'Choose an option'),
            h('option', {value: 'true'}, 'Yes'), h('option', {value: 'false'}, 'No')) :
            h('input', {...input, type: field.type === 'd' ? 'date' : 'text',
              inputMode: 'qi'.includes(field.type) ? 'numeric' : field.type === 'm' ? 'decimal' : undefined,
              maxLength: field.type === 't' ? recordLimits.text : field.type === 'd' ? undefined : 18,
              dir: field.type === 't' ? 'auto' : 'ltr'}));
      })),
      fault && h('p', {id: errorId, role: 'alert'}, fault),
      confirm && h('div', {className: 'records-confirm', role: 'group', 'aria-label': 'Confirm deletion'},
        h('p', null, 'Delete this record permanently?'),
        h('button', {type: 'button', className: 'records-danger', disabled: pending || conflict, onClick: () => submit('delete')}, 'Delete record'),
        h('button', {type: 'button', disabled: pending, onClick: () => setConfirm(false)}, 'Keep record')),
      h('footer', {className: 'records-editor-actions'},
        selected && !confirm && h('button', {type: 'button', className: 'records-remove', disabled: pending || conflict,
          onClick: () => setConfirm(true)}, 'Delete…'),
        h('button', {type: 'button', disabled: pending, onClick: () => close(conflict)}, 'Close'),
        h('button', {className: 'records-primary', type: 'submit', disabled: pending || conflict || confirm}, pending ? 'Saving…' : 'Save record'))));
}

function RecordRows({fields, rows, primary, query, sortBy, edit}) {
  const columns = fields.map((field, index) => {
    const order = query.sort === index ? (query.descending ? 'descending' : 'ascending') : undefined;
    return h('th', {key: field.name, scope: 'col', 'aria-sort': order},
      h('button', {type: 'button', onClick: () => sortBy(index)}, label(field),
        order && h('span', {'aria-hidden': true}, query.descending ? ' ↓' : ' ↑')));
  });
  const desktop = rows.map(row => {
    const cells = fields.map((field, index) => h('td', {key: field.name, 'data-type': field.type},
      displayValue(field, row.values[index])));
    return h('tr', {key: row.id}, cells, h('td', null, edit(row)));
  });
  const compact = rows.map(row => {
    const details = fields.flatMap((field, index) => index === primary ? [] : [
      h('div', {key: field.name}, h('dt', null, label(field)), h('dd', null, displayValue(field, row.values[index])))
    ]);
    return h('li', {key: row.id},
      h('header', null, h('strong', null, displayValue(fields[primary], row.values[primary])), edit(row)),
      h('dl', null, details));
  });
  return h(React.Fragment, null,
    h('div', {className: 'records-scroll', role: 'region', 'aria-label': 'Records table', tabIndex: 0},
      h('table', null, h('thead', null, h('tr', null, columns, h('th', {scope: 'col'}, 'Actions'))),
        h('tbody', null, desktop))),
    h('ul', {className: 'records-compact', 'aria-label': 'Records'}, compact));
}

const recordsChanged = 'xny-records-changed';

function watchRecords(appId, slot, effect) {
  function receive(event) {
    if (event.detail.appId === appId && event.detail.slot === slot) effect();
  }
  window.addEventListener(recordsChanged, receive);
  return () => window.removeEventListener(recordsChanged, receive);
}

export function RecordAlert({appId, slot, schema, column, limit, title, storage}) {
  const [total, setTotal] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    let connection;
    let revision = 0;
    async function read() {
      if (!connection) return;
      const request = ++revision;
      try {
        const result = await connection.request({action: 'below', column, limit});
        if (result.state) throw new Error('Threshold unavailable.');
        if (current && request === revision) { setFailed(false); setTotal(result.total); }
      } catch {
        if (current && request === revision) setFailed(true);
      }
    }
    const stop = watchRecords(appId, slot, read);
    connectRecords({appId, slot, schema, storage}).then(value => {
      connection = value;
      if (current) read();
      else value.close?.();
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; stop(); connection?.close?.(); };
  }, [appId, slot, schema, storage, column, limit]);
  return h('section', {className: 'records-alert', 'aria-label': title},
    h('span', null, title),
    h('output', {'aria-label': title, 'data-active': total > 0 && !failed},
      failed ? 'Unavailable' : total ?? '…'));
}

export function RecordView({slot, schema, appId, storage, title, description}) {
  const fields = useMemo(() => recordSchema(schema), [schema]);
  const [connection, setConnection] = useState(null);
  const [query, setQuery] = useState({page: 0, sort: -1, descending: true, search: ''});
  const [data, setData] = useState({total: 0, rows: [], page: 0, sort: -1, descending: true});
  const [refreshCount, refresh] = useState(0);
  const [editing, setEditing] = useState(null);
  const [fault, setFault] = useState('');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const heading = useId();
  useEffect(() => {
    let mounted = true;
    let active;
    connectRecords({slot, schema, appId, storage}).then(value => {
      active = value;
      if (mounted) setConnection(value);
      else value.close?.();
    }).catch(() => {
      if (mounted) { setLoading(false); setFault('The local database could not open.'); }
    });
    return () => { mounted = false; active?.close?.(); };
  }, [slot, schema, appId, storage]);
  useEffect(() => {
    if (!connection) return;
    let current = true;
    setLoading(true);
    setFault('');
    const reopen = async () => {
      try {
        const page = await connection.request({action: 'list', ...query});
        if (!current) return;
        if (page.state === 'schema-changed') {
          setReady(false);
          setFault('This table has a different saved schema. Its records are preserved.');
        } else {
          const last = Math.max(0, Math.ceil(page.total / recordLimits.page) - 1);
          if (query.page > last) setQuery(previous => ({...previous, page: last}));
          else { setData({...page, page: query.page, sort: query.sort, descending: query.descending}); setReady(true); }
        }
      } catch {
        if (current) { setReady(false); setFault('The records query did not finish.'); }
      } finally { if (current) setLoading(false); }
    };
    const timer = setTimeout(reopen, query.search ? 150 : 0);
    return () => { current = false; clearTimeout(timer); };
  }, [connection, query, refreshCount]);
  useEffect(() => watchRecords(appId, slot, () => refresh(value => value + 1)), [appId, slot]);
  const sortBy = index => setQuery(previous => ({...previous, page: 0, sort: index,
    descending: previous.sort === index ? !previous.descending : false}));
  const last = Math.max(0, Math.ceil(data.total / recordLimits.page) - 1);
  const start = data.page * recordLimits.page;
  const primary = Math.max(0, fields.findIndex(field => field.type === 't' && !field.unique));
  const edit = row => h('button', {type: 'button', className: 'records-edit', 'aria-label': 'Edit ' + (row.values[primary] ?? 'record'),
    onClick: () => setEditing({row})}, 'Edit');
  return h('section', {className: 'records-workspace', 'aria-labelledby': heading},
    h('header', {className: 'records-head'},
      h('div', null, h('h1', {id: heading}, title), description && h('p', null, description)),
      h('button', {type: 'button', className: 'records-primary', disabled: !ready, onClick: () => setEditing({row: null})}, 'Add record')),
    h('div', {className: 'records-content'},
      h('div', {className: 'records-controls'},
        h('input', {type: 'search', 'aria-label': 'Search records', placeholder: 'Search records', maxLength: recordLimits.query,
          disabled: !ready, value: query.search, onChange: event => {
            setNotice('');
            setQuery({...query, page: 0, search: event.target.value});
          }}),
        h('label', {className: 'records-mobile-sort'}, h('span', null, 'Sort by'),
          h('select', {disabled: !ready, value: query.sort + ':' + Number(query.descending),
            onChange: event => {
              const [index, descending] = event.target.value.split(':').map(Number);
              setQuery({...query, page: 0, sort: index, descending: Boolean(descending)});
            }},
            h('option', {value: '-1:1'}, 'Newest first'),
            fields.flatMap((field, index) => [false, true].map(descending =>
              h('option', {key: index + ':' + descending, value: index + ':' + Number(descending)},
                label(field) + (descending ? ' ↓' : ' ↑')))))),
        h('p', {role: 'status'}, loading ? 'Querying records…' : notice || data.total + (data.total === 1 ? ' record' : ' records'))),
      fault && h('p', {role: 'alert'}, fault, connection && h('button', {type: 'button', onClick: () => refresh(value => value + 1)}, 'Retry')),
      ready && data.rows.length ? h(RecordRows, {fields, rows: data.rows, primary, query: data, sortBy, edit}) :
        ready && h('p', {className: 'records-empty'}, query.search ? 'No records match this search.' : 'Add a record to start this table.'),
      ready && data.total > 0 && h('footer', {className: 'records-pagination'},
        h('span', null, (start + 1) + '–' + Math.min(start + recordLimits.page, data.total) + ' of ' + data.total),
        h('button', {type: 'button', disabled: query.page === 0 || loading,
          onClick: () => setQuery({...query, page: query.page - 1})}, 'Previous'),
        h('button', {type: 'button', disabled: query.page >= last || loading,
          onClick: () => setQuery({...query, page: query.page + 1})}, 'Next'))),
    editing && h(RecordEditor, {fields, selected: editing.row, title, connection,
      close: reload => { setEditing(null); if (reload) refresh(value => value + 1); },
      saved: action => {
        setEditing(null);
        window.dispatchEvent(new CustomEvent(recordsChanged, {detail: {appId, slot}}));
        setNotice(action === 'delete' ? 'Record deleted.' : 'Record saved.');
      }}));
}

