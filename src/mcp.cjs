'use strict';

const vscode = require('vscode');
const path = require('node:path');
const { endpoint } = require('./y.cjs');
const { withVayClient } = require('./vay-mcp.cjs');

const requestOptions = { timeout: 20000, maxTotalTimeout: 25000 };

function installMcp(context, requireTrust, attachResult) {
  const trusted = () => requireTrust();
  const profiles = () => context.globalState.get('y.mcp.servers', []);
  function sdk(module) {
    return require(context.asAbsolutePath('mcp-runtime/node_modules/@modelcontextprotocol/sdk/dist/cjs/' + module));
  }

  async function configure() {
    trusted();
    const known = profiles();
    const label = await vscode.window.showInputBox({
      title: 'MCP connection name', placeHolder: 'Local VAY tools',
      validateInput: value => value.trim() && value.length < 60 ? undefined : 'Enter a short connection name.'
    });
    if (!label?.trim()) return;
    const name = label.trim();
    const existing = known.find(item => item.name === name);
    const type = await vscode.window.showQuickPick([
      { label: 'Streamable HTTP', id: 'http' },
      { label: 'Local executable (stdio)', id: 'stdio' },
      ...(existing ? [{ label: 'Remove this connection', id: 'remove' }] : [])
    ], { placeHolder: 'MCP transport' });
    if (!type) return;
    const next = known.filter(item => item.name !== name);
    if (type.id === 'remove') {
      await context.secrets.delete('y.mcp.key.' + name);
      await context.globalState.update('y.mcp.servers', next);
      return;
    }
    let profile;
    if (type.id === 'http') {
      const base = await vscode.window.showInputBox({
        title: 'MCP endpoint', value: existing?.url ?? 'http://127.0.0.1:3000/mcp',
        validateInput: value => { try { endpoint(value); } catch { return 'Use HTTPS or loopback HTTP.'; } }
      });
      if (!base) return;
      const key = await vscode.window.showInputBox({
        title: 'Optional MCP bearer token', password: true, ignoreFocusOut: true,
        placeHolder: 'Leave blank for the existing token on the same origin'
      });
      if (key === undefined) return;
      profile = { name, kind: type.id, url: endpoint(base) };
      if (key.trim()) await context.secrets.store('y.mcp.key.' + name, key.trim());
      else if (!existing?.url || new URL(existing.url).origin !== new URL(profile.url).origin) {
        await context.secrets.delete('y.mcp.key.' + name);
      }
    } else {
      const selected = await vscode.window.showOpenDialog({ canSelectMany: false, openLabel: 'Select MCP executable' });
      const executable = selected?.[0];
      if (!executable || executable.scheme !== 'file' || !path.isAbsolute(executable.fsPath)) return;
      const raw = await vscode.window.showInputBox({
        title: 'Executable arguments as a JSON string array', value: JSON.stringify(existing?.args ?? [])
      });
      if (raw === undefined) return;
      const args = JSON.parse(raw);
      if (!Array.isArray(args) || args.length > 40 || args.some(arg => typeof arg !== 'string')) {
        throw new Error('Supply a JSON string array with at most 40 arguments.');
      }
      profile = { name, kind: type.id, command: executable.fsPath, args };
      await context.secrets.delete('y.mcp.key.' + name);
    }
    await context.globalState.update('y.mcp.servers', [...next, profile]);
    vscode.window.showInformationMessage('MCP connection saved: ' + name);
  }

  const builtIn = { name: 'VAY Language Reference', kind: 'builtin' };
  async function browse(client, profile) {
    const available = await client.listTools(undefined, requestOptions);
    const selected = await vscode.window.showQuickPick(
      available.tools.map(tool => ({ label: tool.name, detail: tool.description, tool })),
      { placeHolder: 'Select an advertised MCP tool' }
    );
    if (!selected) return;
    const schema = selected.tool.inputSchema?.properties ?? {};
    const raw = await vscode.window.showInputBox({
      title: 'Arguments for ' + selected.tool.name, value: '{}', ignoreFocusOut: true,
      prompt: Object.keys(schema).length ? 'Available fields: ' + Object.keys(schema).join(', ') : undefined
    });
    if (raw === undefined) return;
    if (raw.length > 16000) throw new Error('MCP arguments exceed the input limit.');
    const args = JSON.parse(raw);
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Enter a JSON object.');
    const approval = await vscode.window.showWarningMessage(
      'Run ' + selected.tool.name + ' on ' + profile.name + '?',
      { modal: true, detail: JSON.stringify(args, null, 2).slice(0, 1000) }, 'Run Tool'
    );
    if (approval !== 'Run Tool') return;
    const result = await vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification, title: 'Running ' + selected.tool.name
    }, () => client.callTool({ name: selected.tool.name, arguments: args }, undefined, requestOptions));
    const text = JSON.stringify(result, null, 2).slice(0, 12000);
    const document = await vscode.workspace.openTextDocument({ language: 'plaintext', content: text });
    await vscode.window.showTextDocument(document, { preview: true });
    const use = await vscode.window.showInformationMessage('MCP output is ready to review.', 'Attach to Next Y Message');
    if (use) attachResult({ name: selected.tool.name, text });
  }

  async function browseBuiltin() {
    trusted();
    return withVayClient(client => browse(client, builtIn));
  }

  async function tools() {
    trusted();
    const choices = [
      { label: builtIn.name, description: 'Built in · local · read only', profile: builtIn },
      ...profiles().map(profile => ({ label: profile.name, description: profile.url ?? profile.command, profile }))
    ];
    const picked = await vscode.window.showQuickPick(choices, { placeHolder: 'Choose an MCP connection' });
    if (!picked) return;
    const profile = picked.profile;
    if (profile.kind === 'builtin') return browseBuiltin();
    const { Client } = sdk('client/index.js');
    let transport;
    if (profile.kind === 'http') {
      const { StreamableHTTPClientTransport } = sdk('client/streamableHttp.js');
      const token = await context.secrets.get('y.mcp.key.' + profile.name);
      transport = new StreamableHTTPClientTransport(new URL(endpoint(profile.url)), {
        requestInit: token ? { headers: { authorization: 'Bearer ' + token } } : {},
        fetch: (input, init) => fetch(input, { ...init, redirect: 'error' })
      });
    } else {
      const permission = await vscode.window.showWarningMessage('Start the local MCP executable ' + profile.command + '?',
        { modal: true, detail: JSON.stringify(profile.args) }, 'Start Executable');
      if (permission !== 'Start Executable') return;
      const { StdioClientTransport } = sdk('client/stdio.js');
      transport = new StdioClientTransport({ command: profile.command, args: profile.args, stderr: 'ignore' });
    }
    const client = new Client({ name: 'vay-studio', version: require('../package.json').version });
    try {
      await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification, title: 'Connecting to ' + profile.name
      }, () => client.connect(transport, requestOptions));
      await browse(client, profile);
    } finally {
      await client.close().catch(() => {});
    }
  }

  return { mcpConfigure: configure, mcpTools: tools, vayReference: browseBuiltin };
}

module.exports = { installMcp };
