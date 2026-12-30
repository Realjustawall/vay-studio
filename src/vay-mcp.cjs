'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { loadSkill } = require('./skill.cjs');
const dependencies = path.join(__dirname, '../mcp-runtime/node_modules');
const { z } = require(path.join(dependencies, 'zod'));
const sdk = name => require(path.join(dependencies, '@modelcontextprotocol/sdk/dist/cjs', name));
const root = path.join(__dirname, '../skills/vay');
const opcodes = require('../syntaxes/opcodes.json');
const version = require('../package.json').version;
const limit = 4200;

async function referenceCatalog() {
  const base = path.join(root, 'references');
  const topics = await fs.readdir(path.join(base, 'specification'), { withFileTypes: true });
  return ['SKILL.md', 'PROMPT.md', 'compiler.md', 'verification.md', 'spec/grammar.md', 'spec/vocabulary.json',
    ...topics.filter(item => item.isFile() && /^[A-Z0-9_]+\.md$/.test(item.name))
      .map(item => 'specification/' + item.name).sort()];
}

async function readReference(id, offset = 0) {
  if (!(await referenceCatalog()).includes(id)) throw new Error('Unknown VAY reference.');
  const file = ['SKILL.md', 'PROMPT.md'].includes(id) ? path.join(root, id) : path.join(root, 'references', id);
  const contents = await fs.readFile(file, 'utf8');
  if (!Number.isInteger(offset) || offset < 0 || offset > contents.length) throw new Error('Invalid reference offset.');
  const end = Math.min(offset + limit, contents.length);
  return { id, offset, text: contents.slice(offset, end), next: end < contents.length ? end : null, length: contents.length };
}

function opcode(mnemonic) {
  const match = opcodes.find(op => op.mnemonic === mnemonic);
  if (!match) throw new Error('Unknown VAY opcode: ' + mnemonic);
  return match;
}

function createVayServer() {
  const { McpServer } = sdk('server/mcp.js');
  const server = new McpServer({ name: 'vay-language-reference', version });
  const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  function register(name, description, inputSchema, read) {
    server.registerTool(name, { description, inputSchema, annotations }, async args => {
      try {
        return { content: [{ type: 'text', text: JSON.stringify(await read(args ?? {})) }] };
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: error.message }] };
      }
    });
  }
  register('vay_list_references', 'List the complete bundled VAY 0.23 reference by document ID.', {}, referenceCatalog);
  register('vay_read_reference', 'Read a page of a bundled VAY reference. The next offset continues the same document.',
    { id: z.string().max(120), offset: z.number().int().nonnegative().optional() },
    ({ id, offset }) => readReference(id, offset));
  register('vay_opcode', 'Look up a case-sensitive opcode and return its actual operands and targets.',
    { mnemonic: z.string().regex(/^[A-Z][a-z]?$/) }, ({ mnemonic }) => opcode(mnemonic));
  register('vay_context', 'Get a compact VAY prompt and relevant grammar excerpts for a coding request.',
    { query: z.string().max(14000) }, async ({ query }) => {
      const mentioned = [...new Set(query.match(/\b[A-Z][a-z]?\b(?=\s*\{|\b)/g) ?? [])];
      return {
        prompt: await loadSkill(root, query),
        references: await referenceCatalog(),
        opcodes: opcodes.filter(op => mentioned.includes(op.mnemonic)).slice(0, 12)
          .map(({ mnemonic, operands, platforms, capability }) => ({ mnemonic, operands, platforms, capability }))
      };
    });
  return server;
}

async function withVayClient(use) {
  const { Client } = sdk('client/index.js');
  const { InMemoryTransport } = sdk('inMemory.js');
  const server = createVayServer();
  const client = new Client({ name: 'vay-studio', version });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    return await use(client);
  } finally {
    await client.close().catch(() => {});
    await server.close().catch(() => {});
  }
}

async function callVayTool(name, args) {
  return withVayClient(async client => {
    const result = await client.callTool({ name, arguments: args });
    const text = result.content.find(item => item.type === 'text')?.text;
    if (result.isError || !text) throw new Error(text || 'Empty VAY reference response.');
    return JSON.parse(text);
  });
}

if (require.main === module) {
  const { StdioServerTransport } = sdk('server/stdio.js');
  createVayServer().connect(new StdioServerTransport()).catch(error => {
    process.stderr.write(error.message + '\n');
    process.exitCode = 1;
  });
}

module.exports = { createVayServer, withVayClient, callVayTool };
