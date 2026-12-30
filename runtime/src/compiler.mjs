import {parse,format} from './language.mjs';
import {encode,decode} from './binary.mjs';
import {loadProgram} from './input.mjs';
import {isDeepStrictEqual} from 'node:util';

// Plugins are trusted host code. VAY source cannot select a module to load.
export function createCompiler(plugins = []) {
  plugins = Array.from(plugins, plugin => plugin && Object.freeze({
    api: plugin.api, name: plugin.name,
    ...Object.fromEntries(['transform','check','emit'].filter(key=>plugin[key]!==undefined).map(key=>{
      if(typeof plugin[key]!=='function') throw new TypeError('Invalid compiler hook: '+key);
      return [key,plugin[key].bind(plugin)];
    }))
  }));
  const names = new Set();
  for (const plugin of plugins) {
    if (plugin?.api !== 1 || !/^[a-z][a-z0-9-]*$/.test(plugin.name ?? '') || names.has(plugin.name) ||
        !['transform','check','emit'].some(key => typeof plugin[key] === 'function'))
      throw new Error('Invalid or duplicate VAY plugin');
    names.add(plugin.name);
  }
  async function compile(source, {allowed} = {}) {
    for (const plugin of plugins) if (plugin.transform) {
      source = await plugin.transform(source);
      if (typeof source !== 'string') throw new TypeError(plugin.name + ' must return VAY source');
    }
    const ir = parse(source,allowed);
    const binary = encode(ir);
    if (!isDeepStrictEqual(ir,decode(binary,allowed))) throw new Error('Bytecode verification failed');
    const canonical = format(ir);
    const artifacts = new Map();
    for (const plugin of plugins) await plugin.check?.(structuredClone(ir));
    for (const plugin of plugins) if (plugin.emit)
      artifacts.set(plugin.name,await plugin.emit({source:canonical,ir:structuredClone(ir),binary:binary.slice()}));
    return {ir,canonical,binary,artifacts};
  }
  return {compile,compileFile:async (path,options) => compile(format(await loadProgram(path)),options)};
}
