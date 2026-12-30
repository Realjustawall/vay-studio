export const uiName = /^[a-z][a-z0-9-]{0,31}$/;
export const uiDialogName = /^[a-z][a-z0-9-]{0,127}$/;
export const uiStorage = Object.freeze(['memory', 'local', 'url']);
export const dialogEdges = Object.freeze(['left', 'right', 'bottom', 'center']);
export const dialogId = name => 'xty-dialog-' + name;

export function uiStates(instructions) {
  const states = new Map();
  for (const {mnemonic, args: [name, initial, storage]} of instructions) {
    if (mnemonic === 'Iu') states.set(name, {initial, storage, values: new Set([initial])});
  }
  for (const {mnemonic, args: [, , name, value]} of instructions) {
    if (mnemonic === 'Ib') states.get(name)?.values.add(value);
  }
  return states;
}
