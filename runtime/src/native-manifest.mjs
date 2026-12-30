import {createHash} from 'node:crypto';
import {storageKey} from './runtime.mjs';
import {validate} from './language.mjs';

export function namespaceFor(ir) {
  return 'xny:' + createHash('sha256').update(JSON.stringify(ir)).digest('hex');
}
export function nativeManifest(ir) {
  const checked = validate(ir.instructions);
  const namespace = namespaceFor(checked);
  const declared = checked.instructions[0].mnemonic === 'A' ? checked.instructions[0].args[0] : null;
  const appId = (declared ? 'app-' + declared : 'ir-' + namespace.slice(4));
  const slots = checked.instructions.filter(op => ['E', 'K', 'P', 'Q'].includes(op.mnemonic)).map(op => ({
    key: storageKey(checked, op, namespace),
    kind: op.mnemonic === 'K' ? 'stock' : op.mnemonic === 'E' ? 'savings' : 'tasks',
    initial: ['K', 'E'].includes(op.mnemonic) ? String(op.args[1]) : '[]'
  }));
  const records = checked.instructions.flatMap(op => op.mnemonic === 'Db' ? [{slot: op.args[0], schema: op.args[1]}] : []);
  const mediaLocal = checked.capabilities.includes('media-local');
  const audioDeck = checked.instructions.some(op => op.mnemonic === 'Ak');
  return {version: 1, appId, slots, records, mediaLocal, audioDeck, filePicker: audioDeck || mediaLocal || checked.capabilities.includes('file-picker'),
    folderPicker: checked.capabilities.includes('folder-picker')};
}

