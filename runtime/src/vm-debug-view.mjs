import React, {useId, useRef, useState} from 'react';
import {debugFunction} from './vm.mjs';

const h = React.createElement;
const moveLabels = {back: 'Step back', continue: 'Continue', into: 'Step into', over: 'Step over', out: 'Step out'};
const operatorNames = ['Add', 'Subtract', 'Multiply', 'Divide', 'Remainder', 'Less than', 'Equal', 'Greater than', 'Minimum', 'Maximum'];
const stepLabel = (op, args) => op === 'Op' ? operatorNames[args[0]] : op + '{' + args.join(',') + '}';
const stackText = values => values?.length ? values.join('  →  ') : values ? 'Empty' : '—';

export function DebugView({functions, entry, source, registers, title}) {
  const identity = useId();
  const makeSession = () => debugFunction(functions, entry, registers[source], registers);
  const session = useRef(null);
  if (!session.current) session.current = makeSession();
  const [snapshot, setSnapshot] = useState(() => session.current.inspect());
  const input = useRef(registers);
  const [breakpoints, setBreakpoints] = useState(() => new Set());
  const [conditions, setConditions] = useState(new Map());
  const [highWater, setHighWater] = useState(0);
  const [visible, setVisible] = useState(entry);
  const paused = snapshot.state === 'paused';
  const frame = snapshot.frames.at(-1);
  function restart() {
    input.current = registers;
    session.current = makeSession();
    for (const point of breakpoints) session.current.setBreakpoint(point, true, conditions.get(point));
    setSnapshot(session.current.inspect());
    setHighWater(0);
    setVisible(entry);
  }
  function move(command) {
    const next = typeof command === 'number' ? session.current.seek(command) : session.current.move(command);
    setHighWater(previous => Math.max(previous, next.steps));
    setSnapshot(next);
    if (next.frames.length) setVisible(next.frames.at(-1).function);
  }
  function toggle(index, enabled) {
    session.current.setBreakpoint(index, enabled, conditions.get(index));
    setBreakpoints(current => {
      const updated = new Set(current);
      if (enabled) updated.add(index);
      else updated.delete(index);
      return updated;
    });
  }
  function configure(index, change) {
    const next = new Map(conditions);
    const condition = {field:'hit', op:'ge', value:1, ...next.get(index), ...change};
    if (!Number.isSafeInteger(condition.value)) return;
    if (condition.field) next.set(index,condition);
    else next.delete(index);
    session.current.setBreakpoint(index, true, next.get(index));
    setConditions(next);
  }
  const status = paused ? snapshot.reason === 'breakpoint' ? 'Paused at breakpoint' : 'Paused' :
    snapshot.state === 'finished' ? 'Result ' + snapshot.value : 'Execution stopped';
  return h('section', {className: 'vm-debugger', 'aria-labelledby': identity},
    h('header', {className: 'vm-debugger-head'}, h('h2', {id: identity}, title),
      h('div', {className: 'vm-debugger-status'}, h('span', {role: 'status', 'aria-label': 'Execution state'}, status),
        h('span', null, snapshot.steps + (snapshot.steps === 1 ? ' instruction' : ' instructions')))),
    h('div', {className: 'vm-debugger-controls', role: 'group', 'aria-label': 'Execution controls'},
      Object.entries(moveLabels).map(([command, label]) => h('button', {key: command, type: 'button',
        disabled: command === 'back' ? !snapshot.steps : !paused || (command === 'out' && snapshot.frames.length < 2),
        onClick: () => move(command)}, label)),
      h('button', {type: 'button', onClick: restart}, 'Restart')),
    highWater > 0 && h('label', {className:'vm-timeline'}, 'Replay',
      h('input', {type:'range', min:0, max:highWater, value:snapshot.steps,
        onChange:event => move(Number(event.target.value))}),
      h('span', null, snapshot.steps + ' / ' + highWater)),
    [...breakpoints].map(index => {
      const condition = conditions.get(index);
      return h('div', {key:index,className:'vm-condition'},
        h('span', null, 'Break at ' + index),
        h('select', {'aria-label':'Condition at ' + index, value:condition?.field ?? '',
          onChange:event => configure(index,{field:event.target.value})},
          Object.entries({'':'Always',top:'Stack top',argument:'Argument',depth:'Call depth',hit:'Hit count'})
            .map(([value,label]) => h('option',{key:value,value},label))),
        condition && h('select', {'aria-label':'Comparison at ' + index,value:condition.op,
          onChange:event => configure(index,{op:event.target.value})},
          Object.entries({eq:'=',ne:'!=',lt:'<',le:'<=',gt:'>',ge:'>='})
            .map(([value,label]) => h('option',{key:value,value},label))),
        condition && h('input',{type:'number','aria-label':'Value at ' + index,defaultValue:condition.value,
          onChange:event => configure(index,{value:event.target.valueAsNumber}),
          onBlur:event => { event.target.value = String(condition.value); }}));
    }),
    registers !== input.current && paused && h('p', {className: 'vm-debugger-notice'}, 'Input changed. Restart to use the current registers.'),
    snapshot.state === 'error' && h('p', {role: 'alert'}, snapshot.error),
    h('div', {className: 'vm-debugger-layout'},
      h('section', {className: 'vm-debugger-code', 'aria-label': 'Executable instructions'},
        h('label', null, h('span', {id: identity + '-function'}, 'View function'),
          h('select', {'aria-labelledby': identity + '-function', value: visible,
            onChange: event => setVisible(Number(event.target.value))},
            functions.map((_, index) => h('option', {key: index, value: index}, 'Function ' + index)))),
        h('ol', null, functions[visible].map(({op, index}) => {
          const selected = (paused || snapshot.state === 'error') && frame?.function === visible && snapshot.instruction === index;
          return h('li', {key: index, 'aria-current': selected ? 'step' : undefined},
            h('label', {className: 'vm-breakpoint'},
              h('input', {type: 'checkbox', 'aria-label': 'Breakpoint at instruction ' + index, checked: breakpoints.has(index),
                onChange: event => toggle(index, event.target.checked)}),
              h('span', {'aria-hidden': true}, '●')),
            h('span', {className: 'vm-instruction-index'}, index),
            h('code', null, op.mnemonic + '{' + op.args.join(',') + '}'),
            h('span', {className: 'vm-current-instruction'}, selected ? snapshot.state === 'error' ? 'Fault' : 'Next' : ''));
        }))),
      h('section', {className: 'vm-debugger-inspector', 'aria-label': 'Execution inspection'},
        h('h3', null, 'Call stack'),
        snapshot.frames.length ? h('ol', {'aria-label': 'Call stack'}, snapshot.frames.slice().reverse().map((entryFrame, index) =>
          h('li', {key: entryFrame.function + ':' + index},
            h('strong', null, 'Function ' + entryFrame.function),
            h('span', null, 'Argument ' + entryFrame.parameter),
            h('code', {'aria-label': 'Operand stack for function ' + entryFrame.function}, stackText(entryFrame.values))))) :
          h('p', null, 'No active frames.'),
        snapshot.last && h('div', {className: 'vm-debugger-last'},
          h('h3', null, 'Last instruction'),
          h('p', null, stepLabel(snapshot.last.op, snapshot.last.args), ' · ', snapshot.last.index),
          h('dl', null,
            h('div', null, h('dt', null, 'Before'), h('dd', {'aria-label': 'Operands before the last instruction'}, stackText(snapshot.last.before))),
            h('div', null, h('dt', null, 'After'), h('dd', {'aria-label': 'Operands after the last instruction'}, stackText(snapshot.last.after))))))));
}
