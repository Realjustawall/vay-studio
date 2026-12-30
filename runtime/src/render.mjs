import {mountScene} from './scene-runtime.mjs';
import React, {useEffect, useReducer, useRef, useState, useId} from 'react';
import {isIconSource} from './icon-pattern.mjs';
import {UiGlyph} from './ui-glyph.mjs';
import {dialogId} from './ui-interaction-spec.mjs';
import {namedElement} from './authored-css.mjs';
import {ChartView} from './chart-view.mjs';
import {previewPaths} from './chart-data.mjs';
import {FilePreview} from './file-preview.mjs';
import {AnalysisView} from './analysis-view.mjs';
import {AudioLibrary} from './audio-library-view.mjs';
import {authoredSurface} from './ui-authoring.mjs';
import {NavigationShell} from './navigation-view.mjs';
import {DirectPlayer, ProgramImage} from './direct-media-view.mjs';
import {hasCustomFont} from './asset-reference.mjs';
import {StudioPanel, StudioTabs} from './studio-components.mjs';
import {SplitPane} from './split-pane.mjs';
import {MediaWorkspace} from './media-view.mjs';
import {DebugView} from './vm-debug-view.mjs';
import {RecordAlert, RecordView} from './record-view.mjs';
import {FolderView} from './folder-view.mjs';
import {CsvGrid} from './data-grid.mjs';
import {callHostAction} from './host-connection.mjs';
import {runFunction} from './vm.mjs';
import {defaults, themeAttributes} from './themes.mjs';
import {fontForProgram} from './typography.mjs';
import BoardView from './board-view.mjs';
import MatrixView from './matrix-view.mjs';
import {fromCents, toCents} from './math.mjs';
import {commitEvent} from './native-client.mjs';
import {initialState, MAX_TASK_LENGTH, storageKey, transition} from './runtime.mjs';

const h = React.createElement;
function Scene({attrs,shape,color,label}) {
  const ref = useRef(null);
  useEffect(() => mountScene(ref.current,shape,color),[shape,color]);
  return h('canvas',{...attrs,ref,className:'xny-3d-scene '+(attrs.className??''),
    role:'img',tabIndex:0,'aria-label':label},label);
}

function DesignIcon({supply, label}) {
  if (!isIconSource(supply)) return null;
  return h('span', {className: 'xny-design-icon', style: {maskImage: 'url(' + supply + ')', WebkitMaskImage: 'url(' + supply + ')'},
    ...(label ? {role: 'img', 'aria-label': label} : {'aria-hidden': true})});
}
const symbols = ['+', '−', '×', '÷'];
function DecimalInput({label, value, onValue}) {
  const [draft, setDraft] = useState(fromCents(value));
  return h('label', null, label, h('input', {inputMode: 'decimal', maxLength: 18, value: draft,
    onChange: event => {
      const text = event.target.value;
      setDraft(text);
      onValue(toCents(text));
    }
  }));
}
function MathTrace({trace}) {
  const answer = trace?.error ?? (trace ? String(trace.result) : '');
  const operands = trace?.operands.map(value => trace.mode === 'Float64' ? (value ?? '—') : fromCents(value));
  return h('details', {className: 'math-trace'}, h('summary', null, 'Math debugger'),
    trace ? h(React.Fragment, null,
      h('p', {className: 'trace-result'}, trace.mode + ' · ' + operands.join(' ' + trace.operator + ' ') + ' → ' +
        (trace.mode === 'Float64' || trace.error ? answer : fromCents(trace.result))),
      h('ul', {className: 'trace-checks'}, trace.checks.map(check =>
        h('li', {key: check.id}, (check.passed ? 'Pass · ' : 'Fail · ') + check.id.replaceAll('-', ' ')))),
      trace.derivation && h('p', null, trace.derivation.numerator + ' / ' + trace.derivation.divisor +
        ' cents · remainder ' + trace.derivation.remainder + ' · ' + trace.derivation.rule))
      : h('p', null, 'Run a calculation to inspect its checks.'));
}
function SavingsHistory({storage, slot, balance, label}) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!storage.history) return;
    let active = true;
    storage.history(slot).then(result => {
      if (active) { setRows(result); setError(false); }
    }, () => { if (active) setError(true); });
    return () => { active = false; };
  }, [storage, slot, balance, attempt]);
  if (!storage.history) return h('p', null, 'Balance history is available in Windows and Android builds.');
  const dates = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'short'});
  return h('section', {'aria-label': label}, h('h2', null, label),
    h('button', {type: 'button', onClick: () => retry(value => value + 1)}, 'Refresh history'),
    error ? h('p', {role: 'alert'}, 'Balance history could not be loaded.')
      : rows === null ? h('p', {role: 'status'}, 'Loading history.')
      : rows.length === 0 ? h('p', null, 'No balance movements yet.')
      : h('ul', null, rows.map(({before, after, time}, index) => h('li', {key: index},
        h('div', null, h('strong', null, (after >= before ? 'Deposit ' : 'Withdrawal ') + fromCents(Math.abs(after - before))),
          h('div', null, dates.format(time))),
        h('span', null, fromCents(after))))));
}
function TaskList({target, input, tasks, draft, busy, dispatch}) {
  const [query, setQuery] = useState('');
  const [edit, setEdit] = useState(null);
  const matches = tasks.flatMap(([title, done], index) =>
    title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) ? [{title, done, index}] : []);
  return h('section', {className: 'task-list'},
    h('form', {onSubmit: event => {
      event.preventDefault();
      dispatch({type: 'add', target, input});
    }}, h('label', null, 'Task', h('input', {required: true, maxLength: MAX_TASK_LENGTH, value: draft,
      onChange: event => dispatch({type: 'input', target: input, value: event.target.value})
    })), h('button', {type: 'submit', disabled: busy}, 'Add')),
    tasks.length > 0 && h('label', null, 'Search tasks', h('input', {type: 'search', maxLength: MAX_TASK_LENGTH,
      value: query, onChange: event => setQuery(event.target.value)})),
    h('ul', null, matches.map(({title, done, index}) => h('li', {key: index},
      edit?.index === index && edit.expected === title ? h('form', {onSubmit: event => {
        event.preventDefault();
        dispatch({type: 'edit', target, value: index, expected: title, title: edit.title});
        setEdit(null);
      }}, h('label', null, 'Edit task', h('input', {required: true, maxLength: MAX_TASK_LENGTH, value: edit.title,
        onChange: event => setEdit({...edit, title: event.target.value})})),
        h('button', {type: 'submit', disabled: busy || !edit.title.trim()}, 'Save'),
        h('button', {type: 'button', onClick: () => setEdit(null)}, 'Cancel'))
        : h(React.Fragment, null,
          h('label', null, h('input', {type: 'checkbox', disabled: busy, checked: done,
            onChange: () => dispatch({type: 'toggle', target, value: index})}), title),
          h('div', null,
            h('button', {type: 'button', disabled: busy, onClick: () => setEdit({index, expected: title, title})}, 'Edit'),
            h('button', {type: 'button', disabled: busy, onClick: () => {
              setEdit(null);
              dispatch({type: 'remove', target, value: index});
            }}, 'Delete')))))),
    tasks.length > 0 && matches.length === 0 && h('p', {role: 'status'}, 'No matching tasks.'));
}
class HostBoundary extends React.Component {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() {
    return this.state.failed ? h('p', {role: 'alert'}, 'The host component could not render.') : this.props.children;
  }
}
function ForecastChart({label, functions, fn, value, registers, persian}) {
  const values = Array.from({length: 8}, (_, index) => {
    const input = Number.isSafeInteger(value) ? value + index : value;
    return {input, output: runFunction(functions, fn, input, registers).value};
  });
  const samples = values.filter(item => Number.isSafeInteger(item.output));
  const min = Math.min(0, ...samples.map(item => item.output));
  const max = Math.max(0, ...samples.map(item => item.output));
  const scale = max - min || 1;
  return h('figure', {className: 'forecast-chart'},
    h('figcaption', null, h('h2', null, label), h('span', null, persian ? 'ورودی و نتیجهٔ مدل' : 'Input and model output')),
    samples.length ? h('div', {className: 'forecast-plot', role: 'list', 'aria-label': label},
      ...values.map(({input, output}, index) => h('div', {
        key: index, role: 'listitem', className: 'forecast-column' + (index === 0 ? ' current' : ''),
        title: input + ' → ' + (output ?? '—')
      }, h('span', {className: 'forecast-value'}, output ?? '—'),
      h('span', {className: 'forecast-bar', 'aria-hidden': true,
        style: {'--bar': output === undefined ? '0%' : (Math.max(4, (output - min) / scale * 100)) + '%'}}),
      h('span', {className: 'forecast-axis'}, input))))
      : h('p', {role: 'status'}, persian ? 'برای نمایش پیش‌بینی، یک عدد صحیح وارد کنید.' : 'Enter a valid integer to see the forecast.'));
}
function Dialog({label, children, persian}) {
  const title = useId();
  const dialog = useRef(null);
  const trigger = useRef(null);
  return h('div', null,
    h('button', {type: 'button', ref: trigger, onClick: () => dialog.current.showModal()}, label),
    h('dialog', {ref: dialog, 'aria-labelledby': title, onClose: () => trigger.current.focus()},
      h('h2', {id: title}, label), children,
      h('button', {type: 'button', onClick: () => dialog.current.close()}, persian ? 'بستن' : 'Close')));
}
function Persistent({items, storage, name, blocked}) {
  const [error, setError] = useState('');
  useEffect(() => {
    if (blocked) return;
    try {
      storage.setItem(name, JSON.stringify(items));
      setError('');
    } catch { setError('Changes could not be saved on this device.'); }
  }, [items, storage, name, blocked]);
  return error ? h('p', {role: 'alert'}, error) : null;
}
export function App({ir, namespace, storage, host, platform, artwork, icons, programAssets = {}, css = ''}) {
  const [state, update] = useReducer(transition, ir, value => initialState(value, storage, namespace));
  const {registers, counters} = state;
  const locale = ir.instructions.find(op => op.mnemonic === 'Ln');
  const persian = locale?.args[0].split('-')[0] === 'fa';
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  function dispatch(event) {
    if (event.type === 'connect') {
      if (pending.current) return;
      const action = host?.actions.get(event.name);
      if (!action) { update({type: 'report-error', message: 'Connection is unavailable.'}); return; }
      pending.current = true;
      setBusy(true);
      callHostAction(action, registers[event.input]).then(
        value => update({type: 'input', target: event.target, value}),
        () => update({type: 'report-error', message: 'The connection could not return a valid result.'})
      ).finally(() => { pending.current = false; setBusy(false); });
      return;
    }
    const durable = storage.commit && ['add', 'edit', 'remove', 'toggle', 'stock', 'save-money'].includes(event.type);
    if (!durable) { update(event); return; }
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    commitEvent(storage, ir, namespace, state, event).then(update, () => {
      update({type: 'report-error', message: 'Changes could not be saved.'});
    }).finally(() => {
      pending.current = false;
      setBusy(false);
    });
  }
  const [activePage, setPage] = useState(0);
  const project = ir.capabilities.includes('web-modules');
  const elementNames = name => {
    const attrs = namedElement(name);
    return project ? {...attrs, className: attrs['data-xny-el']} : attrs;
  };
  if ((typeof VAY_VIEW_Mu === 'undefined' || VAY_VIEW_Mu) && ir.instructions.some(op => op.mnemonic === 'Mu')) {
    return h(AudioLibrary, {ir, assets: programAssets, namespace, storage, css});
  }
  const button = (label, event, key = label) =>
    h('button', {type: 'button', disabled: busy, onClick: () => dispatch(event), key}, label);
  const nodes = ir.instructions.map((instruction, index) => {
    const {mnemonic, args, register} = instruction;
    const [a, b, c, d, e] = args;
    switch (mnemonic) {
      case 'Nm': {
        const action = (label, value, mode = 0) => button(label, {type: 'counter', target: index, value, mode});
        return h('section', {key: index, className: 'counter'},
          h('output', {'aria-label': 'Count'}, counters[index]),
          h('div', {className: 'actions'}, action('−' + c, -c), action('+' + b, b), action('Reset', d, 1)));
      }
      case 'El': return h(a, {key: index, ...elementNames(b)}, c);
      case 'Ib': return (typeof XNY_INTERACTION === 'undefined' || XNY_INTERACTION) && h('button', {key:index,type:'button',...elementNames(a),
        'aria-pressed':false,'data-xty-set':c,'data-xty-value':d}, b);
      case 'Io': return (typeof XNY_INTERACTION === 'undefined' || XNY_INTERACTION) && h('button', {key:index,type:'button',...elementNames(a),
        'aria-haspopup':'dialog','aria-expanded':false,'data-xty-open':c}, b);
      case 'Ix': return h('span',{key:index,...elementNames(a)},h(DesignIcon,{supply:icons?.[b],label:c}));
      case 'Bi': return h('button',{key:index,type:'button',...elementNames(a),
        'data-xty-icon-mode':String(d),'aria-label':b,title:d ? undefined : b},
        h(DesignIcon,{supply:icons?.[c]}),d ? h('span',{'data-xty-icon-label':''},b) : null);
      case 'Bu': return h('button', {key: index, type: 'button', ...elementNames(a)}, b);
      case 'Fd': return h('input', {key: index, type: a, ...elementNames(b), 'aria-label': c,
        ...(a === 'checkbox' ? {defaultChecked: d === 'true'} : {defaultValue: d})});
      case 'Ot': return h('div', {key: index, ...elementNames(a), 'data-xty-outlet': true, role: 'region', 'aria-label': b});
      case 'Tx': return h('p', {key: index, className: 'xny-copy'}, a);
      case 'Pr': {
        const progress = Number.isFinite(registers[a]) ? Math.max(0, Math.min(100, registers[a])) : 0;
        return h('label', {key: index, className: 'xny-meter'}, b + ' · ' + progress + '%',
          h('progress', {value: progress, max: 100}));
      }
      case 'Vm': return (typeof VAY_VIEW_Vm === 'undefined' || VAY_VIEW_Vm) &&
        h(DebugView, {key: index, functions: state.functions, entry: a, source: b, registers, title: c});
      case 'Dv': {
        const result = runFunction(state.functions, a, registers[b], registers);
        return h('div', {key: index, className: 'decimal-output', role: 'group', 'aria-label': c},
          h('span', {className: 'output-label', 'aria-hidden': true}, c),
          h('span', {role: 'status'}, result.error ?? result.value));
      }
      case 'Rc': {
        const Component = host?.components.get(a);
        return Component ? h(HostBoundary, {key: index},
          h(React.Suspense, {fallback: h('p', {role: 'status'}, 'Loading component.')},
            h(Component, {value: registers[b]}))) : h('p', {key: index, role: 'alert'}, 'Component unavailable.');
      }
      case 'Ax': return button(d, {type: 'connect', name: a, input: b, target: c}, index);
      case 'Ev': return button(d, {type: 'invoke', fn: a, input: b, target: c}, index);
      case 'Bg': return h('span', {key: index, className: 'xny-design-badge', 'data-tone': a}, b);
      case 'Bt': return h('a', {key: index, className: 'xny-action-link', 'data-variant': b, href: d},
        h(DesignIcon, {supply: icons?.[a]}), h('span', null, c));
      case 'Li': return h('a', {key: index, href: b, className: 'xny-link', dir: 'auto'}, a);
      case 'T': return h('h1', {key: index}, a);
      case 'Ic': return h(DesignIcon, {key: index, supply: icons?.[a], label: b});
      case 'Hi': return h('header', {key: index, className: 'studio-heading xny-icon-header'},
        h('div', {className: 'xny-header-mark'}, h(DesignIcon, {supply: icons?.[a]})),
        h('div', null, h('h1', null, b), c && h('p', null, c)));
      case 'Sb': return h('aside', {key: index, className: 'xny-callout', 'data-tone': a},
        h('strong', null, b), h('p', null, c));
      case 'Hd': return h('header', {key: index, className: 'studio-heading'},
        h('h1', null, a), h('p', null, b));
      case 'Zr': return (typeof XNY_SCENE === 'undefined' || XNY_SCENE) &&
        h(Scene,{key:index,attrs:elementNames(a),shape:b,color:c,label:d});
      case 'Ct': return (typeof VAY_VIEW_Ct === 'undefined' || VAY_VIEW_Ct) &&
        (typeof XNY_VISUALS === 'undefined' || XNY_VISUALS) && programAssets[b] &&
        h(ChartView, {key:index,title:a,path:b,entry:programAssets[b],xName:c,series:d,mode:e});
      case 'Pv': return (typeof VAY_VIEW_Pv === 'undefined' || VAY_VIEW_Pv) &&
        (typeof XNY_VISUALS === 'undefined' || XNY_VISUALS) &&
        h(FilePreview, {key:index,title:a,paths:previewPaths(b),assets:programAssets});
      case 'An': return (typeof VAY_VIEW_An === 'undefined' || VAY_VIEW_An) &&
        h(AnalysisView, {key:index,title:a,path:b,entry:programAssets[b]});
      case 'Ms': return (typeof VAY_VIEW_Ms === 'undefined' || VAY_VIEW_Ms) &&
        h(MediaWorkspace, {key: index, title: a, description: b, platform, artwork: c ? artwork : ''});
      case 'Al': {
        if (typeof VAY_VIEW_Al !== 'undefined' && !VAY_VIEW_Al) return null;
        const table = ir.instructions.find(op => op.register === a);
        return h(RecordAlert, {key: index, slot: table.args[0], schema: table.args[1], appId: ir.instructions[0].args[0],
          storage, column: b, limit: c, title: d});
      }
      case 'Ed': {
        if (typeof VAY_VIEW_Ed !== 'undefined' && !VAY_VIEW_Ed) return null;
        const table = ir.instructions.find(op => op.register === a);
        return h(RecordView, {key: index, slot: table.args[0], schema: table.args[1], appId: ir.instructions[0].args[0],
          storage, title: b, description: c});
      }
      case 'Fb': return (typeof VAY_VIEW_Fb === 'undefined' || VAY_VIEW_Fb) &&
        h(FolderView, {key: index, title: a});
      case 'Kb': return (typeof VAY_VIEW_Kb === 'undefined' || VAY_VIEW_Kb) &&
        h(BoardView, {key: index, title: b, columnSource: c, cardSource: d,
        storage, boardKey: storageKey(ir, instruction, namespace), persian, rtl: locale?.args[1] === 1});
      case 'Pi': return (typeof VAY_VIEW_Pi === 'undefined' || VAY_VIEW_Pi) &&
        h(ProgramImage, {key: index, entry: programAssets[a], description: b, caption: c, persian});
      case 'Av': return (typeof VAY_VIEW_Av === 'undefined' || VAY_VIEW_Av) &&
        h(DirectPlayer, {key: index, entry: programAssets[a], title: b, poster: programAssets[c], persian});
      case 'Mx': return (typeof VAY_VIEW_Mx === 'undefined' || VAY_VIEW_Mx) &&
        h(MatrixView, {key: index, dimension: a, preferredEngine: b, title: c, persian});
      case 'Tb': return (typeof VAY_VIEW_Tb === 'undefined' || VAY_VIEW_Tb) &&
        h(CsvGrid, {key: index, title: a});
      case 'Ch': return (typeof VAY_VIEW_Ch === 'undefined' || VAY_VIEW_Ch) &&
        h(ForecastChart, {key: index, label: c, functions: state.functions, fn: a, value: registers[b], registers, persian});
      case 'Mt': return h('div', {key: index, className: 'studio-metric', role: 'group', 'aria-label': b},
        h('span', {'aria-hidden': true}, b), h('strong', {role: 'status'}, registers[a] ?? '—'));
      case 'In':
      case 'I':
        return h('label', {key: index}, mnemonic === 'In' ? b : 'Number ' + (register + 1), h('input', {
          type: 'number', step: mnemonic === 'In' ? '1' : 'any', value: registers[register] ?? '',
          onChange: event => dispatch({type: 'input', target: register,
            value: Number.isFinite(event.target.valueAsNumber) ? event.target.valueAsNumber : null})
        }));
      case 'D': return h(DecimalInput, {key: index, label: b, value: registers[register],
        onValue: value => dispatch({type: 'input', target: register, value})});
      case 'F': return h('div', {key: index, className: 'decimal-output', role: 'group', 'aria-label': b},
        h('span', {className: 'output-label', 'aria-hidden': true}, b),
        h('span', {role: 'status'}, fromCents(registers[a])));
      case 'H': return button(symbols[d], {type: 'calculate-exact', left: a, right: b, target: c, operation: d}, index);
      case 'U': {
        const owner = ir.instructions.find(op => op.register === a);
        return h(SavingsHistory, {key: index, storage, slot: storageKey(ir, owner, namespace),
          balance: registers[a], label: b});
      }
      case 'J': return (typeof VAY_VIEW_J === 'undefined' || VAY_VIEW_J) &&
        h(MathTrace, {key: index, trace: state.trace});
      case 'R': return button(d, {type: 'save-money', target: a, amount: b, mode: c}, index);
      case 'V': return h('output', {key: index, 'aria-label': 'Result'}, registers[a] ?? '—');
      case 'C': return button(symbols[d], {type: 'calculate', left: a, right: b, target: c, operation: d}, index);
      case 'B': return button(c ? 'Set ' + b : (b >= 0 ? '+' : '') + b,
        {type: 'button', target: a, value: b, mode: c}, index);
      case 'W': return h('output', {key: index, 'aria-label': b}, registers[a]);
      case 'M': return button(d, {type: 'stock', target: a, value: b, mode: c}, index);
      case 'P':
      case 'Q':
      case 'K':
      case 'E':
        return h(React.Fragment, {key: index},
          state.errors[register] && h('p', {role: 'alert'}, state.errors[register]),
          !storage.commit && h(Persistent, {items: registers[register], storage, name: storageKey(ir, instruction, namespace), blocked: state.blocked[register]}));
      case 'L': return h(TaskList, {key: index, target: a, input: b, tasks: registers[a],
        draft: registers[b], busy, dispatch});
      default: return null;
    }
  });
  const prelude = [];
  const pages = [];
  const frames = [];
  const append = element => {
    if (element != null) (frames.at(-1)?.children ?? pages.at(-1)?.children ?? prelude).push(element);
  };
  ir.instructions.forEach(({mnemonic, args}, index) => {
    if (mnemonic === 'G') pages.push({label: args[0], children: []});
    else if (['Gr', 'Md', 'Sp', 'Dc', 'Ag', 'Pn', 'Ts', 'Bx', 'Ig', 'Id'].includes(mnemonic)) {
      frames.push({mnemonic, args, value: args[0], orientation: args[1], children: [], key: index,
        ...(mnemonic === 'Ts' ? {panels: [], tabLabel: args[1]} : {})});
    } else if (mnemonic === 'Sr') {
      const frame = frames.at(-1);
      frame.first = frame.children;
      frame.children = [];
    } else if (mnemonic === 'Ta') {
      const frame = frames.at(-1);
      frame.panels.push({label: frame.tabLabel, children: frame.children});
      frame.tabLabel = args[0];
      frame.children = [];
    } else if (mnemonic === 'Ge') {
      const {mnemonic: group, args: groupArgs, value, orientation, first, children, key, panels, tabLabel} = frames.pop();
      if (group === 'Bx') {
        append(h(value, {key, ...elementNames(orientation)}, ...children));
        return;
      }
      if ((typeof XNY_INTERACTION === 'undefined' || XNY_INTERACTION) && group === 'Ig') {
        append(h(value,{key,...elementNames(orientation),hidden:true,
          'data-xty-when':groupArgs[2],'data-xty-value':groupArgs[3]},...children));
        return;
      }
      if ((typeof XNY_INTERACTION === 'undefined' || XNY_INTERACTION) && group === 'Id') {
        const id = dialogId(orientation);
        const names = elementNames(value);
        append(h('dialog',{...names,key,id,className:'xny-interaction-dialog ' + (names.className ?? ''),
          'data-xty-dialog':orientation,'data-edge':groupArgs[3],'aria-labelledby':id+'--title'},
        h('header',null,h('h2',{id:id+'--title'},groupArgs[2]),
          h('button',{type:'button',autoFocus:true,'data-xty-close':'',
            'aria-label':persian ? 'بستن پنل' : 'Close panel'},h(UiGlyph,{name:'close'}))),...children));
        return;
      }
      if ((typeof VAY_VIEW_Ts === 'undefined' || VAY_VIEW_Ts) && group === 'Ts') {
        panels.push({label: tabLabel, children});
        append(h(StudioTabs, {key, label: value, panels, rtl: locale?.args[1] === 1}));
        return;
      }
      if ((typeof VAY_VIEW_Pn === 'undefined' || VAY_VIEW_Pn) && group === 'Pn') {
        append(h(StudioPanel, {key, icon: h(DesignIcon, {supply: icons?.[value]}),
          tone: orientation, title: groupArgs[2], description: groupArgs[3]}, children));
        return;
      }
      append(group === 'Sp' ? h(SplitPane, {key, initial: value, orientation, first, second: children}) :
        group === 'Md' ? h(Dialog, {key, label: value, persian}, ...children) :
        group === 'Ag' ? h('div', {key, className: 'xny-group xny-adaptive-grid',
          style: {'--grid-min': value + 'rem', '--grid-columns': orientation}}, ...children) :
        group === 'Dc' ? h('details', {key, className: 'xny-disclosure'},
          h('summary', null, h(DesignIcon, {supply: icons?.[value]}), orientation),
          h('div', null, ...children)) :
        h('div', {key, className: 'xny-group xny-group-' + value}, ...children));
    } else append(nodes[index]);
  });
  const selectPage = index => { setPage(index); dispatch({type: 'clear-error'}); };
  const nav = pages.length ? h('nav', {'aria-label': persian ? 'صفحه‌ها' : 'Pages'}, pages.map(({label}, index) =>
    h('button', {key: index, type: 'button', 'aria-current': index === activePage ? 'page' : undefined,
      onClick: () => selectPage(index)}, label))) : null;
  const standaloneMedia = prelude.length === 1 && pages.length === 0 && ir.instructions.some(op => op.mnemonic === 'Ms');
  const standaloneAnalysis = prelude.length === 1 && pages.length === 0 && ir.instructions.some(op => op.mnemonic === 'An');
  const standaloneRecords = pages.length === 0 && ir.instructions.some(op => ['Ed', 'Al'].includes(op.mnemonic));
  const theme = ir.instructions.find(op => op.mnemonic === 'Th');
  const localeProps = locale ? {lang: locale.args[0], dir: ['ltr', 'rtl', 'auto'][locale.args[1]]} : {};
  const font = fontForProgram(ir, locale?.args[0]);
  const surface = themeAttributes(theme?.args ?? defaults);
  const canvas = ir.instructions.some(op => op.mnemonic === 'Cn');
  const customStyle = ir.instructions.some(op => op.mnemonic === 'Cs');
  const shell = standaloneAnalysis ? ' xny-analysis-shell' : !theme && standaloneMedia ? ' xny-media-shell' :
    !theme && standaloneRecords ? ' xny-records-shell' : '';
  const content = !canvas && !standaloneAnalysis && theme && prelude.length ? [h('div', {className: 'studio-prelude', key: 'p'}, ...prelude)] : prelude;
  const sections = pages.map(({label, children}, index) =>
    h('section', {key: index, 'aria-label': label, hidden: index !== activePage}, ...children));
  const alert = state.error && h('p', {role: 'alert'}, state.error);
  const navigation = ir.instructions.find(op => op.mnemonic === 'Nv')?.args;
  const authored = ir.instructions.find(op => op.mnemonic === 'Ux')?.args;
  const attributes = {...surface, ...localeProps, 'data-xny-ui': authored ? true : undefined,
    style: authored ? {...surface.style, ...authoredSurface(authored, programAssets)} : surface.style, className: canvas ? 'xny-canvas' : surface.className + shell,
    'data-xny-style': customStyle || undefined,
    'data-xny-font': font?.key, 'data-xny-custom-font': hasCustomFont(ir) || undefined};
  if ((typeof VAY_VIEW_Nv !== 'undefined' && !VAY_VIEW_Nv) || !navigation) return h('main', attributes, ...content, nav, ...sections, alert);
  const logo = ir.instructions.find(op => op.mnemonic === 'Nl' || op.mnemonic === 'Ni');
  const mark = logo?.mnemonic === 'Ni' ? h(DesignIcon, {supply: icons?.[logo.args[0]], label: logo.args[1]}) :
    logo && programAssets[logo.args[0]] ? h('img', {src: programAssets[logo.args[0]].source, alt: logo.args[1], decoding: 'async'}) : null;
  return h('main', {...attributes, 'data-navigation': true},
    h(NavigationShell, {position: navigation[0], mode: navigation[1], title: navigation[2], mark,
      pages, active: activePage, onSelect: selectPage, direction: localeProps.dir ?? 'auto', persian},
    ...content, ...sections, alert));
}





