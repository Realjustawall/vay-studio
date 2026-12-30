import {ready, find as findIn, instance as instanceIn, outlet as outletIn, signal, effect} from 'vay:ui';

// The declarative layout supplies control names and places outlets. The board owns behavior and state.
export async function mountBoard(config) {
  const root = config.root ?? await ready();
  const {key, project, exportName = 'board.json', entries: seed,
    idPrefix = 'ITEM', item = 'item', plural = item + 's', groupLabel = 'Group', typeLabel = 'Type',
    groupFilter = 'All groups', completedLabel = 'complete', images = 0} = config;
  const stages = new Map(config.stages);
  const scenes = new Map(config.groups);
  const types = config.types;
  const defaultStage = stages.keys().next().value;
  const defaultScene = scenes.keys().next().value;
  const complete = config.complete ?? [...stages.keys()].at(-1);
  const cap = item.charAt(0).toUpperCase() + item.slice(1);
  const find = (name, scope = root) => findIn(name, scope);
  const instance = id => instanceIn(id, root);
  const outlet = (name, scope = root) => outletIn(name, scope);
  const isShot = record => record && Number.isSafeInteger(record.id) && record.id > 0 &&
    typeof record.name === 'string' && record.name.trim() && record.name.length <= 90 &&
    scenes.has(record.scene) && stages.has(record.status) && types.includes(record.type) &&
    Number.isInteger(record.photo) && record.photo >= -1 && record.photo < images &&
    typeof record.notes === 'string' && record.notes.length <= 1000;
  if (!key || !project || !Array.isArray(seed) || !scenes.size || !stages.has(complete) || !types?.length ||
      !Number.isInteger(images) || images < 0 || seed.length > 500 || !seed.every(isShot) ||
      new Set(seed.map(record => record.id)).size !== seed.length) throw new TypeError('Invalid XTY board configuration.');
  const node = (tag, cls, text) => {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  root.classList.add('xty-board');
  const button = (label, cls) => Object.assign(node('button', cls, label), {type:'button'});
  const code = id => idPrefix + ' ' + String(id).padStart(2,'0');
  function readShots() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(saved) && saved.length <= 500 && saved.every(isShot) &&
          new Set(saved.map(shot => shot.id)).size === saved.length) return saved;
    } catch { /* The project is still usable in memory. */ }
    return structuredClone(seed);
  }

  const shots = signal(readShots());
  const view = signal('board');
  const query = signal('');
  const scene = signal('');
  const board = find('board');
  const list = outlet('list');
  const search = find('search');
  search.placeholder = 'Search ' + plural;
  const lanes = new Map([...stages.keys()].map(status => {
    const scope = instance(status);
    return [status, {region:outlet('cards', scope), count:find('lane-count', scope)}];
  }));
  const sceneField = selectField('scene', new Map([['',groupFilter],...scenes]), '');
  sceneField.className = 'scene-select';
  sceneField.setAttribute('aria-label','Filter by ' + groupLabel.toLowerCase());
  outlet('scene-filter').append(sceneField);

  function selectField(name, options, value) {
    const select = node('select');
    select.name = name;
    for (const [id,label] of options) {
      const option = node('option',null,label);
      option.value = id;
      select.append(option);
    }
    select.value = value;
    return select;
  }
  const toast = node('div','toast');
  toast.setAttribute('role','status');
  toast.hidden = true;
  root.append(toast);
  let timer, undo;
  function announce(text, previous = null) {
    clearTimeout(timer);
    undo = previous;
    toast.replaceChildren(node('span',null,text));
    if (undo) {
      const action = button('Undo');
      action.addEventListener('click', () => {
        const restore = undo;
        if (restore) update(restore,'Change undone.',false);
      });
      toast.append(action);
    }
    toast.hidden = false;
    timer = setTimeout(() => {toast.hidden = true; undo = null;}, 6000);
  }
  function update(next, message, reversible = true) {
    const previous = shots.get();
    shots.set(next);
    try {
      localStorage.setItem(key,JSON.stringify(next));
      announce(message,reversible ? previous : null);
    } catch {
      announce(message + ' Browser storage is unavailable.',reversible ? previous : null);
    }
  }
  function findShot(id) { return shots.get().find(shot => shot.id === id); }
  function openButton(shot) {
    const label = button('', 'open-shot');
    label.dataset.open = String(shot.id);
    label.setAttribute('aria-label','Edit ' + shot.name);
    return label;
  }
  function makeCard(shot) {
    const item = node('article','card');
    item.dataset.shot = String(shot.id);
    const photo = node('div','shot-thumb ' + (shot.photo < 0 ? 'is-blank' : 'photo-' + shot.photo));
    photo.setAttribute('role','img');
    photo.setAttribute('aria-label',shot.photo < 0 ? 'Preview pending' : 'Reference image for ' + shot.name);
    photo.append(node('span','shot-code',code(shot.id)));
    const body = node('div','shot-row');
    const label = openButton(shot);
    label.append(node('strong',null,shot.name),node('small',null,scenes.get(shot.scene) + ' · ' + shot.type));
    const grip = button('', 'grip');
    grip.dataset.grip = String(shot.id);
    grip.setAttribute('aria-label','Move ' + shot.name);
    grip.title = 'Drag to move. Alt + arrow keys also move the ' + item + '.';
    body.append(label,grip);
    item.append(photo,body);
    return item;
  }
  function makeList(rows) {
    if (!rows.length) return node('p','empty','No matching ' + plural + '.');
    const table = node('table','list-table');
    const headings = table.createTHead().insertRow();
    for (const title of [cap,'Name',groupLabel,typeLabel,'Status']) {
      const header = node('th',null,title);
      header.scope = 'col';
      headings.append(header);
    }
    const body = table.createTBody();
    for (const shot of rows) {
      const row = body.insertRow();
      row.insertCell().textContent = code(shot.id);
      const title = openButton(shot);
      title.append(node('strong',null,shot.name));
      row.insertCell().append(title);
      row.insertCell().textContent = scenes.get(shot.scene);
      row.insertCell().textContent = shot.type;
      row.insertCell().append(node('span','status-tag',stages.get(shot.status)));
    }
    return table;
  }
  function focusShot(id, control = 'grip') {
    queueMicrotask(() => root.querySelector('[data-' + control + '="' + id + '"]')?.focus());
  }

  const modes = new Map([
    ['board',[find('board-nav'),find('board-view')]], ['list',[find('list-nav'),find('list-view')]]
  ]);
  for (const [mode, controls] of modes) {
    for (const control of controls) control.addEventListener('click', () => view.set(mode));
  }
  search.addEventListener('input', () => query.set(search.value.trim().toLowerCase()));
  sceneField.addEventListener('change', () => scene.set(sceneField.value));
  effect(() => {
    const all = shots.get(), term = query.get(), selected = scene.get(), mode = view.get();
    const visible = all.filter(shot => (!selected || shot.scene === selected) &&
      (!term || [shot.name,shot.notes,shot.type,code(shot.id),scenes.get(shot.scene)].some(x => x.toLowerCase().includes(term))));
    board.hidden = mode !== 'board';
    list.hidden = mode !== 'list';
    for (const [name,controls] of modes)
      for (const control of controls) control.setAttribute('aria-pressed',String(name === mode));
    if (mode === 'list') list.replaceChildren(makeList(visible));
    else for (const [status,lane] of lanes) {
      const matches = visible.filter(shot => shot.status === status);
      lane.count.textContent = String(matches.length);
      lane.region.replaceChildren(...(matches.length ? matches.map(makeCard) : [node('p','empty','No ' + plural + ' here')]));
    }
    const done = all.filter(shot => shot.status === complete).length;
    const percent = all.length ? Math.round(done / all.length * 100) : 0;
    find('progress-number').textContent = percent + '%';
    find('progress-fill').style.setProperty('--fill',percent + '%');
    find('progress-copy').textContent = done + ' of ' + all.length + ' ' + plural + ' ' + completedLabel;
  });

  const dialog = node('dialog');
  outlet('dialog-outlet').append(dialog);
  function field(label, control) {
    const wrapper = node('label',null,label);
    wrapper.append(control);
    return wrapper;
  }
  function openEditor(shot, stage = defaultStage) {
    if (!shot && shots.get().length >= 500) { announce('This board already has 500 ' + plural + '.'); return; }
    const form = node('form','editor');
    const title = node('h2',null,shot ? code(shot.id) + ' · Edit ' + item : 'New ' + item);
    dialog.setAttribute('aria-label',title.textContent);
    const cancel = button('Cancel','secondary');
    cancel.addEventListener('click',() => dialog.close());
    const head = node('header');
    head.append(title,cancel);
    const name = Object.assign(node('input'),{name:'name',required:true,maxLength:90,value:shot?.name ?? ''});
    const notes = Object.assign(node('textarea'),{name:'notes',maxLength:1000,value:shot?.notes ?? ''});
    const sceneControl = selectField('scene',scenes,shot?.scene ?? (scene.get() || defaultScene));
    const framing = selectField('type',new Map(types.map(type=>[type,type])),shot?.type ?? types[0]);
    const status = selectField('status',stages,shot?.status ?? stage);
    const columns = node('div','columns');
    columns.append(field(groupLabel,sceneControl),field(typeLabel,framing));
    const foot = node('footer');
    if (shot) {
      const remove = button('Remove','secondary');
      remove.addEventListener('click',() => {
        dialog.close();
        update(shots.get().filter(other => other.id !== shot.id),cap + ' removed.');
      });
      foot.append(remove);
    }
    const save = node('button','primary',shot ? 'Save changes' : 'Add ' + item);
    save.type = 'submit';
    foot.append(save);
    form.append(head);
    if (shot?.photo >= 0) {
      const reference = node('div','shot-thumb editor-preview photo-' + shot.photo);
      reference.setAttribute('role','img');
      reference.setAttribute('aria-label','Reference image for ' + shot.name);
      form.append(reference);
    }
    form.append(field(cap + ' title',name),columns,field('Status',status),field('Notes',notes),foot);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const label = data.name.trim();
      if (!label) {
        name.setCustomValidity('Enter a ' + item + ' title.');
        name.reportValidity();
        return;
      }
      const current = shots.get();
      const id = shot?.id ?? Math.max(0,...current.map(x=>x.id)) + 1;
      const record = {...data,name:label,id,photo:shot?.photo ?? -1};
      const next = shot ? current.map(other => other.id === id ? record : other) : [...current,record];
      dialog.close();
      if (!shot) {search.value = '';query.set('');}
      update(next,cap + (shot ? ' updated.' : ' added.'));
      if (shot) focusShot(id,'open');
    });
    name.addEventListener('input', () => name.setCustomValidity(''));
    dialog.replaceChildren(form);
    dialog.showModal();
    name.focus();
  }
  for (const stage of stages.keys()) {
    const control = find('lane-add',instance(stage));
    control.setAttribute('aria-label','Add ' + item + ' to ' + stages.get(stage));
    control.addEventListener('click',() => openEditor(null,stage));
  }
  find('create').addEventListener('click',() => openEditor(null));
  root.addEventListener('click', event => {
    const label = event.target.closest('[data-open]');
    const shot = label && findShot(Number(label.dataset.open));
    if (shot) openEditor(shot);
  });
  find('export').addEventListener('click',() => {
    const data = new Blob([JSON.stringify({project,[config.collection ?? 'items']:shots.get()},null,2)],{type:'application/json'});
    const url = URL.createObjectURL(data);
    const link = node('a');
    link.href = url;
    link.download = exportName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),2000);
  });

  function move(id, status, before) {
    const source = findShot(id);
    if (!source || !stages.has(status) || id === before) return false;
    const current = shots.get();
    if (!before && source.status === status && current.findLast(shot => shot.status === status)?.id === id) return false;
    const next = current.filter(shot => shot.id !== id);
    const target = next.findIndex(shot => shot.id === before && shot.status === status);
    next.splice(target < 0 ? next.length : target,0,{...source,status});
    update(next,cap + ' moved to ' + stages.get(status) + '.');
    return true;
  }
  let drag;
  function clearTarget() {
    if (!drag) return;
    if (drag.target) delete drag.target.dataset.drop;
    if (drag.marker) delete drag.marker.dataset.before;
  }
  board.addEventListener('pointerdown', event => {
    const grip = event.target.closest('[data-grip]');
    if (!grip || event.button !== 0 || drag) return;
    drag = {grip,id:Number(grip.dataset.grip),pointer:event.pointerId,x:event.clientX,y:event.clientY};
    grip.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX-drag.x,event.clientY-drag.y) < 6) return;
    drag.active = true;
    drag.grip.closest('.card').dataset.dragging = 'true';
    clearTarget();
    const under = document.elementFromPoint(event.clientX,event.clientY);
    drag.target = under?.closest('.lane');
    const card = under?.closest('.card');
    drag.overSelf = Number(card?.dataset.shot) === drag.id;
    drag.marker = card && !drag.overSelf ? card : null;
    if (drag.target) drag.target.dataset.drop = 'true';
    if (drag.marker) drag.marker.dataset.before = 'true';
  });
  function endDrag(event) {
    if (drag?.pointer !== event.pointerId) return;
    const {id,grip,target,marker,active,overSelf} = drag;
    clearTarget();
    delete grip.closest('.card').dataset.dragging;
    drag = null;
    if (event.type === 'pointerup' && active && target && !overSelf &&
        move(id,target.closest('.xty-instance').id,marker ? Number(marker.dataset.shot) : null)) focusShot(id);
  }
  board.addEventListener('pointerup',endDrag);
  board.addEventListener('pointercancel',endDrag);
  board.addEventListener('lostpointercapture',endDrag);
  root.addEventListener('keydown', event => {
    const grip = event.target.closest?.('[data-grip]');
    if (grip && event.altKey && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      const id = Number(grip.dataset.grip);
      const ids = [...stages.keys()];
      const target = ids[ids.indexOf(findShot(id)?.status) + (event.key === 'ArrowLeft' ? -1 : 1)];
      event.preventDefault();
      if (target && move(id,target,null)) focusShot(id);
    }
    if (event.key === '/' && !dialog.open && !['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)) {
      event.preventDefault();
      search.focus();
    }
  });
}
