import {fail, sourceSpan} from './language.mjs';
import {initialState} from './runtime.mjs';
import {debugFunction} from './vm.mjs';

export function debugProgram(ir, fn, argument, actions) {
  if (!Array.isArray(actions) || actions.length > 128) fail('016', 'Expected up to 128 debugger actions.', null);
  const state = initialState(ir, {getItem: () => null}, 'vm-debug');
  if (!Number.isInteger(fn) || !state.functions[fn] || !Number.isSafeInteger(argument)) {
    fail('016', 'Expected a declared function and a safe integer argument.', null);
  }
  let session = debugFunction(state.functions, fn, argument, state.registers);
  const breakpoints = new Map();
  function attachSource(snapshot) {
    const span = index => ir.instructions[index] ? sourceSpan(ir.instructions[index]) : null;
    return {...snapshot, span: span(snapshot.instruction),
      frames: snapshot.frames.map(frame => ({...frame, span: span(frame.instruction)})),
      ...(snapshot.last ? {last: {...snapshot.last, span: span(snapshot.last.index)}} : {})};
  }
  const snapshots = [attachSource(session.inspect())];
  for (const [index, command] of actions.entries()) {
    let snapshot;
    try {
      if (command === 'restart') {
        session = debugFunction(state.functions, fn, argument, state.registers);
        for (const [point, condition] of breakpoints) session.setBreakpoint(point, true, condition);
        snapshot = session.inspect();
      } else if (command && Object.hasOwn(command,'seek') && Object.keys(command).length === 1) {
        snapshot = session.seek(command.seek);
      } else if (command && typeof command === 'object' && !Array.isArray(command) &&
          Object.keys(command).every(key => ['breakpoint','enabled','when'].includes(key)) && Object.hasOwn(command, 'breakpoint') && Object.hasOwn(command, 'enabled')) {
        session.setBreakpoint(command.breakpoint, command.enabled, command.when);
        if (command.enabled) breakpoints.set(command.breakpoint, command.when);
        else breakpoints.delete(command.breakpoint);
        snapshot = session.inspect();
      } else snapshot = command === 'inspect' ? session.inspect() : session.move(command);
    } catch (error) {
      fail('016', error.message, null, {path: '/' + index});
    }
    snapshots.push(attachSource(snapshot));
  }
  return {version: 1, function: fn, argument, snapshots};
}
