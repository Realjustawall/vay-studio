import {exactMath, floatMath, isCents, savingsMath} from './math.mjs';
import {collectFunctions, runFunction} from './vm.mjs';
import {maxStock} from './registry.mjs';

export const MAX_TASKS = 128;
export const MAX_TASK_LENGTH = 240;
export function readList(storage, key) {
  const raw = storage.getItem(key);
  if (raw === null) return [];
  if (raw.length > 200000) throw new Error('Saved task list is too large.');
  const items = JSON.parse(raw);
  if (!Array.isArray(items) || items.length > MAX_TASKS || !items.every(item =>
    Array.isArray(item) && item.length === 2 && typeof item[0] === 'string' &&
    item[0].length <= MAX_TASK_LENGTH && typeof item[1] === 'boolean')) {
    throw new Error('Saved task list is invalid.');
  }
  return items;
}

export function storageKey(ir, instruction, namespace) {
  if (instruction.mnemonic === 'P') return namespace + ':' + instruction.register;
  const kind = instruction.mnemonic === 'K' ? 'stock' : instruction.mnemonic === 'E' ? 'savings' : instruction.mnemonic === 'Kb' ? 'board' : 'list';
  return 'xny:id:' + ir.instructions[0].args[0] + ':1:' + kind + ':' + instruction.args[0];
}
export function isStock(value) {
  return Number.isInteger(value) && value >= 0 && value <= maxStock;
}
function readSavings(storage, key, initial) {
  const raw = storage.getItem(key);
  if (raw === null) return initial;
  if (!/^(?:0|[1-9][0-9]{0,12})$/.test(raw) || !isCents(Number(raw))) throw new Error('Invalid savings balance.');
  return Number(raw);
}
function readStock(storage, key, initial) {
  const raw = storage.getItem(key);
  if (raw === null) return initial;
  if (raw.length > 5 || !/^(?:0|[1-9][0-9]*)$/.test(raw) || !isStock(Number(raw))) {
    throw new Error('Saved stock is invalid.');
  }
  return Number(raw);
}
export function stockDelta(amount, mode) {
  return mode === 0 ? amount : -amount;
}
export function initialState(ir, storage, namespace) {
  const registers = [];
  const counters = {};
  const errors = {};
  const blocked = {};
  ir.instructions.forEach((instruction, index) => {
    const {mnemonic, args, register} = instruction;
    switch (mnemonic) {
      case 'Nm': counters[index] = args[0]; break;
      case 'D':
      case 'Y':
      case 'In':
      case 'I':
      case 'N': registers[register] = args[0]; break;
      case 'S': registers[register] = ''; break;
      case 'P':
      case 'Q':
      case 'K':
      case 'E':
        try {
          const key = storageKey(ir, instruction, namespace);
          registers[register] = mnemonic === 'K' ? readStock(storage, key, args[1]) :
            mnemonic === 'E' ? readSavings(storage, key, args[1]) : readList(storage, key);
        }
        catch {
          registers[register] = ['K', 'E'].includes(mnemonic) ? args[1] : [];
          blocked[register] = true;
          errors[register] = 'Saved data could not be loaded.';
        }
        break;
    }
  });
  return {registers, counters, errors, blocked, functions: collectFunctions(ir), error: ''};
}
export function transition(state, event) {
  const {registers, counters} = state;
  const {type, target, value} = event;
  const set = (next, also) => {
    const updated = registers.slice();
    updated[target] = next;
    if (also !== undefined) updated[also] = '';
    return {...state, registers: updated, error: ''};
  };
  const problem = error => ({...state, error});
  const validNumber = number => Number.isFinite(number) && Math.abs(number) <= Number.MAX_SAFE_INTEGER;
  switch (type) {
    case 'counter': {
      const next = event.mode ? value : counters[target] + value;
      if (!validNumber(next)) return problem('Number exceeds the supported range.');
      return {...state, counters: {...counters, [target]: next}, error: ''};
    }
    case 'storage-result': {
      const updated = set(value, event.clearInput && registers[event.input] === event.draft ? event.input : undefined);
      return {...updated, error: event.error ?? '', trace: event.trace ?? state.trace};
    }
    case 'report-error': return {...problem(event.message), trace: event.trace ?? state.trace};
    case 'invoke': {
      const result = runFunction(state.functions, event.fn, registers[event.input], registers);
      return result.error ? problem(result.error) : set(result.value);
    }
    case 'clear-error': return {...state, error: ''};
    case 'input': return set(value);
    case 'button': {
      if (!event.mode && !validNumber(registers[target])) return problem('Enter a valid number.');
      const next = event.mode ? value : registers[target] + value;
      return validNumber(next) ? set(next) : problem('Enter a valid number.');
    }
    case 'calculate':
    case 'calculate-exact':
    case 'save-money': {
      if (state.blocked[target]) return problem('Saved balance must be repaired before changes.');
      const left = registers[type === 'save-money' ? target : event.left];
      const right = registers[type === 'save-money' ? event.amount : event.right];
      const trace = type === 'save-money' ? savingsMath(left, right, event.mode) :
        (type === 'calculate' ? floatMath : exactMath)(left, right, event.operation);
      return trace.error ? {...problem(trace.error), trace} : {...set(trace.result), trace};
    }
    case 'stock': {
      if (state.blocked[target]) return problem('Saved stock must be repaired before changes.');
      const current = registers[target];
      const next = current + stockDelta(value, event.mode);
      return isStock(current) && isStock(next) ? set(next) : problem('Stock would exceed its allowed range.');
    }
    case 'add': {
      if (state.blocked[target]) return problem('Saved tasks must be repaired before changes.');
      const title = registers[event.input].trim();
      if (!title || title.length > MAX_TASK_LENGTH) return problem('Enter a task up to 240 characters.');
      if (registers[target].length >= MAX_TASKS) return problem('Task list is full.');
      return set([...registers[target], [title, false]], event.input);
    }
    case 'edit': {
      if (state.blocked[target]) return problem('Saved tasks must be repaired before changes.');
      const tasks = registers[target];
      const task = tasks[value];
      if (!task || task[0] !== event.expected) return problem('The task changed. Open it again to edit.');
      const title = event.title?.trim();
      if (!title || title.length > MAX_TASK_LENGTH) return problem('Enter a task up to 240 characters.');
      return set(tasks.map((entry, index) => index === value ? [title, entry[1]] : entry));
    }
    case 'toggle': return state.blocked[target] ? state : set(registers[target].map(([title, done], index) =>
      index === value ? [title, !done] : [title, done]));
    case 'remove': return state.blocked[target] ? state : set(registers[target].filter((_, index) => index !== value));
    default: return state;
  }
}




