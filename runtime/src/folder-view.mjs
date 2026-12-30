import React, {useEffect, useMemo, useRef, useState} from 'react';
import {browserFolder, displaySize, kindFor, maxPreview, maxTextPreview, visibleEntries} from './folder-core.mjs';

const h = React.createElement;
const pageSize = 60;
const dateFormat = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'});

async function nativeResult(api, ticket, timeout) {
  if (!ticket) throw new Error('A folder operation is already running.');
  const until = performance.now() + timeout;
  try {
    while (performance.now() < until) {
      const raw = api.take(ticket);
      if (raw) {
        const response = JSON.parse(raw);
        if (response.error) throw new Error(response.error);
        return response.data;
      }
      await new Promise(resolve => setTimeout(resolve, 120));
    }
    throw new Error('The folder operation timed out.');
  } finally { api.release(ticket); }
}
async function nativeFolder(api) {
  const result = await nativeResult(api, api.pick(), 120000);
  return result ? {...result, read: async (id, length) => {
    const encoded = await nativeResult(api, api.read(result.root, id, length), 15000);
    return Uint8Array.from(atob(encoded), char => char.charCodeAt(0)).buffer;
  }} : null;
}

function Preview({selection, preview, folder}) {
  if (!selection) return h('aside', {className: 'file-inspector', 'aria-label': 'File details'},
    h('h3', null, 'File details'), h('p', null, folder ? 'Select a file to inspect it.' : 'Open a folder to inspect its files.'));
  return h('aside', {className: 'file-inspector', 'aria-label': 'File details'},
    h('h3', null, selection.name),
    h('dl', {className: 'file-facts'},
      h('div', null, h('dt', null, 'Size'), h('dd', null, displaySize(selection.size))),
      h('div', null, h('dt', null, 'Modified'), h('dd', null, selection.modified ? dateFormat.format(selection.modified) : '—')),
      h('div', null, h('dt', null, 'Path'), h('dd', null, selection.path))),
    preview?.image && h('img', {src: preview.image, alt: selection.name}),
    preview?.text != null && h('pre', null, preview.text),
    preview?.notice && h('p', {role: 'status'}, preview.notice));
}
export function FolderView({title}) {
  const input = useRef(null);
  const lifetime = useRef({folder: 0, preview: 0, url: null});
  const [book, setBook] = useState(null);
  const [folder, setFolder] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const entries = useMemo(() => visibleEntries(book?.entries ?? [], folder, query, sort), [book, folder, query, sort]);
  function releasePreview() {
    lifetime.current.preview++;
    if (lifetime.current.url) URL.revokeObjectURL(lifetime.current.url);
    lifetime.current.url = null;
  }
  useEffect(() => () => { lifetime.current.folder++; releasePreview(); }, []);
  function clearSelection() { releasePreview(); setSelected(null); setPreview(null); }
  function navigate(path) { setFolder(path); setQuery(''); setPage(0); clearSelection(); }
  function useFolder(next) {
    if (!next) return;
    if (!next.label) { setError('No readable files were returned by the browser.'); return; }
    setBook(next);
    navigate('');
    setError('');
  }
  async function pick() {
    if (!globalThis.XnyFolders) { input.current.click(); return; }
    const token = ++lifetime.current.folder;
    setBusy(true);
    setError('');
    try {
      const result = await nativeFolder(globalThis.XnyFolders);
      if (token === lifetime.current.folder) useFolder(result);
    } catch (failure) {
      if (token === lifetime.current.folder) setError(failure.message);
    } finally { if (token === lifetime.current.folder) setBusy(false); }
  }
  async function select(entry) {
    if (entry.directory) { navigate(entry.path); return; }
    clearSelection();
    const token = lifetime.current.preview;
    setSelected(entry);
    const type = kindFor(entry.name);
    if (type.kind === 'unsupported') { setPreview({notice: 'Metadata only for this file type.'}); return; }
    if (type.kind === 'image' && (entry.size == null || entry.size > maxPreview)) {
      setPreview({notice: 'Image previews require a known size of at most 2 MiB.'}); return;
    }
    setPreview({notice: 'Loading preview…'});
    try {
      const bytes = await book.read(entry.id, type.kind === 'image' ? maxPreview : maxTextPreview + 1);
      if (token !== lifetime.current.preview) return;
      if (type.kind === 'image') {
        const url = URL.createObjectURL(new Blob([bytes], {type: type.mime}));
        lifetime.current.url = url;
        setPreview({image: url});
      } else {
        const decoder = new TextDecoder('utf-8', {fatal: true});
        const limit = bytes.byteLength > maxTextPreview;
        const text = decoder.decode(limit ? bytes.slice(0, maxTextPreview) : bytes, {stream: limit});
        setPreview({text, notice: limit ? 'Preview limited to the first 64 KiB.' : null});
      }
    } catch {
      if (token === lifetime.current.preview) setPreview({notice: 'The file could not be previewed as UTF-8 text or image.'});
    }
  }
  const parents = folder ? folder.split('/') : [];
  return h('section', {className: 'file-workbench', 'aria-label': title},
    h('header', {className: 'file-bar'},
      h('div', null, h('h2', null, title), h('p', null, book ? book.label : 'Browse files on this device.')),
      h('input', {ref: input, hidden: true, type: 'file', webkitdirectory: '', multiple: true,
        onChange: event => { const files = event.target.files; useFolder(browserFolder(files)); event.target.value = ''; }}),
      h('button', {type: 'button', onClick: pick, disabled: busy}, busy ? 'Opening…' : 'Open folder')),
    error && h('p', {role: 'alert'}, error),
    book?.limited && h('p', {role: 'status'}, 'Folder listing reached the index limit.'),
    h('div', {className: 'file-columns'},
      h('div', {className: 'file-list-panel'},
        book && h('div', {'aria-label': 'Folder path', className: 'file-path'},
          h('button', {type: 'button', onClick: () => navigate('')}, book.label),
          ...parents.map((name, index) => h('button', {key: index, type: 'button',
            onClick: () => navigate(parents.slice(0, index + 1).join('/'))}, name))),
        h('div', {className: 'file-tools'},
          h('label', null, 'Find files', h('input', {type: 'search', disabled: !book, value: query, maxLength: 256,
            onChange: event => { setQuery(event.target.value); setPage(0); }})),
          h('label', null, 'Sort by', h('select', {'aria-label': 'Sort by', disabled: !book, value: sort,
            onChange: event => {setSort(event.target.value); setPage(0);}},
            h('option', {value: 'name'}, 'Name'), h('option', {value: 'size'}, 'Size'),
            h('option', {value: 'modified'}, 'Modified')))),
        !book ? h('p', {className: 'file-empty'}, 'No folder is open.')
          : h(React.Fragment, null,
            h('p', {role: 'status', className: 'file-count'}, entries.length + (entries.length === 1 ? ' entry' : ' entries')),
            entries.length > 0 && h('div', {className: 'file-table-surface'},
              h('table', null,
                h('thead', null, h('tr', null, h('th', {scope: 'col'}, 'Name'), h('th', {scope: 'col'}, 'Size'))),
                h('tbody', null, ...entries.slice(page * pageSize, (page + 1) * pageSize).map(entry => h('tr', {
                  key: entry.id, 'data-selected': selected?.id === entry.id
                }, h('td', null, h('button', {type: 'button', onClick: () => select(entry)},
                  h('span', {'aria-hidden': true, className: 'file-glyph', 'data-directory': entry.directory}), entry.name)),
                h('td', null, displaySize(entry.size))))))),
            entries.length > pageSize && h('div', {className: 'file-pagination'},
              h('button', {type: 'button', disabled: page <= 0, onClick: () => setPage(page - 1)}, 'Previous'),
              h('button', {type: 'button', disabled: (page + 1) * pageSize >= entries.length, onClick: () => setPage(page + 1)}, 'Next')))),
      h(Preview, {selection: selected, preview, folder: book})));
}
