'use strict';

const vscode = require('vscode');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { encode, relative, supported, hostPreview } = require('./project.cjs');

function registerPreview(context, dependencies) {
  const { resolve, run, compiler, node, requireTrust } = dependencies;
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  const cache = path.join(context.globalStorageUri.fsPath, 'preview');
  let state;
  let version = 0;
  let timer;
  let panel;

  function notify(values) { panel?.webview.postMessage(values); }

  function clean(job) {
    if (job?.source.kind === 'vay' && path.dirname(job.directory) === cache && /^web-[\w-]+$/.test(path.basename(job.directory))) {
      void fs.rm(job.directory, { recursive: true, force: true }).catch(() => {});
    }
  }

  function disposeState() {
    clearTimeout(timer);
    const previous = state;
    previous?.controller.abort();
    previous?.host?.close();
    state = undefined;
    if (!previous?.busy) clean(previous);
  }

  function render(host) {
    const origin = new URL(host.base).origin;
    const nonce = randomBytes(18).toString('base64');
    const stylesheet = panel.webview.asWebviewUri(vscode.Uri.joinPath(media, 'preview.css'));
    const script = panel.webview.asWebviewUri(vscode.Uri.joinPath(media, 'preview.js'));
    panel.webview.html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${panel.webview.cspSource}; frame-src ${origin} https:">
<link rel="stylesheet" href="${stylesheet}"><title>Live Preview</title></head>
<body><header><form id="navigation"><button id="back" type="button" aria-label="Go back">←</button>
<button id="forward" type="button" aria-label="Go forward">→</button><button id="refresh" type="button" aria-label="Reload">↻</button>
<input type="url" aria-label="Preview address" id="address" placeholder="Preview address" spellcheck="false">
<button id="open" type="button" title="Open in system browser">Open in Browser</button></form>
<div id="status" role="status">Ready</div></header>
<iframe id="site" title="Live website preview" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-modals"></iframe>
<script nonce="${nonce}" src="${script}"></script></body></html>`;
  }

  function withinPreview(url) {
    try {
      if (typeof url !== 'string' || !state) return false;
      const target = new URL(url);
      return !target.username && !target.password && (target.href.startsWith(state.host.base) || target.protocol === 'https:');
    }
    catch { return false; }
  }

  function openPanel(host) {
    if (!panel) {
      panel = vscode.window.createWebviewPanel('vayStudio.livePreview', 'Live Preview',
        { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true }, { enableScripts: true, localResourceRoots: [media] });
      panel.iconPath = vscode.Uri.joinPath(media, 'y.svg');
      panel.onDidDispose(() => { panel = undefined; ++version; disposeState(); });
      panel.webview.onDidReceiveMessage(message => {
        if (message?.type === 'ready' && state?.url) notify({ type: 'load', url: state.url, base: state.host.base });
        if (message?.type === 'open' && withinPreview(message.url)) vscode.env.openExternal(vscode.Uri.parse(message.url));
        if (message?.type === 'reload' && state) schedule(state, 0);
        if (message?.type === 'run') void preview().catch(error => notify({ type: 'status', text: error.message }));
      });
    } else if (!panel.visible) panel.reveal(panel.viewColumn, true);
    render(host);
  }

  async function rebuild(job, initial = false) {
    if (job !== state || job.controller.signal.aborted) return;
    if (job.busy) { job.queued = true; return; }
    job.busy = true;
    notify({ type: 'status', text: 'Refreshing preview…' });
    try {
      if (job.source.kind === 'vay') {
        const result = await run(node(), [compiler(), 'build', job.source.entry, '--target', 'web', '--policy', 'strict'], {
          cwd: job.directory, signal: job.controller.signal
        });
        if (result.code !== 0) throw new Error(result.stderr.trim() || 'The VAY compiler could not build the preview.');
        const output = result.stdout.trim().split(/\r?\n/).at(-1);
        job.url = job.host.base + encode(relative(job.directory, output));
      }
      if (job !== state) return;
      notify({ type: initial ? 'load' : 'refresh', url: job.url, base: job.host.base });
      notify({ type: 'status', text: 'Live · refreshes on save' });
    } catch (error) {
      if (job !== state || job.controller.signal.aborted) return;
      notify({ type: 'status', text: 'Build failed · ' + error.message.slice(0, 170) });
      if (initial) throw error;
    } finally {
      job.busy = false;
      if (job !== state) clean(job);
      else if (job.queued) { job.queued = false; schedule(job, 0); }
    }
  }

  function schedule(job, timeout = 250) {
    clearTimeout(timer);
    timer = setTimeout(() => { void rebuild(job); }, timeout);
  }

  async function preview(uri, options = {}) {
    requireTrust();
    const source = await resolve(uri);
    if (!source) return;
    const started = ++version;
    disposeState();
    const directory = source.kind === 'vay'
      ? await (async () => {
        await fs.mkdir(cache, { recursive: true });
        return fs.mkdtemp(path.join(cache, 'web-'));
      })()
      : source.root;
    const host = await hostPreview(directory, source.standalone ? relative(source.root, source.entry) : undefined);
    if (started !== version || options.signal?.aborted) { host.close(); clean({ source, directory }); return; }
    const url = source.standalone ? host.base + '__studio_preview__.html'
      : source.kind === 'web' ? host.base + encode(relative(source.root, source.entry)) : undefined;
    const job = { source, host, url, directory, controller: new AbortController(), busy: false, queued: false };
    state = job;
    openPanel(host);
    await rebuild(job, true);
  }

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (!state || doc.uri.scheme !== 'file' || !supported(doc.fileName)) return;
      if (vscode.workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath === state.source.root) schedule(state);
    }),
    { dispose: disposeState }
  );
  return preview;
}

module.exports = { registerPreview };
