import {realpath} from 'node:fs/promises';
import {dirname, extname, isAbsolute, relative, resolve, sep} from 'node:path';
import {Diagnostic, sourceNodes, validate} from './language.mjs';
import {limits} from './registry.mjs';
import {namedElement} from './authored-css.mjs';
import {uiName} from './ui-interaction-spec.mjs';
import {canonicalExtension, projectPath} from './project-rules.mjs';

const names = new Map([['Bx', 1], ['El', 1], ['Bu', 0], ['Fd', 1], ['Ot', 0], ['Ib', 0], ['Ig', 1], ['Io', 0], ['Bi', 0], ['Ix', 0], ['Zr', 0]]);
const text = new Map([['El',[2]], ['Bu',[1]], ['Fd',[2,3]], ['Ot',[1]], ['Li',[0]], ['Bt',[2]],
  ['Tx',[0]], ['Pi',[1,2]], ['Av',[1]], ['Bg',[1]], ['Ct',[0]], ['Pv',[0]], ['Ib',[1,2,3]], ['Ig',[2,3]], ['Io',[1]], ['Id',[2]], ['Bi',[1,2]], ['Ix',[1,2]], ['Zr',[1,2,3]]]);
const widgets = new Set([...text.keys(), 'Bx', 'Ge', 'Xi', 'Ic']);
const placeholder = /\{\{([a-z][a-z0-9-]{0,31})\}\}/g;
const instanceName = /^[a-z][a-z0-9-]{0,19}$/;
const propertyName = /^[a-z][a-z0-9-]{0,31}$/;

function located(error, file, source, offset = error.offset) {
  if (error.path) return error;
  error.path = file;
  if (Number.isInteger(offset)) {
    const lines = source.slice(0, offset).split(/\r\n|\r|\n/);
    error.line = lines.length;
    error.column = Array.from(lines.at(-1)).length + 1;
  }
  return error;
}
function componentError(info, node, message) {
  return located(new Diagnostic('XNY-E022', message, node.offset), info.path, info.source);
}

export async function expandProject(entry, source, read, report) {
  const root = await realpath(dirname(resolve(entry)));
  const programs = new Map();
  const libraries = new Map();
  const expanded = [];
  const positions = [];
  const origin = {path: resolve(entry), source};

  function readNodes(info) {
    try { return sourceNodes(info.source, {components: true}); }
    catch (error) { throw located(error, info.path, info.source); }
  }
  function push(node, info) {
    if (expanded.length >= limits.nodes) throw componentError(info, node, 'Expanded VAY exceeds the instruction budget.');
    const {offset, args, mnemonic} = node;
    positions.push({info, offset});
    // Validation uses these stable slots to map expanded instructions back to their own file.
    expanded.push({mnemonic, args, offset: expanded.length, end: expanded.length + 1});
  }
  function substitute(value, props, info, node) {
    return value.replace(placeholder, (_, key) => {
      if (!Object.hasOwn(props, key)) throw componentError(info, node, 'Missing component property ' + key + '.');
      return props[key];
    });
  }
  function bindings(encoded, parent, info, node) {
    let values;
    if (typeof encoded !== 'string' || Buffer.byteLength(encoded) > limits.textBytes) {
      throw componentError(info, node, 'Component properties must be bounded JSON text.');
    }
    try { values = JSON.parse(encoded); } catch { throw componentError(info, node, 'Expected a JSON object of component properties.'); }
    if (!values || Array.isArray(values) || typeof values !== 'object' ||
        Object.entries(values).some(([key, value]) => !propertyName.test(key) || typeof value !== 'string')) {
      throw componentError(info, node, 'Component properties must be named string values.');
    }
    return Object.fromEntries(Object.entries(values).map(([key, value]) =>
      [key, parent ? substitute(value, parent, info, node) : value]));
  }

  function projectFile(path) {
    const bounded=relative(root,path);
    return bounded && !isAbsolute(bounded) && bounded!=='..' && !bounded.startsWith('..'+sep);
  }

  async function libraryComponent(reference, info, node) {
    const [path,name]=reference.split('#');
    if (!name) return resolve(root,path);
    let file;
    try { file=await realpath(resolve(root,path)); }
    catch { throw componentError(info,node,'Library file could not be opened: '+path); }
    if (!projectFile(file) || canonicalExtension(extname(file)) !== '.vaylib') throw componentError(info,node,'Library path leaves the project.');
    if (!libraries.has(file)) {
      if (libraries.size>=16) throw componentError(info,node,'VAY supports at most 16 library manifests.');
      const source=await read(file,32*1024);
      const lines=source.split(/\r?\n/);
      const bad=(line,message)=> {throw new Diagnostic('XNY-E022',message,null,{path:file,line,column:1});};
      if (!['!vaylib','!veylib','!xnylib'].includes(lines[0].trim())) bad(1,'Expected !vaylib on the first line.');
      const entries=new Map();
      for (let index=1;index<lines.length;index++) {
        const line=lines[index].trim();
        if (!line || line.startsWith('//')) continue;
        const entry=/^export\s+([a-z][a-z0-9-]{0,31})\s+"([^"]+)"$/.exec(line);
        if (!entry || !projectPath(entry[2],'.vay') || entries.has(entry[1]) || entries.size>=32) {
          bad(index+1,'Expected a unique export and a local .vay component.');
        }
        entries.set(entry[1],resolve(dirname(file),entry[2]));
      }
      libraries.set(file,entries);
    }
    const selected=libraries.get(file).get(name);
    if (!selected) throw componentError(info,node,'Unknown component export: '+name);
    return selected;
  }

  async function fragment(path, info, node) {
    let file;
    const selected=await libraryComponent(path,info,node);
    try { file = await realpath(selected); }
    catch { throw componentError(info, node, 'Component file could not be opened: ' + path); }
    if (!projectFile(file) || canonicalExtension(extname(file)) !== '.vay') {
      throw componentError(info, node, 'Component path leaves the project or does not resolve to .vay.');
    }
    if (programs.has(file)) return programs.get(file);
    if (programs.size >= 32) throw componentError(info, node, 'VAY supports at most 32 component files.');
    const component = {path:file, source: await read(file, 64 * 1024)};
    component.nodes = readNodes(component);
    const dialogs = component.dialogs = new Set();
    const anchors = component.anchors = new Set();
    let depth = 0;
    for (const candidate of component.nodes) {
      const {mnemonic, args} = candidate;
      if (!widgets.has(mnemonic)) throw componentError(component, candidate, 'Instruction ' + mnemonic + ' is outside the component subset.');
      if (['Bx', 'Ig', 'Id'].includes(mnemonic)) depth++;
      if (mnemonic === 'Id') {
        if (typeof args[1] !== 'string' || !uiName.test(args[1]) || dialogs.has(args[1])) {
          throw componentError(component, candidate, 'Expected a unique local dialog name.');
        }
        dialogs.add(args[1]);
      }
      if (mnemonic === 'Ge' && --depth < 0) throw componentError(component, candidate, 'A component must close its own groups.');
      if (names.has(mnemonic)) {
        const value = args[names.get(mnemonic)];
        const attrs = typeof value === 'string' && namedElement(value);
        if (!attrs || (attrs.id && anchors.has(attrs.id))) throw componentError(component, candidate, 'Invalid or duplicate component anchor.');
        if (attrs.id) anchors.add(attrs.id);
      }
    }
    if (depth || !component.nodes.length) throw componentError(component, component.nodes.at(-1) ?? {offset:0},
      'A component must contain a complete, nonempty interface.');
    programs.set(file, component);
    return component;
  }

  async function mount(info, nodes, scope = '', props = null, chain = []) {
    const siblings = new Set();
    for (const node of nodes) {
      const {mnemonic, args} = node;
      if (mnemonic === 'Xi') {
        const [path, name, input] = args;
        const library = typeof path==='string' && /^([^#]+)#([a-z][a-z0-9-]{0,31})$/.exec(path);
        if (typeof path !== 'string' || !(projectPath(path, '.vay') || (library && projectPath(library[1],'.vaylib'))) || typeof name !== 'string' ||
            !instanceName.test(name) || name.includes('--') || name === 'root' || siblings.has(name)) {
          throw componentError(info, node, 'Expected a local .vay or .vaylib export and a unique instance name.');
        }
        if (chain.length >= 4) throw componentError(info, node, 'Component nesting exceeds four levels.');
        siblings.add(name);
        const child = await fragment(path, info, node);
        if (chain.includes(child.path)) throw componentError(info, node, 'Circular VAY component reference.');
        const instance = scope ? scope + '--' + name : name;
        const values = bindings(input, props, info, node);
        push({...node, mnemonic:'Bx', args:['div', '#' + instance + ' xty-instance']}, info);
        await mount(child, child.nodes, instance, values, [...chain, child.path]);
        push({...node, mnemonic:'Ge', args:[]}, info);
      } else if (scope) {
        const next = args.slice();
        for (const index of text.get(mnemonic) ?? []) {
          if (typeof next[index] === 'string') next[index] = substitute(next[index], props, info, node);
        }
        if (mnemonic === 'Id') next[1] = scope + '--' + next[1];
        if (mnemonic === 'Io' && info.dialogs.has(next[2])) next[2] = scope + '--' + next[2];
        const index = names.get(mnemonic);
        if (index !== undefined && next[index].startsWith('#')) next[index] = '#' + scope + '--' + next[index].slice(1);
        const target = mnemonic === 'Li' ? 1 : mnemonic === 'Bt' ? 3 : -1;
        if (target >= 0 && typeof next[target] === 'string' && next[target].startsWith('#') &&
            info.anchors.has(next[target].slice(1))) next[target] = '#' + scope + '--' + next[target].slice(1);
        push({...node,args:next}, info);
      } else push(node, info);
    }
  }

  const entryNodes = readNodes(origin);
  if (!entryNodes.some(node => node.mnemonic === 'Xi')) {
    try { return validate(entryNodes); }
    catch (error) { throw located(error, origin.path, origin.source); }
  }
  await mount(origin, entryNodes);
  try {
    const ir=validate(expanded);
    report?.([...libraries.keys(),...programs.keys()].map(path=>relative(root,path).split(sep).join('/')).sort());
    return ir;
  }
  catch (error) {
    const point = positions[error.offset];
    throw point ? located(error, point.info.path, point.info.source, point.offset) : error;
  }
}
