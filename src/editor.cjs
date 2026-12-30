'use strict';

const vscode = require('vscode');
const path = require('node:path');
const opcodes = require('../syntaxes/opcodes.json');

const entryLanguages = ['vay', 'vay-library'];
const companionItems = {
  'vay-style': ['!vay', '.xny-canvas | p:2rem', '$title | mb:1rem'],
  'vay-script': ['!vay', 'use ready outlet from ui', 'aw ready()', 'on click @action -> outlet("result").textContent="Ready"'],
  'vay-motion': ['!vaya'],
  'vay-js-library': ['export function add(a, b) { return a + b; }']
};
const defaults = { text: 'Text', int: '0', step: '1' };

function literal(kind) {
  if (['text', 'message', 'label', 'string'].includes(kind)) return '"Text"';
  return defaults[kind] ?? '0';
}

function explain(op) {
  const operands = op.operands.length ? op.operands.join(', ') : 'None';
  return new vscode.MarkdownString(
    '**' + op.mnemonic + '** · opcode ' + op.id +
    '\n\nOperands: `' + operands + '`' +
    '\n\nTargets: ' + (op.platforms ?? []).join(', ') +
    (op.capability ? '\n\nCapability: `' + op.capability + '`' : '')
  );
}

function registerEditor(context) {
  const completion = vscode.languages.registerCompletionItemProvider(entryLanguages, {
    provideCompletionItems(document, position) {
      const current = document.lineAt(position).text.slice(0, position.character);
      if ((current.match(/(?<!\\)"/g)?.length ?? 0) % 2 !== 0) return [];
      const signature = document.languageId === 'vay-library' ? '!vaylib' : '@A.';
      const header = new vscode.CompletionItem(signature, vscode.CompletionItemKind.Keyword);
      header.detail = 'VAY program header';
      header.insertText = signature;
      if (current.trim() === '@') {
        header.range = new vscode.Range(position.line, position.character - 1, position.line, position.character);
        return [header];
      }
      const items = Object.values(opcodes).map(op => {
        const item = new vscode.CompletionItem(op.mnemonic, vscode.CompletionItemKind.Function);
        item.detail = op.mnemonic + '{' + op.operands.join(', ') + '}';
        item.documentation = explain(op);
        const snippet = new vscode.SnippetString(op.mnemonic + '{');
        op.operands.forEach((operand, index) => {
          if (index) snippet.appendText(',');
          snippet.appendPlaceholder(literal(operand));
        });
        snippet.appendText('}');
        item.insertText = snippet;
        return item;
      });
      return [...(position.line === 0 && !current.trim() ? [header] : []), ...items];
    }
  }, '@');
  const hover = vscode.languages.registerHoverProvider(entryLanguages, {
    provideHover(document, position) {
      const range = document.getWordRangeAtPosition(position, /[A-Z][a-z]?/);
      if (!range) return;
      const op = opcodes.find(candidate => candidate.mnemonic === document.getText(range));
      if (op) return new vscode.Hover(explain(op), range);
    }
  });
  context.subscriptions.push(completion, hover);
  for (const [language, snippets] of Object.entries(companionItems)) {
    context.subscriptions.push(vscode.languages.registerCompletionItemProvider(language, {
      provideCompletionItems() {
        return snippets.map(snippet => new vscode.CompletionItem(snippet, vscode.CompletionItemKind.Snippet));
      }
    }));
  }
}

class VayDebugAdapter {
  constructor({ run, compiler, node, root, preview }) {
    this.send = new vscode.EventEmitter();
    this.onDidSendMessage = this.send.event;
    this.execute = run;
    this.compiler = compiler;
    this.node = node;
    this.root = root;
    this.preview = preview;
    this.seq = 1;
    this.cursor = 0;
    this.config = {};
  }
  response(request, body = {}, message) {
    this.send.fire({ seq: this.seq++, type: 'response', request_seq: request.seq, command: request.command,
      success: !message, body, ...(message ? { message } : {}) });
  }
  event(event, body = {}) { this.send.fire({ seq: this.seq++, type: 'event', event, body }); }
  async load() {
    const config = this.config;
    if (config.mode !== 'vm') {
      await this.preview(vscode.Uri.file(config.program), { signal: this.controller.signal });
      this.event('terminated');
      return;
    }
    const args = [this.compiler(), 'debug-vm', config.program, String(config.function ?? 0), String(config.input ?? 0)];
    const result = await this.execute(this.node(), args, { cwd: this.root, signal: this.controller.signal });
    if (result.code !== 0) throw new Error(result.stderr.trim() || 'The VAY compiler could not run this program.');
    this.values = JSON.parse(result.stdout);
    if (!this.values.trace.length) {
      this.event('output', { category: 'console', output: 'Result: ' + this.values.value + '\n' });
      this.event('terminated');
      return;
    }
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(config.program));
    this.positions = [];
    for (const token of doc.getText().matchAll(/"(?:[^"\\]|\\.)*"|([A-Z][a-z]?)\s*\{/g)) {
      if (token[1]) this.positions.push(doc.positionAt(token.index));
    }
    this.event('stopped', { reason: 'entry', threadId: 1, allThreadsStopped: true });
  }
  async handleMessage(request) {
    try {
      const args = request.arguments ?? {};
      switch (request.command) {
        case 'initialize':
          this.response(request, { supportsConfigurationDoneRequest: true, supportsStepBack: true, supportsTerminateRequest: true });
          this.event('initialized');
          return;
        case 'launch':
          this.config = args;
          this.controller = new AbortController();
          this.response(request);
          await this.load();
          return;
        case 'setBreakpoints':
          this.response(request, { breakpoints: (args.breakpoints ?? []).map(item => ({ line: item.line, verified: false,
            message: 'Use VM trace stepping for VAY instructions.' })) });
          return;
        case 'threads':
          this.response(request, { threads: [{ id: 1, name: 'VAY VM' }] });
          return;
        case 'stackTrace': {
          const current = this.values?.trace[this.cursor];
          const source = this.config.program;
          const position = this.positions?.[current?.index];
          const frame = current ? { id: 1, name: current.op, line: (position?.line ?? 0) + 1,
            column: (position?.character ?? 0) + 1, source: { name: path.basename(source), path: source } } : undefined;
          this.response(request, { stackFrames: frame ? [frame] : [], totalFrames: frame ? 1 : 0 });
          return;
        }
        case 'scopes':
          this.response(request, { scopes: [{ name: 'Stack before instruction', variablesReference: 1, expensive: false }] });
          return;
        case 'variables':
          this.response(request, { variables: (this.values?.trace[this.cursor]?.before ?? []).map((value, index) =>
            ({ name: String(index), value: String(value), variablesReference: 0 })) });
          return;
        case 'stepBack':
        case 'stepIn':
        case 'next':
          this.cursor = Math.max(0, this.cursor + (request.command === 'stepBack' ? -1 : 1));
          this.response(request);
          if (this.cursor < (this.values?.trace.length ?? 0)) this.event('stopped', { reason: 'step', threadId: 1 });
          else this.finish();
          return;
        case 'stepOut':
        case 'continue':
          this.response(request, { allThreadsContinued: true });
          this.finish();
          return;
        case 'terminate':
        case 'disconnect':
          this.controller?.abort();
          this.response(request);
          this.event('terminated');
          return;
        default:
          this.response(request);
      }
    } catch (error) {
      this.event('output', { category: 'stderr', output: String(error.message) + '\n' });
      this.event('terminated');
    }
  }
  finish() {
    if (this.values && Object.hasOwn(this.values, 'value')) {
      this.event('output', { category: 'console', output: 'Result: ' + this.values.value + '\n' });
    }
    this.event('terminated');
  }
  dispose() {
    this.controller?.abort();
    this.send.dispose();
  }
}

function registerDebugger(context, dependencies) {
  const { requireTrust, requireFolder } = dependencies;
  const provider = vscode.debug.registerDebugConfigurationProvider('vay', {
    async resolveDebugConfiguration(folder, configuration) {
      try {
        requireTrust();
        const document = vscode.window.activeTextEditor?.document;
        configuration.type ||= 'vay';
        configuration.name ||= 'VAY: Build and Preview';
        configuration.request ||= 'launch';
        configuration.mode ||= 'preview';
        if (!configuration.program) {
          if (!document || document.languageId !== 'vay' || document.uri.scheme !== 'file') {
            throw new Error('Open a VAY entry file to launch it.');
          }
          configuration.program = document.fileName;
        }
        if (document?.fileName === configuration.program && document.isDirty && !await document.save()) {
          throw new Error('Save the VAY file before launching it.');
        }
        if (configuration.mode === 'vm' && !/\.(?:vay|vey|xny|xty)$/i.test(configuration.program)) {
          throw new Error('Choose a VAY entry file for VM tracing.');
        }
        requireFolder(vscode.Uri.file(configuration.program));
        return configuration;
      } catch (error) {
        await vscode.window.showErrorMessage('VAY Studio: ' + error.message);
        return undefined;
      }
    }
  });
  const factory = vscode.debug.registerDebugAdapterDescriptorFactory('vay', {
    createDebugAdapterDescriptor(session) {
      const root = requireFolder(vscode.Uri.file(session.configuration.program)).uri.fsPath;
      return new vscode.DebugAdapterInlineImplementation(new VayDebugAdapter({ ...dependencies, root }));
    }
  });
  context.subscriptions.push(provider, factory);
}

module.exports = { registerEditor, registerDebugger, VayDebugAdapter };
