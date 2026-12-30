import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {build,transform} from 'esbuild';
import {iconAssets} from './icons.mjs';
import {namespaceFor} from './native-manifest.mjs';
import {fail, validate} from './language.mjs';
import {fontForProgram} from './typography.mjs';
import {collectProgramAssets} from './program-assets.mjs';
import {authoredCss} from './authored-css.mjs';
import {buildProject, projectConfiguration} from './project-build.mjs';
import {fontAssets} from './font-assets.mjs';

const shells = new Map();
const lightweightOps = new Set(['A', 'Ln', 'Th', 'Ty', 'Tf', 'Cn', 'Cs', 'Kf', 'Ys', 'Yj', 'Yo',
  'Bx', 'Ge', 'El', 'Bu', 'Fd', 'Ot', 'Li', 'Pi', 'Iu', 'Ib', 'Ig', 'Id', 'Io', 'Ad', 'Ak', 'Ic', 'Ix', 'Bi', 'Ya', 'Zr']);
async function compileShell(lite, visuals, interaction, deck, autoDeck, scene, trace) {
  const [result, baseStyle, visualStyle, interactionStyle, sceneStyle] = await Promise.all([
    build({
      entryPoints: [fileURLToPath(new URL(lite ? './project-lite.mjs' : './shell.mjs', import.meta.url))],
      platform: 'browser', bundle: true, target: ['es2022'], minify: true,
      define: {'process.env.NODE_ENV': '"production"', XNY_VISUALS: String(visuals), XNY_INTERACTION: String(interaction), XNY_DECK: String(deck), XNY_AUTO_DECK: String(autoDeck), XNY_SCENE: String(scene), XNY_UI_TRACE: String(trace)}, write: false, legalComments: 'inline'
    }),
    readFile(new URL(scene && lite && !deck ? './canvas-core.css' : './style.css', import.meta.url), 'utf8'),
    visuals ? readFile(new URL('./canvas-visuals.css', import.meta.url), 'utf8') : '',
    interaction ? readFile(new URL('./ui-interaction.css', import.meta.url), 'utf8') : '',
    scene ? readFile(new URL('./scene.css', import.meta.url), 'utf8') : ''
  ]);
  const sourceCss = baseStyle + '\n' + visualStyle + interactionStyle + sceneStyle;
  const css = scene ? (await transform(sourceCss,{loader:'css',minify:true,target:'chrome100'})).code : sourceCss;
  const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const hash = createHash('sha256').update(script).digest('base64');
  const revision = createHash('sha256').update(hash).update(css).digest('hex');
  return {script, css, hash, revision};
}
export function loadShell(lite = false, visuals = false, interaction = false, deck = false, autoDeck = false, scene = false, trace = false) {
  const key = [lite, visuals, interaction, deck, autoDeck, scene, trace].join(':');
  if (!shells.has(key)) shells.set(key, compileShell(lite, visuals, interaction, deck, autoDeck, scene, trace).catch(error => {
    shells.delete(key);
    throw error;
  }));
  return shells.get(key);
}
export async function web(ir, {host = 'web', sourceDirectory = process.cwd(), report, debug = false, trace = false} = {}) {
  if (trace && host!=='web') fail('011','UI traces are available in web debug builds.',0);
  const checked = validate(ir.instructions);
  const scene = checked.capabilities.includes('scene-3d');
  const linux = host === 'linux';
  if (linux && (!checked.instructions.some(op=>op.mnemonic==='Cn') ||
      checked.instructions.some(op=>!lightweightOps.has(op.mnemonic) || ['Yj','Yo'].includes(op.mnemonic)))) {
    fail('011','Linux packages require a declarative canvas with local assets and no authored scripts or network grants.',0);
  }
  if (scene && !['web','linux'].includes(host)) fail('011','3D scenes currently target web and Linux.',0);
  if (!['web','linux'].includes(host) && checked.instructions.some(op=>op.mnemonic==='Ya')) {
    fail('011','VAY animation files currently target web and Linux.',0);
  }
  if (!['web', 'gallery'].includes(host) && checked.instructions.some(op => op.mnemonic === 'Mu')) {
    fail('011', 'Audio libraries currently require the web target.', 0);
  }
  if (!['web', 'gallery'].includes(host) && checked.instructions.some(op => op.mnemonic === 'Kb')) {
    fail('011', 'Kanban boards currently require the web target.', 0);
  }
  const autoDeck = checked.instructions.some(op => op.mnemonic === 'Ak');
  const androidDeck = host === 'android' && autoDeck;
  if (checked.capabilities.includes('web-modules') && host !== 'web' && !linux &&
      (!androidDeck || checked.instructions.some(op => ['Yj','Yo'].includes(op.mnemonic)))) {
    fail('011', 'Authored scripts and network grants require the web target.', 0);
  }
  if (!['web', 'gallery'].includes(host) && checked.instructions.some(op => ['An', 'Ct', 'Pv'].includes(op.mnemonic))) {
    fail('011', 'Analytics, charts and file previews currently require the web target.', 0);
  }
  const interaction = checked.capabilities.includes('ui-interaction');
  const deck = checked.capabilities.includes('audio-deck');
  if (deck && host !== 'web' && !androidDeck && !linux) fail('011', 'Android audio deck requires Ak. Authored audio drivers require the web target.', 0);
  if (interaction && !['web', 'gallery'].includes(host) && !androidDeck && !linux) fail('011', 'Interactive UI states and panels currently require the web target.', 0);
  const configuration = projectConfiguration(checked);
  const namespace = namespaceFor(checked);
  const media = checked.capabilities.includes('media-local');
  const artwork = checked.instructions.some(op => op.mnemonic === 'Ms' && op.args[2] === 1) ?
    'data:image/webp;base64,' + (await readFile(new URL('../assets/signal-room.webp', import.meta.url))).toString('base64') : '';
  const locale = checked.instructions.find(op => op.mnemonic === 'Ln')?.args;
  const profile = fontForProgram(checked, locale?.[0]);
  const [{icons, licenses: iconLicenses}, font, assets, project] = await Promise.all([
    iconAssets(checked), fontAssets(profile), collectProgramAssets(checked, {sourceDirectory, host}),
    buildProject(configuration,sourceDirectory,{debug})
  ]);
  const heading = checked.instructions.find(op => ['Hi', 'Mu'].includes(op.mnemonic)) ??
    checked.instructions.find(op => ['Hd', 'T', 'An'].includes(op.mnemonic) ||
      (op.mnemonic === 'El' && op.args[0] === 'h1'));
  const title = heading?.args[heading.mnemonic === 'Hi' ? 1 : heading.mnemonic === 'El' ? 2 : 0] ?? 'VAY';
  const lang = locale?.[0] ?? 'en';
  const music = checked.instructions.some(op => op.mnemonic === 'Mu');
  const icon = music ? '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,' +
    '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E' +
    '%3Crect width=%2232%22 height=%2232%22 rx=%228%22 fill=%22%23d2cafd%22/%3E' +
    '%3Cpath d=%22M5 18c3 0 4-7 7-7s3 11 6 11 4-8 9-8%22 fill=%22none%22 stroke=%22%23242135%22 stroke-width=%222%22/%3E%3C/svg%3E">' : '';
  const direction = locale ? ' dir="' + ['ltr', 'rtl', 'auto'][locale[1]] + '"' : profile ? ' dir="auto"' : '';
  const safeText = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const licenses = [...iconLicenses, font.license].filter(Boolean).join('\n\n');
  const notice = licenses ? '<template id="xny-third-party-notices">' + safeText(licenses) + '</template>' : '';
  const authored = authoredCss(checked.instructions, assets.items, music);
  const payload = Buffer.from(JSON.stringify([checked, namespace, host, artwork, icons, music ? authored : ''])).toString('base64');
  const lite = (linux || scene || autoDeck || interaction || checked.capabilities.includes('web-modules') ||
    checked.instructions.some(op => ['Ic','Ix','Bi'].includes(op.mnemonic))) &&
    checked.instructions.some(op => op.mnemonic === 'Cn') &&
    checked.instructions.every(op => lightweightOps.has(op.mnemonic));
  const previews = checked.instructions.some(op => op.mnemonic === 'Pv');
  const charts = checked.instructions.some(op => op.mnemonic === 'Ct');
  const {script, css, hash} = await loadShell(lite, previews || charts, interaction, deck, autoDeck, scene, trace);
  const net = kind => [...(configuration.origins.get(kind) ?? [])];
  const connect = host === 'windows' ? ["'self'"] : net('connect');
  const grants = (kind, sources) => {
    const values = [...new Set(sources)];
    return values.length ? kind + '-src ' + values.join(' ') + '; ' : '';
  };
  const moduleHash = project.module && createHash('sha256').update(project.module).digest('base64');
  const scripts = [hash, moduleHash].filter(Boolean).map(digest => "'sha256-" + digest + "'");
  const worker = project.module || checked.capabilities.some(name => name === 'file-picker' || name === 'local-compute') ? "worker-src blob:; " : '';
  const imageTypes = [...new Set([...(media ? ["'self'", 'blob:', 'data:'] :
    previews || checked.capabilities.includes('folder-picker') ? ['blob:'] : []), ...(icons || project.style ? ['data:'] : []), ...assets.images, ...net('img')])];
  const mediaTypes = [...new Set([...(media ? ["'self'", 'blob:'] : previews || deck ? ['blob:'] : []), ...assets.media, ...net('media')])];
  const fontTypes = [...new Set([...(font.css || project.style ? ['data:'] : []), ...assets.fonts, ...net('font')])];
  const referrer = configuration.origins.size || [...assets.images, ...assets.media, ...assets.fonts].some(source => source.startsWith('https://'))
    ? '<meta name="referrer" content="no-referrer">' : '';
  const assetTemplate = Object.keys(assets.items).length
    ? '<template id="xny-program-assets">' + safeText(JSON.stringify(assets.items)) + '</template>' : '';
  const policy = grants('connect', connect) + worker + grants('img', imageTypes) +
    grants('media', mediaTypes) + grants('font', fontTypes) + grants('script', scripts) +
    grants('style', ["'unsafe-inline'", ...net('style')]) +
    "default-src 'none'; base-uri 'none'; form-action 'none'";
  const projectStyle = project.style ? '<style data-xty>' + project.style + '</style>' : '';
  const projectModule = project.module ? '<script type="module">' + project.module + '</script>' : '';
  const html = '<!doctype html><html lang="' + safeText(lang) + '"' + direction + '><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' + referrer +
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><title>' + safeText(title) + '</title>' + icon + '<style>' +
    font.css + assets.fontCss + ((!music && authored || project.style) ? '@layer xny-base{' + css + '}' + (!music ? authored : '') : css) +
    '</style>' + projectStyle + '<div id="root" data-xny="' + payload + '"></div>' +
    notice + assetTemplate + '<script>' + script + '</script>' + projectModule + '</html>\n';
  if (report) report({
    target:host, renderer:lite ? 'dom' : 'react', scene, dependencies:project.files,
    instructions:checked.instructions.length, capabilities:checked.capabilities,
    bytes:{html:Buffer.byteLength(html),gzip:gzipSync(html).length, runtime:Buffer.byteLength(script),
      styles:Buffer.byteLength(css+project.style+authored),module:Buffer.byteLength(project.module)}
  });
  return html;
}

