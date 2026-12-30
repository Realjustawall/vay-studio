import {readFile, writeFile, unlink} from 'node:fs/promises';
import {join} from 'node:path';

const supported = new Set(['A','T','Tx','Cn','El','Nm','I','In','N','B','V','C']);
const textTags = new Set(['h1','h2','h3','h4','h5','h6','p','span','strong','small','div','label']);

export function unsupportedNative(ir) {
  return [...new Set(ir.instructions.filter(op => !supported.has(op.mnemonic) ||
    (op.mnemonic === 'El' && !textTags.has(op.args[0]))).map(op => op.mnemonic))];
}

// Encode every UTF-16 unit, including quotes and line separators, as literal data.
function literal(text) {
  return '"' + text.split('').map(ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4,'0')).join('') + '"';
}

export function windowsSource(ir) {
  const lines = [];
  let slot = ir.instructions.filter(op => op.register != null).length;
  const action = (label, target, value) =>
    lines.push('ButtonFor(' + literal(label) + ', delegate { Set(' + target + ', ' + value + '); });');
  for (const {mnemonic, args:[a,b,c,d], register} of ir.instructions) {
    switch (mnemonic) {
      case 'A': case 'Cn': break;
      case 'T': case 'Tx': case 'El': {
        const heading = mnemonic === 'T' || (mnemonic === 'El' && /^h[1-6]$/.test(a));
        lines.push('TextRow(' + literal(mnemonic === 'El' ? c : a) + ', ' + heading + ');');
        break;
      }
      case 'Nm': {
        const id = slot++;
        lines.push('values[' + id + '] = ' + a + ';', 'Output(' + id + ', "Count");');
        action('−' + c, id, 'values[' + id + '] - ' + c);
        action('+' + b, id, 'values[' + id + '] + ' + b);
        action('Reset', id, d);
        break;
      }
      case 'N': case 'I': case 'In':
        lines.push('values[' + register + '] = ' + a + ';');
        if (mnemonic !== 'N') lines.push('Input(' + register + ', ' + literal(b ?? 'Number ' + (register + 1)) + ');');
        break;
      case 'V':
        lines.push('Output(' + a + ', ' + literal(b ?? 'Result') + ');');
        break;
      case 'B':
        action(c ? 'Set ' + b : (b >= 0 ? '+' : '') + b, a, c ? b : 'values[' + a + '] + (' + b + ')');
        break;
      case 'C':
        lines.push('ButtonFor(' + literal(['+','−','×','÷'][d]) + ', delegate { Calculate(' + a + ',' + b + ',' + c + ',' + d + '); });');
        break;
      default: throw new Error('Unsupported native instruction: ' + mnemonic);
    }
  }
  return {lines:lines.join('\n'), slots:slot};
}

export async function compileWindows(ir, directory, compile, debug = false) {
  const {lines, slots} = windowsSource(ir);
  const template = await readFile(new URL('../native/windows/Desktop.cs', import.meta.url), 'utf8');
  const ops = new Set(ir.instructions.map(op => op.mnemonic));
  const defines = [
    slots && '#define STATE',
    (ops.has('I') || ops.has('In')) && '#define INPUT',
    (ops.has('Nm') || ops.has('B') || ops.has('C')) && '#define ACTIONS',
    ops.has('C') && '#define MATH'
  ].filter(Boolean).join('\n');
  const source = join(directory, 'Desktop.cs');
  await writeFile(source, defines + '\n' + template.replace('/*slots*/', String(slots)).replace('/*program*/', () => lines), {flag:'wx'});
  try {
    await compile(source);
  } finally {
    if (!debug) await unlink(source);
  }
}
