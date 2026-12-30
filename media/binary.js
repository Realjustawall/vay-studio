'use strict';
const vscode = acquireVsCodeApi();
const send = type => vscode.postMessage({ type });
document.getElementById('run').addEventListener('click', () => send('preview'));
document.getElementById('build').addEventListener('click', () => send('build'));
window.addEventListener('keydown', event => {
  const action = event.key === 'F5' ? 'preview'
    : event.shiftKey && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b' ? 'build' : null;
  if (action) { event.preventDefault(); send(action); }
});
