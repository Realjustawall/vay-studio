import {storageKey, transition} from './runtime.mjs';

export async function hostStorage(host) {
  const request = host === 'android' ? async body => {
    const reply = JSON.parse(globalThis.XnyNative.request(JSON.stringify(body)));
    if (!reply.ok) throw new Error('Storage request failed.');
    return reply.data;
  } : async body => {
    const response = await fetch('db', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body), signal: AbortSignal.timeout(7000)});
    if (!response.ok) throw new Error('Storage request failed.');
    return response.json();
  };
  const rows = new Map(Object.entries(await request({method: 'snapshot'})));
  return {
    history: key => request({method: 'history', key}),
    records: body => request({...body, method: 'records'}),
    getItem: key => rows.get(key)?.value ?? null,
    async commit(key, value) {
      const row = rows.get(key);
      if (!row) throw new Error('Unknown storage slot.');
      const id = [...globalThis.crypto.getRandomValues(new Uint8Array(16))]
        .map(byte => byte.toString(16).padStart(2, '0')).join('');
      const body = {method: 'commit', id, key, revision: row.revision, value: JSON.stringify(value)};
      let result;
      try { result = await request(body); }
      catch { result = await request(body); }
      rows.set(key, result);
      return {...result, value: JSON.parse(result.value)};
    }
  };
}
export async function commitEvent(storage, ir, namespace, state, event) {
  const {target} = event;
  const op = ir.instructions.find(instruction => instruction.register === target);
  const key = storageKey(ir, op, namespace);
  const retryable = ['stock', 'save-money'].includes(event.type);
  let current = state;
  let changed = false;
  const result = (value, error, clearInput = false, trace) => ({type: 'storage-result', target, value, error,
    clearInput, input: event.input, draft: state.registers[event.input], trace});
  for (let attempt = 0; attempt < 3; attempt++) {
    const next = transition(current, event);
    if (next.error) return changed ? result(current.registers[target], next.error, false, next.trace) :
      {type: 'report-error', message: next.error, trace: next.trace};
    const reply = await storage.commit(key, next.registers[target]);
    if (reply.saved) return result(reply.value, '', event.type === 'add', next.trace);
    if (!retryable) return result(reply.value, 'Data changed in another window. Review it and try again.');
    current = {...current, registers: current.registers.map((value, index) => index === target ? reply.value : value)};
    changed = true;
  }
  return result(current.registers[target], 'Data changed repeatedly. Try again.');
}



