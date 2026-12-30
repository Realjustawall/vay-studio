import {dialogId, uiStates} from './ui-interaction-spec.mjs';

export function mountInteractions(root, instructions, namespace) {
  const states = uiStates(instructions);
  const scope = root.querySelector('main');
  const current = new Map();
  const controller = new AbortController();
  const {signal} = controller;
  const setters = [...scope.querySelectorAll('button[data-xty-set]')];
  const panels = [...scope.querySelectorAll('[data-xty-when]')];
  const openers = [...scope.querySelectorAll('button[data-xty-open]')];
  const dialogs = [...scope.querySelectorAll('dialog[data-xty-dialog]')];
  const dialogsByName = new Map(dialogs.map(dialog => [dialog.dataset.xtyDialog, dialog]));
  const keyFor = name => 'xny-' + name;
  const slotFor = name => 'xny-ui:' + namespace + ':' + name;
  let activeDialog;
  let initiator;
  let pointerDown;

  function stored(name, spec) {
    if (spec.storage === 'url') return new URL(location.href).searchParams.get(keyFor(name));
    if (spec.storage === 'local') {
      try { return localStorage.getItem(slotFor(name)); } catch { return null; }
    }
    return null;
  }

  function paint(name, value) {
    current.set(name,value);
    scope.setAttribute('data-xty-state-' + name,value);
    for (const button of setters) {
      if (button.dataset.xtySet === name) button.setAttribute('aria-pressed',String(button.dataset.xtyValue === value));
    }
    for (const panel of panels) {
      if (panel.dataset.xtyWhen === name) panel.hidden = panel.dataset.xtyValue !== value;
    }
  }

  function sync(addressOnly = false) {
    for (const [name,spec] of states) {
      if (addressOnly && spec.storage !== 'url') continue;
      const saved = stored(name,spec);
      paint(name,spec.values.has(saved) ? saved : spec.initial);
    }
  }

  function change(name, value) {
    const spec = states.get(name);
    if (!spec.values.has(value) || current.get(name) === value) return;
    if (spec.storage === 'url') {
      const address = new URL(location.href);
      if (value === spec.initial) address.searchParams.delete(keyFor(name));
      else address.searchParams.set(keyFor(name),value);
      try { history.pushState(history.state,'',address); } catch { /* Local documents may deny URL changes. */ }
    } else if (spec.storage === 'local') {
      try { localStorage.setItem(slotFor(name),value); } catch { /* The interface still works in memory. */ }
    }
    paint(name,value);
    const focus = document.activeElement;
    if (focus?.closest('[hidden]')) {
      const next = setters.find(button => button.dataset.xtySet === name &&
        button.dataset.xtyValue === value && !button.closest('[hidden]'));
      const revealed = panels.find(panel => panel.dataset.xtyWhen === name && !panel.closest('[hidden]'));
      (next ?? revealed?.querySelector('button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]'))
        ?.focus({preventScroll:true});
    }
    scope.dispatchEvent(new CustomEvent('xty:state',{bubbles:true,detail:{name,value}}));
  }

  function expanded(name, value) {
    for (const button of openers) {
      if (button.dataset.xtyOpen === name) button.setAttribute('aria-expanded',String(value));
    }
  }

  function open(button) {
    const name = button.dataset.xtyOpen;
    const dialog = dialogsByName.get(name);
    if (!dialog || activeDialog?.open) return;
    initiator = button;
    activeDialog = dialog;
    pointerDown = null;
    dialog.showModal();
    expanded(name,true);
  }

  function outside(dialog, event) {
    if (event.target !== dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom;
  }

  scope.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    if (!button) return;
    if (button.dataset.xtySet) change(button.dataset.xtySet,button.dataset.xtyValue);
    if (button.dataset.xtyOpen) open(button);
    if (button.hasAttribute('data-xty-close')) button.closest('dialog')?.close();
  },{signal});
  for (const dialog of dialogs) {
    const name = dialog.dataset.xtyDialog;
    for (const button of openers) {
      if (button.dataset.xtyOpen === name) button.setAttribute('aria-controls',dialogId(name));
    }
    dialog.addEventListener('pointerdown',event => {
      pointerDown = outside(dialog,event) ? event.pointerId : null;
    },{signal});
    dialog.addEventListener('pointerup',event => {
      if (pointerDown === event.pointerId && outside(dialog,event)) dialog.close();
      pointerDown = null;
    },{signal});
    dialog.addEventListener('close',() => {
      if (dialog.open) return;
      expanded(name,false);
      if (activeDialog !== dialog) return;
      if (initiator?.isConnected && !initiator.closest('[hidden]')) initiator.focus({preventScroll:true});
      activeDialog = null;
      initiator = null;
    },{signal});
  }
  window.addEventListener('popstate',() => sync(true),{signal});
  window.addEventListener('storage',event => {
    for (const [name,spec] of states) {
      if (spec.storage !== 'local' || (event.key !== null && event.key !== slotFor(name))) continue;
      const saved = stored(name,spec);
      paint(name,spec.values.has(saved) ? saved : spec.initial);
    }
  },{signal});
  sync();
  return () => controller.abort();
}
