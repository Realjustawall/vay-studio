import {fail, sourceSpan} from './language.mjs';
import {initialState, transition} from './runtime.mjs';
import {toCents} from './math.mjs';

export function debugMath(ir, events) {
  if (!Array.isArray(events) || events.length > 128) fail('016', 'Expected up to 128 math steps', null);
  const inputKinds = new Map(ir.instructions.filter(op => ['I', 'D'].includes(op.mnemonic))
    .map(op => [op.register, op.mnemonic]));
  let state = initialState(ir, {getItem: () => null}, 'math-debug');
  const steps = [];
  for (const [index, item] of events.entries()) {
    const path = '/' + index;
    if (!Array.isArray(item)) fail('016', 'Invalid math step', null, {path});
    if (item.length === 3 && item[0] === 0 && inputKinds.has(item[1])) {
      const decimal = inputKinds.get(item[1]) === 'D';
      const value = decimal ? toCents(item[2]) : item[2];
      if (!decimal && (typeof value !== 'number' || !Number.isFinite(value))) {
        fail('016', 'Floating input expects a finite JSON number', null, {path});
      }
      state = transition(state, {type: 'input', target: item[1], value});
      continue;
    }
    const op = item.length === 2 && item[0] === 1 && Number.isInteger(item[1]) ? ir.instructions[item[1]] : null;
    if (!op || !['C', 'H', 'R'].includes(op.mnemonic)) fail('016', 'Expected a math instruction index', null, {path});
    const [a, b, c, d] = op.args;
    const event = op.mnemonic === 'R' ? {type: 'save-money', target: a, amount: b, mode: c} :
      {type: op.mnemonic === 'C' ? 'calculate' : 'calculate-exact', left: a, right: b, target: c, operation: d};
    const before = state.registers[event.target];
    state = transition(state, event);
    steps.push({step: index, instruction: item[1], span: sourceSpan(op),
      before, after: state.registers[event.target], ...state.trace});
  }
  return {version: 1, persistence: 'simulation', steps};
}
