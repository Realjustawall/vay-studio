import {parseDelimited} from './table-parse.mjs';

export const tableLimit = 16 * 1024 * 1024;
export const formats = new Set(['csv','tsv','json']);
export function fileFormat(name) {
  const format = /\.([a-z]+)$/i.exec(name)?.[1].toLowerCase();
  if (!formats.has(format)) throw new Error('Expected a CSV, TSV or JSON file.');
  return format;
}
const scalar = value => value === null || typeof value === 'boolean' ||
  typeof value === 'number' && Number.isFinite(value) ||
  typeof value === 'string' && value.length <= 32768;

function checkLabels(labels) {
  if (!Array.isArray(labels) || !labels.length || labels.length > 64 ||
      !labels.every(label => typeof label === 'string' && label.trim() && label.length <= 32768) ||
      new Set(labels).size !== labels.length) throw new Error('Expected 1–64 unique nonempty column labels.');
}
export function readTable(text, format = 'csv') {
  if (typeof text !== 'string' || text.length > tableLimit) throw new Error('Table exceeds the 16 MiB limit.');
  text = text.replace(/^\uFEFF/,'');
  if (format === 'csv' || format === 'tsv') return parseDelimited(text, format === 'csv' ? ',' : '\t');
  if (format !== 'json') throw new Error('Unsupported table format.');
  const input = JSON.parse(text);
  let labels, rows;
  if (Array.isArray(input)) {
    if (!input.length || input.length > 100000 || input.some(row => !row || Array.isArray(row) || typeof row !== 'object')) {
      throw new Error('Expected a nonempty array of tabular records.');
    }
    labels = Object.keys(input[0]);
    checkLabels(labels);
    rows = input.map(row => {
      if (Object.keys(row).length !== labels.length || labels.some(label => !Object.hasOwn(row,label))) {
        throw new Error('JSON records must share the same column labels.');
      }
      return labels.map(label => row[label]);
    });
  } else ({labels,rows} = input ?? {});
  checkLabels(labels);
  if (!Array.isArray(rows) || rows.length > 100000 ||
      rows.some(row => !Array.isArray(row) || row.length !== labels.length || !row.every(scalar))) {
    throw new Error('Expected rectangular JSON rows with scalar values.');
  }
  return {labels,rows};
}
export function numeric(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' ||
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim()))) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
export function column(table, label) {
  const index = table.labels.indexOf(label);
  if (index < 0) throw new Error('Unknown column ' + label + '.');
  return index;
}
export function numberColumn(table, label) {
  const at = column(table,label);
  return table.rows.map(row => numeric(row[at]));
}
export function replaceCell(table, row, label, value) {
  if (!Number.isInteger(row) || row < 0 || row >= table.rows.length || !scalar(value)) throw new Error('Invalid cell.');
  const at = column(table,label);
  const rows = table.rows.slice();
  rows[row] = rows[row].slice();
  rows[row][at] = value;
  return {...table,rows};
}
export function selectColumns(table, labels) {
  checkLabels(labels);
  const fields = labels.map(label => column(table,label));
  return {labels:[...labels],rows:table.rows.map(row => fields.map(index => row[index]))};
}
export function renameColumn(table, previous, next) {
  const at = column(table,previous);
  const labels = table.labels.slice();
  labels[at] = next;
  checkLabels(labels);
  return {labels,rows:table.rows};
}
export function addColumn(table, label, compute) {
  const labels = [...table.labels,label];
  checkLabels(labels);
  const rows = table.rows.map((row,index) => {
    const value = compute(row,index);
    if (!scalar(value)) throw new Error('Invalid value for derived cell on row ' + (index + 1) + '.');
    return [...row,value];
  });
  return {labels,rows};
}
export function serializeTable(table, format = 'csv') {
  if (format === 'json') return JSON.stringify(table,null,2) + '\n';
  if (!formats.has(format)) throw new Error('Unsupported table format.');
  const delimiter = format === 'csv' ? ',' : '\t';
  function quote(input) {
    let value = String(input ?? '');
    if (typeof input === 'string' && /^\s*[=+@-]/.test(value) && numeric(value) === null) value = "'" + value;
    return value.includes(delimiter) || /["\r\n]/.test(value) ? '"' + value.replaceAll('"','""') + '"' : value;
  }
  return [table.labels,...table.rows].map(row => row.map(quote).join(delimiter)).join('\r\n') + '\r\n';
}
