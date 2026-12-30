import {widgetNodes, widgetStyles} from './widgets.mjs';
import {byName, domain, limits, createScope, declare, fits, canFinish, isIdentity, appCapabilities} from './registry.mjs';

import {audioRegions, playbackControls} from './ui-authoring.mjs';
import {boxes, textTags, namedElement, describeStyleRule, keyframe} from './authored-css.mjs';
import {invalidCssProperty} from './css-values.mjs';
import {fieldTypes, originTypes, projectPath, projectOrigin} from './project-rules.mjs';
import {sceneShapes} from './scene-spec.mjs';
import {namedIconPattern} from './icon-pattern.mjs';
import {assetReference} from './asset-reference.mjs';
import {chartModes, previewPaths, seriesNames} from './chart-data.mjs';
import {boardDefinition} from './board-data.mjs';
import {recordSchema} from './record-schema.mjs';
import {dialogEdges, dialogId, uiDialogName, uiName, uiStates, uiStorage} from './ui-interaction-spec.mjs';

export class Diagnostic extends Error {
  constructor(code, message, offset, details) {
    super(message);
    this.code = code;
    this.offset = offset;
    if (details) Object.assign(this, details);
  }
}
export function fail(code, message, offset, details) {
  throw new Diagnostic('XNY-E' + code, message, offset, details);
}
const spans = new WeakMap();
export const sourceSpan = instruction => spans.get(instruction) ?? null;

export function validate(nodes, allowed = appCapabilities) {
  const scope = createScope();
  const capabilities = new Set();
  if (!nodes.length || nodes.length > limits.nodes) fail('006', 'Expected 1–' + limits.nodes + ' instructions', 0);
  const tracks = new Set();
  const anchors = new Set();
  const imports = new Set();
  const keyframes = new Set();
  const regions = new Set();
  const stateNames = new Set();
  const dialogs = new Set();
  const instructions = nodes.map(({mnemonic, args, offset = 0, end = offset + 1, operands}) => {
    const op = byName.get(mnemonic);
    if (!op) fail('002', 'Unknown instruction ' + mnemonic, offset);
    const span = {start: offset, end};
    if (!fits(op, scope)) fail('005', 'Instruction placement is invalid', offset, {span});
    if (args.length !== op.arity) fail('003', 'Wrong operand count', offset);
    args.forEach((value, index) => {
      const type = op.operands[index];
      const range = domain(type, scope, args);
      const operand = operands?.[index] ?? span;
      const details = {span: operand, expected: type};
      if (!range) {
        if (typeof value !== 'string' || !value.isWellFormed()) fail('004', 'Expected Unicode text', operand.start, details);
        if (type === 'identity' && !isIdentity(value)) {
          fail('004', 'Invalid application identity', operand.start, details);
        }
        if (type === 'schema' && !recordSchema(value)) {
          fail('004', 'Invalid table schema', operand.start, details);
        }
        if (new TextEncoder().encode(value).length > limits.textBytes) fail('006', 'Text exceeds byte limit', offset);
      } else if (!Number.isInteger(value)) {
        fail('004', 'Expected integer operand', operand.start, details);
      } else if (range.values) {
        if (!range.values.includes(value)) fail('005', type === 'slot' ? 'Storage slot is invalid or already used' : 'Expected earlier ' + type + ' register', operand.start, details);
      } else if (value < range.min || value > range.max) fail('004', 'Operand outside allowed range', operand.start, details);
    });
    const referenceKind = {Nl: 'image', Pi: 'image', Av: 'media', Tf: 'font'}[mnemonic];
    if (referenceKind && !assetReference(args[0], referenceKind, ['Pi', 'Av', 'Tf'].includes(mnemonic))) {
      fail('004', 'Invalid asset address or file type', operands?.[0]?.start ?? offset, {span});
    }
    if (mnemonic === 'Tf' && (args[1] > args[2] ||
        scope.directFonts.some(([min, max]) => args[1] <= max && args[2] >= min))) {
      fail('004', 'Font weight ranges must be ordered and must not overlap', offset, {span});
    }
    if (mnemonic === 'Av' && (args[2] && !assetReference(args[2], 'image', true))) {
      fail('004', 'Invalid poster address or file type', operands?.[2]?.start ?? offset, {span});
    }
    if (mnemonic === 'Mu' && (!args[0].trim() || !args[1].trim() ||
        (args[3] && !assetReference(args[3], 'image')))) {
      fail('004', 'A library title, a release title and an optional local cover are expected', offset, {span});
    }
    if (['Tr', 'Ad'].includes(mnemonic)) {
      if (!assetReference(args[0], 'audio') || args.slice(1, 4).some(value => !value.trim()) ||
          (args[4] && !assetReference(args[4], 'image')) || tracks.has(args[0])) {
        fail('004', 'A unique local audio file, title, artist, genre and optional local cover are expected', offset, {span});
      }
      tracks.add(args[0]);
    }
    if (mnemonic === 'Ux' && args[2] && !assetReference(args[2], 'image')) {
      fail('004', 'A local interface texture is required', offset, {span});
    }
    if (mnemonic === 'Px') {
      const [region, position] = args;
      if (!Object.hasOwn(audioRegions, region) || !audioRegions[region].includes(position) || regions.has(region)) {
        fail('004', 'Unknown or duplicate audio region placement', offset, {span});
      }
      regions.add(region);
    }
    if (mnemonic === 'Pc' && !playbackControls(args[0])) {
      fail('004', 'List each playback control once', offset, {span});
    }
    if (['Bx', 'El', 'Bu', 'Fd', 'Ot', 'Ib', 'Ig', 'Id', 'Io', 'Bi', 'Ix', 'Zr'].includes(mnemonic)) {
      const tags = {Bx: boxes, El: textTags, Fd: fieldTypes, Ig: boxes}[mnemonic];
      const index = tags ? 1 : 0;
      const element = namedElement(args[index]);
      if ((tags && !tags.has(args[0])) || !element || anchors.has(element.id) ||
          (['Bu', 'Fd', 'Ot', 'Ib', 'Io', 'Bi'].includes(mnemonic) && !args[index + 1].trim()) ||
          (mnemonic === 'Id' && element.id)) {
        fail('004', 'Invalid authored tag, style name or duplicate anchor', offset, {span});
      }
      if (element.id) anchors.add(element.id);
    }
    if (['Ix', 'Bi'].includes(mnemonic) && !namedIconPattern.test(args[mnemonic === 'Ix' ? 1 : 2])) {
      fail('004', 'Expected a named catalog icon such as lucide:play', offset, {span});
    }
    if (mnemonic === 'Zr' && (!sceneShapes.has(args[1]) || !/^#[0-9a-f]{6}$/i.test(args[2]) || !args[3].trim())) {
      fail('004', 'A 3D scene requires cube, diamond or torus, a six-digit RGB color and a visible label', offset, {span});
    }
    if (mnemonic === 'Iu') {
      const [name, initial, storage] = args;
      if (!uiName.test(name) || !uiName.test(initial) || !uiStorage.includes(storage) ||
          stateNames.has(name) || stateNames.size === 16) {
        fail('004', 'Expected a unique UI state, initial value and memory, local or url storage', offset, {span});
      }
      stateNames.add(name);
    }
    if (mnemonic === 'Id') {
      const [, name, title, edge] = args;
      if (!uiDialogName.test(name) || !title.trim() || !dialogEdges.includes(edge) ||
          dialogs.has(name) || dialogs.size === 16 ||
          [dialogId(name),dialogId(name)+'--title'].some(id => anchors.has(id))) {
        fail('004', 'Expected a unique dialog name, title and left, right, bottom or center placement', offset, {span});
      }
      dialogs.add(name);
      anchors.add(dialogId(name));
      anchors.add(dialogId(name)+'--title');
    }
    if (['Ys', 'Yj', 'Ya'].includes(mnemonic)) {
      if (!(projectPath(args[0], {Ys:'.vayc',Yj:'.vays',Ya:'.vaya'}[mnemonic]) ||
          (mnemonic === 'Yj' && projectPath(args[0],'.vayjslib'))) || imports.has(args[0])) {
        fail('004', 'Expected a unique project-local companion path with the correct extension', offset, {span});
      }
      imports.add(args[0]);
    }
    if (mnemonic === 'Yo' && (!originTypes.has(args[0]) || !projectOrigin(args[1]))) {
      fail('004', 'Expected a resource kind and an exact HTTPS origin', offset, {span});
    }
    if (mnemonic === 'Cs') {
      const rule = describeStyleRule(args);
      if (rule.error) {
        const operand = operands?.[rule.operand] ?? span;
        fail('004', rule.error, operand.start, {span: operand, declaration: rule.declaration});
      }
      const declaration = invalidCssProperty(rule.declarations);
      if (declaration) {
        const operand = operands?.[2] ?? span;
        fail('004', 'Invalid value for CSS property ' + declaration, operand.start, {span: operand, declaration});
      }
    }
    if (mnemonic === 'Kf') {
      const identifier = args[0] + ':' + args[1];
      const frame = keyframe(args);
      if (!frame || invalidCssProperty(frame.declarations) || keyframes.has(identifier)) {
        fail('004', 'Invalid or duplicate keyframe', offset, {span});
      }
      keyframes.add(identifier);
    }
    if (mnemonic === 'An' && (!args[0].trim() || (args[1] && !assetReference(args[1], 'table')))) {
      fail('004', 'Analytics requires a title and an optional local CSV, TSV or JSON sample', offset, {span});
    }
    if (mnemonic === 'Ct' && (!args[0].trim() || !assetReference(args[1], 'table') ||
        !args[2].trim() || !seriesNames(args[3]) || seriesNames(args[3]).includes(args[2]) || !chartModes.includes(args[4]))) {
      fail('004', 'Chart requires a title, local table, X column, up to six distinct Y columns and line, scatter or bar mode', offset, {span});
    }
    if (mnemonic === 'Pv') {
      const paths = previewPaths(args[1]);
      if (!args[0].trim() || !paths || paths.some(path => !assetReference(path, 'preview'))) {
        fail('004', 'Preview requires a title and up to eight distinct local preview assets', offset, {span});
      }
    }
    if ((mnemonic === 'Nv' && !args[2].trim()) || (mnemonic === 'Av' && !args[1].trim())) {
      fail('004', 'A visible title is required', offset, {span});
    }
    if ((mnemonic === 'Ts' && args.some(label => !label.trim())) ||
        (mnemonic === 'Ta' && !args[0].trim())) {
      fail('004', 'Tab labels must not be empty', offset, {span});
    }
    if (mnemonic === 'Kb' && !boardDefinition(args[2], args[3])) {
      fail('004', 'Invalid board columns or starting cards', offset, {span});
    }
    if (mnemonic === 'Li' || mnemonic === 'Bt') {
      const addressIndex = mnemonic === 'Li' ? 1 : 3;
      const address = args[addressIndex];
      const isRelative = address.startsWith('./') || /^\/(?!\/)/.test(address) || address.startsWith('#');
      const parsed = URL.parse(address, 'https://xny.invalid');
      const secure = parsed?.protocol === 'https:' && !parsed.username && !parsed.password;
      if (!secure || /[\\\u0000-\u0020\u007f]/.test(address) ||
          !(isRelative ? parsed.origin === 'https://xny.invalid' : address.startsWith('https://'))) {
        fail('004', 'Link must use a relative route, fragment or HTTPS address', operands?.[addressIndex]?.start ?? offset);
      }
    }
    if (op.capability) {
      if (!allowed.includes(op.capability)) fail('007', 'Capability denied: ' + op.capability, offset);
      capabilities.add(op.capability);
    }
    const register = declare(op, args, scope);
    const instruction = {id: op.id, mnemonic, args: args.map(value => Object.is(value, -0) ? 0 : value), register};
    spans.set(instruction, span);
    return instruction;
  });
  if (!canFinish(scope)) fail('005', scope.audioLibrary ? 'The audio library requires at least one track' : 'Unclosed function or UI group', nodes.at(-1)?.offset ?? 0);
  const autoDeck = instructions.filter(op => op.mnemonic === 'Ak');
  if (autoDeck.length && (autoDeck.length !== 1 || !instructions.some(op => op.mnemonic === 'Ad') ||
      !instructions.some(op => op.mnemonic === 'Cn'))) {
    fail('005', 'Ak requires one blank canvas and at least one audio track', spans.get(autoDeck[0]).start);
  }
  if (capabilities.has('ui-interaction')) {
    const states = uiStates(instructions);
    for (const instruction of instructions) {
      const {mnemonic, args} = instruction;
      const span = spans.get(instruction);
      if (['Ig', 'Ib'].includes(mnemonic)) {
        const [, , name, value] = args;
        if (!uiName.test(value) || !states.get(name)?.values.has(value)) {
          fail('004', 'Unknown UI state or value without a matching state button', span.start, {span});
        }
      }
      if (mnemonic === 'Io' && !dialogs.has(args[2])) fail('004', 'Unknown dialog ' + args[2], span.start, {span});
    }
  }
  return {version: 1, capabilities: [...capabilities].sort(), instructions};
}
export function parse(source, allowed) {
  try {
    return validate(sourceNodes(source), allowed);
  } catch (error) {
    if (error instanceof Diagnostic && typeof source === 'string' && Number.isInteger(error.offset)) {
      const prefix = source.slice(0, error.offset);
      const lines = prefix.split(/\r\n|\r|\n/);
      error.line = lines.length;
      error.column = Array.from(lines.at(-1)).length + 1;
    }
    throw error;
  }
}

const operationNames = ['add','subtract','multiply','divide','remainder','less','equal','greater','min','max'];
const operationSymbols = ['+','-','*','/','%','<','=','>'];

export function sourceNodes(source, {components = false} = {}) {
  if (typeof source !== 'string' || source.length > limits.source) fail('006', 'Source exceeds limit', 0);
  const pattern = /\s*(@A\.|[A-Z][a-z]?|-?(?:0|[1-9][0-9]*)|"(?:[^"\\\r\n]|\\.)*"|[{},])/y;
  let cursor = 0;
  function next() {
    if (cursor === source.length) return {value: null, offset: cursor};
    pattern.lastIndex = cursor;
    const match = pattern.exec(source);
    if (!match) {
      if (!source.slice(cursor).trim()) return {value: null, offset: cursor};
      fail('001', 'Unexpected character', cursor);
    }
    cursor = pattern.lastIndex;
    return {value: match[1], offset: cursor - match[1].length};
  }
  let token = next();
  function take(value) {
    if (token.value !== value) fail('001', 'Expected ' + value, token.offset, {expected: [value], span: {start: token.offset, end: token.offset + (token.value?.length ?? 0)}});
    token = next();
  }
  take('@A.');
  const nodes = [];
  const kinds = new Set();
  const names = new Set();
  const fills = new Map();
  while (token.value !== null) {
    const {value: mnemonic, offset} = token;
    if (nodes.length >= limits.nodes) fail('006', 'Too many instructions', offset);
    const op = mnemonic === 'Ui' ? {operands:['text','text','text','text']} : components && mnemonic === 'Xi' ? {operands: ['text', 'text', 'text']} : byName.get(mnemonic);
    if (!op) fail('002', 'Unknown instruction ' + mnemonic, offset);
    token = next();
    take('{');
    const operands = [];
    const args = op.operands.map((type, index) => {
      if (mnemonic === 'Cs' && index === 2 && token.value === '}') {
        operands.splice(1, 0, {start: operands[1].start, end: operands[1].start});
        return null;
      }
      if (index) take(',');
      const {value, offset: at} = token;
      operands.push({start: at, end: at + (value?.length ?? 0)});
      if (value?.startsWith('"')) {
        let decoded;
        try { decoded = JSON.parse(value); } catch { fail('001', 'Invalid string literal', at); }
        token = next();
        if (type === 'operation' || type === 'vm-operation') {
          const code = Math.max(operationNames.indexOf(decoded), operationSymbols.indexOf(decoded));
          if (code < 0 || (type === 'operation' && code > 3)) fail('004', 'Unknown arithmetic operation ' + decoded, at);
          return code;
        }
        return decoded;
      }
      if (!value || !/^-?\d+$/.test(value)) fail('003', 'Expected operand', at);
      token = next();
      return Number(value);
    });
    if (mnemonic === 'Cs' && args[2] === null) {
      args[2] = args[1];
      args[1] = '';
    }
    const end = token.offset + 1;
    take('}');
    if (mnemonic === 'Ui') {
      const [kind,name,,value] = args;
      const expanded = widgetNodes(...args);
      if (!expanded || names.has(name)) fail('004','Invalid widget or duplicate instance name',offset);
      names.add(name);
      kinds.add(kind);
      if (kind === 'bars') value.split(',').forEach((v,i)=>fills.set(name+'-b'+i,Number(v)));
      if (kind === 'progress') fills.set(name,value);
      for (const [mnemonic,...args] of expanded) nodes.push({mnemonic,args,offset,end});
    } else nodes.push({mnemonic, offset, end, args, operands});
  }
  if (kinds.size) {
    const styles = widgetStyles(kinds,fills).map(([mnemonic,...args]) => ({mnemonic,args,offset:0,end:3}));
    // Keep explicit project rules last so they can override the library defaults.
    nodes.splice(nodes.findIndex(node => node.mnemonic === 'Cs') < 0 ? nodes.length :
      nodes.findIndex(node => node.mnemonic === 'Cs'),0,...styles);
    if (nodes.length > limits.nodes) fail('006','Expanded component limit exceeded',0);
  }
  return nodes;
}
export function format(ir) {
  return '@A.' + ir.instructions.map(({mnemonic, args}) =>
    mnemonic + '{' + args.map(value => JSON.stringify(value)).join(',') + '}').join('');
}


