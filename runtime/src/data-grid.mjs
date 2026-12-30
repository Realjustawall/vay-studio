import React, {useEffect, useRef, useState, useId} from 'react';
import {parseDelimited} from './table-parse.mjs';
import {csvWorkerMain} from './csv-worker.mjs';

const h = React.createElement;
const rowHeight = 38;
const overscan = 10;
const windowSize = 34;
const pageCount = windowSize + overscan;

function CsvTable({book, page, scroll, scroller, sort, setSort}) {
  const columns = book.header.map((label, index) => h('th', {
    key: label, scope: 'col', 'aria-sort': sort.column === index ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined
  }, h('button', {type: 'button', 'aria-label': label, onClick: () => setSort({
    column: index, direction: sort.column === index ? -sort.direction : 1
  })}, label)));
  const spacer = (key, rows) => rows > 0 && h('tr', {key, 'aria-hidden': true},
    h('td', {colSpan: columns.length, style: {height: rows * rowHeight}}));
  const rows = page.rows.map((row, index) => h('tr', {key: page.offset + index, 'aria-rowindex': page.offset + index + 2},
    ...row.map((cell, column) => h('td', {key: column, title: cell}, cell))));
  return h('div', {className: 'csv-scroll', ref: scroller, onScroll: scroll, tabIndex: 0, 'aria-label': 'Scrollable rows'},
    h('table', {'aria-rowcount': page.count + 1, style: {minWidth: columns.length * 116}},
      h('thead', null, h('tr', {'aria-rowindex': 1}, ...columns)),
      h('tbody', null, spacer('before', page.offset), ...rows,
        spacer('after', page.count - page.offset - page.rows.length))));
}
export function CsvGrid({title}) {
  const instance = useRef(null);
  const expected = useRef(0);
  const scroller = useRef(null);
  const fileInput = useRef(null);
  const searchId = useId();
  const [book, setBook] = useState(null);
  const [page, setPage] = useState({offset: 0, count: 0, rows: []});
  const [query, setQuery] = useState('');
  const [analysis, setAnalysis] = useState(-1);
  const [sort, setSort] = useState({column: -1, direction: 1});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  function stop() {
    instance.current?.terminate();
    instance.current = null;
    expected.current++;
  }
  useEffect(() => stop, []);
  function ensureWorker() {
    if (instance.current) return instance.current;
    const url = URL.createObjectURL(new Blob(['(' + csvWorkerMain.toString() + ')(' + parseDelimited.toString() + ')'], {type: 'text/javascript'}));
    try {
      const worker = new Worker(url);
      instance.current = worker;
      worker.onerror = () => {
        if (instance.current !== worker) return;
        stop();
        setBook(null);
        setError('The CSV worker is unavailable.');
        setBusy(false);
      };
      return worker;
    } finally { URL.revokeObjectURL(url); }
  }
  function send(action, values) {
    const worker = ensureWorker();
    const id = ++expected.current;
    worker.onmessage = ({data}) => {
      if (data.id !== expected.current || instance.current !== worker) return;
      if (data.error) setError(data.error);
      else {
        if (data.header) setBook({header: data.header, total: data.total, name: values.file.name});
        setPage(data);
      }
      if (action !== 'page') setBusy(false);
    };
    worker.postMessage({id, action, count: pageCount, ...values});
  }
  function open(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) { setError('Select a file up to 16 MiB.'); return; }
    stop();
    setBook(null);
    setPage({offset: 0, count: 0, rows: []});
    setQuery('');
    setAnalysis(-1);
    setSort({column: -1, direction: 1});
    setBusy(true);
    setError('');
    try { send('load', {file}); }
    catch { setBusy(false); setError('The CSV worker is unavailable.'); }
  }
  function filter(value, order, column) {
    if (!book) return;
    setBusy(true);
    setError('');
    if (scroller.current) scroller.current.scrollTop = 0;
    send('query', {query: value, analysis: column, ...order});
  }
  useEffect(() => {
    if (!book) return;
    const timer = setTimeout(() => filter(query, sort, analysis), 140);
    return () => clearTimeout(timer);
  }, [query, sort, analysis]);
  function scroll(event) {
    if (busy) return;
    const first = Math.max(0, Math.floor(event.currentTarget.scrollTop / rowHeight) - overscan);
    if (Math.abs(first - page.offset) < 6) return;
    send('page', {start: first});
  }
  return h('section', {className: 'csv-workbench', 'aria-label': title},
    h('header', {className: 'csv-toolbar'},
      h('div', null, h('h2', null, title), h('p', null, book ? book.name : 'Open a UTF-8 CSV file to work with its records.')),
      h('input', {ref: fileInput, type: 'file', accept: '.csv,text/csv', hidden: true, onChange: open}),
      h('button', {type: 'button', onClick: () => fileInput.current.click()}, 'Open CSV'),
      busy && h('button', {type: 'button', onClick: () => {
        stop(); setBook(null); setBusy(false); setError('Cancelled.');
      }}, 'Cancel')),
    error && h('p', {role: 'alert'}, error),
    !book && !error && !busy && h('p', {className: 'csv-empty'}, 'No file opened.'),
    busy && h('p', {role: 'status'}, 'Processing CSV…'),
    book && h(React.Fragment, null,
      h('div', {className: 'csv-filters'},
        h('label', {htmlFor: searchId}, 'Filter rows'),
        h('input', {id: searchId, type: 'search', maxLength: 256, value: query,
          onChange: event => setQuery(event.target.value)}),
        h('span', {role: 'status'}, page.count.toLocaleString() + ' of ' + book.total.toLocaleString() + ' rows')),
      h('label', {className: 'csv-analysis'}, 'Analysis column',
        h('select', {'aria-label': 'Analysis column', value: analysis, onChange: event => setAnalysis(Number(event.target.value))},
          h('option', {value: -1}, 'None'), ...book.header.map((label, index) => h('option', {key: label, value: index}, label)))),
      page.summary && h('dl', {className: 'csv-stats', 'aria-label': 'Numeric summary'},
        ...Object.entries(page.summary).map(([label, value]) => h('div', {key: label},
          h('dt', null, {count: 'Numeric rows', sum: 'Sum', mean: 'Mean', min: 'Minimum', max: 'Maximum'}[label]),
          h('dd', null, value == null ? '—' : new Intl.NumberFormat(undefined, {maximumFractionDigits: 4}).format(value))))),
      h(CsvTable, {book, page, scroller, scroll, sort, setSort})));
}
