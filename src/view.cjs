'use strict';

const vscode = require('vscode');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const escape = text => String(text).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

function chatHtml(webview, root) {
  const uri = file => webview.asWebviewUri(vscode.Uri.joinPath(root, 'media', file));
  const nonce = randomBytes(18).toString('base64');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'">
<link rel="stylesheet" href="${uri('chat.css')}"><title>Y Assistant</title></head>
<body><div class="app">
  <header><div class="mark" aria-hidden="true">Y</div><div class="identity"><strong>Y Assistant</strong><span id="skill">VAY reference built in</span></div><button id="settings" type="button">Configure</button></header>
  <main id="scroll">
    <section id="welcome" class="welcome"><h1>Work with Y</h1><p>Describe a change, attach a file, or start with a task below.</p>
      <div class="suggestions">
        <button type="button" data-prompt="Explain the active file and tell me how to run it."><strong>Understand a file</strong><small>Explain the code and how it runs</small></button>
        <button type="button" data-prompt="Create app.vay as a small interactive counter using only VAY."><strong>Build a VAY counter</strong><small>Start with one source file</small></button>
        <button type="button" data-prompt="Review the attached file for correctness and suggest one concrete improvement."><strong>Review a change</strong><small>Find one concrete improvement</small></button>
      </div>
    </section>
    <div id="messages" role="log" aria-live="polite"></div>
    <section id="proposal" class="proposal" hidden><h2 id="proposal-label">Proposed workspace edits</h2><div id="files" class="files"></div>
      <div class="actions"><button id="apply" class="apply" type="button">Apply edits</button><button id="discard" type="button">Dismiss</button></div>
    </section>
  </main>
  <footer>
    <div class="options">
      <select id="provider" aria-label="AI provider"></select>
      <select id="mode" aria-label="Workspace access mode">
        <option value="sandbox">Sandbox preview</option>
        <option value="ask" selected>Ask for approval</option>
        <option value="auto">Approve for me</option>
        <option value="full">Full workspace access</option>
      </select>
      <button id="mcp" type="button" title="Browse configured MCP tools">MCP</button>
    </div>
    <form id="form"><textarea id="prompt" aria-label="Message Y" placeholder="Message Y" maxlength="12000" required></textarea>
      <div class="sendbar"><button id="attachment" class="attachment" type="button" aria-pressed="false" title="Share the active file with this provider">Attach active file</button>
        <button id="cancel" type="button" hidden>Stop</button><button id="send" class="send" type="submit" title="Send (Ctrl/Cmd+Enter)">Send</button>
      </div>
    </form>
    <div id="status" class="status" role="status"></div>
  </footer>
</div><script nonce="${nonce}" src="${uri('chat.js')}"></script></body></html>`;
}

function binaryEditor(run, compiler, node, root) {
  return {
    openCustomDocument(uri) { return { uri, dispose() {} }; },
    async resolveCustomEditor(document, panel) {
      let decoded;
      if (!vscode.workspace.isTrusted) {
        decoded = 'Trust the workspace to decode the binary program.';
      } else {
        try {
          const result = await run(node(), [compiler(), 'decode', document.uri.fsPath], { cwd: path.dirname(document.uri.fsPath) });
          decoded = result.code === 0 ? result.stdout : result.stderr || 'The compiler could not decode this file.';
        } catch (error) {
          decoded = error.message;
        }
      }
      const label = escape(path.basename(document.uri.fsPath));
      const nonce = randomBytes(18).toString('base64');
      const media = vscode.Uri.joinPath(root, 'media');
      const webview = panel.webview;
      const uri = file => webview.asWebviewUri(vscode.Uri.joinPath(media, file));
      webview.options = { enableScripts: true, localResourceRoots: [media] };
      webview.html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${webview.cspSource}">
<link rel="stylesheet" href="${uri('binary.css')}"><title>${label}</title></head>
<body><main><header><h1>VAY Binary Inspector</h1><p>${label}</p>
<div><button id="run">Live Preview <kbd>F5</kbd></button><button id="build">Build <kbd>Ctrl Shift B</kbd></button></div></header>
<pre>${escape(decoded)}</pre></main><script nonce="${nonce}" src="${uri('binary.js')}"></script></body></html>`;
      const listener = webview.onDidReceiveMessage(message => {
        const command = message?.type === 'preview' ? 'vayStudio.preview' : message?.type === 'build' ? 'vayStudio.build' : null;
        if (command) vscode.commands.executeCommand(command, document.uri);
      });
      panel.onDidDispose(() => listener.dispose());
    }
  };
}

module.exports = { chatHtml, binaryEditor };
