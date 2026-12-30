import {fileFormat, readTable, serializeTable, tableLimit} from './table.mjs';

export async function readText(file, limit = tableLimit) {
  if (!(file instanceof Blob) || file.size > limit) throw new Error('File exceeds the allowed size.');
  return new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
}

export async function readFileTable(file) {
  return readTable(await readText(file),fileFormat(file.name));
}

export function downloadText(name, text, mime = 'text/plain;charset=utf-8') {
  if (!/^[\p{L}\p{M}\p{N}_. -]{1,120}$/u.test(name) || name.startsWith('.')) throw new Error('Invalid download name.');
  const url = URL.createObjectURL(new Blob([text],{type:mime}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url),2000);
}

export function downloadTable(name, table) {
  const format = fileFormat(name);
  downloadText(name, serializeTable(table,format), format === 'json' ? 'application/json' :
    (format === 'tsv' ? 'text/tab-separated-values' : 'text/csv') + ';charset=utf-8');
}
