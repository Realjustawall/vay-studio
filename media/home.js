'use strict';
const vscode = acquireVsCodeApi();
for (const button of document.querySelectorAll('button[data-action]')) {
  button.addEventListener('click', () => vscode.postMessage({ action: button.dataset.action }));
}
for (const button of document.querySelectorAll('button[data-provider]')) {
  button.addEventListener('click', () => vscode.postMessage({ action: 'provider', provider: button.dataset.provider }));
}
window.addEventListener('message', ({ data }) => {
  if (typeof data?.project === 'string') document.getElementById('project').textContent = data.project;
  for (const button of document.querySelectorAll('button[data-provider]')) {
    button.setAttribute('aria-pressed', String(button.dataset.provider === data?.provider));
  }
});
vscode.postMessage({ action: 'ready' });
