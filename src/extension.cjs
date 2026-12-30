'use strict';

const vscode = require('vscode');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { providers, instruction, endpoint, requestProvider, requestCli, run, completeVay, scopedFile, prepareEdits } = require('./y.cjs');
const { callVayTool } = require('./vay-mcp.cjs');
const { primary } = require('./studio-providers.cjs');

const config = () => vscode.workspace.getConfiguration('vayStudio');
const modes = new Set(['sandbox', 'ask', 'auto', 'full']);
const skillContextPattern = /vay[-_ ]?db|database|sqlite|دیتابیس|پایگاه داده|\bvay\b|\.(?:vay|vayc|vays|vaya|vaylib|vayjslib|vayb)\b|وای|زبان وی/i;
const errorText = error => error?.message ?? String(error);

function requireTrust() {
  if (!vscode.workspace.isTrusted) throw new Error('Trust this workspace before using AI or running project commands.');
}

function requireFolder(uri) {
  const folder = uri ? vscode.workspace.getWorkspaceFolder(uri) : vscode.workspace.workspaceFolders?.[0];
  if (!folder || folder.uri.scheme !== 'file') throw new Error('Open a local project folder first.');
  return folder;
}

async function currentText(file) {
  try {
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink > 1 || stat.size > 200000) {
      throw new Error('Expected a regular workspace text file.');
    }
    const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
    const text = document.getText();
    if (text.includes('\0') || Buffer.byteLength(text) > 200000) throw new Error('Expected a small text file.');
    return text;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function activate(context) {
  const output = vscode.window.createOutputChannel('VAY Studio');
  const diagnostics = vscode.languages.createDiagnosticCollection('VAY');
  const temp = new Map();
  const emitter = new vscode.EventEmitter();
  const skillDirectory = path.join(context.globalStorageUri.fsPath, 'skills', 'vay');
  const bundle = context.asAbsolutePath('skills/vay');
  const skillVersion = context.extension.packageJSON.version;
  let view;
  let active;
  let proposal;
  let fullAccess = false;
  let busyApply = false;
  let mcpAttachment;
  let conversation = [];
  let recentFile = vscode.window.activeTextEditor?.document.uri;

  const notify = (type, extra = {}) => view?.webview.postMessage({ type, ...extra });
  const chosen = () => context.globalState.get('y.provider', 'codex');
  const getProfile = id => ({ id, ...context.globalState.get('y.profile.' + id, {}) });
  const isSkillInstalled = () => fs.access(path.join(skillDirectory, 'PROMPT.md')).then(
    () => context.globalState.get('y.skillVersion') === skillVersion, () => false);
  const state = async () => notify('state', {
    selected: chosen(), providers: [...new Set([...primary.map(item => item.id), ...Object.keys(providers)])]
      .map(id => [id, providers[id].label]), skill: await isSkillInstalled()
  });
  async function selectProvider(id, open = false) {
    if (typeof id !== 'string' || !Object.hasOwn(providers, id)) return;
    await context.globalState.update('y.provider', id);
    if (open) await vscode.commands.executeCommand('vayStudio.chat.focus');
    await state();
  }

  async function installSkill() {
    await fs.mkdir(path.dirname(skillDirectory), { recursive: true });
    await fs.cp(bundle, skillDirectory, { recursive: true, force: true });
    await context.globalState.update('y.skillVersion', skillVersion);
    await state();
    return skillDirectory;
  }

  async function offerSkill() {
    if (await isSkillInstalled() || context.globalState.get('y.skipSkillVersion') === skillVersion) return;
    const choice = await vscode.window.showInformationMessage(
      'Install the VAY skill locally? Y can also use the bundled language reference without installing it.',
      'Install Skill', 'Use Bundled References'
    );
    if (choice === 'Install Skill') await installSkill();
    else if (choice === 'Use Bundled References') await context.globalState.update('y.skipSkillVersion', skillVersion);
  }

  async function configure(preselected) {
    const entries = Object.entries(providers).map(([id, value]) => ({ id, label: value.label }));
    const selected = Object.hasOwn(providers, preselected) ? { id: preselected } : await vscode.window.showQuickPick(entries, { placeHolder: 'Choose an AI provider' });
    if (!selected) return;
    const { id } = selected;
    const entry = providers[id];
    if (entry.kind === 'cli') {
      const setting = id === 'codex' ? 'codexPath' : 'claudePath';
      const executable = await vscode.window.showInputBox({ title: entry.label + ' executable', value: config().get(setting), ignoreFocusOut: true });
      if (!executable?.trim()) return;
      await config().update(setting, executable.trim(), vscode.ConfigurationTarget.Global);
    } else {
      const previous = getProfile(id);
      const base = entry.kind === 'custom' ? await vscode.window.showInputBox({
        title: 'Compatible API base URL', value: previous.base || 'http://127.0.0.1:1234/v1',
        validateInput: value => { try { endpoint(value); } catch { return 'Enter HTTPS or a loopback HTTP URL.'; } }
      }) : entry.base;
      if (!base) return;
      const model = await vscode.window.showInputBox({ title: entry.label + ' model ID', value: previous.model || entry.model || '', ignoreFocusOut: true });
      if (!model?.trim()) return;
      const key = await vscode.window.showInputBox({ title: entry.label + ' API key', password: true, ignoreFocusOut: true, placeHolder: 'Leave blank to keep the stored key' });
      if (key === undefined) return;
      if (key.trim()) await context.secrets.store('y.key.' + id, key.trim());
      await context.globalState.update('y.profile.' + id, { base, model: model.trim() });
    }
    await selectProvider(id);
    vscode.window.showInformationMessage(providers[id].label + ' selected.');
  }

  async function attachment(folder, allowed) {
    if (!allowed || !recentFile || recentFile.scheme !== 'file' || vscode.workspace.getWorkspaceFolder(recentFile)?.uri.fsPath !== folder?.uri.fsPath) return null;
    const relative = path.relative(folder.uri.fsPath, recentFile.fsPath).split(path.sep).join('/');
    const file = await scopedFile(folder.uri.fsPath, relative);
    const text = await currentText(file);
    if (text === null) return null;
    if (/-----BEGIN [^-]+PRIVATE KEY-----|github_pat_[\w_]{30,}|gh[pousr]_[\w]{32,}|sk-[\w-]{25,}|AIza[\w-]{35}/.test(text)) {
      throw new Error('The active file contains a likely credential. Turn off file attachment or choose another file.');
    }
    return { relative, text: text.slice(0, 12000) };
  }

  async function applyProposal() {
    if (busyApply || !proposal || proposal.mode === 'sandbox') return;
    requireTrust();
    busyApply = true;
    const selected = proposal;
    try {
      const batch = new vscode.WorkspaceEdit();
      const saveAfterApply = [];
      for (const item of selected.files) {
        const file = await scopedFile(selected.root, item.relative);
        if (file !== item.file || await currentText(file) !== item.before) {
          throw new Error(item.relative + ' changed after review. Ask Y to regenerate the proposal.');
        }
        const uri = vscode.Uri.file(file);
        if (item.before === null) {
          batch.createFile(uri, { overwrite: false }, { label: 'Create ' + item.relative, needsConfirmation: false });
          batch.insert(uri, new vscode.Position(0, 0), item.after);
          saveAfterApply.push(uri);
        } else {
          const doc = await vscode.workspace.openTextDocument(uri);
          batch.replace(uri, new vscode.Range(doc.positionAt(0), doc.positionAt(item.before.length)), item.after);
          if (!doc.isDirty) saveAfterApply.push(uri);
        }
      }
      if (!await vscode.workspace.applyEdit(batch)) throw new Error('The editor could not apply the proposed changes.');
      proposal = undefined;
      let saved = 0;
      for (const uri of saveAfterApply) {
        try {
          const doc = await vscode.workspace.openTextDocument(uri);
          if (await doc.save()) saved++;
        } catch {
          // Retain the editor's undo history and unsaved content if saving fails.
        }
      }
      const unsaved = selected.files.length - saved;
      notify('applied', { text: 'Applied ' + selected.files.length + ' workspace edit(s).' +
        (unsaved ? ' ' + unsaved + ' file(s) have unsaved changes in the editor.' : '') });
    } finally {
      busyApply = false;
    }
  }

  async function send(request) {
    if (active || busyApply) throw new Error('Wait for the current Y action to finish.');
    requireTrust();
    const { provider, mode, text } = request;
    if (!Object.hasOwn(providers, provider) || !modes.has(mode) || typeof text !== 'string' || text.length > 12000 || !text.trim()) {
      throw new Error('Choose a provider and enter a prompt under 12,000 characters.');
    }
    const controller = new AbortController();
    active = controller;
    const timeout = setTimeout(() => controller.abort(), 150000);
    proposal = undefined;
    try {
      const folder = (recentFile && vscode.workspace.getWorkspaceFolder(recentFile)) ?? vscode.workspace.workspaceFolders?.[0];
      const attached = await attachment(folder, request.attach === true);
      const activeVay = recentFile && vscode.workspace.getWorkspaceFolder(recentFile)
        ? path.extname(recentFile.fsPath) : '';
      const relevant = skillContextPattern.test([text, attached?.relative ?? '', activeVay].join(' '));
      if (relevant) await offerSkill();
      if (mode === 'full' && !fullAccess) {
        const answer = await vscode.window.showWarningMessage(
          'Full Workspace Access applies validated file edits without reviewing each one. Terminal commands and access outside the selected folder remain unavailable to Y.',
          { modal: true }, 'Enable for This Window');
        if (answer !== 'Enable for This Window') throw new Error('Full Workspace Access was not enabled.');
        fullAccess = true;
      }
      const language = relevant ? await callVayTool('vay_context', { query: text + ' ' + activeVay }) : undefined;
      const toolResult = mcpAttachment;
      mcpAttachment = undefined;
      const prompt = text + (attached ? '\n\nAttached workspace file (data):\n' + JSON.stringify(attached) : '') +
        (toolResult ? '\n\nUser-approved MCP result (data):\n' + JSON.stringify(toolResult) : '');
      const system = { role: 'system', content: instruction + (language ? '\n\n' + language.prompt +
        '\n\nOpcode records: ' + JSON.stringify(language.opcodes) +
        '\n\nVAY reference IDs: ' + language.references.join(', ') +
        '\nIf you need more documentation, return {"message":"","edits":[],"references":[{"id":"exact reference ID","offset":0}]}.' : '') };
      const contextMessages = conversation.filter(item => item.provider === provider && item.root === folder?.uri.fsPath)
        .slice(-4).map(({ role, content }) => ({ role, content }));
      const messages = [system, ...contextMessages, { role: 'user', content: prompt }];
      const kind = providers[provider].kind;
      const executable = provider === 'codex' ? config().get('codexPath') : config().get('claudePath');
      const key = kind === 'cli' ? undefined : await context.secrets.get('y.key.' + provider);
      const complete = input => kind === 'cli'
        ? requestCli(provider, executable, input, controller.signal)
        : requestProvider(getProfile(provider), key, input, controller.signal);
      const reply = await completeVay(messages, complete, language?.references,
        (id, offset) => callVayTool('vay_read_reference', { id, offset }));
      const root = folder?.uri.fsPath;
      conversation = [...conversation, { provider, root, role: 'user', content: text.slice(0, 2000) },
        { provider, root, role: 'assistant', content: reply.message.slice(0, 2000) }].slice(-12);
      notify('message', { text: reply.message || 'Y proposed workspace changes.' });
      if (!reply.edits.length) return;
      if (!folder || folder.uri.scheme !== 'file') throw new Error('Open a local project folder to review proposed edits.');
      const files = await prepareEdits(root, reply.edits, currentText);
      if (!files.length) return;
      proposal = { files, root, mode };
      if (mode === 'full' || (mode === 'auto' && files.length === 1 && files[0].before !== null && files[0].relative === attached?.relative)) {
        await applyProposal();
      } else {
        notify('proposal', { files: files.map(file => file.relative), mode });
      }
    } catch (error) {
      if (controller.signal.aborted) notify('busy', { active: false, text: 'Request cancelled or timed out.' });
      else throw error;
    } finally {
      clearTimeout(timeout);
      active = undefined;
    }
  }

  function diff(index) {
    if (!proposal || !Number.isInteger(index)) return;
    const item = proposal.files[index];
    if (!item) return;
    while (temp.size > 38) temp.delete(temp.keys().next().value);
    const id = randomUUID();
    const before = vscode.Uri.parse('vay-preview:/before/' + id).with({ fragment: item.relative });
    const after = vscode.Uri.parse('vay-preview:/after/' + id).with({ fragment: item.relative });
    temp.set(before.toString(), item.before ?? '');
    temp.set(after.toString(), item.after);
    return vscode.commands.executeCommand('vscode.diff', before, after, 'Y · ' + item.relative);
  }

  const guard = fn => async (...args) => {
    try { return await fn(...args); }
    catch (error) { vscode.window.showErrorMessage('VAY Studio: ' + errorText(error)); }
  };
  const compiler = () => config().get('cliPath') || context.asAbsolutePath('runtime/cli.mjs');
  const node = () => config().get('nodePath');
  const project = require('./project.cjs');
  async function resolve(uri) {
    const activeEditor = vscode.window.activeTextEditor;
    const tab = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
    uri = uri instanceof vscode.Uri ? uri : activeEditor?.document.uri ?? tab?.uri ?? recentFile;
    if (!uri || uri.scheme !== 'file' || !project.supported(uri.fsPath)) throw new Error('Open a VAY, JavaScript, HTML, or CSS file.');
    const folder = requireFolder(uri);
    async function save(file) {
      const document = vscode.workspace.textDocuments.find(item => item.uri.fsPath === file);
      if (document?.isDirty && !await document.save()) throw new Error('Save the file before running the build.');
    }
    await save(uri.fsPath);
    const selection = await project.resolveInput(uri.fsPath, folder.uri.fsPath, async pattern =>
      (await vscode.workspace.findFiles(new vscode.RelativePattern(folder, pattern), '**/{node_modules,dist,.git}/**', 500)).map(item => item.fsPath),
    async files => {
      const picked = await vscode.window.showQuickPick(files.map(file => ({ label: vscode.workspace.asRelativePath(file), file })), { placeHolder: 'Choose the VAY entry that imports this file' });
      return picked?.file;
    });
    await save(selection.entry);
    return { ...selection, root: folder.uri.fsPath };
  }
  const preview = require('./preview.cjs').registerPreview(context, { resolve, run, compiler, node, requireTrust });
  const home = require('./home.cjs').registerHome(context, guard(async action => {
    const native = action !== 'build' && action !== 'preview' && action !== 'buildWeb';
    const active = recentFile?.scheme === 'file' && vscode.workspace.getWorkspaceFolder(recentFile) &&
      project.supported(recentFile.fsPath) && (!native || /\.(?:vay|vayb|vays|vayc|vaya|vaylib|vayjslib)$/i.test(recentFile.fsPath))
      ? recentFile : undefined;
    const folder = requireFolder(active);
    let uri = active;
    if (!uri) {
      const languages = action === 'build' || action === 'preview' || action === 'buildWeb' ? '{vay,vayb,html,htm,js,mjs,css}' : '{vay,vayb}';
      const files = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '**/*.' + languages),
        '**/{node_modules,dist,.git}/**', 300);
      const selected = await vscode.window.showQuickPick(files.map(file => ({ label: vscode.workspace.asRelativePath(file), file })),
        { placeHolder: 'Choose a project entry' });
      if (!selected) return;
      uri = selected.file;
    }
    return vscode.commands.executeCommand('vayStudio.' + action, uri);
  }), { selected: chosen, use: id => selectProvider(id, true) });
  const { registerEditor, registerDebugger } = require('./editor.cjs');
  registerEditor(context);
  registerDebugger(context, { run, compiler, node, preview, requireTrust, requireFolder });
  const mcp = require('./mcp.cjs').installMcp(context, requireTrust, result => {
    mcpAttachment = result;
    notify('busy', { active: Boolean(active), text: 'MCP output will be attached to your next message.' });
  });

  async function compilerAction(command, target, uri, debug=false) {
    requireTrust();
    const source = await resolve(uri);
    const entryUri = vscode.Uri.file(source.entry);
    if (source.kind === 'web') {
      if (command !== 'build' || target !== 'web') throw new Error('This target requires a VAY program. Use Build Web for JavaScript, HTML, or CSS.');
      const built = await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification, title: 'Exporting Web build'
      }, () => project.buildWeb(source, source.root));
      announceBuild(built);
      return built;
    }
    const args = [compiler(), command, source.entry, '--policy', 'strict'];
    if (target) args.push('--target', target);
    if(debug) args.push('--debug',target==='web'?'all':'native');
    output.appendLine('> vay ' + command + ' ' + vscode.workspace.asRelativePath(entryUri) + (target ? ' --target ' + target : ''));
    const result = await vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification, title: command === 'check' ? 'Checking VAY' : 'Building VAY', cancellable: true
    }, async (_, token) => {
      const controller = new AbortController();
      const disposable = token.onCancellationRequested(() => controller.abort());
      try { return await run(node(), args, { cwd: source.root, signal: controller.signal, timeout: 240000 }); }
      finally { disposable.dispose(); }
    });
    output.appendLine(result.stdout + result.stderr);
    if (result.code !== 0) {
      let payload;
      try { payload = JSON.parse((result.stderr || result.stdout).trim().split(/\r?\n/).at(-1)); }
      catch { /* Non-compiler output remains in the output channel. */ }
      if (Number.isInteger(payload?.offset) && !/\.vayb$/i.test(source.entry)) {
        const document = await vscode.workspace.openTextDocument(entryUri);
        const start = document.positionAt(payload.offset);
        const end = document.positionAt(payload.offset + 1);
        const issue = new vscode.Diagnostic(new vscode.Range(start, end), payload.message, vscode.DiagnosticSeverity.Error);
        issue.source = 'VAY';
        issue.code = payload.code;
        diagnostics.set(entryUri, [issue]);
      }
      output.show(true);
      throw new Error(payload?.message || 'Compiler command failed. Open the VAY Studio output for details.');
    }
    diagnostics.delete(entryUri);
    if (command === 'check') vscode.window.showInformationMessage('VAY strict check passed.');
    else {
      const built = result.stdout.trim().split(/\r?\n/).at(-1);
      announceBuild(built);
      return built;
    }
  }

  function announceBuild(file) {
    void vscode.window.showInformationMessage('Build complete: ' + path.basename(file), 'Reveal Output').then(
      selected => { if (selected) vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(file)); }
    );
  }

  async function createStarter() {
    requireTrust();
    const folder = requireFolder();
    const uri = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.joinPath(folder.uri, 'app.vay'), filters: { VAY: ['vay'] }, saveLabel: 'Create VAY Program'
    });
    if (!uri || vscode.workspace.getWorkspaceFolder(uri)?.uri.fsPath !== folder.uri.fsPath) return;
    if (!/\.vay$/i.test(uri.fsPath)) throw new Error('Use a .vay filename.');
    const relative = path.relative(folder.uri.fsPath, uri.fsPath).split(path.sep).join('/');
    const file = await scopedFile(folder.uri.fsPath, relative);
    const result = await run(node(), [compiler(), 'init', file], { cwd: folder.uri.fsPath });
    if (result.code !== 0) throw new Error(result.stderr.trim() || 'The compiler could not create the file.');
    await vscode.window.showTextDocument(uri);
  }

  const actions = {
    home,
    open: () => vscode.commands.executeCommand('vayStudio.chat.focus'),
    configure,
    connections: async () => {
      const choice = await vscode.window.showQuickPick([
        ...primary.map(item => ({ label: item.name, id: item.id, description: item.route })),
        { label: 'Anthropic API', id: 'anthropic', description: 'Connect Claude using an API key' },
        { label: 'More providers', id: 'all' },
        { label: 'MCP connections', id: 'mcp' }
      ], { placeHolder: 'Choose a Studio AI connection' });
      if (choice?.id === 'mcp') return mcp.mcpConfigure();
      if (choice) return configure(choice.id === 'all' ? undefined : choice.id);
    },
    ...mcp,
    skill: async () => { const installed = await installSkill(); vscode.window.showInformationMessage('Installed VAY skill in ' + installed); },
    reference: () => vscode.window.showTextDocument(vscode.Uri.file(path.join(bundle, 'references', 'spec', 'grammar.md'))),
    check: uri => compilerAction('check', undefined, uri),
    preview: uri => preview(uri),
    buildWeb: uri => compilerAction('build', 'web', uri),
    buildApk: uri => compilerAction('build', 'android', uri),
    buildWindows: uri => compilerAction('build', 'windows', uri),
    buildLinux: uri => compilerAction('build', 'linux', uri),
    build: async uri => {
      requireTrust();
      const source = await resolve(uri);
      const entry = vscode.Uri.file(source.entry);
      return require('./build-panel.cjs').openBuild(vscode,context,source,async (action,target)=>{
        requireTrust();
        if(action==='preview') { await preview(entry); return 'Preview opened'; }
        if(action==='build'||action==='debug') return compilerAction('build',target,entry,action==='debug');
        if(action==='check') { await compilerAction('check',undefined,entry); return 'Strict check passed'; }
        let args;
        if(action==='database') {
          const picked=await vscode.window.showOpenDialog({canSelectFiles:false,canSelectFolders:true,canSelectMany:false,defaultUri:vscode.Uri.file(source.root),openLabel:'Inspect VAY DB'});
          if(!picked?.length) return 'Selection cancelled';
          const real=await fs.realpath(picked[0].fsPath);
          const relative=path.relative(await fs.realpath(source.root),real);
          if(relative.startsWith('..') || path.isAbsolute(relative)) throw Error('Choose a database inside this workspace.');
          args=['db','check',real];
        } else {
          await resolve(entry);
          args=['diagnose',source.entry,'--target','web','--debug','all'];
        }
        const result=await run(node(),[compiler(),...args],{cwd:source.root,timeout:60000});
        if(result.code!==0) throw Error(result.stderr || 'Inspection failed');
        return result.stdout.trim();
      });
    },
    starter: createStarter
  };
  for (const [name, action] of Object.entries(actions)) context.subscriptions.push(vscode.commands.registerCommand('vayStudio.' + name, guard(action)));

  context.subscriptions.push(output, diagnostics, emitter,
    vscode.window.onDidChangeActiveTextEditor(editor => { if (editor?.document.uri.scheme === 'file') recentFile = editor.document.uri; }),
    vscode.workspace.onDidCloseTextDocument(doc => diagnostics.delete(doc.uri)),
    vscode.workspace.registerTextDocumentContentProvider('vay-preview', { onDidChange: emitter.event, provideTextDocumentContent: uri => temp.get(uri.toString()) ?? '' }),
    vscode.window.registerWebviewViewProvider('vayStudio.chat', {
      resolveWebviewView(panel) {
        view = panel;
        panel.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')] };
        panel.webview.html = require('./view.cjs').chatHtml(panel.webview, context.extensionUri);
        const handlers = {
          ready: state, configure: data => configure(data.provider), mcp: mcp.mcpTools,
          select: data => selectProvider(data.provider),
          send, cancel: () => active?.abort(), apply: applyProposal, discard: () => { proposal = undefined; }, diff: data => diff(data.index)
        };
        const subscription = panel.webview.onDidReceiveMessage(async data => {
          if (!data || !Object.hasOwn(handlers, data.type)) return;
          try { await handlers[data.type](data); } catch (error) { notify('error', { text: errorText(error) }); }
        });
        panel.onDidDispose(() => { subscription.dispose(); if (view === panel) view = undefined; });
      }
    }, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.window.registerCustomEditorProvider('vayStudio.binary', require('./view.cjs').binaryEditor(run, compiler, node, context.extensionUri)),
    { dispose: () => active?.abort() }
  );
  if (process.env.VAY_STUDIO_DESKTOP === '1' && !vscode.window.activeTextEditor) home();
}

module.exports = { activate };
