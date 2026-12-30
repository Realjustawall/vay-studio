'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const { withVayClient, callVayTool } = require('../src/vay-mcp.cjs');
const { completeVay, requestProvider, providers } = require('../src/y.cjs');
const { primary } = require('../src/studio-providers.cjs');

test('built-in MCP advertises read-only tools and indexes every language specification', async () => {
  const expected = await fs.readdir(path.join(__dirname, '../skills/vay/references/specification'));
  await withVayClient(async client => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(tool => tool.name),
      ['vay_list_references', 'vay_read_reference', 'vay_opcode', 'vay_context']);
    assert(tools.every(tool => tool.annotations.readOnlyHint && !tool.annotations.openWorldHint));
  });
  const ids = await callVayTool('vay_list_references', {});
  assert(ids.includes('PROMPT.md'));
  assert(ids.includes('spec/vocabulary.json'));
  for (const file of expected.filter(name => /^[A-Z0-9_]+\.md$/.test(name))) {
    assert(ids.includes('specification/' + file), file);
  }
  await assert.rejects(callVayTool('vay_read_reference', { id: '../../package.json' }), /Unknown VAY reference/);
});

test('MCP returns opcode metadata, complete reference pages, and bounded multilingual context', async () => {
  const record = await callVayTool('vay_opcode', { mnemonic: 'Nm' });
  assert.equal(record.operands.length, 4);
  const id = 'spec/grammar.md';
  const pages = [];
  let offset = 0;
  while (offset !== null) {
    const page = await callVayTool('vay_read_reference', { id, offset });
    pages.push(page.text);
    offset = page.next;
  }
  assert.equal(pages.join(''), await fs.readFile(path.join(__dirname, '../skills/vay/references', id), 'utf8'));
  const context = await callVayTool('vay_context', { query: 'ساخت پویانمایی با CSS و Nm{0,1,1,0}' });
  assert.match(context.prompt, /VAY Studio coding contract/);
  assert.match(context.prompt, /EMBEDDED_CSS\.md/);
  assert.match(context.prompt, /ANIMATION_LIBRARIES_LINUX\.md/);
  assert(context.opcodes.some(item => item.mnemonic === 'Nm'));
  assert(context.prompt.length < 7200);
});

test('custom VAY prompt supplies references in one bounded provider follow-up', async () => {
  const ids = await callVayTool('vay_list_references', {});
  const calls = [];
  const response = await completeVay([{ role: 'system', content: 'VAY Studio coding contract' },
    { role: 'user', content: 'Use a motion companion.' }], async items => {
      calls.push(items);
      return calls.length === 1 ? JSON.stringify({ message: '', edits: [],
        references: [{ id: 'specification/ANIMATION_LIBRARIES_LINUX.md', offset: 0 }] })
        : JSON.stringify({ message: 'A VAY motion companion uses .vaya.', edits: [] });
    }, ids, (id, offset) => callVayTool('vay_read_reference', { id, offset }));
  assert.equal(calls.length, 2);
  assert.match(calls[1][0].content, /ANIMATION_LIBRARIES_LINUX\.md/);
  assert.match(calls[1][0].content, /\.vaya/);
  assert.match(response.message, /\.vaya/);
});

test('the five bundled connectors point at the correct CLI and provider routes', async () => {
  assert.deepEqual(primary.map(item => item.name), ['Codex', 'ChatGPT', 'Claude', 'ZCode', 'DeepSeek']);
  assert.equal(providers.codex.kind, 'cli');
  assert.equal(providers.claudeCode.kind, 'cli');
  const context = await callVayTool('vay_context', { query: 'Create a VAY counter.' });
  for (const [id, base] of [
    ['openai', 'https://api.openai.com/v1/responses'],
    ['zcode', 'https://api.z.ai/api/coding/paas/v4/chat/completions'],
    ['deepseek', 'https://api.deepseek.com/chat/completions']
  ]) {
    const reply = await requestProvider({ id }, 'test-only', [
      { role: 'system', content: context.prompt }, { role: 'user', content: 'Create a VAY counter.' }
    ], undefined, async (url, options) => {
      assert.equal(url, base);
      const request = JSON.parse(options.body);
      assert.match(request.instructions ?? request.messages[0].content, /VAY Studio coding contract/);
      return id === 'openai' ? Response.json({ output: [{ content: [{ type: 'output_text', text: 'Ready' }] }] })
        : Response.json({ choices: [{ message: { content: 'Ready' } }] });
    });
    assert.equal(reply, 'Ready');
  }
});

test('an external MCP host can use the same local server over stdio', async () => {
  const directory = path.resolve(__dirname, '../mcp-runtime/node_modules/@modelcontextprotocol/sdk/dist/cjs');
  const { Client } = require(path.join(directory, 'client/index.js'));
  const { StdioClientTransport } = require(path.join(directory, 'client/stdio.js'));
  const client = new Client({ name: 'studio-stdio-test', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath,
    args: [path.resolve(__dirname, '../src/vay-mcp.cjs')], stderr: 'ignore' });
  try {
    await client.connect(transport, { timeout: 5000 });
    const result = await client.callTool({ name: 'vay_opcode', arguments: { mnemonic: 'T' } });
    assert.equal(JSON.parse(result.content[0].text).mnemonic, 'T');
  } finally { await client.close(); }
});
test('Studio and MCP route database requests to the same host contract',async()=>{
  for(const query of ['VayDB backup','دیتابیس وای']) {
    const context=await callVayTool('vay_context',{query});
    assert.match(context.prompt,/VAY_DB\.md/);
    assert.match(context.prompt,/Never invent database opcodes/);
  }
});
