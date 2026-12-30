'use strict';

const vscode = require('vscode');
const { randomBytes } = require('node:crypto');
const { primary } = require('./studio-providers.cjs');

const targets = [
  ['buildWeb', 'Web', 'HTML and assets', '‹›'],
  ['buildApk', 'Android', 'APK', '▯'],
  ['buildWindows', 'Windows', 'EXE', '⊞'],
  ['buildLinux', 'Linux', 'x86-64 ELF', '›_']
];

function registerHome(context, runAction, model) {
  let panel;
  const commands = {
    folder: 'workbench.action.files.openFolder',
    file: 'workbench.action.files.openFile',
    starter: 'vayStudio.starter',
    assistant: 'vayStudio.open',
    connections: 'vayStudio.connections',
    reference: 'vayStudio.vayReference',
    skill: 'vayStudio.skill'
  };
  const projectActions = new Set(['build','preview', 'buildWeb', 'buildApk', 'buildWindows', 'buildLinux']);
  return function home() {
    if (panel) { panel.reveal(); return; }
    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    panel = vscode.window.createWebviewPanel('vayStudio.home', 'Studio Home', vscode.ViewColumn.One, {
      enableScripts: true, localResourceRoots: [media]
    });
    const webview = panel.webview;
    const nonce = randomBytes(18).toString('base64');
    const uri = file => webview.asWebviewUri(vscode.Uri.joinPath(media, file));
    panel.iconPath = vscode.Uri.joinPath(media, 'y.svg');
    webview.html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${webview.cspSource}">
<link rel="stylesheet" href="${uri('home.css')}"><title>Studio Home</title></head>
<body><main>
<header class="masthead"><span class="mark" aria-hidden="true">Y</span><div><h1>VAY Studio</h1>
<p>VAY · JavaScript · HTML · CSS</p></div><button class="mast-action" data-action="connections">AI Connections <span aria-hidden="true">↗</span></button></header>
<div class="desk"><section class="project" aria-label="Project">
<div class="project-info"><span class="label">Workspace</span><h2 id="project">Open a project</h2></div>
<div class="workspace"><button class="primary" data-action="folder">Open Project Folder <span aria-hidden="true">↗</span></button>
<button data-action="file">Open File</button><button data-action="starter">New VAY Program</button></div></section>
<section class="run" aria-label="Run and collaborate">
<button class="task" data-action="preview"><span class="symbol" aria-hidden="true">▷</span><span><strong>Live Preview</strong><small>Run beside the editor</small></span><kbd>F5</kbd></button>
<button class="task" data-action="assistant"><span class="symbol" aria-hidden="true">Y</span><span><strong>Y Assistant</strong><small>Plan, edit, and review</small></span><kbd>Ctrl Alt Y</kbd></button>
<button class="task" data-action="reference"><span class="symbol" aria-hidden="true">⌘</span><span><strong>VAY Reference MCP</strong><small>Browse local language tools</small></span><span class="arrow" aria-hidden="true">↗</span></button>
</section></div>
<section class="models" aria-labelledby="model-title"><div class="section-title"><h2 id="model-title">Choose a coding model</h2>
<span class="section-meta">Built-in connections</span></div>
<div class="model-grid">${primary.map(item => `<button class="model" data-provider="${item.id}" aria-pressed="false">
<span class="provider-mark" aria-hidden="true">${item.mark}</span><strong>${item.name}</strong><small>${item.route}</small></button>`).join('')}</div>
</section>
<section class="targets" aria-labelledby="targets">
<div class="section-title"><h2 id="targets">Build targets</h2><button class="text-button" data-action="build">Open Build Studio ↗</button><button class="text-button" data-action="skill">Install VAY Skill</button></div>
<div class="target-grid">${targets.map(([id, title, detail, mark]) => `<button class="target" data-action="${id}">
<span class="target-icon" aria-hidden="true">${mark}</span><span><strong>${title}</strong><small>${detail}</small></span></button>`).join('')}</div>
</section></main>
<script nonce="${nonce}" src="${uri('home.js')}"></script></body></html>`;
    const state = () => webview.postMessage({ project: vscode.workspace.workspaceFolders?.[0]?.name, provider: model.selected() });
    const listener = webview.onDidReceiveMessage(async message => {
      if (!message) return;
      if (message.action === 'ready') {
        await state();
      } else if (message.action === 'provider' && primary.some(item => item.id === message.provider)) {
        await model.use(message.provider);
        await state();
      } else if (projectActions.has(message.action)) {
        void runAction(message.action);
      } else if (Object.hasOwn(commands, message.action)) {
        vscode.commands.executeCommand(commands[message.action]);
      }
    });
    panel.onDidChangeViewState(event => { if (event.webviewPanel.visible) void state(); });
    panel.onDidDispose(() => { listener.dispose(); panel = undefined; });
  };
}

module.exports = { registerHome };
