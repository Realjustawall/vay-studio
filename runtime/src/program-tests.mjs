import {fail} from './language.mjs';
import {initialState} from './runtime.mjs';
import {runFunction} from './vm.mjs';

export function testFunctions(ir, cases) {
  if (!Array.isArray(cases) || cases.length < 1 || cases.length > 256) {
    fail('013', 'Function tests require an array of 1–256 cases.', null);
  }
  const {functions, registers} = initialState(ir, {getItem: () => null});
  return cases.map((entry, index) => {
    const path = '/' + index;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
        Object.keys(entry).some(key => !['function', 'input', 'value', 'error'].includes(key))) {
      fail('013', 'Invalid function test shape.', null, {path});
    }
    const {function: fn, input, value, error} = entry;
    if (!Number.isInteger(fn) || fn < 0 || fn >= functions.length || !Number.isSafeInteger(input)) {
      fail('013', 'Expected a declared function and a safe integer input.', null, {path});
    }
    const expectsError = Object.hasOwn(entry, 'error');
    if (expectsError ? Object.hasOwn(entry, 'value') || typeof error !== 'string' || !error.length
      : !Number.isSafeInteger(value)) {
      fail('013', 'Expected one integer value or error message.', null, {path});
    }
    const result = runFunction(functions, fn, input, registers);
    return {
      function: fn, input, expected: expectsError ? {error} : {value},
      actual: result.error ? {error: result.error} : {value: result.value},
      passed: expectsError ? result.error === error : result.value === value
    };
  });
}
