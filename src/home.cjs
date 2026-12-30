'use strict';

const vscode = require('vscode');
const { randomBytes } = require('node:crypto');

function registerHome(context, runAction) {
  let panel;
  const commands = {
    folder: 'workbench.action.files.openFolder',
    file: 'workbench.action.files.openFile',
    starter: 'vayStudio.starter',
    assistant: 'vayStudio.open'
  };
  const projectActions = new Set(['preview', 'buildWeb', 'buildApk', 'buildWindows', 'buildLinux']);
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
<header><span class="mark" aria-hidden="true">Y</span><div><h1>VAY Studio</h1>
<p>VAY · JavaScript · HTML · CSS</p></div></header>
<div class="desk">
<section class="project" aria-label="Project">
<div class="project-info"><span class="label">Workspace</span><h2 id="project">Open a project</h2></div>
<div class="workspace"><button class="primary" data-action="folder">Open Project Folder <span aria-hidden="true">↗</span></button>
<button data-action="file">Open File</button><button data-action="starter">New VAY Program</button></div>
</section>
<section class="run" aria-label="Run and collaborate">
<button data-action="preview"><strong>Live Preview <kbd>F5</kbd></strong><small>Open the program in a browser pane beside the editor.</small></button>
<button data-action="assistant"><strong>Y Assistant <kbd>Ctrl Alt Y</kbd></strong><small>Ask about a file, inspect a diff, or apply a change.</small></button>
</section></div>
<section class="targets" aria-labelledby="targets">
<div class="section-title"><h2 id="targets">Build targets</h2><p>Choose an output for your project.</p></div>
<div class="target-grid">
<button data-action="buildWeb"><strong>Web</strong><small>HTML and assets</small></button>
<button data-action="buildApk"><strong>Android</strong><small>APK</small></button>
<button data-action="buildWindows"><strong>Windows</strong><small>EXE</small></button>
<button data-action="buildLinux"><strong>Linux</strong><small>x86-64 ELF</small></button>
</div></section></main>
<script nonce="${nonce}" src="${uri('home.js')}"></script></body></html>`;
    const listener = webview.onDidReceiveMessage(message => {
      if (!message) return;
      if (message.action === 'ready') {
        webview.postMessage({ project: vscode.workspace.workspaceFolders?.[0]?.name });
      } else if (projectActions.has(message.action)) {
        void runAction(message.action);
      } else if (Object.hasOwn(commands, message.action)) {
        vscode.commands.executeCommand(commands[message.action]);
      }
    });
    panel.onDidDispose(() => { listener.dispose(); panel = undefined; });
  };
}

module.exports = { registerHome };
