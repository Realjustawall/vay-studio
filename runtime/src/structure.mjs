const audioDeclarations = new Set(['A', 'Ln', 'Th', 'Ty', 'Tf', 'Ux', 'Cs', 'Kf', 'Ys', 'Yj', 'Yo', 'Ya']);
const effects = Object.freeze({push: [0, 1], binary: [2, 1], select: [3, 1], unary: [1, 1]});

export function structureFits(op, scope, limit) {
  const role = op.placement;
  const room = limit - scope.count - 1;
  const reserve = scope.groups.reduce((total, group) => total + (['Sp', 'Ts'].includes(group) ? 2 : 1), 0);
  if (room < 0) return false;
  if (role === 'canvas') return scope.audioCompatible && !scope.canvas && !scope.audioLibrary;
  if (role === 'web-module') return scope.stack === null && scope.groups.length === 0 &&
    (!scope.audioLibrary || scope.audioTracks > 0 || room > 0);
  if (role === 'style-rule') return scope.stack === null && scope.groups.length === 0 &&
    (!scope.audioLibrary || scope.audioTracks > 0 || room > 0);
  if (role === 'audio-library') return scope.audioCompatible && !scope.audioLibrary && room > 0;
  if (role === 'ui-state') return scope.stack === null && scope.groups.length === 0 && !scope.audioLibrary;
  if (op.mnemonic === 'Id' && scope.groups.includes('Id')) return false;
  if (role === 'ui-surface') return !scope.uiSurface && !scope.audioLibrary && !scope.groups.length && scope.stack === null;
  if (role === 'audio-position') return scope.audioLibrary && (scope.audioTracks > 0 || room > 0);
  if (role === 'audio-controls') return !scope.audioControls && scope.audioLibrary && (scope.audioTracks > 0 || room > 0);
  if (role === 'audio-track') return scope.audioLibrary;
  if (scope.audioLibrary) return false;
  if (scope.stack !== null) {
    if (role === 'return') return scope.stack === 1;
    const effect = effects[role];
    if (!effect || scope.stack < effect[0]) return false;
    const depth = scope.stack - effect[0] + effect[1];
    return depth <= 24 && room >= depth;
  }
  if (effects[role] || role === 'return') return false;
  if (role === 'function') return scope.groups.length === 0 && room >= 2;
  if (role === 'locale') return !scope.localized && scope.groups.length === 0;
  if (role === 'navigation') return !scope.navigation && scope.groups.length === 0;
  if (role === 'navigation-mark') return scope.navigation && !scope.navMark && scope.groups.length === 0;
  if (role === 'direct-font') return scope.groups.length === 0 && scope.directFonts.length < 4;
  if (role === 'typography') return !scope.typography && scope.groups.length === 0;
  if (role === 'theme') return !scope.themed && scope.groups.length === 0;
  if (role === 'open-group') return scope.groups.length < 8 &&
    room >= reserve + (['Sp', 'Ts'].includes(op.mnemonic) ? 2 : 1) && (op.mnemonic !== 'Md' || !scope.groups.includes('Md'));
  if (role === 'separator') return scope.groups.at(-1) === 'Sp';
  if (role === 'tab-separator') {
    const group = scope.groups.at(-1);
    return ['Ts', 'TsMore'].includes(group) && room >= reserve - Number(group === 'Ts');
  }
  if (role === 'close-group') return scope.groups.length > 0 && !['Sp', 'Ts'].includes(scope.groups.at(-1));
  if (op.mnemonic === 'G' && scope.groups.length) return false;
  return room >= reserve;
}

export function advanceStructure(op, scope) {
  const role = op.placement;
  if (!audioDeclarations.has(op.mnemonic)) scope.audioCompatible = false;
  if (role === 'audio-library') scope.audioLibrary = true;
  if (role === 'audio-track') scope.audioTracks++;
  if (role === 'audio-controls') scope.audioControls = true;
  if (role === 'ui-surface') scope.uiSurface = true;
  if (role === 'canvas') scope.canvas = true;
  if (role === 'function') scope.stack = 0;
  if (effects[role]) scope.stack += effects[role][1] - effects[role][0];
  if (role === 'return') { scope.stack = null; scope.functions++; }
  if (role === 'open-group') scope.groups.push(op.mnemonic);
  if (role === 'separator') scope.groups[scope.groups.length - 1] = 'SpRight';
  if (role === 'tab-separator') scope.groups[scope.groups.length - 1] = 'TsMore';
  if (role === 'close-group') scope.groups.pop();
  if (role === 'navigation') scope.navigation = true;
  if (role === 'navigation-mark') scope.navMark = true;
  if (role === 'typography') scope.typography = true;
  if (role === 'theme') scope.themed = true;
  if (role === 'locale') scope.localized = true;
}

export function canFinish(scope) {
  return scope.count > 0 && scope.stack === null && scope.groups.length === 0 &&
    (!scope.audioLibrary || scope.audioTracks > 0);
}
