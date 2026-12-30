import {iconCount} from './icon-range.mjs';
import {numericRecordFields, recordSchema} from './record-schema.mjs';
import {palettes} from './themes.mjs';
import {fontProfiles} from './typography.mjs';
import {structureFits, advanceStructure} from './structure.mjs';
export {canFinish} from './structure.mjs';

const definitions = [
  [2, 'Nm', ['int', 'step', 'step', 'int'], null, 'state'],
  [3, 'T', ['text'], null, 'none'],
  [4, 'N', ['int'], 'number', 'state'],
  [5, 'I', ['int'], 'number', 'state'],
  [6, 'V', ['number'], null, 'none'],
  [7, 'C', ['number', 'number', 'number', 'operation'], null, 'state'],
  [8, 'P', [], 'list', 'storage'],
  [9, 'S', [], 'string', 'state'],
  [10, 'L', ['list', 'string'], null, 'storage'],
  [11, 'B', ['number', 'int', 'mode'], null, 'state'],
  [14, 'A', ['identity'], null, 'none', 'first'],
  [15, 'G', ['text'], null, 'none'],
  [16, 'Q', ['slot'], 'list', 'storage', 'identified'],
  [17, 'K', ['slot', 'quantity'], 'stock', 'storage', 'identified'],
  [18, 'W', ['stock', 'text'], null, 'none'],
  [19, 'M', ['stock', 'step', 'mode', 'text'], null, 'storage'],
  [22, 'D', ['int', 'text'], 'decimal-input', 'state'],
  [23, 'Y', ['int'], 'decimal', 'state'],
  [24, 'F', ['display-decimal', 'text'], null, 'none'],
  [25, 'H', ['decimal-value', 'decimal-value', 'decimal', 'operation'], null, 'state'],
  [26, 'J', [], null, 'none'],
  [27, 'E', ['slot', 'quantity'], 'savings', 'storage', 'identified'],
  [28, 'R', ['savings', 'decimal-value', 'mode', 'text'], null, 'storage'],
  [29, 'U', ['savings', 'text'], null, 'storage'],
  [30, 'Fn', [], null, 'none', 'function'],
  [31, 'Pa', [], null, 'none', 'push'],
  [32, 'Im', ['int'], null, 'none', 'push'],
  [33, 'Ld', ['number'], null, 'none', 'push'],
  [34, 'Op', ['vm-operation'], null, 'none', 'binary'],
  [35, 'Se', [], null, 'none', 'select'],
  [36, 'Ca', ['function'], null, 'none', 'unary'],
  [37, 'Rp', ['function', 'iterations'], null, 'none', 'unary'],
  [38, 'Re', [], null, 'none', 'return'],
  [39, 'Ev', ['function', 'number', 'number', 'text'], null, 'state'],
  [40, 'Dv', ['function', 'number', 'text'], null, 'none'],
  [41, 'Th', ['palette', 'layout', 'density', 'appearance'], null, 'none', 'theme'],
  [42, 'Gr', ['group'], null, 'none', 'open-group'],
  [43, 'Ge', [], null, 'none', 'close-group'],
  [44, 'Tx', ['text'], null, 'none'],
  [45, 'Md', ['text'], null, 'none', 'open-group'],
  [46, 'Pr', ['number', 'text'], null, 'none'],
  [47, 'Rc', ['identity', 'number'], null, 'host'],
  [48, 'Ax', ['identity', 'number', 'number', 'text'], null, 'host'],
  [49, 'Br', ['function', 'function'], null, 'none', 'binary'],
  [50, 'Wh', ['function', 'function', 'iterations'], null, 'none', 'unary'],
  [51, 'In', ['int', 'text'], 'number', 'state'],
  [52, 'Hd', ['text', 'text'], null, 'none'],
  [53, 'Ch', ['function', 'number', 'text'], null, 'none'],
  [54, 'Mt', ['number', 'text'], null, 'none'],
  [55, 'Tb', ['text'], null, 'file'],
  [56, 'Ln', ['identity', 'direction'], null, 'none', 'locale'],
  [57, 'Sp', ['split-share', 'mode'], null, 'none', 'open-group'],
  [58, 'Sr', [], null, 'none', 'separator'],
  [59, 'Fb', ['text'], null, 'folder'],
  [60, 'Ms', ['text', 'text', 'media-art'], null, 'media'],
  [61, 'Db', ['slot', 'schema'], 'table', 'records', 'identified'],
  [62, 'Ed', ['table', 'text', 'text'], null, 'none'],
  [63, 'Al', ['numeric-table', 'record-number', 'int', 'text'], null, 'none'],
  [64, 'Vm', ['function', 'number', 'text'], null, 'none'],
  [65, 'Ic', ['icon', 'text'], null, 'none'],
  [66, 'Hi', ['icon', 'text', 'text'], null, 'none'],
  [67, 'Sb', ['tone', 'text', 'text'], null, 'none'],
  [68, 'Dc', ['icon', 'text'], null, 'none', 'open-group'],
  [69, 'Ty', ['font-profile'], null, 'none', 'typography'],
  [70, 'Ag', ['grid-minimum', 'grid-columns'], null, 'none', 'open-group'],
  [71, 'Mx', ['matrix-dimension', 'compute-engine', 'text'], null, 'compute'],
  [72, 'Li', ['text', 'text'], null, 'none'],
  [73, 'Kb', ['slot', 'text', 'text', 'text'], null, 'board', 'identified'],
  [74, 'Pn', ['icon', 'tone', 'text', 'text'], null, 'none', 'open-group'],
  [75, 'Bg', ['tone', 'text'], null, 'none'],
  [76, 'Bt', ['icon', 'link-variant', 'text', 'text'], null, 'none'],
  [77, 'Ts', ['text', 'text'], null, 'none', 'open-group'],
  [78, 'Ta', ['text'], null, 'none', 'tab-separator'],
  [79, 'Nv', ['nav-position', 'nav-mode', 'text'], null, 'none', 'navigation'],
  [80, 'Nl', ['text', 'text'], null, 'assets', 'navigation-mark'],
  [81, 'Tf', ['text', 'font-weight', 'font-weight'], null, 'assets', 'direct-font'],
  [82, 'Pi', ['text', 'text', 'text'], null, 'assets'],
  [83, 'Av', ['text', 'text', 'text'], null, 'assets'],
  [84, 'Ni', ['icon', 'text'], null, 'none', 'navigation-mark'],
  [85, 'Mu', ['text', 'text', 'text', 'text'], null, 'music', 'audio-library'],
  [86, 'Tr', ['text', 'text', 'text', 'text', 'text'], null, 'assets', 'audio-track'],
  [87, 'Ux', ['ui-size', 'ui-size', 'text', 'percent'], null, 'assets', 'ui-surface'],
  [88, 'Px', ['text', 'text'], null, 'none', 'audio-position'],
  [89, 'Pc', ['text'], null, 'none', 'audio-controls'],
  [90, 'Cn', [], null, 'none', 'canvas'],
  [91, 'Bx', ['text', 'text'], null, 'none', 'open-group'],
  [92, 'El', ['text', 'text', 'text'], null, 'none'],
  [93, 'Cs', ['text', 'text', 'text'], null, 'assets', 'style-rule'],
  [94, 'Kf', ['text', 'percent', 'text'], null, 'none', 'style-rule'],
  [95, 'Ys', ['text'], null, 'module', 'web-module'],
  [96, 'Yj', ['text'], null, 'module', 'web-module'],
  [97, 'Yo', ['text', 'text'], null, 'module', 'web-module'],
  [98, 'Bu', ['text', 'text'], null, 'none'],
  [99, 'Fd', ['text', 'text', 'text', 'text'], null, 'none'],
  [100, 'Ot', ['text', 'text'], null, 'none'],
  [101, 'An', ['text', 'text'], null, 'assets'],
  [102, 'Ct', ['text', 'text', 'text', 'text', 'text'], null, 'assets'],
  [103, 'Pv', ['text', 'text'], null, 'preview'],
  [104, 'Iu', ['text', 'text', 'text'], null, 'interaction', 'ui-state'],
  [105, 'Ib', ['text', 'text', 'text', 'text'], null, 'interaction'],
  [106, 'Ig', ['text', 'text', 'text', 'text'], null, 'interaction', 'open-group'],
  [107, 'Id', ['text', 'text', 'text', 'text'], null, 'interaction', 'open-group'],
  [108, 'Io', ['text', 'text', 'text'], null, 'interaction'],
  [109, 'Ad', ['text', 'text', 'text', 'text', 'text'], null, 'deck'],
  [110, 'Ix', ['text', 'text', 'text'], null, 'none'],
  [111, 'Bi', ['text', 'text', 'text', 'icon-presentation'], null, 'none'],
  [112, 'Ak', [], null, 'deck', 'ui-state'],
  [113, 'Ya', ['text'], null, 'module', 'web-module'],
  [114, 'Zr', ['text', 'text', 'text', 'text'], null, 'scene']
];
export const registry = definitions.map(([id, mnemonic, operands, returns, effect, placement]) =>
  Object.freeze({id, mnemonic, operands: Object.freeze(operands), arity: operands.length,
    returns, placement, parent: 'A', children: Object.freeze([]), effect,
    capability: (effect === 'storage' || effect === 'board') ? 'local-storage' : effect === 'host' ? 'host-extension' : (effect === 'file' || effect === 'preview') ? 'file-picker' : effect === 'folder' ? 'folder-picker' : (effect === 'media' || effect === 'music') ? 'media-local' : effect === 'records' ? 'table-store' : effect === 'compute' ? 'local-compute' : effect === 'assets' ? 'program-assets' : effect === 'module' ? 'web-modules' : effect === 'interaction' ? 'ui-interaction' : effect === 'deck' ? 'audio-deck' : effect === 'scene' ? 'scene-3d' : null,
    platforms: Object.freeze(mnemonic === 'Ya' || mnemonic === 'Zr' ? ['web', 'linux'] : effect === 'host' ? ['react-host'] : effect === 'board' ? ['web', 'react-host'] : (mnemonic === 'Ak' || mnemonic === 'Ad' ? ['web', 'android'] : (['module', 'interaction'].includes(effect) || ['Mu', 'Tr', 'Px', 'Pc', 'An', 'Ct', 'Pv'].includes(mnemonic)) ? ['web'] : ['web', 'windows', 'android'])), since: id >= 113 ? '0.19' : id >= 110 ? '0.18' : id >= 109 ? '0.17' : id >= 104 ? '0.16' : id >= 102 ? '0.15' : id >= 101 ? '0.14' : id >= 95 ? '0.11' : id >= 90 ? '0.10' : id >= 85 ? '0.9' : id >= 79 ? '0.8' : id >= 74 ? '0.7' : id >= 73 ? '0.6' : id >= 69 ? '0.5' : id < 14 ? '0.1' : id < 22 ? '0.2' : id < 30 ? '0.3' : '0.4'}));
Object.freeze(registry);
export const byName = new Map(registry.map(op => [op.mnemonic, op]));
export const byId = new Map(registry.map(op => [op.id, op]));
export const appCapabilities = Object.freeze([...new Set(registry.map(op => op.capability).filter(
  name => name !== null && name !== 'host-extension'))]);
export const limits = Object.freeze({source: 4 * 1024 * 1024, nodes: 256, textBytes: 512});
export const maxStock = 32767;
export const identityChars = 'abcdefghijklmnopqrstuvwxyz0123456789-';
export const identityLimit = 48;
export const isIdentity = value => Boolean(value.length && value.length <= identityLimit &&
  [...value].every(char => identityChars.includes(char)));
export const isText = type => type === 'text' || type === 'identity' || type === 'schema';
export function createScope() {
  return {registers: [], tables: new Map(), slots: new Set(), identified: false, count: 0, stack: null, functions: 0, groups: [], themed: false, localized: false, typography: false, navigation: false, navMark: false, directFonts: [], audioCompatible: true, audioLibrary: false, audioTracks: 0, audioControls: false, uiSurface: false, canvas: false};
}
export function fits(op, scope) {
  if (!structureFits(op, scope, limits.nodes)) return false;
  return op.placement === 'first' ? scope.count === 0 :
    op.placement === 'identified' ? scope.identified : true;
}
export function declare(op, args, scope) {
  scope.count++;
  advanceStructure(op, scope);
  if (op.mnemonic === 'A') scope.identified = true;
  if (op.mnemonic === 'Tf') scope.directFonts.push([args[1], args[2]]);
  if (op.operands[0] === 'slot') scope.slots.add(args[0]);
  if (op.mnemonic === 'Db') scope.tables.set(scope.registers.length, recordSchema(args[1]));
  return op.returns ? scope.registers.push(op.returns) - 1 : null;
}
export function domain(type, scope, operands = []) {
  switch (type) {
    case 'numeric-table': return {values: [...scope.tables].flatMap(([index, fields]) => numericRecordFields(fields).length ? [index] : [])};
    case 'record-number': return {values: operands.length ? numericRecordFields(scope.tables.get(operands[0])) :
      [...new Set([...scope.tables.values()].flatMap(numericRecordFields))]};
    case 'function': return {values: Array.from({length: scope.functions}, (_, index) => index)};
    case 'icon': return {min: 0, max: iconCount - 1};
    case 'tone': return {min: 0, max: 3};
    case 'media-art': return {min: 0, max: 1};
    case 'split-share': return {min: 20, max: 80};
    case 'iterations': return {min: 1, max: 64};
    case 'vm-operation': return {min: 0, max: 9};
    case 'font-profile': return {min: 0, max: fontProfiles.length};
    case 'grid-minimum': return {min: 8, max: 32};
    case 'grid-columns': return {min: 1, max: 6};
    case 'matrix-dimension': return {min: 1, max: 1024};
    case 'compute-engine': return {min: 0, max: 2};
    case 'ui-size': return {min: 0, max: 48};
    case 'percent': return {min: 0, max: 100};
    case 'nav-position': return {min: 0, max: 3};
    case 'icon-presentation':
    case 'nav-mode': return {min: 0, max: 2};
    case 'font-weight': return {min: 100, max: 900};
    case 'link-variant': return {min: 0, max: 2};
    case 'palette': return {min: 0, max: palettes.length - 1};
    case 'layout': return {min: 0, max: 4};
    case 'direction':
    case 'density':
    case 'appearance': return {min: 0, max: 2};
    case 'group': return {min: 0, max: 5};
    case 'int': return {min: -32768, max: 32767};
    case 'step': return {min: 1, max: 32767};
    case 'operation': return {min: 0, max: 3};
    case 'mode': return {min: 0, max: 1};
    case 'slot': return {values: Array.from({length: 32}, (_, i) => i).filter(i => !scope.slots.has(i))};
    case 'quantity': return {min: 0, max: maxStock};
    case 'decimal-value': return {values: scope.registers.flatMap((kind, index) =>
      kind === 'decimal' || kind === 'decimal-input' ? [index] : [])};
    case 'display-decimal': return {values: scope.registers.flatMap((kind, index) =>
      kind === 'decimal' || kind === 'decimal-input' || kind === 'savings' ? [index] : [])};
    case 'identity':
    case 'schema':
    case 'text': return null;
    default: return {values: scope.registers.flatMap((kind, index) => kind === type ? [index] : [])};
  }
}





