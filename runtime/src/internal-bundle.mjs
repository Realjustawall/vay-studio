import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';

// Resolve only the compiler's own JS entries. Do not use for user-supplied modules.
export function bundleInternal(options) {
  if (process.platform !== 'win32') return build(options);
  return build({...options,plugins:[{name:'vay-internal',setup(ctx){
    ctx.onResolve({filter:/.*/},({path,importer})=>({
      path:createRequire(importer || import.meta.url).resolve(path),namespace:'internal'
    }));
    ctx.onLoad({filter:/.*/,namespace:'internal'},async ({path})=>({
      contents:await readFile(path),loader:path.endsWith('.json')?'json':'js'
    }));
  }}]});
}
