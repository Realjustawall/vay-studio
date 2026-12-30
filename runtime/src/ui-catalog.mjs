import {bundleInternal} from './internal-bundle.mjs';
import {recipes,recipeState} from './ui-recipes.mjs';
import {writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

import {parse} from './language.mjs';
import {widgets} from './widgets.mjs';
import {palettes} from './themes.mjs';
import {colorCount,compose,instance,themed} from './ui-source.mjs';
import {loadIconIndex,iconAssets} from './icons.mjs';
import {buildTemplateLibrary} from '../templates/library.mjs';

export async function catalog() {
  const library = buildTemplateLibrary(await loadIconIndex());
  return library.map(({id,title,category,summary,source}) => ({id,title,category,summary,source}));
}

async function gallery() {
  const {loadShell} = await import('./build.mjs');
  const [shell, library, html, client] = await Promise.all([
    loadShell(false,true), catalog(),
    readFile(new URL('../tools/ui.html',import.meta.url),'utf8'),
    bundleInternal({entryPoints:[fileURLToPath(new URL('../tools/ui.mjs',import.meta.url))],
      platform:'browser',bundle:true,write:false,minify:true,target:'es2022'})
  ]);
  const icons = {};
  const notices = new Set();
  for (const item of library) {
    const assets = await iconAssets(parse(item.source));
    Object.assign(icons,assets.icons);
    for (const notice of assets.licenses) notices.add(notice);
  }
  const data = JSON.stringify({library,icons,notices:[...notices],script:shell.script,css:shell.css});
  return html.replace('<!--data-->',()=>'<script type="application/json" id="data">'+data.replaceAll('<','\\u003c')+'</script>')
    .replace('<!--client-->',()=>'<script>'+client.outputFiles[0].text.replaceAll('<script>', '\\x3cscript>').replace(/<\/script/gi,'<\\/script')+'</script>');
}

export async function uiCommand([command='list',file,...args]) {
  if (command === 'list') {
    const items = await catalog();
    return {components:Object.keys(widgets),colors:colorCount,palettes:palettes.map(p=>p.name),
      variants:items.length*palettes.length,layouts:recipes.length,templates:items.map(({id,title,category})=>({id,title,category}))};
  }
  if (!file || !file.endsWith(command === 'gallery' ? '.html' : '.vay')) throw new Error('Specify an output .vay file or a gallery .html file.');
  let source;
  if (command === 'gallery') source = await gallery();
  else if (command === 'blank') source = '@A.\nCn{}\n';
  else if (command === 'compose') source = compose(args.slice(1).map(instance),Number(args[0]));
  else if (command === 'layout') {
    const recipe = recipes.find(row=>row.id === args[0]);
    if (!recipe) throw new Error('Unknown layout ID.');
    const {items,hue,tone,width,gap,radius} = recipeState(recipe);
    source = compose(items,Number(args[1] ?? hue+tone*360),width,gap,radius);
  } else if (command === 'template') {
    const item = (await catalog()).find(row=>row.id === args[0]);
    if (!item) throw new Error('Unknown template ID.');
    source = themed(item,Number(args[1] ?? 0));
  } else throw new Error('Expected list, blank, compose, layout, template or gallery.');
  if (command !== 'gallery') parse(source);
  await writeFile(file,source,{flag:'wx'});
  return {path:resolve(file),bytes:Buffer.byteLength(source)};
}
