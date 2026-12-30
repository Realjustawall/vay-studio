export const maxCents = 9000000000000;
const operators = ['+', '−', '×', '÷'];

export function isCents(value) {
  return Number.isSafeInteger(value) && Math.abs(value) <= maxCents;
}
export function toCents(input) {
  if (typeof input !== 'string' || input.length > 18 || !/^-?\d+(?:\.\d{0,2})?$/.test(input)) return null;
  const [whole, fraction = ''] = input.replace(/^-/, '').split('.');
  const magnitude = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (magnitude > BigInt(maxCents)) return null;
  return magnitude === 0n ? 0 : Number(input.startsWith('-') ? -magnitude : magnitude);
}
export function fromCents(value) {
  if (!isCents(value)) return '—';
  const magnitude = Math.abs(value);
  return (value < 0 ? '-' : '') + Math.floor(magnitude / 100) + '.' + String(magnitude % 100).padStart(2, '0');
}

function evaluate(mode, left, right, op, valid, compute, accept = valid, rangeError = 'Number exceeds the supported range.') {
  const trace = {mode, operands: [left ?? null, right ?? null], operator: operators[op], checks: []};
  function check(id, passed, error) {
    trace.checks.push({id, passed});
    if (!passed) trace.error = error;
    return passed;
  }
  if (!check('operands-in-domain', valid(left) && valid(right), 'Enter two valid numbers.')) return trace;
  if (op === 3 && !check('nonzero-divisor', right !== 0, 'Cannot divide by zero.')) return trace;
  const {result, rounded, derivation} = compute(left, right, op);
  if (derivation) trace.derivation = derivation;
  if (rounded !== undefined) trace.rounded = rounded;
  if (check('result-in-range', accept(result), rangeError)) trace.result = result === 0 ? 0 : result;
  return trace;
}

const validFloat = value => Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER;
export function floatMath(left, right, op) {
  return evaluate('Float64', left, right, op, validFloat, (a, b, operator) =>
    ({result: [() => a + b, () => a - b, () => a * b, () => a / b][operator]()}));
}

function integerMath(left, right, op) {
  const a = BigInt(left);
  const b = BigInt(right);
  let numerator = a;
  let divisor = 1n;
  if (op === 0) numerator = a + b;
  else if (op === 1) numerator = a - b;
  else if (op === 2) { numerator = a * b; divisor = 100n; }
  else { numerator = a * 100n; divisor = b; }
  if (divisor < 0) { numerator = -numerator; divisor = -divisor; }
  const remainder = numerator % divisor;
  const absolute = remainder < 0 ? -remainder : remainder;
  const truncated = numerator / divisor;
  const adjustment = absolute * 2n >= divisor ? (numerator < 0 ? -1n : 1n) : 0n;
  const cents = truncated + adjustment;
  return {result: cents >= -BigInt(maxCents) && cents <= BigInt(maxCents) ? Number(cents) : null,
    rounded: remainder !== 0n,
    derivation: {numerator: String(numerator), divisor: String(divisor), remainder: String(remainder),
      rule: 'nearest cent, ties away from zero', candidateCents: String(cents)}};
}

export function exactMath(left, right, op) {
  return evaluate('Exact cents', left, right, op, isCents, integerMath);
}
export function savingsMath(balance, amount, mode) {
  const precondition = {id: 'nonnegative-balance-and-positive-amount', passed:
    isCents(balance) && balance >= 0 && isCents(amount) && amount > 0};
  if (!precondition.passed) return {mode: 'Savings cents', operands: [balance ?? null, amount ?? null],
    operator: operators[mode], checks: [precondition], error: 'Enter a positive amount and check the saved balance.'};
  const trace = evaluate('Savings cents', balance, amount, mode, isCents, integerMath,
    result => isCents(result) && result >= 0, 'The change would put the balance outside its allowed range.');
  trace.checks.unshift(precondition);
  return trace;
}

