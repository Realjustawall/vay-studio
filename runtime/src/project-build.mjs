import {createHash} from 'node:crypto';
import {compileAnimation} from './animation-source.mjs';
import {realpath} from 'node:fs/promises';
import {dirname, extname, isAbsolute, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {lowerCompanion} from './compact-language.mjs';
import {fail} from './language.mjs';
import {canonicalExtension} from './project-rules.mjs';
import {readBounded, readUtf8} from './input.mjs';

const builtins = new Map([
  ['vay:virtual', 'project-virtual.mjs'],
  ['vay:motion', 'project-motion.mjs'],
  ['vay:deck', 'project-deck.mjs'],
  ['vay:ui', 'project-ui.mjs'],
  ['vay:board', 'project-board.mjs'],
  ['vay:table', 'table.mjs'],
  ['vay:stats', 'statistics.mjs'],
  ['vay:linear', 'linear.mjs'],
  ['vay:files', 'project-files.mjs']
]);
const kitStyles = new Map([
  ['vay:board', 'project-board.css'],
  ['vay:theme-ink', 'theme-ink.css'],
  ['vay:theme-canvas', 'theme-canvas.css'],
  ['vay:editorial', 'project-editorial.css']
]);
const cssAssets = new Set(['.png', '.jpeg', '.jpg', '.webp', '.avif', '.gif', '.svg', '.woff2', '.woff', '.ttf', '.otf', '.ico']);
const maxSource = 256 * 1024;
const maxBinary = 4 * 1024 * 1024;
const totalBudget = 12 * 1024 * 1024;
const builtinDirectory = dirname(fileURLToPath(import.meta.url));

export function projectConfiguration(ir) {
  const styles = [];
  const scripts = [];
  const origins = new Map();
  for (const {mnemonic, args} of ir.instructions) {
    if (mnemonic === 'Ys' || mnemonic === 'Ya') styles.push(args[0]);
    if (mnemonic === 'Yj') scripts.push(args[0]);
    if (mnemonic === 'Yo') {
      const current = origins.get(args[0]) ?? new Set();
      current.add(args[1]);
      origins.set(args[0], current);
    }
  }
  return {styles, scripts, origins};
}

function within(root, file) {
  const name = relative(root, file);
  return !!name && !isAbsolute(name) && name !== '..' && !name.startsWith('..' + sep);
}

export async function buildProject(configuration, sourceDirectory, {debug = false} = {}) {
  const {styles, scripts, origins} = configuration;
  if (!styles.length && !scripts.length) return {style: '', module: '', files: []};
  const root = await realpath(sourceDirectory);
  const loaded = new Set();
  let bytes = 0;
  function account(path, count) {
    if (loaded.has(path)) return;
    if (loaded.size === 128 || bytes + count > totalBudget) throw new Error('Companion files exceed the project bundle budget.');
    loaded.add(path);
    bytes += count;
  }

  function loader(mode) {
    return {
      name: 'xty-local-modules',
      setup(context) {
        context.onResolve({filter: /.*/}, async ({path, resolveDir, kind, namespace}) => {
          const builtin = path.replace(/^(?:xty|xny|vey):/, 'vay:');
          if (mode === 'css' && kind === 'import-rule' && kitStyles.has(builtin)) {
            return {path:kitStyles.get(builtin), namespace:'vay-built-in-style'};
          }
          if (namespace === 'vay-builtin' && /^\.\/[a-z][a-z-]+\.mjs$/.test(path)) {
            return {path:path.slice(2), namespace:'vay-builtin'};
          }
          if (mode === 'js' && builtins.has(builtin)) return {path:builtins.get(builtin), namespace:'vay-builtin'};
          if (mode === 'css' && (path.startsWith('#') || path.startsWith('data:'))) {
            if (kind !== 'url-token') return {errors: [{text: 'Only local or granted HTTPS stylesheets can be imported.'}]};
            return {path, external: true};
          }
          if (mode === 'css' && path.startsWith('https://')) {
            const url = URL.parse(path);
            const allowed = kind === 'import-rule' ? ['style'] : ['font', 'img', 'media'];
            if (url && !url.username && !url.password && allowed.some(type => origins.get(type)?.has(url.origin))) {
              return {path, external: true};
            }
            return {errors: [{text: 'CSS URL origin must be granted by Yo: ' + (url?.origin ?? path)}]};
          }
          if ((mode === 'js' && !path.startsWith('.')) || /^([/\\]|[a-z][a-z0-9+.-]*:)/i.test(path)) {
            return {errors: [{text: 'Expected a project-local ' + mode + ' import.'}]};
          }
          const split = mode === 'css' && kind === 'url-token' ? /^([^?#]+)([?#].*)?$/.exec(path) : null;
          const file = await realpath(resolve(resolveDir || root, split?.[1] ?? path));
          const ext = canonicalExtension(extname(file).toLowerCase());
          if (!within(root, file)) return {errors: [{text: 'Companion path leaves the project directory.'}]};
          const accepted=mode==='js' ? ['.vays','.vayjslib'] : ['.vayc','.vaya'];
          if (!accepted.includes(ext) && !(mode === 'css' && kind === 'url-token' && cssAssets.has(ext))) {
            return {errors: [{text: 'Unsupported companion or asset extension: ' + ext}]};
          }
          return {path:relative(root,file).split(sep).join('/'), namespace:'vay-source', suffix:split?.[2] ?? ''};
        });
        context.onLoad({filter: /.*/, namespace: 'vay-built-in-style'}, async ({path}) =>
          ({contents:await readUtf8(resolve(builtinDirectory,path)), loader:'css'}));
        context.onLoad({filter: /.*/, namespace: 'vay-builtin'}, async ({path}) =>
          ({contents:await readUtf8(resolve(builtinDirectory,path)), resolveDir:builtinDirectory}));
        context.onLoad({filter: /.*/, namespace: 'vay-source'}, async ({path:sourceName}) => {
          const path=resolve(root,sourceName);
          const ext = canonicalExtension(extname(path).toLowerCase());
          const loaderName = ['.vayc','.vaya'].includes(ext) ? 'css' :
            ['.vays','.vayjslib'].includes(ext) ? 'js' : 'dataurl';
          const contents = loaderName === 'dataurl' ? await readBounded(path, maxBinary) : await readUtf8(path, maxSource);
          account(path, Buffer.byteLength(contents));
          if (loaderName === 'dataurl') return {contents, loader: loaderName, resolveDir: dirname(path)};
          try {
            const prefix='xnya-'+createHash('sha256').update(relative(root,path).split(sep).join('/')).digest('hex').slice(0,12);
            const lowered=ext==='.vaya' ? compileAnimation(contents,prefix) :
              ext==='.vayjslib' ? contents : lowerCompanion(contents,loaderName);
            return {contents:lowered,loader:loaderName,resolveDir:dirname(path)};
          } catch (error) {
            return {errors:[{text:error.message, location:{file:relative(root, path), line:error.line,
              column:0, lineText:contents.split(/\r?\n/)[error.line - 1] ?? ''}}]};
          }
        });
      }
    };
  }

  async function bundle(entries, mode) {
    if (!entries.length) return '';
    const css = mode === 'css';
    const statements = entries.map(path => (css ? '@import ' : 'import ') + JSON.stringify(path) + ';');
    try {
      const result = await build({
        stdin: {contents: statements.join('\n'), loader: mode, resolveDir: root},
        bundle: true, minify: !debug, write: false, logLevel: 'silent', legalComments: 'inline',
        sourcemap: debug && !css ? 'inline' : false,
        platform: 'browser', format: 'esm', target: 'esnext',
        logOverride: {'css-syntax-error': 'error'},
        plugins: [loader(mode)]
      });
      const bundleText = result.outputFiles[0].text;
      if ((css ? /<\/style/i : /<\/script/i).test(bundleText)) fail('021', 'Companion output contains an HTML closing delimiter.', null);
      return bundleText;
    } catch (error) {
      if (error.code === 'XNY-E021') throw error;
      const issue = error.errors?.[0];
      const origin = issue?.location;
      fail('021', issue?.text ?? error.message, null, {path: origin?.file, line: origin?.line,
        column: origin ? origin.column + 1 : undefined});
    }
  }

  const [style, module] = await Promise.all([bundle(styles, 'css'), bundle(scripts, 'js')]);
  return {style,module,files:[...loaded].map(path=>relative(root,path).split(sep).join('/')).sort()};
}
