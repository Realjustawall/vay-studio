'use strict';
const vscode = acquireVsCodeApi();
for (const button of document.querySelectorAll('button[data-action]')) {
  button.addEventListener('click', () => vscode.postMessage({ action: button.dataset.action }));
}
window.addEventListener('message', ({ data }) => {
  if (typeof data?.project === 'string') document.getElementById('project').textContent = data.project;
});
vscode.postMessage({ action: 'ready' });
