import {createServer} from 'node:http';
import {dirname, resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
import {loadProgram} from './input.mjs';
import {verify} from './verification.mjs';
import {web} from './build.mjs';

export async function preview(file, output, live, policy) {
  const server = createServer(async (request, response) => {
    if (request.method !== 'GET' || request.url !== '/') {
      response.writeHead(404).end();
      return;
    }
    try {
      let page;
      if (live) {
        const ir = await loadProgram(file);
        if (!verify(ir, {policy}).accepted) throw new Error('Verification rejected the edited program');
        page = await web(ir, {sourceDirectory: dirname(resolve(file))});
      } else page = await readFile(output);
      response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}).end(page);
    } catch (error) {
      response.writeHead(400, {'Content-Type': 'text/plain; charset=utf-8'}).end(error.message);
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(Number(process.env.VAY_PORT ?? process.env.VEY_PORT ?? process.env.XNY_PORT ?? 4173), '127.0.0.1', resolve);
  });
  return 'http://127.0.0.1:' + server.address().port + '/';
}

