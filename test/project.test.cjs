'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { resolveInput, buildWeb, hostPreview } = require('../src/project.cjs');

async function workspace(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vay-project-'));
  t.after(() => fs.rm(root, { force: true, recursive: true }));
  return root;
}
const chooseFirst = async files => files[0];
const noSearch = async () => [];

test('all VAY project suffixes map to an executable entry or a binary', async t => {
  const root = await workspace(t);
  const entry = path.join(root, 'demo.vay');
  await fs.writeFile(entry, '@A.T{"Hello"}');
  for (const suffix of ['vay', 'vayc', 'vays', 'vaya', 'vaylib', 'vayjslib']) {
    assert.deepEqual(await resolveInput(path.join(root, 'demo.' + suffix), root, noSearch, chooseFirst), { kind: 'vay', entry });
  }
  const binary = path.join(root, 'demo.vayb');
  assert.deepEqual(await resolveInput(binary, root, noSearch, chooseFirst), { kind: 'vay', entry: binary });
});

test('standalone JS and CSS get runnable HTML builds without copying credentials', async t => {
  const root = await workspace(t);
  await fs.writeFile(path.join(root, '.env'), 'PLACEHOLDER=private');
  for (const name of ['app.js', 'app.css']) {
    const entry = path.join(root, name);
    await fs.writeFile(entry, '');
    const source = await resolveInput(entry, root, noSearch, chooseFirst);
    assert(source.standalone);
    const output = await buildWeb(source, root);
    const text = await fs.readFile(output, 'utf8');
    assert.match(text, name.endsWith('.js') ? /src="app.js"/ : /href="app.css"/);
    await assert.rejects(fs.access(path.join(path.dirname(output), '.env')));
  }
  await fs.writeFile(path.join(root, 'index.html'), '<h1>Project</h1>');
  const source = await resolveInput(path.join(root, 'app.css'), root, noSearch, chooseFirst);
  assert.equal(source.entry, path.join(root, 'index.html'));
  assert.equal(await fs.readFile(await buildWeb(source, root), 'utf8'), '<h1>Project</h1>');
});

test('preview serves live project content and scoped web assets', async t => {
  const root = await workspace(t);
  await fs.writeFile(path.join(root, 'index.html'), '<h1>Before</h1>');
  await fs.writeFile(path.join(root, '.env'), 'PLACEHOLDER=private');
  const server = await hostPreview(root);
  t.after(() => server.close());
  const request = () => fetch(server.base + 'index.html');
  assert.equal(await (await request()).text(), '<h1>Before</h1>');
  await fs.writeFile(path.join(root, 'index.html'), '<h1>After</h1>');
  assert.equal(await (await request()).text(), '<h1>After</h1>');
  assert.equal((await fetch(server.base + '.env')).status, 404);
  assert.equal((await fetch(new URL('/index.html', server.base))).status, 404);
});
