const aliases = new Map(Object.entries({
  d:'display', pos:'position', w:'width', h:'height', minw:'min-width', minh:'min-height',
  maxw:'max-width', maxh:'max-height', p:'padding', px:'padding-inline', py:'padding-block',
  m:'margin', mx:'margin-inline', my:'margin-block', mt:'margin-top', mb:'margin-bottom',
  ml:'margin-left', bg:'background', c:'color', b:'border', br:'border-radius', bb:'border-bottom',
  bt:'border-top', fs:'font-size', fw:'font-weight', ff:'font-family', ls:'letter-spacing',
  lh:'line-height', ai:'align-items', ac:'align-content', jc:'justify-content', fd:'flex-direction',
  gr:'grid-template-columns', sh:'box-shadow', ov:'overflow', ar:'aspect-ratio', ta:'text-align'
}));

class CompactSyntax extends Error {
  constructor(message, line) { super(message); this.line = line; }
}

function splitAt(text, separator, max = Infinity) {
  const values = [];
  let start = 0, quote = '', depth = 0;
  for (let i = 0; i < text.length && values.length + 1 < max; i++) {
    const char = text[i];
    if (char === '\\') { i++; continue; }
    if (quote) { if (char === quote) quote = ''; continue; }
    if (char === '"' || char === "'" || char === '`') { quote = char; continue; }
    if ('([{'.includes(char)) depth++;
    if (')]}'.includes(char)) depth--;
    if (!depth && char === separator) {
      values.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  values.push(text.slice(start).trim());
  return values;
}

function declaration(input, fail) {
  const colon = input.indexOf(':');
  if (colon < 1) return fail('Expecting property:value or a layout shortcut.');
  const key = input.slice(0, colon).trim();
  const value = input.slice(colon + 1).trim();
  if (!/^[-a-z][a-z0-9-]*$/.test(key) || !value) return fail('Invalid style declaration.');
  if (key === 'cols' || key === 'fit' || key === 'split') {
    const args = splitAt(value, '/');
    if (args.length > 2 || args.some(arg => !arg) ||
        (key === 'cols' && !/^(?:[1-9]|1[0-6])$/.test(args[0]))) return fail('Invalid grid size.');
    const track = 'minmax(0,1fr)';
    const columns = key === 'split' ? args[0] + ' ' + track :
      key === 'cols' ? 'repeat(' + args[0] + ',' + track + ')' : 'repeat(auto-fit,minmax(min(100%,' + args[0] + '),1fr))';
    return 'display:grid;grid-template-columns:' + columns + (args[1] ? ';gap:' + args[1] : '');
  }
  if (key === 'row' || key === 'stack') {
    return 'display:flex;flex-direction:' + (key === 'row' ? 'row' : 'column') + ';gap:' + value;
  }
  if (key === 'frame') {
    return 'min-width:0;background:var(--x-frame-fill,#fff);border:1px solid var(--x-frame-line,#dde3db);border-radius:' + value;
  }
  return (aliases.get(key) ?? key) + ':' + value;
}

function styleCompiler() {
  const groups = [];
  return {
    line(text, fail) {
      if (/^theme (ink|canvas)$/.test(text) && !groups.length) return '@import "vay:theme-'+text.slice(6)+'";';
      const box = /^@box ([a-z][a-z0-9-]{0,31}) (<=|>=|<|>)([1-9][0-9]{0,3})$/.exec(text);
      if (box) {
        groups.push('@container');
        return '@container '+box[1]+' (width '+box[2]+' '+box[3]+'px){';
      }
      if (/^kit (board|editorial)$/.test(text) && !groups.length) return '@import "vay:' + text.slice(4) + '";';
      if (/^@(?:<=|>=|<|>)[1-9][0-9]{0,3}$/.test(text)) {
        const [, operator, width] = /^@(<=|>=|<|>)(\d+)$/.exec(text);
        groups.push('@media');
        return '@media (width ' + operator + ' ' + width + 'px){';
      }
      if (/^@(?:media|container|supports|layer|keyframes)\s+[^{};]+$/.test(text)) {
        groups.push(text.split(/\s/)[0]);
        return text + '{';
      }
      if (text === '@end') {
        if (!groups.length) return fail('No open style group.');
        groups.pop();
        return '}';
      }
      const [selector, body] = splitAt(text, '|', 2);
      if (!selector || !body || selector.startsWith('@') || /[{}<>;]/u.test(selector)) return fail('Expecting selector | declarations.');
      const rules = splitAt(body, ';').filter(Boolean).map(rule => declaration(rule, fail));
      if (!rules.length) return fail('Empty style rule.');
      const scoped = splitAt(selector, ',').map(part => {
        const state = /^\?([a-z][a-z0-9-]{0,31})=([a-z][a-z0-9-]{0,31})(?:\s+|$)/.exec(part);
        if (part.startsWith('?') && !state) return fail('Invalid UI state selector.');
        const tail = (state ? part.slice(state[0].length) : part).replace(/^\$([a-z][a-z0-9-]{0,31})(?![a-z0-9-])/,
          (_, name) => '[data-xny-el~="' + name + '"]');
        return state ? '[data-xty-state-' + state[1] + '="' + state[2] + '"]' + (tail ? ' ' + tail : '') : tail;
      });
      return scoped.join(',') + '{' + rules.join(';') + '}';
    },
    finish(fail) { if (groups.length) fail('Unclosed style group.'); }
  };
}

const identifier = /^[a-zA-Z_$][0-9a-zA-Z_$]*$/;
const modules = new Map(['ui','board','table','stats','linear','files','deck','virtual','motion'].map(name=>[name,'vay:'+name]));
function compactValue(text, fail) {
  if (!text) return '';
  if (/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?)$/.test(text)) return JSON.parse(text);
  if (text.startsWith('"')) {
    try { return JSON.parse(text); } catch { return fail('Invalid quoted table value.'); }
  }
  return text;
}

function scriptCompiler() {
  let table;
  let config;
  const blocks = [];
  return {
    line(text, fail) {
      if (table) {
        if (text === 'end') { table = null; return '];'; }
        const values = splitAt(text, '|');
        if (values.length !== table.length) return fail('Table row needs ' + table.length + ' fields.');
        return JSON.stringify(Object.fromEntries(table.map((key, index) => [key, compactValue(values[index], fail)]))) + ',';
      }
      if (config) {
        if (text === 'end') { config = null; return '};'; }
        return splitAt(text, ';').filter(Boolean).map(property => {
          const [key, value] = splitAt(property, ':', 2);
          if (!identifier.test(key) || key === '__proto__' || !value || config.has(key)) {
            return fail('Invalid or duplicate configuration field.');
          }
          config.add(key);
          return key + ':' + value + ',';
        }).join('');
      }
      const object = /^(ex-)?cfg-([a-zA-Z_$][0-9a-zA-Z_$]*)$/.exec(text);
      if (object) {
        config = new Set();
        return (object[1] ? 'export ' : '') + 'const ' + object[2] + '={';
      }
      const opening = /^(ex-)?tab-([a-zA-Z_$][0-9a-zA-Z_$]*)\s+(.+)$/.exec(text);
      if (opening) {
        table = opening[3].trim().split(/\s+/);
        if (!table.every(key => identifier.test(key) && key !== '__proto__') || new Set(table).size !== table.length) return fail('Invalid or duplicate table column.');
        return (opening[1] ? 'export ' : '') + 'const ' + opening[2] + '=[';
      }
      const fn = /^(ex-)?(fn|af)-([a-zA-Z_$][0-9a-zA-Z_$]*)\((.*)\)$/.exec(text);
      if (fn) {
        blocks.push('fn');
        return (fn[1] ? 'export ' : '') + (fn[2] === 'af' ? 'async ' : '') +
          'function ' + fn[3] + '(' + fn[4] + '){';
      }
      if (text.startsWith('if ')) {
        blocks.push('if');
        return 'if(' + text.slice(3) + '){';
      }
      if (text === 'else') {
        if (blocks.at(-1) !== 'if') return fail('Else needs an open if block.');
        blocks[blocks.length - 1] = 'else';
        return '}else{';
      }
      const each = /^each ([a-zA-Z_$][0-9a-zA-Z_$]*) in (\S.*)$/.exec(text);
      if (each) {
        blocks.push('each');
        return 'for(const ' + each[1] + ' of ' + each[2] + '){';
      }
      if (text === 'end') {
        if (!blocks.length) return fail('No open script block.');
        blocks.pop();
        return '}';
      }
      if (text === 're' || text.startsWith('re ')) {
        if (!blocks.includes('fn')) return fail('Return needs an open function.');
        return 'return ' + text.slice(3) + ';';
      }
      const variable = /^(ex-)?(co|le)-([a-zA-Z_$][0-9a-zA-Z_$]*)\s*=\s*(\S.*)$/.exec(text);
      if (variable) return (variable[1] ? 'export ' : '') + (variable[2] === 'co' ? 'const ' : 'let ') +
        variable[3] + '=' + variable[4].replace(/;$/, '') + ';';
      const importing = /^use\s+(.+?)\s+from\s+(\S.*)$/.exec(text);
      if (importing) {
        const names = importing[1].trim().split(/\s+/);
        if (!names.every(name => identifier.test(name))) return fail('Invalid import name.');
        const from = modules.get(importing[2]);
        if (from) return 'import {' + names.join(',') + '} from ' + JSON.stringify(from) + ';';
        if (!/^"[^"\r\n]+"$/.test(importing[2])) return fail('Expecting a standard library or quoted module path.');
        return 'import {' + names.join(',') + '} from ' + importing[2] + ';';
      }
      const listener = /^on\s+([a-z][a-z0-9:-]*)\s+(.+?)\s+->\s+(\S.*)$/.exec(text);
      if (listener) {
        const name = /^@([a-z][a-z0-9-]{0,31})$/.exec(listener[2])?.[1];
        const target = name ? 'document.getElementById("root").querySelector(' +
          JSON.stringify('[data-xny-el~="' + name + '"]') + ')' : listener[2];
        return '(' + target + ').addEventListener(' + JSON.stringify(listener[1]) + ',(event)=>{' + listener[3] + '});';
      }
      if (text.startsWith('aw ')) return 'await ' + text.slice(3) + ';';
      if (text.startsWith('do ')) return text.slice(3) + ';';
      return fail('Unknown compact script statement. Use co-, le-, use, cfg-, tab-, fn-, if, each, on, aw, do or >.');
    },
    finish(fail) { if (table || config || blocks.length) fail('Unclosed script block.'); }
  };
}

export function lowerCompanion(source, mode) {
  const lines = source.split(/\r?\n/);
  if (!['!vay', '!vey', '!xny', '!xty'].includes(lines[0].trim())) return source;
  const compiler = mode === 'css' ? styleCompiler() : scriptCompiler();
  const lowered = lines.map((line, index) => {
    const text = line.trim();
    if (!index || !text || text.startsWith('//')) return '';
    if (text.startsWith('>')) return text.slice(1).trimStart();
    return compiler.line(text, message => { throw new CompactSyntax(message, index + 1); });
  });
  compiler.finish(message => {throw new CompactSyntax(message, lines.length);});
  return lowered.join('\n');
}
