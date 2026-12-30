import {addColumn, column, fileFormat, numberColumn, numeric, readTable, renameColumn, selectColumns, serializeTable} from './table.mjs';
import {describe, movingMean, regression} from './statistics.mjs';

const compare = new Map([
  ['>',(a,b)=>a>b], ['>=',(a,b)=>a>=b], ['<',(a,b)=>a<b], ['<=',(a,b)=>a<=b],
  ['=',(a,b)=>a===b], ['!=',(a,b)=>a!==b]
]);
const operations = new Map([
  ['+',(a,b)=>a+b], ['-',(a,b)=>a-b], ['*',(a,b)=>a*b], ['/',(a,b)=>b===0 ? null : a/b]
]);
const arities = new Map([['read',1],['keep',3],['derive',4],['moving',3],['fit',2],['summary',1],['rename',2],['write',1],['report',1]]);

function safePath(path) {
  return typeof path === 'string' && path.length <= 240 && path.split('/').every(part =>
    /^[\p{L}\p{M}\p{N}_-][\p{L}\p{M}\p{N}_. -]*$/u.test(part) && !part.endsWith('.') && part.trim() === part);
}
function tokens(line) {
  const pattern = /\s*("(?:[^"\\]|\\.)*"|[^\s"]+)/gy;
  const output = [];
  while (pattern.lastIndex < line.length) {
    const next = pattern.exec(line);
    if (!next) throw new Error('Invalid quoted value.');
    const token = next[1];
    if (token.startsWith('"')) output.push(JSON.parse(token));
    else output.push(token);
  }
  return output;
}
function located(error,line) {
  const result = new Error(error.message,{cause:error});
  result.code = 'XNY-E023';
  result.line = line;
  return result;
}

export function parseFlow(source) {
  const lines = source.split(/\r?\n/);
  if (lines[0]?.trim() !== '!flow') throw located(new Error('Expected !flow as the first line.'),1);
  const steps = [];
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (!index || !line || line.startsWith('//')) continue;
    try {
      const [op,...args] = tokens(line);
      const valid = op === 'select' ? args.length > 0 && args.length <= 64 : args.length === arities.get(op);
      if (!valid) throw new Error('Invalid dataflow instruction ' + op + '.');
      if (['read','write','report'].includes(op) && !safePath(args[0])) throw new Error('Expected a relative workspace path.');
      if (op === 'report' && fileFormat(args[0]) !== 'json') throw new Error('Reports require a .json destination.');
      if (op === 'derive' && (!operations.has(args[2]) || numeric(args[3]) === null)) throw new Error('Expected an arithmetic operator and a finite number.');
      if (op === 'keep' && !compare.has(args[1])) throw new Error('Expected a comparison operator.');
      if (op === 'moving' && (!/^\d+$/.test(args[2]) || Number(args[2]) < 1 || Number(args[2]) > 100000)) throw new Error('Invalid rolling window.');
      steps.push({op,args,line:index+1});
      if (steps.length > 64) throw new Error('Dataflows support up to 64 steps.');
    } catch (error) { throw located(error,index+1); }
  }
  if (steps[0]?.op !== 'read' || steps.slice(1).some(step=>step.op === 'read')) {
    throw located(new Error('A dataflow begins with exactly one read.'),steps[0]?.line ?? 1);
  }
  return steps;
}

export async function executeFlow(source, load) {
  const steps = parseFlow(source);
  let table;
  const report = [];
  const outputs = new Map();
  let outputLength = 0;
  function collect(path, text) {
    if (outputs.has(path)) throw new Error('Duplicate output path ' + path + '.');
    outputLength += new TextEncoder().encode(text).length;
    if (outputLength > 32*1024*1024) throw new Error('Dataflow output exceeds 32 MiB.');
    outputs.set(path,text);
  }
  for (const {op,args:[a,b,c,d],args,line} of steps) {
    try {
      switch (op) {
        case 'read': table = readTable(await load(a),fileFormat(a)); break;
        case 'keep': {
          const index = column(table,a), test = compare.get(b), threshold = numeric(c);
          if (threshold === null && b !== '=' && b !== '!=') throw new Error('Ordered comparisons require a numeric threshold.');
          table = {...table,rows:table.rows.filter(row => {
            if (threshold === null) return test(String(row[index] ?? ''),c);
            const value = numeric(row[index]);
            return value !== null && test(value,threshold);
          })};
          break;
        }
        case 'derive': {
          const index = column(table,b), compute = operations.get(c), factor = numeric(d);
          if (c === '/' && factor === 0) throw new Error('Cannot divide by zero.');
          table = addColumn(table,a,row => {
            const value = numeric(row[index]);
            return value === null ? null : compute(value,factor);
          });
          break;
        }
        case 'moving': {
          const values = movingMean(numberColumn(table,b),Number(c));
          table = addColumn(table,a,(_,index)=>values[index]);
          break;
        }
        case 'select': table = selectColumns(table,args); break;
        case 'rename': table = renameColumn(table,a,b); break;
        case 'summary': report.push({kind:'summary',column:a,...describe(numberColumn(table,a))}); break;
        case 'fit': report.push({kind:'regression',x:a,y:b,result:regression(numberColumn(table,a),numberColumn(table,b))}); break;
        case 'write': collect(a,serializeTable(table,fileFormat(a))); break;
        case 'report': collect(a,JSON.stringify({rows:table.rows.length,report},null,2)+'\n'); break;
      }
    } catch (error) { throw located(error,line); }
  }
  return {table,report,outputs};
}
