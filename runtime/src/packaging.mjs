import {constants} from 'node:fs';
import {access, copyFile, mkdir, mkdtemp, writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {fail} from './language.mjs';
import {nativeManifest} from './native-manifest.mjs';
import {compileWindows, unsupportedNative} from './desktop.mjs';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
export async function exists(path) {
  try { await access(path, constants.R_OK); return true; } catch { return false; }
}
export async function tool(path, args, extra = {}) {
  await new Promise((ok, reject) => {
    const child = spawn(path, args, {windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'], ...extra});
    child.stdout?.pipe(process.stderr, {end: false});
    child.once('error', reject);
    child.once('close', (code, signal) =>
      code === 0 ? ok() : reject(new Error(path + ' failed (' + (code ?? signal) + ').')));
  });
}
export async function outputFolder(name, target) {
  if (!name || name === '.' || name === '..') fail('011', 'Invalid application filename', null);
  const out = resolve('dist');
  await mkdir(out, {recursive: true});
  return mkdtemp(join(out, name + '-' + target + '-'));
}
export async function packageWindows(ir, name, {sourceDirectory, debug = false} = {}) {
  if (process.platform !== 'win32') fail('011', 'Windows builds require a Windows build host.', null);
  const system = process.env.SystemRoot;
  const compiler = system ? join(system, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe') : '';
  const native = unsupportedNative(ir).length === 0;
  const machine = native && (process.env.VAY_ZIG || process.env.VAY_LINUX_ZIG);
  if (!machine && (!compiler || !await exists(compiler))) fail('011', 'The .NET Framework C# compiler is unavailable.', null);
  const directory = await outputFolder(name, 'windows');
  if (!native) {
    if (!process.versions.node.startsWith('24.')) fail('011', 'Windows packaging requires Node 24.', null);
    const {web} = await import('./build.mjs');
    await Promise.all([
      writeFile(join(directory, 'index.html'), await web(ir, {host: 'windows', sourceDirectory})),
      writeFile(join(directory, 'manifest.json'), JSON.stringify(nativeManifest(ir))),
      copyFile(process.execPath, join(directory, 'host.exe')),
      build({entryPoints: [join(projectRoot, 'src', 'windows-host.mjs')], bundle: true,
        platform: 'node', target: 'node24', format: 'esm', outfile: join(directory, 'server.mjs')})
    ]);
    const installedLicense = join(dirname(process.execPath), 'LICENSE');
    const license = await exists(installedLicense) ? installedLicense :
      join(projectRoot, '.toolchain', 'licenses', 'node-' + process.version + '.txt');
    if (!await exists(license)) fail('011', 'Node redistribution requires its matching official LICENSE file.', null);
    await copyFile(license, join(directory, 'NODE-LICENSE.txt'));
    const mediaSetup = ir.capabilities.includes('media-local') ?
      'Install FFmpeg and ffprobe with the fd protocol on PATH, or set XNY_FFMPEG and XNY_FFPROBE to their executable paths.\n' : '';
    await writeFile(join(directory, 'RUN.txt'), 'Open VAY.exe. Keep all files together. Requires Microsoft Edge. Application data stays in LocalAppData\\XNY.\n' + mediaSetup);
  }
  const exe = join(directory, 'VAY.exe');
  const signTool = process.env.XNY_WINDOWS_SIGNTOOL;
  const thumbprint = process.env.XNY_WINDOWS_SIGNING_THUMBPRINT;
  if (Boolean(signTool) !== Boolean(thumbprint) || (thumbprint && !/^[a-f0-9]{40}$/i.test(thumbprint))) {
    fail('011', 'Windows signing requires SignTool and a certificate thumbprint.', null);
  }
  const compile = source => tool(compiler, ['/nologo', '/target:winexe', ...(debug ? ['/debug:full','/optimize-'] : ['/optimize+']), '/codepage:65001',
    '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', '/out:' + exe, source]);
  if (machine) {
    const {buildMachine} = await import('./machine.mjs');
    await buildMachine(ir, directory, 'windows', tool, debug);
  } else if (native) await compileWindows(ir, directory, compile, debug);
  else await compile(join(projectRoot, 'native', 'windows', 'Launcher.cs'));
  if (signTool) {
    const timestamp = process.env.XNY_WINDOWS_TIMESTAMP_URL || 'http://timestamp.digicert.com';
    await tool(signTool, ['sign', '/fd', 'SHA256', '/sha1', thumbprint, '/tr', timestamp, '/td', 'SHA256', exe]);
    await tool(signTool, ['verify', '/pa', exe]);
  }
  return exe;
}


