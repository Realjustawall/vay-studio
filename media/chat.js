'use strict';

const vscode = acquireVsCodeApi();
const byId = id => document.getElementById(id);
const form = byId('form');
const input = byId('prompt');
const provider = byId('provider');
const mode = byId('mode');
const feed = byId('messages');
const attachment = byId('attachment');
const proposal = byId('proposal');
const status = byId('status');
let pending = false;

function post(type, values = {}) {
  vscode.postMessage({ type, ...values });
}

function addMessage(role, text) {
  byId('welcome').hidden = true;
  const article = document.createElement('article');
  article.className = 'message ' + role;
  const name = document.createElement('strong');
  name.textContent = role === 'user' ? 'You' : role === 'error' ? 'Studio' : 'Y';
  const body = document.createElement('div');
  body.textContent = text;
  article.append(name, body);
  feed.append(article);
  byId('scroll').scrollTop = byId('scroll').scrollHeight;
}

function setBusy(next) {
  pending = next;
  byId('send').disabled = next;
  byId('cancel').hidden = !next;
  input.readOnly = next;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const text = input.value.trim();
  if (pending || !text || !provider.value) return;
  post('send', { text, provider: provider.value, mode: mode.value, attach: attachment.getAttribute('aria-pressed') === 'true' });
  input.value = '';
  proposal.hidden = true;
  addMessage('user', text);
  setBusy(true);
  status.textContent = 'Waiting for ' + provider.selectedOptions[0].textContent + '…';
});
input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) form.requestSubmit();
});
provider.addEventListener('change', () => post('select', { provider: provider.value }));
attachment.addEventListener('click', () => {
  const active = attachment.getAttribute('aria-pressed') === 'true';
  attachment.setAttribute('aria-pressed', String(!active));
});
document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => {
  input.value = button.dataset.prompt;
  input.focus();
}));
byId('settings').addEventListener('click', () => post('configure', { provider: provider.value }));
byId('mcp').addEventListener('click', () => post('mcp'));
byId('cancel').addEventListener('click', () => post('cancel'));
byId('apply').addEventListener('click', () => post('apply'));
byId('discard').addEventListener('click', () => { post('discard'); proposal.hidden = true; });

window.addEventListener('message', ({ data }) => {
  switch (data.type) {
    case 'state':
      provider.replaceChildren();
      for (const [id, label] of data.providers) provider.add(new Option(label, id));
      provider.value = data.selected;
      byId('skill').textContent = data.skill ? 'VAY skill active' : 'Workspace coding assistant';
      break;
    case 'message':
    case 'error':
      addMessage(data.type === 'error' ? 'error' : 'assistant', data.text);
      setBusy(false);
      status.textContent = '';
      break;
    case 'busy':
      setBusy(data.active);
      if (!data.active) status.textContent = data.text ?? '';
      break;
    case 'proposal': {
      const files = byId('files');
      files.replaceChildren();
      data.files.forEach((name, index) => {
        const button = document.createElement('button');
        button.textContent = name;
        button.addEventListener('click', () => post('diff', { index }));
        files.append(button);
      });
      proposal.hidden = false;
      byId('apply').hidden = data.mode === 'sandbox';
      byId('proposal-label').textContent = data.mode === 'sandbox' ? 'Sandbox preview' : 'Proposed workspace edits';
      byId('scroll').scrollTop = byId('scroll').scrollHeight;
      break;
    }
    case 'applied':
      proposal.hidden = true;
      status.textContent = data.text;
      break;
  }
});
post('ready');
