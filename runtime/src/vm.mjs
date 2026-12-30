export const vmOps = Object.freeze({
  add: 0, subtract: 1, multiply: 2, divide: 3, remainder: 4, less: 5, equal: 6, greater: 7, min: 8, max: 9
});
const operators = [
  (a, b) => a + b, (a, b) => a - b, (a, b) => a * b, (a, b) => a / b, (a, b) => a % b,
  (a, b) => a < b ? 1n : 0n, (a, b) => a === b ? 1n : 0n, (a, b) => a > b ? 1n : 0n,
  (a, b) => a < b ? a : b, (a, b) => a > b ? a : b
];
const ceiling = BigInt(Number.MAX_SAFE_INTEGER);
const maxFuel = 4096;

export function collectFunctions(ir) {
  const functions = [];
  let body = null;
  for (const [index, op] of ir.instructions.entries()) {
    if (op.mnemonic === 'Fn') body = [];
    else if (op.mnemonic === 'Re') { functions.push(body); body = null; }
    else if (body) body.push({op, index});
  }
  return functions;
}

function execution(functions, number, arg, registers, pause) {
  let fuel = maxFuel;
  let instruction = null;
  const frames = [];
  const checked = value => {
    if (!Number.isSafeInteger(value)) throw new Error('Expected a safe integer.');
    return BigInt(value);
  };
  function* run(ref, parameter) {
    const stack = [];
    const frame = pause ? {function: ref, parameter, stack, instruction: null} : null;
    if (frame) frames.push(frame);
    for (const {op, index} of functions[ref]) {
      if (frame) { frame.instruction = index; yield {index, op}; }
      instruction = index;
      if (--fuel < 0) throw new Error('Function instruction budget exceeded.');
      const [a, b] = op.args;
      switch (op.mnemonic) {
        case 'Pa': stack.push(parameter); break;
        case 'Im': stack.push(BigInt(a)); break;
        case 'Ld': stack.push(checked(registers[a])); break;
        case 'Op': {
          const right = stack.pop();
          const left = stack.pop();
          if ((a === vmOps.divide || a === vmOps.remainder) && right === 0n) throw new Error('Cannot divide by zero.');
          const result = operators[a](left, right);
          if (result > ceiling || result < -ceiling) throw new Error('Integer range exceeded.');
          stack.push(result);
          break;
        }
        case 'Se': {
          const no = stack.pop();
          const yes = stack.pop();
          stack.push(stack.pop() === 0n ? no : yes);
          break;
        }
        case 'Ca': stack.push(yield* run(a, stack.pop())); break;
        case 'Rp': {
          let value = stack.pop();
          for (let i = 0; i < b; i++) value = yield* run(a, value);
          stack.push(value);
          break;
        }
        case 'Br': {
          const condition = stack.pop();
          stack.push(yield* run(condition === 0n ? b : a, stack.pop()));
          break;
        }
        case 'Wh': {
          let value = stack.pop();
          for (let i = 0; i < op.args[2] && (yield* run(a, value)) !== 0n; i++) value = yield* run(b, value);
          stack.push(value);
          break;
        }
        default: throw new Error('Invalid function body.');
      }
    }
    if (frame) frames.pop();
    return stack[0];
  }

  function* start() {
    try {
      if (!functions[number]) throw new Error('Unknown function.');
      const value = yield* run(number, checked(arg));
      return {value: Number(value), steps: maxFuel - fuel};
    } catch (error) {
      return {error: error.message, instruction, steps: Math.min(maxFuel, maxFuel - fuel)};
    }
  }

  const iterator = start();
  if (!pause) return {iterator};
  return {
    iterator,
    depth: () => frames.length,
    before: () => frames.at(-1).stack.map(Number),
    steps: () => maxFuel - fuel,
    stack: () => frames.map(frame => ({function: frame.function, instruction: frame.instruction,
      parameter: Number(frame.parameter), values: frame.stack.map(Number)}))
  };
}

export function runFunction(functions, number, arg, registers, {debug = false} = {}) {
  const machine = execution(functions, number, arg, registers, debug);
  let tick = machine.iterator.next();
  if (!debug) return tick.value;
  const trace = [];
  while (!tick.done) {
    const {index, op} = tick.value;
    if (machine.steps() < maxFuel) trace.push({index, op: op.mnemonic, before: machine.before()});
    tick = machine.iterator.next();
  }
  return {...tick.value, trace};
}

export function debugFunction(functions, number, arg, registers) {
  const machine = execution(functions, number, arg, registers.slice(), true);
  let tick = machine.iterator.next();
  let reason = 'start';
  let last = null;
  const points = new Set();
  const executable = new Set(functions.flatMap(body => body.map(line => line.index)));

  function inspect() {
    if (tick.done) return {state: tick.value.error ? 'error' : 'finished', ...tick.value,
      frames: tick.value.error ? machine.stack() : [], last};
    return {state: 'paused', reason, instruction: tick.value.index, steps: machine.steps(), frames: machine.stack(), last};
  }
  function executeStep() {
    const {index, op} = tick.value;
    const before = machine.before();
    const depth = machine.depth();
    tick = machine.iterator.next();
    last = {index, op: op.mnemonic, args: op.args.slice(), before,
      after: tick.done ? (tick.value.error ? null : [tick.value.value]) :
        machine.depth() === depth ? machine.before() : null};
  }
  return {
    inspect,
    setBreakpoint(index, active) {
      if (!executable.has(index) || typeof active !== 'boolean') throw new Error('Expected an executable instruction breakpoint.');
      if (active) points.add(index);
      else points.delete(index);
    },
    move(command) {
      if (!['into', 'over', 'out', 'continue'].includes(command)) throw new Error('Unknown debugger command.');
      if (tick.done) return inspect();
      if (command === 'continue' && reason !== 'breakpoint' && points.has(tick.value.index)) {
        reason = 'breakpoint';
        return inspect();
      }
      const depth = machine.depth();
      reason = 'step';
      do {
        executeStep();
        if (tick.done || command === 'into') break;
        if (points.has(tick.value.index)) { reason = 'breakpoint'; break; }
        if (command === 'over' && machine.depth() <= depth) break;
        if (command === 'out' && machine.depth() < depth) break;
      } while (!tick.done);
      return inspect();
    }
  };
}
