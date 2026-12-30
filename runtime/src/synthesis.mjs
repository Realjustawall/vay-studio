import {fail, validate} from './language.mjs';
import {limits} from './registry.mjs';
import {recordSchema} from './record-schema.mjs';

export const synthesisVersion = 1;
function invalid(path, message) {
  fail('013', message, null, {path});
}
function shape(value, fields, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(path, 'Expected object');
  for (const key of Object.keys(value)) {
    if (!fields.includes(key)) invalid(path + '/' + key, 'Unsupported field');
  }
  for (const key of fields) {
    if (!Object.hasOwn(value, key)) invalid(path + '/' + key, 'Required field is missing');
  }
  return value;
}
function sequence(value, path) {
  if (!Array.isArray(value) || value.length > limits.nodes) invalid(path, 'Expected bounded array');
  return value.entries();
}
function name(value, path) {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(value)) invalid(path, 'Expected symbolic name');
  return value;
}
function kind(value, choices, path) {
  if (!choices.includes(value)) invalid(path, 'Expected ' + choices.join(' or '));
  return value;
}
function insert(map, key, value, path) {
  if (map.has(key)) invalid(path, 'Duplicate symbolic name');
  map.set(key, value);
}
function get(map, key, path) {
  if (!map.has(key)) invalid(path, 'Unknown reference');
  return map.get(key);
}
export function synthesize(input) {
  const optional = ['inputs', 'calculations', 'tables'].filter(key => input && Object.hasOwn(input, key));
  const graph = shape(input, ['version', 'id', 'capabilities', 'resources', 'entities', 'actions', 'queries', 'views', ...optional], '');
  if (graph.version !== synthesisVersion) invalid('/version', 'Unsupported graph version');
  const capabilities = Array.from(sequence(graph.capabilities, '/capabilities'), ([i, value]) =>
    kind(value, ['local-storage', 'media-local', 'folder-picker', 'table-store'], '/capabilities/' + i));
  if (new Set(capabilities).size !== capabilities.length) invalid('/capabilities', 'Duplicate capability');
  const resources = new Map();
  for (const [i, entry] of sequence(graph.resources, '/resources')) {
    const path = '/resources/' + i;
    const resource = shape(entry, ['id', 'text'], path);
    if (typeof resource.text !== 'string' || !resource.text.trim() || !resource.text.isWellFormed() ||
        Buffer.byteLength(resource.text) > limits.textBytes) invalid(path + '/text', 'Expected bounded nonblank Unicode text');
    insert(resources, name(resource.id, path + '/id'), resource.text, path + '/id');
  }

  const nodes = [];
  const mappings = [];
  function emit(mnemonic, args, path) {
    if (nodes.length >= limits.nodes) invalid(path, 'Operator expansion exceeds instruction limit');
    mappings.push({instruction: nodes.length, path});
    nodes.push({mnemonic, args, offset: nodes.length});
  }
  emit('A', [graph.id], '/id');

  const entities = new Map();
  let register = 0;
  for (const [i, entry] of sequence(graph.entities, '/entities')) {
    const path = '/entities/' + i;
    const type = kind(entry?.kind, ['tasks', 'stock', 'savings'], path + '/kind');
    const entity = shape(entry, type !== 'tasks' ? ['id', 'kind', 'slot', 'initial'] : ['id', 'kind', 'slot'], path);
    const ref = register++;
    insert(entities, name(entity.id, path + '/id'), {type, ref}, path + '/id');
    const opcode = {stock: 'K', tasks: 'Q', savings: 'E'}[type];
    emit(opcode, type !== 'tasks' ? [entity.slot, entity.initial] : [entity.slot], path);
  }

  const tables = new Map();
  for (const [i, entry] of sequence(graph.tables ?? [], '/tables')) {
    const path = '/tables/' + i;
    const table = shape(entry, ['id', 'slot', 'schema'], path);
    const fields = recordSchema(table.schema);
    if (!fields) invalid(path + '/schema', 'Invalid table schema');
    insert(tables, name(table.id, path + '/id'), {ref: register++, fields}, path + '/id');
    emit('Db', [table.slot, table.schema], path);
  }

  const queries = new Map();
  for (const [i, entry] of sequence(graph.queries, '/queries')) {
    const path = '/queries/' + i;
    const type = kind(entry?.kind, ['tasks', 'stock', 'savings', 'history'], path + '/kind');
    const query = shape(entry, type !== 'tasks' ? ['id', 'kind', 'entity', 'label'] : ['id', 'kind', 'entity'], path);
    const entity = get(entities, query.entity, path + '/entity');
    if (entity.type !== (type === 'history' ? 'savings' : type)) invalid(path + '/entity', 'Incompatible entity type');
    const label = type !== 'tasks' ? get(resources, query.label, path + '/label') : null;
    insert(queries, name(query.id, path + '/id'), {entity, label, type}, path + '/id');
  }

  const inputs = new Map();
  const placedInputs = new Map();
  for (const [i, entry] of sequence(graph.inputs ?? [], '/inputs')) {
    const path = '/inputs/' + i;
    const input = shape(entry, ['id', 'initial', 'label'], path);
    const label = get(resources, input.label, path + '/label');
    insert(inputs, name(input.id, path + '/id'), [input.initial, label], path + '/id');
  }

  const calculations = new Map();
  const arithmetic = ['add', 'subtract', 'multiply', 'divide'];
  for (const [i, entry] of sequence(graph.calculations ?? [], '/calculations')) {
    const path = '/calculations/' + i;
    const calc = shape(entry, ['id', 'left', 'right', 'result', 'label', 'operations'], path);
    get(inputs, calc.left, path + '/left');
    get(inputs, calc.right, path + '/right');
    const operations = Array.from(sequence(calc.operations, path + '/operations'), ([j, value]) =>
      arithmetic.indexOf(kind(value, arithmetic, path + '/operations/' + j)));
    if (!operations.length || operations.length !== new Set(operations).size) {
      invalid(path + '/operations', 'Expected distinct arithmetic operations');
    }
    const label = get(resources, calc.label, path + '/label');
    insert(calculations, name(calc.id, path + '/id'), {...calc, operations, label}, path + '/id');
  }

  const actions = new Map();
  for (const [i, entry] of sequence(graph.actions, '/actions')) {
    const path = '/actions/' + i;
    const operation = kind(entry?.kind, ['receive', 'ship', 'deposit', 'withdraw'], path + '/kind');
    const money = operation === 'deposit' || operation === 'withdraw';
    const action = shape(entry, ['id', 'kind', 'entity', money ? 'input' : 'amount', 'label'], path);
    const mode = operation === 'receive' || operation === 'deposit' ? 0 : 1;
    const entity = get(entities, action.entity, path + '/entity');
    if (entity.type !== (money ? 'savings' : 'stock')) invalid(path + '/entity', 'Incompatible action entity type');
    if (money) get(inputs, action.input, path + '/input');
    else if (!Number.isInteger(action.amount) || action.amount < 1 || action.amount > 32767) {
      invalid(path + '/amount', 'Expected a positive signed 16-bit integer');
    }
    const label = get(resources, action.label, path + '/label');
    insert(actions, name(action.id, path + '/id'), {entity, amount: action.amount, input: action.input, money, mode, label}, path + '/id');
  }

  if (!graph.views?.length) invalid('/views', 'At least one view is required');
  for (const [i, entry] of sequence(graph.views, '/views')) {
    const path = '/views/' + i;
    const view = shape(entry, ['label', 'items'], path);
    if (!view.items?.length) invalid(path + '/items', 'At least one view item is required');
    emit('G', [get(resources, view.label, path + '/label')], path + '/label');
    for (const [j, value] of sequence(view.items, path + '/items')) {
      const itemPath = path + '/items/' + j;
      const item = shape(value, value?.kind === 'debug' ? ['kind'] : value?.kind === 'media' ?
        ['kind', 'ref', 'description', 'artwork'] : value?.kind === 'table' ?
          ['kind', 'ref', 'title', 'description'] : value?.kind === 'threshold' ?
            ['kind', 'ref', 'field', 'limit', 'label'] : ['kind', 'ref'], itemPath);
      switch (kind(item.kind, ['heading', 'query', 'action', 'debug', 'input', 'calculation', 'media', 'folder', 'table', 'threshold'], itemPath + '/kind')) {
        case 'heading':
          emit('T', [get(resources, item.ref, itemPath + '/ref')], itemPath);
          break;
        case 'media': {
          const artwork = ['none', 'field-recorder'];
          emit('Ms', [get(resources, item.ref, itemPath + '/ref'),
            get(resources, item.description, itemPath + '/description'),
            artwork.indexOf(kind(item.artwork, artwork, itemPath + '/artwork'))], itemPath);
          break;
        }
        case 'table':
          emit('Ed', [get(tables, item.ref, itemPath + '/ref').ref,
            get(resources, item.title, itemPath + '/title'), get(resources, item.description, itemPath + '/description')], itemPath);
          break;
        case 'threshold': {
          const table = get(tables, item.ref, itemPath + '/ref');
          const index = table.fields.findIndex(field => field.name === item.field);
          if (index < 0 || !'qim'.includes(table.fields[index].type)) invalid(itemPath + '/field', 'Expected a numeric table column');
          emit('Al', [table.ref, index, item.limit, get(resources, item.label, itemPath + '/label')], itemPath);
          break;
        }
        case 'folder':
          emit('Fb', [get(resources, item.ref, itemPath + '/ref')], itemPath);
          break;
        case 'debug':
          emit('J', [], itemPath);
          break;
        case 'input':
          insert(placedInputs, item.ref, register++, itemPath + '/ref');
          emit('D', get(inputs, item.ref, itemPath + '/ref'), itemPath);
          break;
        case 'calculation': {
          const calc = get(calculations, item.ref, itemPath + '/ref');
          const left = get(placedInputs, calc.left, itemPath + '/ref');
          const right = get(placedInputs, calc.right, itemPath + '/ref');
          const output = register++;
          emit('Y', [calc.result], itemPath);
          emit('F', [output, calc.label], itemPath);
          for (const operation of calc.operations) emit('H', [left, right, output, operation], itemPath);
          break;
        }
        case 'action': {
          const action = get(actions, item.ref, itemPath + '/ref');
          const amount = action.money ? get(placedInputs, action.input, itemPath + '/ref') : action.amount;
          emit(action.money ? 'R' : 'M', [action.entity.ref, amount, action.mode, action.label], itemPath);
          break;
        }
        case 'query': {
          const {entity, label, type} = get(queries, item.ref, itemPath + '/ref');
          if (type === 'history') emit('U', [entity.ref, label], itemPath);
          else if (entity.type === 'stock') emit('W', [entity.ref, label], itemPath);
          else if (entity.type === 'savings') emit('F', [entity.ref, label], itemPath);
          else {
            emit('S', [], itemPath);
            emit('L', [entity.ref, register++], itemPath);
          }
          break;
        }
      }
    }
  }
  try {
    return {ir: validate(nodes, capabilities), mappings, assumptions: []};
  } catch (error) {
    if (error.code?.startsWith('XNY-')) error.path = mappings[error.offset]?.path ?? '';
    throw error;
  }
}


