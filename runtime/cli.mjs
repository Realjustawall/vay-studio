#!/usr/bin/env node
import {once} from 'node:events';
import {writeFile, mkdir, unlink} from 'node:fs/promises';
import {spawn, spawnSync} from 'node:child_process';
import {basename, extname, dirname, resolve} from 'node:path';
import {parse, format, Diagnostic} from './src/language.mjs';
import {encode, decode} from './src/binary.mjs';
import {createDecoder, toTokens, fromTokens, toModelBundle, fromModelBundle} from './src/model.mjs';
import {loadProgram, readUtf8} from './src/input.mjs';
import {verify} from './src/verification.mjs';
import {collectFunctions, runFunction} from './src/vm.mjs';
import {initialState} from './src/runtime.mjs';
import {debugMath} from './src/math-debug.mjs';
import {applyPatch} from './src/patch.mjs';
import {synthesize} from './src/synthesis.mjs';
import {vocabulary} from './src/model.mjs';
import {testFunctions} from './src/program-tests.mjs';
import {designCatalog} from './src/themes.mjs';
import {canonicalExtension, projectPath} from './src/project-rules.mjs';
import {registry, appCapabilities} from './src/registry.mjs';
import packageInfo from './package.json' with {type: 'json'};

const [command, ...args] = process.argv.slice(2);
const output = process.stdout;
const json = value => output.write(JSON.stringify(value, null, 2) + '\n');
const grants = appCapabilities;
function usage() {
  throw new Diagnostic('XNY-E010',
    'Usage: vay debug-vm <app> <function> <integer> [--script <file>] | data backup|restore <app> <file> [--replace] | data backup-table|restore-table <app> <slot> <file> [--replace] | debug-math <app> <trace.json> | patch <intent.json> <patch.json> [--format intent|source|json] [--policy fast|strict|prove] | synthesize <intent.json> [--format source|json|html|binary] [--policy fast|strict|prove] | verify|explain-proof|check <file> [--policy fast|strict|prove] | benchmark --suite <name> | dataflow <job.vay> [--workspace dir] | matrix <left.csv> <right.csv> | init [app.vay] [--web] | doctor | db list|put|get|remove|page|select|check|backup | bytecode <file> <output.vayb> | ui [list|blank|compose|layout|template|gallery] | themes [query] | icons [query] | registry | vocabulary | next [token ...] | run <file> [--target native|web] | check|dev|compile|encode|decode|tokens|inspect <file> | diagnose <file> [--target web|linux|android] [--debug sources|ui|all] | test <file> [--cases <json>] | build <file> --target web|native|windows|android|linux [--debug sources|ui|all|native]', 0);
}
async function write(path, data, flags) {
  await mkdir(dirname(resolve(path)), {recursive: true});
  await writeFile(path, data, flags);
}
function options(values, supported) {
  const result = {};
  for (let i = 0; i < values.length; i += 2) {
    const name = values[i];
    if (!supported.includes(name) || !values[i + 1] || Object.hasOwn(result, name)) usage();
    result[name] = values[i + 1];
  }
  return result;
}
function checked(ir, opts) {
  const report = verify(ir, {policy: opts['--policy'] ?? 'fast'});
  if (!report.accepted) throw new Diagnostic('XNY-E014', 'Verification rejected the program', null, {report});
  return report;
}
async function readJson(path, label) {
  const source = await readUtf8(path);
  try { return JSON.parse(source); }
  catch { throw new Diagnostic('XNY-E013', label + ' must be valid JSON', null); }
}
async function main() {
  if (command === '--version' && args.length === 0) return output.write('VAY ' + packageInfo.version + '\n');
  if (command === 'doctor') {
    const versions = Object.fromEntries(['git', 'rustc', 'cargo', 'java', 'adb', 'cl', 'clang'].map(tool => {
      const result = spawnSync(tool, tool === 'java' ? ['-version'] : tool === 'cl' ? [] : ['--version'], {encoding: 'utf8'});
      return [tool, result.error ? null : (result.stdout || result.stderr).trim().split(/\r?\n/)[0]];
    }));
    const {androidTools} = await import('./src/android-packaging.mjs');
    const android = await androidTools();
    const available = command => !spawnSync(command,['--version'],{stdio:'ignore'}).error;
    const linux = process.platform==='linux' ? {
      compiler: available(process.env.CC || 'cc'),
      browser: [process.env.XNY_CHROMIUM,'chromium','chromium-browser','google-chrome','google-chrome-stable']
        .filter(Boolean).find(available) ?? null
    } : null;
    return json({node: process.version, platform: process.platform, arch: process.arch, ...versions,
      ANDROID_HOME: !!process.env.ANDROID_HOME, web: true, android, linux});
  }
  if (command === 'db' && args.length === 1 && args[0] === 'list') {
    return json((await import('./src/database.mjs')).drivers);
  }
  if (command === 'db') {
    const {dbCommand} = await import('./src/vay-db-cli.mjs');
    return json(await dbCommand(args));
  }
  if (command === 'bytecode') {
    if (args.length !== 2 || !args[1].endsWith('.vayb')) usage();
    const {createCompiler} = await import('./src/compiler.mjs');
    const {binary} = await createCompiler().compileFile(args[0]);
    await write(args[1],binary,{flag:'wx'});
    return json({path:args[1],bytes:binary.length});
  }
  if (command === 'ui') {
    const {uiCommand} = await import('./src/ui-catalog.mjs');
    return json(await uiCommand(args));
  }
  if (command === 'themes') {
    const query = args.join(' ').toLowerCase().trim();
    const entries = designCatalog();
    return json({total: entries.length, items: entries.filter(item => item.key.includes(query))});
  }
  if (command === 'icons') {
    const {loadIconIndex} = await import('./src/icons.mjs');
    const query = args.join(' ').toLowerCase().trim();
    const entries = await loadIconIndex();
    const terms = query.split(/\s+/).filter(Boolean);
    const matches = entries.filter(icon => {
      const fields = [icon.name, icon.pack, icon.style, icon.category, ...icon.tags];
      return terms.every(term => fields.some(value => String(value).toLowerCase().includes(term)));
    });
    return json({total: entries.length, matched: matches.length, items: matches.slice(0, 60)});
  }
  if (command === 'registry') return json(registry);
  if (command === 'vocabulary') return json({...vocabulary, opcodes: registry.map(({id, mnemonic}) => ({id, mnemonic}))});
  if (command === 'dataflow') {
    if (!args[0]) usage();
    const settings = options(args.slice(1), ['--workspace']);
    const {runDataflow} = await import('./src/dataflow-host.mjs');
    return json(await runDataflow(args[0], settings['--workspace']));
  }
  if (command === 'matrix') {
    if (args.length !== 2) usage();
    const {maxMatrixBytes, readMatrix, multiplyCpu} = await import('./src/matrix.mjs');
    const [left, right] = (await Promise.all(args.map(path => readUtf8(path, maxMatrixBytes)))).map(readMatrix);
    if (left.size !== right.size) throw new Diagnostic('XNY-E013', 'Both matrices must have the same dimension.', null);
    const {size} = left;
    const product = multiplyCpu(left.values, right.values, size);
    for (let row = 0; row < size; row++) {
      const rowText = product.subarray(row * size, (row + 1) * size).join(',') + '\n';
      if (!output.write(rowText)) await once(output, 'drain');
    }
    return;
  }
  if (command === 'benchmark') {
    const suite = options(args, ['--suite'])['--suite'];
    if (!suite) usage();
    const {benchmark} = await import('./tools/benchmark.mjs');
    return json(await benchmark(suite));
  }
  if (command === 'next') {
    const decoder = createDecoder(grants);
    for (const arg of args) decoder.push(Number(arg));
    return json({next: decoder.next(), canEnd: decoder.canEnd, complete: decoder.complete});
  }
  if (command === 'init') {
    const webProject = args.includes('--web');
    const positional = args.filter(arg => arg !== '--web');
    if (positional.length > 1 || args.length - positional.length > 1) usage();
    const file = positional[0] ?? 'app.vay';
    const extension = extname(file);
    if (webProject || extension === '.xty') {
      if (canonicalExtension(extension) !== '.vay') throw new Diagnostic('XNY-E010', 'Expected a .vay project filename.', null);
      const stem = basename(file, extension);
      const style = './' + stem + (extension === '.xty' ? '.xtyc' : extension === '.xny' ? '.xnyc' : '.vayc');
      const script = './' + stem + (extension === '.xty' ? '.xtys' : extension === '.xny' ? '.xnys' : '.vays');
      if (!projectPath(style, '.vayc')) throw new Diagnostic('XNY-E010', 'Invalid VAY project filename.', null);
      const header = extension === '.xty' ? '!xty' : extension === '.xny' ? '!xny' : '!vay';
      const directory = dirname(resolve(file));
      const files = [
        [file, '@A.\nCn{}\nYs{' + JSON.stringify(style) + '}\nYj{' + JSON.stringify(script) +
          '}\nEl{"h1","title","Hello VAY"}\nBu{"action","Try it"}\nOt{"result","Result"}\n'],
        [resolve(directory, style), header + '\n.xny-canvas | p:2rem\n$title | mb:1rem\n'],
        [resolve(directory, script), header + '\nuse ready outlet from ui\naw ready()\n' +
          'on click @action -> outlet("result").textContent="Ready"\n']
      ];
      const created = [];
      try {
        for (const [path, contents] of files) {
          await write(path, contents, {flag: 'wx'});
          created.push(path);
        }
      } catch (error) {
        await Promise.allSettled(created.map(path => unlink(path)));
        throw error;
      }
      return output.write(created.join('\n') + '\n');
    }
    await write(file, '@A.Nm{0,1,1,0}\n', {flag: 'wx'});
    return output.write(file + '\n');
  }
  if (command === 'data') {
    if (args[0] === 'backup-table' || args[0] === 'restore-table') {
      const [action, app, slot, path, approval] = args;
      if (!app || !path || !/^(?:[0-9]|[12][0-9]|3[01])$/.test(slot) ||
          (action === 'backup-table' ? args.length !== 4 : args.length !== 5 || approval !== '--replace')) usage();
      const {tableData} = await import('./src/app-data.mjs');
      return json(await tableData(action, await loadProgram(app), Number(slot), path));
    }
    const [action, app, path, approval] = args;
    if (!app || !path || (action === 'backup' ? args.length !== 3 :
        action !== 'restore' || args.length !== 4 || approval !== '--replace')) usage();
    const {appData} = await import('./src/app-data.mjs');
    return json(await appData(action, await loadProgram(app), path));
  }
  const [file] = args;
  if (!file || file.startsWith('-')) usage();
  if (command === 'patch') {
    const patchFile = args[1];
    if (!patchFile || patchFile.startsWith('-')) usage();
    const opts = options(args.slice(2), ['--format', '--policy']);
    const result = applyPatch(await readJson(file, 'Intent'), await readJson(patchFile, 'Patch'),
      {policy: opts['--policy'] ?? 'strict'});
    switch (opts['--format'] ?? 'intent') {
      case 'intent': return json(result.intent);
      case 'source': return output.write(format(result.ir) + '\n');
      case 'json': return json(result);
      default: usage();
    }
  }
  if (command === 'synthesize') {
    const opts = options(args.slice(1), ['--format', '--policy']);
    const intent = await readJson(file, 'Intent');
    const result = synthesize(intent);
    const verification = checked(result.ir, opts);
    switch (opts['--format'] ?? 'source') {
      case 'source': return output.write(format(result.ir) + '\n');
      case 'json': return json({...result, verification});
      case 'binary': return output.write(encode(result.ir));
      case 'html': {
        const {web} = await import('./src/build.mjs');
        return output.write(await web(result.ir, {sourceDirectory: dirname(resolve(file))}));
      }
      default: usage();
    }
  }
  let components=[];
  const ir = await loadProgram(file,{report: command==='diagnose' ? files=>{components=files;} : undefined});
  switch (command) {
    case 'debug-vm': {
      const [, fn, value] = args;
      if (!/^[0-9]+$/.test(fn) || !/^-?[0-9]+$/.test(value)) usage();
      const script = options(args.slice(3), ['--script'])['--script'];
      if (script) {
        const {debugProgram} = await import('./src/vm-debug.mjs');
        const result = debugProgram(ir, Number(fn), Number(value), await readJson(script, 'Debugger script'));
        if (result.snapshots.at(-1).state === 'error') process.exitCode = 1;
        return json(result);
      }
      const state = initialState(ir, {getItem: () => null});
      const result = runFunction(collectFunctions(ir), Number(fn), Number(value), state.registers, {debug: true});
      if (result.error) process.exitCode = 1;
      return json(result);
    }
    case 'debug-math':
      if (args.length !== 2) usage();
      return json(debugMath(ir, await readJson(args[1], 'Math trace')));
    case 'check': {
      const report = checked(ir, options(args.slice(1), ['--policy']));
      if (ir.capabilities.includes('web-modules')) {
        const {buildProject, projectConfiguration} = await import('./src/project-build.mjs');
        await buildProject(projectConfiguration(ir), dirname(resolve(file)));
      }
      return json({valid: true, capabilities: ir.capabilities, verification: report});
    }
    case 'verify':
    case 'explain-proof': {
      const opts = options(args.slice(1), ['--policy']);
      const report = verify(ir, {policy: opts['--policy'] ?? 'strict'});
      if (!report.accepted) process.exitCode = 1;
      return json(report);
    }
    case 'inspect': return json(ir);
    case 'diagnose': {
      const opts=options(args.slice(1),['--target','--debug','--policy']);
      const target=opts['--target']??'web';
      const debug=opts['--debug'];
      if (!['web','linux','android'].includes(target) ||
        (debug && (target!=='web' || !['sources','ui','all'].includes(debug)))) usage();
      checked(ir,opts);
      const {web}=await import('./src/build.mjs');
      let result;
      await web(ir,{host:target,sourceDirectory:dirname(resolve(file)),debug:debug==='all'||debug==='sources',trace:debug==='all'||debug==='ui',report:stats=>{result=stats;}});
      return json({entry:basename(file),...result,dependencies:[...new Set([...components,...result.dependencies])].sort(),debug:debug==='sources'||debug==='all',uiTrace:debug==='ui'||debug==='all'});
    }
    case 'tokens': {
      const mode = options(args.slice(1), ['--format'])['--format'] ?? 'inline';
      if (mode === 'inline') return json(toTokens(ir));
      if (mode === 'bundle') return json(toModelBundle(ir));
      return usage();
    }
    case 'decode':
      if (canonicalExtension(extname(file)) !== '.vayb') usage();
      return output.write(format(ir) + '\n');
    case 'encode': {
      if (canonicalExtension(extname(file)) === '.vayb') usage();
      const path = args[1] ?? file.replace(/\.(?:vay|vey|xny|xty)$/, '') + '.vayb';
      if (resolve(path) === resolve(file)) usage();
      await write(path, encode(ir));
      return output.write(path + '\n');
    }
    case 'test': {
      const expected = JSON.stringify(ir);
      const restored = [decode(encode(ir)), parse(format(ir)), fromTokens(toTokens(ir), grants), fromModelBundle(toModelBundle(ir), grants)];
      if (restored.some(value => JSON.stringify(value) !== expected)) throw new Error('IR round trip failed');
      const cases = options(args.slice(1), ['--cases'])['--cases'];
      if (!cases) return json({valid: true, roundTrips: restored.length});
      const results = testFunctions(ir, await readJson(cases, 'Function tests'));
      const passed = results.every(result => result.passed);
      if (!passed) process.exitCode = 1;
      return json({valid: true, roundTrips: restored.length, passed, cases: results});
    }
    case 'compile':
    case 'run':
    case 'dev':
    case 'build': {
      const opts = options(args.slice(1), command === 'build' ? ['--target', '--policy', '--version-code', '--version-name', '--debug'] :
        command === 'run' ? ['--target', '--policy'] : ['--policy']);
      const {unsupportedNative} = await import('./src/desktop.mjs');
      const autoNative = command === 'run' && ['win32','linux'].includes(process.platform) && !unsupportedNative(ir).length;
      const target = opts['--target'] ?? (autoNative ? 'native' : 'web');
      if (command === 'run' && !['web','native'].includes(target)) usage();
      const {policy} = checked(ir, opts);
      const name = basename(file, extname(file));
      const sourceDirectory = dirname(resolve(file));
      if (target !== 'android' && (opts['--version-code'] || opts['--version-name'])) usage();
      const nativeDebug = target !== 'web' && opts['--debug'] === 'native';
      if (opts['--debug'] && !nativeDebug && (target !== 'web' || !['sources','ui','all'].includes(opts['--debug']))) usage();
      if (nativeDebug && unsupportedNative(ir).length) throw new Diagnostic('XNY-E011','Native debugging requires a supported native program.',0);
      if (target==='linux') {
        const {packageLinux}=await import('./src/linux-packaging.mjs');
        return output.write(await packageLinux(ir,name,{sourceDirectory,debug:nativeDebug})+'\n');
      }
      const androidDeck = target === 'android' && ir.instructions.some(op => op.mnemonic === 'Ak');
      if (['windows', 'android'].includes(target) && ir.capabilities.includes('web-modules') &&
          (!androidDeck || ir.instructions.some(op => ['Yj','Yo'].includes(op.mnemonic)))) {
        throw new Diagnostic('XNY-E011', 'Authored scripts and network grants require the web target.', 0);
      }
      if (['windows', 'android'].includes(target) && ir.instructions.some(op => op.mnemonic === 'Kb')) {
        throw new Diagnostic('XNY-E011', 'Kanban boards currently require the web target.', 0);
      }
      if (['windows', 'android'].includes(target) && ir.instructions.some(op => op.mnemonic === 'Mu')) {
        throw new Diagnostic('XNY-E011', 'Audio libraries currently require the web target.', 0);
      }
      if (['windows', 'android'].includes(target) && ir.instructions.some(op => op.mnemonic === 'An')) {
        throw new Diagnostic('XNY-E011', 'Analytics workbenches currently require the web target.', 0);
      }
      if (target === 'native' || target === 'windows') {
        if (target === 'native') {
          const missing = unsupportedNative(ir);
          if (missing.length) throw new Diagnostic('XNY-E011', 'Unsupported native instructions: ' + missing.join(', '), 0);
        }
        const pack = target === 'native' && process.platform === 'linux'
          ? (await import('./src/linux-packaging.mjs')).packageLinux
          : (await import('./src/packaging.mjs')).packageWindows;
        const executable = await pack(ir, name, {sourceDirectory,debug:nativeDebug});
        output.write(executable + '\n');
        if (command === 'run') {
          const child = spawn(executable, [], {stdio:'ignore', detached:true});
          await new Promise((resolve, reject) => {
            child.once('spawn', resolve);
            child.once('error', reject);
          });
          child.unref();
        }
        return;
      }
      if (target === 'android') {
        const {packageAndroid} = await import('./src/android-packaging.mjs');
        return output.write(await packageAndroid(ir, name, {
          sourceDirectory, debug:nativeDebug, versionCode: Number(opts['--version-code'] ?? 1), versionName: opts['--version-name'] ?? packageInfo.version
        }) + '\n');
      }
      if (target !== 'web') throw new Diagnostic('XNY-E011', 'Target unavailable: ' + target, 0);
      const {web} = await import('./src/build.mjs');
      const path = resolve('dist', basename(file, extname(file)) + '.html');
      await write(path, await web(ir, {sourceDirectory,debug:['sources','all'].includes(opts['--debug']),trace:['ui','all'].includes(opts['--debug'])}));
      output.write(path + '\n');
      if (command === 'run' || command === 'dev') {
        const {preview} = await import('./src/preview.mjs');
        const url = await preview(file, path, command === 'dev', policy);
        output.write(url + '\n');
        const platform = process.platform;
        const open = platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
          : platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
        const child = spawn(...open, {stdio: 'ignore', detached: true});
        child.on('error', () => {});
        child.unref();
      }
      return;
    }
    default: usage();
  }
}
main().catch(error => {
  process.stderr.write(JSON.stringify({code: error.code?.startsWith('XNY-') ? error.code : 'XNY-E012',
    message: error.message, offset: error.offset ?? null, span: error.span,
    line: error.line, column: error.column, declaration: error.declaration,
    expected: error.expected, path: error.path, report: error.report}) + '\n');
  process.exitCode = 1;
});







