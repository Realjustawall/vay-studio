'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const test = require('node:test');
const sdkRoot = path.resolve(__dirname, '../mcp-runtime/node_modules/@modelcontextprotocol/sdk/dist/cjs');
const sdk = name => require(path.join(sdkRoot, name));

test('Streamable HTTP MCP discovers and calls a tool on a loopback server', async t => {
  const { Client } = sdk('client/index.js');
  const { StreamableHTTPClientTransport } = sdk('client/streamableHttp.js');
  const { McpServer } = sdk('server/mcp.js');
  const { StreamableHTTPServerTransport } = sdk('server/streamableHttp.js');
  const server = http.createServer(async (req, res) => {
    const protocol = new McpServer({ name: 'vay-test', version: '1.0.0' });
    protocol.registerTool('language-version', { description: 'Read the VAY language version' },
      async () => ({ content: [{ type: 'text', text: '0.22.0' }] }));
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => protocol.close().catch(() => {}));
    try {
      await protocol.connect(transport);
      await transport.handleRequest(req, res);
    } catch (error) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: error.message }));
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  const client = new Client({ name: 'VAY Studio test', version: '0.1.0' });
  t.after(() => client.close());
  const url = new URL('http://127.0.0.1:' + server.address().port + '/mcp');
  await client.connect(new StreamableHTTPClientTransport(url), { timeout: 5000 });
  const advertised = await client.listTools(undefined, { timeout: 5000 });
  assert.equal(advertised.tools[0].name, 'language-version');
  const response = await client.callTool({ name: 'language-version', arguments: {} }, undefined, { timeout: 5000 });
  assert.deepEqual(response.content, [{ type: 'text', text: '0.22.0' }]);
});
