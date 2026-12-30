'use strict';
const vscode = acquireVsCodeApi();
const get = id => document.getElementById(id);
let base = '';
let entries = [];
let index = -1;

function navigate(url, push = true) {
  let address;
  try { address = new URL(url, base); } catch { return; }
  url = address.href;
  if (!base || address.username || address.password || (!url.startsWith(base) && address.protocol !== 'https:')) {
    get('status').textContent = 'Enter a local preview address or an HTTPS link.';
    return;
  }
  get('address').value = url;
  get('site').src = url;
  if (push && entries[index] !== url) {
    entries = [...entries.slice(0, index + 1), url];
    index = entries.length - 1;
  }
  get('back').disabled = index < 1;
  get('forward').disabled = index >= entries.length - 1;
}

get('navigation').addEventListener('submit', event => { event.preventDefault(); navigate(get('address').value); });
get('back').addEventListener('click', () => { if (index > 0) navigate(entries[--index], false); });
get('forward').addEventListener('click', () => { if (index < entries.length - 1) navigate(entries[++index], false); });
get('refresh').addEventListener('click', () => vscode.postMessage({ type: 'reload' }));
get('open').addEventListener('click', () => vscode.postMessage({ type: 'open', url: entries[index] }));
window.addEventListener('keydown', event => {
  if (event.key === 'F5') {
    event.preventDefault();
    vscode.postMessage({ type: 'run' });
  }
});
window.addEventListener('message', ({ data, source }) => {
  if (source === get('site').contentWindow || !data || typeof data !== 'object') return;
  if (data.type === 'load') {
    if (base !== data.base) { entries = []; index = -1; }
    base = data.base;
    navigate(data.url);
  }
  if (data.type === 'refresh') { base = data.base; navigate(entries[index] ?? data.url); }
  if (data.type === 'status') get('status').textContent = data.text;
});
vscode.postMessage({ type: 'ready' });
