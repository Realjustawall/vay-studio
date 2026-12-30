import React, {useEffect, useId, useRef, useState} from 'react';
import {assetReference} from './asset-reference.mjs';
import {readTable} from './table.mjs';
import {UiGlyph} from './ui-glyph.mjs';

const h = React.createElement;
const maxFile = 64 * 1024 * 1024;
const textWindow = 128 * 1024;
const supported = new Map([
  ['aac', ['audio', 'audio/aac']], ['oga', ['audio', 'audio/ogg']], ['opus', ['audio', 'audio/ogg']],
  ['ogv', ['video', 'video/ogg']], ['mov', ['video', 'video/quicktime']], ['m4v', ['video', 'video/mp4']],
  ['ico', ['image', 'image/x-icon']], ['apng', ['image', 'image/apng']],
  ['xml', ['text', 'text/plain']], ['yaml', ['text', 'text/plain']], ['yml', ['text', 'text/plain']],
  ['html', ['text', 'text/plain']], ['css', ['text', 'text/plain']], ['js', ['text', 'text/plain']],
  ['vey', ['text', 'text/plain']], ['veyc', ['text', 'text/plain']], ['veys', ['text', 'text/plain']],
  ['veya', ['text', 'text/plain']], ['veylib', ['text', 'text/plain']], ['veyjslib', ['text', 'text/plain']],
  ['vay', ['text', 'text/plain']], ['vayc', ['text', 'text/plain']], ['vays', ['text', 'text/plain']],
  ['vaya', ['text', 'text/plain']], ['vaylib', ['text', 'text/plain']], ['vayjslib', ['text', 'text/plain']],
  ['xny', ['text', 'text/plain']], ['xnyc', ['text', 'text/plain']], ['xnys', ['text', 'text/plain']],
  ['xty', ['text', 'text/plain']], ['xtyc', ['text', 'text/plain']], ['xtys', ['text', 'text/plain']]
]);
const extensionOf = name => /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? '';

export function localPreviewType(name) {
  const extension = extensionOf(name);
  const known = assetReference('assets/file.' + extension, 'preview');
  const [type,mime] = known ? [known.type,known.mime] :
    supported.get(extension) ?? ['unknown','application/octet-stream'];
  return {type,mime,extension};
}

function embeddedFile(entry, name) {
  const bytes = Uint8Array.from(atob(entry.source.split(',')[1]), char => char.charCodeAt(0));
  return new File([bytes], name, {type:entry.mime});
}

async function prepare(entry) {
  const file = entry.file ?? embeddedFile(entry.asset,entry.name);
  const {type,mime,extension} = localPreviewType(entry.name);
  if (type === 'document' && await file.slice(0,5).text() !== '%PDF-') {
    return {file,type:'unknown',mime:'application/octet-stream',problem:'The file does not have a PDF header.'};
  }
  if (type !== 'text' && type !== 'table') return {file,type,mime};
  const truncated = file.size > textWindow;
  try {
    const bytes = await file.slice(0,textWindow).arrayBuffer();
    let text = new TextDecoder('utf-8',{fatal:true}).decode(bytes,{stream:truncated});
    if (text.includes('\0')) throw new Error('Binary input');
    let table;
    if (!truncated && type === 'table') table = readTable(text,extension);
    if (!truncated && extension === 'json') {
      try { text = JSON.stringify(JSON.parse(text),null,2); } catch { /* Show the original JSON text. */ }
    }
    return {file,type,mime,text,truncated,table};
  } catch {
    return {file,type:'unknown',mime:'application/octet-stream',problem:'This file could not be read as a UTF-8 ' +
      (type === 'table' ? 'table.' : 'document.')};
  }
}

function PreviewContent({content, name}) {
  const [failed, setFailed] = useState(false);
  const onError = () => setFailed(true);
  if (failed || content.type === 'unknown') return h('div',{className:'xny-preview-placeholder'},
    h(UiGlyph,{name:'file'}),
    h('p',null,content.problem ?? (failed ? 'This browser could not decode the file.' : 'Preview is unavailable for this format.')));
  if (content.type === 'image') return h('img',{src:content.url,alt:name,onError});
  if (content.type === 'video' || content.type === 'audio') {
    return h(content.type,{src:content.url,controls:true,preload:'metadata',playsInline:true,'aria-label':name,onError});
  }
  if (content.type === 'document') return h('div',{className:'xny-preview-placeholder'},
    h(UiGlyph,{name:'file'}),h('a',{href:content.url,target:'_blank',rel:'noopener noreferrer'},'Open PDF in viewer'));
  if (!content.table) return h(React.Fragment,null,h('pre',{tabIndex:0}, content.text),
    content.truncated && h('p',{className:'xny-preview-note'},'Showing the first 128 KiB.'));
  const {labels,rows} = content.table;
  return h(React.Fragment,null,h('div',{className:'xny-preview-table',tabIndex:0,role:'region','aria-label':'Table preview'},
    h('table',null,h('thead',null,h('tr',null,labels.map(label => h('th',{key:label,scope:'col'},label)))),
      h('tbody',null,rows.slice(0,16).map((row, index) => h('tr',{key:index},
        row.map((value,cell) => h('td',{key:cell},String(value ?? '')))))))),
    h('p',{className:'xny-preview-note'},rows.length > 16 ? 'First 16 of ' + rows.length + ' records' : rows.length + ' records'));
}

export function FilePreview({title, paths, assets}) {
  const id = useId();
  const [entries, setEntries] = useState(() => paths.map((path,index) => ({
    id:index, name:path.split('/').at(-1), asset:assets[path]
  })));
  const [selected, setSelected] = useState(0);
  const [prepared, setPrepared] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [warning, setWarning] = useState('');
  const dragDepth = useRef(0);
  const entry = entries[selected];
  useEffect(() => {
    if (!entry) return;
    let active = true;
    let url;
    prepare(entry).then(content => {
      if (!active) return;
      url = URL.createObjectURL(content.file.slice(0,content.file.size,content.mime));
      setPrepared({entry, ...content, url});
    }).catch(() => {
      if (active) setPrepared({entry,type:'unknown',problem:'The file could not be opened.'});
    });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  },[entry]);

  function add(files) {
    const localSize = entries.reduce((sum,item) => sum + (item.file?.size ?? 0),0);
    const accepted = [];
    let total = localSize;
    for (const file of files) {
      if (entries.length + accepted.length === 24) break;
      if (file.size > maxFile || total + file.size > 160 * 1024 * 1024) continue;
      total += file.size;
      accepted.push({id:entries.length + accepted.length,name:file.name,file});
    }
    setWarning(accepted.length === files.length ? '' :
      'Some files exceed the limit of 24 items, 64 MiB per file or 160 MiB of local files.');
    if (accepted.length) {
      setSelected(entries.length);
      setEntries([...entries,...accepted]);
    }
  }

  const isFiles = event => Array.from(event.dataTransfer.types).includes('Files');
  const content = prepared?.entry === entry ? prepared : null;
  return h('section',{className:'xny-preview','data-dragging':dragging,'aria-labelledby':id,
    onDragEnter:event => { if (isFiles(event)) { event.preventDefault(); dragDepth.current++; setDragging(true); } },
    onDragOver:event => { if (isFiles(event)) event.preventDefault(); },
    onDragLeave:() => { dragDepth.current = Math.max(0,dragDepth.current-1); if (!dragDepth.current) setDragging(false); },
    onDrop:event => {
      if (!isFiles(event)) return;
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      add([...event.dataTransfer.files]);
    }},
    h('header',{className:'xny-preview-head'},h('h2',{id},title),
      h('label',{className:'xny-preview-pick'},h(UiGlyph,{name:'upload'}),'Add files',
        h('input',{type:'file',multiple:true,onChange:event => {
          add([...event.target.files]);
          event.target.value = '';
        }}))),
    warning && h('p',{role:'alert',className:'xny-preview-note'},warning),
    h('div',{className:'xny-preview-stage'},
      entry ? content ? h(PreviewContent,{key:entry.id,content,name:entry.name}) :
        h('p',{role:'status',className:'xny-preview-note'},'Opening file…') :
        h('div',{className:'xny-preview-placeholder'},h(UiGlyph,{name:'upload'}),h('p',null,'Drop files here to preview them.'))),
    entries.length > 0 && h('ul',{className:'xny-preview-list','aria-label':'Files'},entries.map((item,index) =>
      h('li',{key:item.id},h('button',{type:'button','aria-current':index === selected ? 'true' : undefined,
        onClick:() => setSelected(index)},h('span',{'aria-hidden':true},extensionOf(item.name).toUpperCase() || 'FILE'),item.name)))),
    content?.url && h('footer',null,h('a',{download:entry.name,href:content.url},h(UiGlyph,{name:'download'}),'Download file')));
}
