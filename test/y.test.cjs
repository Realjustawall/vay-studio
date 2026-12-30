'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { endpoint, prepareEdits, parseReply, requestProvider, run, pathParts } = require('../src/y.cjs');
const { referenceContext } = require('../src/skill.cjs');

test('model replies separate human messages from validated edit arrays', () => {
  const raw = JSON.stringify({ message: 'Ready', edits: [{ path: 'app.vay', create: '@A.Nm{0,1,1,0}' }] });
  assert.equal(parseReply(raw).edits[0].path, 'app.vay');
  assert.deepEqual(parseReply('Plain text'), { message: 'Plain text', edits: [] });
  assert.throws(() => parseReply('{"message":"Invalid","edits":null}'), /invalid edit proposal/);
});

test('edits prepare one exact change per path against the actual workspace text', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vay-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.writeFile(path.join(root, 'app.vay'), 'one two one', 'utf8');
  const read = file => fs.readFile(file, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  const [change, creation] = await prepareEdits(root, [
    { path: 'app.vay', find: 'two', replace: 'three' },
    { path: 'test.vay', create: '@A.T{"Test"}' }
  ], read);
  assert.equal(change.after, 'one three one');
  assert.equal(creation.before, null);
  assert.equal(await read(change.file), 'one two one');
  await assert.rejects(prepareEdits(root, [{ path: 'app.vay', find: 'one', replace: 'new' }], read), /one exact match/);
  await assert.rejects(prepareEdits(root, [{ path: 'app.vay', create: 'overlap' }], read), /already exists/);
});

test('workspace targets reject sensitive paths and unsupported Windows names', () => {
  for (const value of ['../file', 'app/.git/config', '.env.local', 'C:/unsafe', 'dir\\file',
    'NUL.txt', 'test.pem', '.vscode/tasks.json', 'sub/.npmrc', 'file.', 'file\x00.txt']) {
    assert.throws(() => pathParts(value), value);
  }
  assert.deepEqual(pathParts('app/routes/index.ts'), ['app', 'routes', 'index.ts']);
});

test('custom endpoints require HTTPS outside loopback and reject redirects in requests', async () => {
  assert.equal(endpoint('http://127.0.0.1:8080/v1/'), 'http://127.0.0.1:8080/v1');
  assert.throws(() => endpoint('http://example.test/v1'));
  assert.throws(() => endpoint('https://user:pass@example.test/v1'));
  const messages = [{ role: 'system', content: 'System' }, { role: 'user', content: 'Hello' }];
  const response = await requestProvider({ id: 'compatible', base: 'http://localhost:9000/v1', model: 'test' },
    '', messages, undefined, async (url, init) => {
      assert.equal(url, 'http://localhost:9000/v1/chat/completions');
      assert.equal(init.redirect, 'error');
      assert.deepEqual(JSON.parse(init.body).messages, messages);
      return Response.json({ choices: [{ message: { content: 'Working' } }] });
    });
  assert.equal(response, 'Working');
});

test('OpenAI, Anthropic and Z.ai route to their provider-specific endpoints', async () => {
  const routes = {
    openai: 'https://api.openai.com/v1/responses',
    anthropic: 'https://api.anthropic.com/v1/messages',
    zcode: 'https://api.z.ai/api/coding/paas/v4/chat/completions',
    deepseek: 'https://api.deepseek.com/chat/completions'
  };
  for (const [id, route] of Object.entries(routes)) {
    const text = await requestProvider({ id, model: 'available-model' }, 'test-key',
      [{ role: 'system', content: 'System' }, { role: 'user', content: 'Prompt' }], undefined, async (url, init) => {
        assert.equal(url, route);
        assert.equal(JSON.parse(init.body).model, 'available-model');
        if (id === 'anthropic') {
          assert.equal(init.headers['x-api-key'], 'test-key');
          return Response.json({ content: [{ type: 'text', text: 'Ready' }] });
        }
        assert.equal(init.headers.authorization, 'Bearer test-key');
        if (id === 'openai') return Response.json({ output: [{ content: [{ type: 'output_text', text: 'Ready' }] }] });
        return Response.json({ choices: [{ message: { content: 'Ready' } }] });
      });
    assert.equal(text, 'Ready');
  }
});

test('skill context strips the routing page and prioritizes matching excerpts', () => {
  const text = referenceContext('---\nname: vay\n---\nQuick VAY\n## Reference routing\nOmitted',
    'General section.\n\nTable column and row limits.\n\nAn unrelated long statement.', 'table column', 34);
  assert.match(text, /Table column and row limits\./);
  assert.doesNotMatch(text, /Omitted|An unrelated/);
});

test('local runner keeps the user message on standard input', async () => {
  const message = 'an input with ; and quotes "';
  const result = await run(process.execPath, ['-e', 'process.stdin.pipe(process.stdout)'], { input: message });
  assert.equal(result.code, 0);
  assert.equal(result.stdout, message);
});
