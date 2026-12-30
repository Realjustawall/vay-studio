import {fail} from './language.mjs';
import {synthesize} from './synthesis.mjs';
import {verify} from './verification.mjs';
import {limits} from './registry.mjs';

export const patchVersion = 1;
export function applyPatch(intent, patch, {policy = 'strict'} = {}) {
  synthesize(intent);
  if (!Array.isArray(patch) || patch.length !== 3 || patch[0] !== patchVersion || patch[1] !== intent.id ||
      !Array.isArray(patch[2]) || patch[2].length === 0 || patch[2].length > limits.nodes) {
    fail('015', 'Invalid patch envelope or target identity', null);
  }
  const draft = structuredClone(intent);
  const inverse = [];
  for (const [index, edit] of patch[2].entries()) {
    const path = '/2/' + index;
    if (!Array.isArray(edit) || edit.length !== 4 || ![0, 1].includes(edit[0])) {
      fail('015', 'Unsupported patch operation', null, {path});
    }
    const [opcode, id, expected, value] = edit;
    const collection = opcode === 0 ? draft.resources : draft.actions;
    const field = opcode === 0 ? 'text' : 'amount';
    const target = collection.find(entry => entry.id === id);
    if (!target || target[field] !== expected) fail('015', 'Stale or unknown patch target', null, {path});
    target[field] = value;
    inverse.unshift([opcode, id, value, expected]);
  }
  const result = synthesize(draft);
  const verification = verify(result.ir, {policy});
  if (!verification.accepted) fail('014', 'Verification rejected the patch', null, {report: verification});
  return {intent: draft, ...result, verification, inverse: [patchVersion, intent.id, inverse]};
}
