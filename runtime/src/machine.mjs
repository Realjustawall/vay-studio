import {readFile, writeFile, unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {unsupportedNative} from './desktop.mjs';

export function nativePlan(ir) {
  const missing = unsupportedNative(ir);
  if (missing.length) throw new Error('Unsupported native instructions: ' + missing.join(', '));
  const values = ir.instructions.filter(op => op.register != null).map(op => op.args[0]);
  const rows = [];
  for (const {mnemonic, args:[a,b,c,d], register} of ir.instructions) {
    switch (mnemonic) {
      case 'A': case 'N': case 'Cn': break;
      case 'T': case 'Tx': case 'El':
        rows.push([mnemonic === 'T' || /^h[1-6]$/.test(mnemonic === 'El' ? a : '') ? 'TITLE' : 'TEXT',
          mnemonic === 'El' ? c : a]);
        break;
      case 'Nm': {
        const id = values.push(a) - 1;
        rows.push(['OUTPUT','Count',id], ['ADD','−' + c,id,-c], ['ADD','+' + b,id,b], ['SET','Reset',id,d]);
        break;
      }
      case 'I': case 'In': rows.push(['INPUT',b ?? 'Number ' + (register + 1),register]); break;
      case 'V': rows.push(['OUTPUT','Result',a]); break;
      case 'B': rows.push([c ? 'SET' : 'ADD',c ? 'Set ' + b : (b >= 0 ? '+' : '') + b,a,b]); break;
      case 'C': rows.push(['CALC',['+','−','×','÷'][d],c,a,b,d]); break;
      default: throw new Error('Missing native handler: ' + mnemonic);
    }
  }
  return {values, rows};
}

export async function buildMachine(ir, dir, target, tool, debug) {
  const {values, rows} = nativePlan(ir);
  const win = target === 'windows';
  const zig = process.env.VAY_ZIG || process.env.VAY_LINUX_ZIG;
  const source = join(dir, 'program.c');
  const output = join(dir, win ? 'VAY.exe' : 'run');
  const data = rows.map(([kind,text,...args]) => {
    const bytes = Array.from(Buffer.from(text), byte => '\\' + byte.toString(8).padStart(3,'0')).join('');
    return '{VAY_' + [kind, '"' + bytes + '"', ...args].join(',') + '}';
  });
  const template = await readFile(new URL('../native/machine.c', import.meta.url), 'utf8');
  const ui = await readFile(new URL('../native/' + target + '/ui.c', import.meta.url), 'utf8');
  const code = template.replace('/*values*/', values.join(',') || '0')
    .replace('/*rows*/', data.join(',\n') || '{VAY_TEXT,""}') + ui;
  await writeFile(source,code,{flag:'wx'});
  if (debug) {
    await writeFile(join(dir,'program.json'),JSON.stringify({values,rows},null,2));
  }
  const args = zig ? ['cc','-target',win ? 'x86_64-windows-gnu' : 'x86_64-linux-gnu.2.31'] : [];
  args.push('-std=c11', ...(debug ? ['-Og','-g'] : ['-Os','-s','-ffunction-sections','-fdata-sections']), source, '-o', output,
    ...(win ? ['-Wl,--subsystem,windows','-luser32','-lgdi32'] : ['-ldl']));
  try {
    await tool(zig || process.env.CC || 'cc',args);
  } finally {
    if (!debug) await unlink(source);
  }
  return output;
}
