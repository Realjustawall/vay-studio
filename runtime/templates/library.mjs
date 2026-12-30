import {format, validate} from '../src/language.mjs';
import {byName} from '../src/registry.mjs';
import {registers, dashboards} from './records.mjs';
import {calculators} from './calculators.mjs';
import {boards, budgets, files, studios} from './workflows.mjs';

const operators = new Map([['+', 0], ['-', 1], ['*', 2], ['/', 3], ['%', 4], ['min', 8], ['max', 9]]);
const styles = {
  Registers: [11, 1, 0, 1], Dashboards: [20, 3, 1, 2], Calculators: [1, 1, 0, 1],
  Checklists: [4, 2, 0, 1], Funds: [6, 2, 0, 1], Files: [19, 2, 0, 1], Studios: [3, 2, 0, 2]
};
const boardExtras = {
  'shift-handoff': ['records','Handoff register','shift-id:t!,operator:t,anchor:d,priority:q,complete:b'],
  'field-trip-plan': ['records','Travel roster','name:t,group:t,seat:q,checked-in:b,notes:t?'],
  'kitchen-prep': ['quantity','Prepared units',60],
  'event-runbook': ['records','Venue requests','request:t!,area:t,scheduled:d,requestor:t,closed:b'],
  'release-checklist': ['records','Release approvals','build:t!,platform:t,remaining:q,accepted:b'],
  'client-onboarding': ['records','Account contacts','account:t!,owner:t,contact:t,start:d,approved:b'],
  'weekly-practice': ['quantity','Practice minutes',120],
  'repair-customer-care': ['folder','Service documents'],
  'garden-planning': ['csv','Planting data'],
  'volunteer-checkin': ['records','Assigned shifts','shift:t!,volunteer:t,role:t,start:d,confirmed:b']
};
function builder({id, title, summary, glyph, category, palette}, icon) {
  const ops = [];
  let register = 0;
  let storage = 0;
  let functions = 0;
  function emit(mnemonic, ...args) {
    ops.push({mnemonic, args});
    return byName.get(mnemonic).returns ? register++ : undefined;
  }
  function page(label) { emit('G', label); }
  function table(schema, label, description = '') {
    const ref = emit('Db', storage++, schema);
    emit('Ed', ref, label, description);
    return ref;
  }
  function tasks(label) {
    emit('Tx', label);
    const list = emit('Q', storage++);
    emit('L', list, emit('S'));
  }
  function fn(body) {
    emit('Fn');
    body();
    emit('Re');
    return functions++;
  }
  const theme = styles[category].slice();
  if (palette !== undefined) theme[0] = palette;
  emit('A', 'tpl-' + id);
  emit('Th', ...theme);
  emit('Hi', icon(glyph), title, summary);
  return {emit, page, table, tasks, fn, finish: () => validate(ops), allocateSlot: () => storage++};
}
function template(category, [id, title, glyph, summary], acceptance, write, palette) {
  return {id, title, glyph, summary, category, acceptance, write, palette};
}

function recordTemplates() {
  const palette = [0, 1, 2, 4, 6, 7, 11, 14, 16, 19, 20, 21];
  return registers.map(([id, title, glyph, schema, summary], index) =>
    template('Registers', [id, title, glyph, summary], {type:'records',schema},
      app => app.table(schema, 'Records'), palette[index % palette.length]));
}
function dashboardTemplates() {
  return dashboards.map(([id, title, glyph, schema, summary, thresholds], index) =>
    template('Dashboards', [id, title, glyph, summary], {type:'records',schema,thresholds},
      ({emit, allocateSlot}) => {
        const ref = emit('Db', allocateSlot(), schema);
        emit('Gr', 2);
        for (const [field, limit, label] of thresholds) emit('Al', ref, field, limit, label);
        emit('Ge');
        emit('Ed', ref, 'Records', '');
      }, [20,19,15,7,10,3][index % 6]));
}
function calculatorTemplates(icon) {
  return calculators.map(([id, title, glyph, summary, result, inputs, formula, expected, view], index) =>
    template('Calculators', [id, title, glyph, summary], {type:'calculation',result,expected,inputs,formula},
      ({emit,fn}) => {
        emit('Gr', 2);
        const refs = new Map(inputs.map(([key, initial, label]) => [key, emit('In', initial, label)]));
        emit('Ge');
        const output = emit('N', 0);
        const primary = refs.get(inputs[0][0]);
        const operation = fn(() => {
          for (const token of formula) {
            if (typeof token === 'number') emit('Im', token);
            else if (operators.has(token)) emit('Op', operators.get(token));
            else if (refs.has(token)) {
              if (refs.get(token) === primary) emit('Pa');
              else emit('Ld', refs.get(token));
            } else throw new Error('Unrecognized formula term ' + token);
          }
        });
        emit('Gr', 0);
        emit('Mt', output, result);
        emit('Ev', operation, primary, output, 'Calculate');
        emit('Ge');
        if (view === 'chart') emit('Ch', operation, primary, 'Result across nearby input values');
        if (view === 'debug') {
          emit('Dc', icon('bug'), 'Step through the calculation');
          emit('Vm', operation, primary, 'Calculation debugger');
          emit('Ge');
        }
      }, [1,7,15,6,9,16,19,21][index % 8]));
}
function boardTemplates() {
  return boards.map(([id, title, glyph, summary, phases], index) =>
    template('Checklists', [id,title,glyph,summary], {type:'tasks',firstPage:phases[0]},
      app => {
        for (const phase of phases) { app.page(phase); app.tasks('Tasks'); }
        const [type, label, value] = boardExtras[id];
        app.page(label);
        if (type === 'records') app.table(value, label);
        if (type === 'folder') app.emit('Fb', label);
        if (type === 'csv') app.emit('Tb', label);
        if (type === 'quantity') {
          const valueRegister = app.emit('N', 0);
          app.emit('Mt', valueRegister, label);
          app.emit('B', valueRegister, Math.floor(value / 12), 0);
          app.emit('B', valueRegister, 0, 1);
        }
      }, [4,0,6,7,10,11,13,16,18,22][index]));
}
function budgetTemplates(icon) {
  return budgets.map(([id,title,glyph,summary,accounts,ledger,schema], index) =>
    template('Funds',[id,title,glyph,summary],{type:'funds',account:accounts[0][0]}, app => {
      for (const [label, cents] of accounts) {
        app.page(label);
        const balance = app.emit('E', app.allocateSlot(), cents);
        const amount = app.emit('D', 0, 'Amount');
        app.emit('F', balance, 'Balance');
        app.emit('Gr', 1);
        app.emit('R', balance, amount, 0, 'Deposit');
        app.emit('R', balance, amount, 1, 'Withdraw');
        app.emit('Ge');
        app.emit('U', balance, 'History');
        app.emit('Dc', icon('calculator'), 'Inspect exact amounts');
        app.emit('J');
        app.emit('Ge');
      }
      app.page(ledger);
      app.table(schema, ledger);
    },[6,8,2,4,10,15,16,21][index]));
}
function workspaces(collection,category) {
  const captions = {csv:'Data table',folder:'File explorer',board:'Review queue',records:'Review records',media:'Media library',vm:'Calculation'};
  return collection.map(([id,title,glyph,summary,tools,configuration],index) =>
    template(category,[id,title,glyph,summary],{type:tools[0]},app => {
      let sequence = tools;
      if (id === 'report-validation') {
        app.page('Workbench');
        app.emit('Sp', 48, 0);
        app.emit('Fb', 'Directory explorer');
        app.emit('Sr');
        app.emit('Tb', 'Import CSV');
        app.emit('Ge');
        sequence = ['board'];
      }
      for (const tool of sequence) {
        app.page(captions[tool]);
        if (tool === 'csv') app.emit('Tb', 'Import CSV');
        if (tool === 'folder') app.emit('Fb', 'Directory explorer');
        if (tool === 'board') app.tasks('Follow-up tasks');
        if (tool === 'records') app.table(configuration, 'Records');
        if (tool === 'media') app.emit('Ms', 'Local media', 'Import the material for this review.', id === 'audio-review' ? 1 : 0);
        if (tool === 'vm') {
          const input = app.emit('In', configuration[0], 'Units');
          const calculation = app.fn(() => {
            app.emit('Pa');
            app.emit('Im', configuration[1]);
            app.emit('Op', configuration[2]);
          });
          app.emit('Vm', calculation, input, 'Integer debugger');
        }
      }
    },[19,10,14,2,17,20][index]));
}

export function buildTemplateLibrary(index) {
  const outlines = new Map(index.filter(row => row.style === 'outline').map(row => [row.name, row]));
  function icon(name) {
    const row = outlines.get(name);
    if (!row) throw new Error('Template refers to an unknown icon: ' + name);
    return row.id;
  }
  const items = [...recordTemplates(), ...dashboardTemplates(), ...calculatorTemplates(icon), ...boardTemplates(),
    ...budgetTemplates(icon), ...workspaces(files,'Files'), ...workspaces(studios,'Studios')];
  if (items.length !== 100 || new Set(items.map(item => item.id)).size !== 100) throw new Error('Expected 100 distinct authored templates.');
  return items.map(({write,palette,...item}) => {
    const app = builder({...item,palette},icon);
    write(app);
    const ir = app.finish();
    return {...item, icon:icon(item.glyph), source:format(ir), ir};
  });
}
