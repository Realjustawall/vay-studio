'use strict';

const vscode = require('vscode');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

async function run() {
  const extension = vscode.extensions.getExtension('JustAWall.vay-studio');
  assert(extension, 'Studio extension discovered by the desktop host');
  await extension.activate();
  const commands = await vscode.commands.getCommands(true);
  for (const command of ['vayStudio.build', 'vayStudio.buildApk', 'vayStudio.buildWindows', 'vayStudio.buildLinux',
    'vayStudio.preview', 'vayStudio.home', 'vayStudio.check', 'vayStudio.reference', 'vayStudio.connections', 'vayStudio.mcpTools']) {
    assert(commands.includes(command), command);
  }
  assert(!commands.includes('vayStudio.installAddon'));
  const folder = vscode.workspace.workspaceFolders[0].uri;
  const sample = vscode.Uri.joinPath(folder, 'counter.vay');
  const doc = await vscode.workspace.openTextDocument(sample);
  assert.equal(doc.languageId, 'vay');
  for (const [file, language] of [['index.html', 'html'], ['main.js', 'javascript'], ['styles.css', 'css']]) {
    const sampleDoc = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(folder, file));
    assert.equal(sampleDoc.languageId, language);
  }
  await vscode.window.showTextDocument(doc);
  const suggestions = await vscode.commands.executeCommand('vscode.executeCompletionItemProvider', sample, new vscode.Position(0, 0));
  assert(suggestions.items.some(item => item.label === 'Nm'), 'The dedicated VAY completion provider ships opcode suggestions');
  await vscode.commands.executeCommand('vayStudio.check');
  const broken = vscode.Uri.joinPath(folder, 'broken.vay');
  await fs.writeFile(broken.fsPath, '@A.Unknown{}\n');
  await vscode.window.showTextDocument(broken);
  await vscode.commands.executeCommand('vayStudio.check');
  assert(vscode.languages.getDiagnostics(broken).some(diagnostic => diagnostic.source === 'VAY'), 'Compiler diagnostics reach the editor');
  await vscode.commands.executeCommand('vayStudio.skill');
  const storage = vscode.extensions.getExtension('JustAWall.vay-studio').extensionPath;
  await fs.access(path.join(storage, 'skills', 'vay', 'references', 'spec', 'grammar.md'));
  await vscode.commands.executeCommand('vayStudio.open');
  await vscode.commands.executeCommand('vayStudio.reference');
  const vm = vscode.Uri.joinPath(folder, 'vm.vay');
  await fs.writeFile(vm.fsPath, '@A.Fn{}Pa{}Im{2}Op{2}Re{}\n');
  const vmDocument = await vscode.window.showTextDocument(vm);
  const active = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('VAY debug session did not start')), 20000);
    const listener = vscode.debug.onDidStartDebugSession(session => {
      if (session.type !== 'vay') return;
      clearTimeout(timer);
      listener.dispose();
      resolve(session);
    });
  });
  assert.equal(await vscode.debug.startDebugging(vscode.workspace.getWorkspaceFolder(vm), {
    name: 'VAY host VM test', type: 'vay', request: 'launch', mode: 'vm',
    program: vmDocument.document.fileName, function: 0, input: 6
  }), true);
  const session = await active;
  for (let attempt = 0; attempt < 30; attempt++) {
    const stack = await session.customRequest('stackTrace', { threadId: 1 });
    if (stack.stackFrames.length) {
      assert.equal(stack.stackFrames[0].name, 'Pa');
      assert.equal(path.resolve(stack.stackFrames[0].source.path), path.resolve(vm.fsPath));
      break;
    }
    if (attempt === 29) assert.fail('The VAY trace debugger did not produce a stack frame');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  await vscode.debug.stopDebugging(session);
  await fs.writeFile(vscode.Uri.joinPath(folder, 'studio-smoke.ok').fsPath, 'VAY Studio host integration passed\n');
}

module.exports = { run };
