import {link, lstat, mkdtemp, realpath, rm, unlink, writeFile} from 'node:fs/promises';
import {basename, dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {executeFlow} from './dataflow.mjs';
import {readUtf8} from './input.mjs';
import {tableLimit} from './table.mjs';

function inside(root,target) {
  const name = relative(root,target);
  return !isAbsolute(name) && name !== '..' && !name.startsWith('..'+sep);
}

export async function runDataflow(job, workspace = dirname(resolve(job))) {
  const root = await realpath(workspace);
  const definition = await readUtf8(job,64*1024);
  const result = await executeFlow(definition,async path => {
    const file = await realpath(resolve(root,path));
    if (!inside(root,file)) throw new Error('Dataflow input leaves the authorized workspace.');
    return readUtf8(file,tableLimit);
  });
  const targets = [];
  for (const [path,content] of result.outputs) {
    const request = resolve(root,path);
    const parent = await realpath(dirname(request));
    if (!inside(root,parent)) throw new Error('Dataflow output leaves the authorized workspace.');
    const target = join(parent,basename(request));
    const existing = await lstat(target).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (existing || targets.some(entry=>entry.target === target)) throw new Error('Output already exists: '+path);
    targets.push({path,target,content});
  }
  if (targets.length) {
    const stage = await mkdtemp(join(root,'.xny-flow-'));
    const committed = [];
    try {
      for (const [index,target] of targets.entries()) {
        target.file = join(stage,String(index));
        await writeFile(target.file,target.content,{flag:'wx'});
      }
      for (const entry of targets) {
        await link(entry.file,entry.target);
        committed.push(entry);
      }
    } catch (error) {
      await Promise.allSettled(committed.map(async entry => {
        const [created, current] = await Promise.all([lstat(entry.file),lstat(entry.target)]);
        if (created.dev === current.dev && created.ino === current.ino) await unlink(entry.target);
      }));
      throw error;
    } finally { await rm(stage,{recursive:true,force:true}); }
  }
  return {rows:result.table.rows.length,columns:result.table.labels,report:result.report,written:targets.map(entry=>entry.path)};
}
