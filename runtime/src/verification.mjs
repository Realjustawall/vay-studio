import {fail, sourceSpan, validate} from './language.mjs';
import {maxStock} from './registry.mjs';
import {isCents, maxCents} from './math.mjs';
import {isStock, stockDelta} from './runtime.mjs';

export const engineVersion = 'xny-v/1';
export const policies = Object.freeze(['fast', 'strict', 'prove']);
export const stockGuards = Object.freeze({
  load: 'stock-load-domain',
  transition: 'stock-transition-range'
});
const approvedGuards = new Set([...Object.values(stockGuards), 'finite-number', 'nonzero-divisor', 'exact-cents', 'nonnegative-savings', 'vm-int-and-fuel']);

function interval(min, max) { return {min, max}; }
function inside(range, domain) {
  return range.min >= domain.min && range.max <= domain.max;
}
function stockContract(amount, mode) {
  const prior = interval(0, maxStock);
  const delta = stockDelta(amount, mode);
  const admitted = interval(Math.max(prior.min, -delta), Math.min(prior.max, maxStock - delta));
  const result = interval(admitted.min + delta, admitted.max + delta);
  const satisfiable = admitted.min <= admitted.max;
  return {prior, admitted, result, delta, satisfiable, preserved: satisfiable && inside(result, prior)};
}

export function verify(ir, {policy = 'fast', timeoutMs = Infinity} = {}) {
  if (!policies.includes(policy)) fail('010', 'Unknown verification policy', null, {expected: policies});
  if (!(timeoutMs >= 0)) fail('010', 'Invalid verification timeout', null);
  const started = performance.now();
  const checked = validate(ir.instructions);
  const mutable = new Set();
  for (const {mnemonic, args} of checked.instructions) {
    if (mnemonic === 'Ev') mutable.add(args[2]);
    if (mnemonic === 'B') mutable.add(args[0]);
    if (mnemonic === 'C' || mnemonic === 'H') mutable.add(args[2]);
  }
  const constants = new Map(checked.instructions.filter(instruction =>
    ['N', 'Y'].includes(instruction.mnemonic) && !mutable.has(instruction.register))
    .map(instruction => [instruction.register, instruction.args[0]]));
  const obligations = [];
  function record(index, property, status, details = {}) {
    const timedOut = status !== 'DISPROVED' && (timeoutMs === 0 || performance.now() - started > timeoutMs);
    obligations.push({instruction: index, property, engine: engineVersion,
      span: sourceSpan(ir.instructions[index]), status: timedOut ? 'TIMEOUT' : status,
      assumptions: [], ...(timedOut ? {} : details)});
  }
  checked.instructions.forEach(({mnemonic, args}, index) => {
    switch (mnemonic) {
      case 'Ev':
      case 'Ch':
      case 'Dv':
        record(index, 'function respects integer and execution bounds', 'UNKNOWN', {guard: 'vm-int-and-fuel'});
        break;
      case 'Nm':
      case 'B':
        record(index, 'finite numeric state', 'UNKNOWN', {guard: 'finite-number'});
        break;
      case 'H':
      case 'C': {
        if (args[3] === 3) {
          const value = constants.get(args[1]);
          if (value === 0) record(index, 'nonzero divisor', 'DISPROVED', {
            counterexample: {register: args[1], value}
          });
          else if (value !== undefined) record(index, 'nonzero divisor', 'PROVED', {value});
          else record(index, 'nonzero divisor', 'UNKNOWN', {guard: 'nonzero-divisor'});
        }
        record(index, mnemonic === 'H' ? 'exact rounded result is within the cents domain' : 'finite arithmetic result',
          'UNKNOWN', {guard: mnemonic === 'H' ? 'exact-cents' : 'finite-number'});
        break;
      }
      case 'E':
        record(index, 'initial savings are within range', isCents(args[1]) && args[1] >= 0 ? 'PROVED' : 'DISPROVED');
        record(index, 'persisted savings are checked before use', 'UNKNOWN', {guard: 'nonnegative-savings'});
        break;
      case 'R':
        record(index, 'savings update keeps balance within range', 'UNKNOWN', {
          guard: 'nonnegative-savings', range: {min: 0, max: maxCents}, exact: 'integer cents'
        });
        break;
      case 'K':
        record(index, 'initial stock is in range', isStock(args[1]) ? 'PROVED' : 'DISPROVED');
        record(index, 'persisted stock is in range before use', 'UNKNOWN', {guard: stockGuards.load});
        break;
      case 'M': {
        const {prior, admitted, result, delta, satisfiable, preserved} = stockContract(args[1], args[2]);
        record(index, 'admitted stock update preserves stock range', preserved ? 'PROVED' : 'UNSUPPORTED', {
          assumptions: ['old stock is in range', 'runtime admits only updates in range'],
          guard: stockGuards.transition, prior, admitted, result, delta, satisfiable
        });
        record(index, 'external stock state is checked before mutation', 'UNKNOWN', {guard: stockGuards.transition});
        break;
      }
    }
  });
  const result = obligations.map(item => {
    const guarded = item.status !== 'TIMEOUT' && item.status !== 'DISPROVED' &&
      approvedGuards.has(item.guard);
    const accepted = item.status !== 'DISPROVED' && (policy === 'fast' ||
      (item.status === 'PROVED' && (policy !== 'prove' || !guarded)) ||
      (policy === 'strict' && guarded));
    return {...item, guarded, accepted};
  });
  return {engine: engineVersion, policy, accepted: result.every(item => item.accepted), obligations: result};
}


