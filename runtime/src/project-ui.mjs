const container = () => document.getElementById('root');

export function ready() {
  const root = container();
  if (root.dataset.xtyReady === 'true') return Promise.resolve(root);
  return new Promise(resolve => root.addEventListener('xty:ready', () => resolve(root), {once: true}));
}

const nameSelector = name => '[data-xny-el~="' + CSS.escape(name) + '"]';
export const find = (name, root = container()) => root.querySelector(nameSelector(name));
export const all = (name, root = container()) => [...root.querySelectorAll(nameSelector(name))];
export const outlet = (name, root = container()) => root.querySelector('[data-xty-outlet]' + nameSelector(name));

export function listen(node, event, handler, options) {
  node.addEventListener(event, handler, options);
  return () => node.removeEventListener(event, handler, options);
}

export function instance(id, root = container()) {
  return root.querySelector('#' + CSS.escape(id));
}

let observer;
const pending = new Set();

export function signal(initial) {
  let value = initial;
  const watchers = new Set();
  return {
    get() {
      if (observer) {
        watchers.add(observer);
        observer.sources.add(watchers);
      }
      return value;
    },
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const effect of watchers) pending.add(effect);
      if (pending.size) queueFlush();
    }
  };
}

let scheduled = false;
function queueFlush() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    const batch = [...pending];
    pending.clear();
    for (const watcher of batch) {
      try { watcher.run(); }
      catch (error) {
        if (typeof globalThis.reportError === 'function') globalThis.reportError(error);
        else queueMicrotask(() => { throw error; });
      }
    }
  });
}

export function effect(callback) {
  let active = true;
  const sources = new Set();
  function disconnect() {
    for (const source of sources) source.delete(watcher);
    sources.clear();
  }
  const watcher = {sources, run() {
    if (!active) return;
    disconnect();
    const previous = observer;
    observer = watcher;
    try { callback(); }
    finally { observer = previous; }
  }};
  try { watcher.run(); }
  catch (error) { disconnect(); throw error; }
  return () => {
    active = false;
    pending.delete(watcher);
    disconnect();
  };
}
