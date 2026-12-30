export function mountAudioLibrary(root, {catalog, storage, storageKey, positions, controls}) {
  const document = root.ownerDocument;
  const controller = new AbortController();
  const imported = new Set();
  const durationReaders = new Set();
  const query = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const byId = id => root.getElementById(id);
  const shapes = {
    wave: '<path d="M2 13c3 0 3-7 6-7s3 12 6 12 3-8 8-8"/><path d="M3 19c3 0 3-5 5-5s3 6 6 6 3-5 7-5" opacity=".58"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.9 8.1-2.2 5.6-5.6 2.2 2.2-5.6Z"/>',
    heart: '<path d="M20.8 9c0 3.8-4.4 6.9-8.8 10-4.4-3.1-8.8-6.2-8.8-10A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.8 2Z"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',
    queue: '<path d="M4 5h16M4 10h16M4 15h9m3 0 4 2.5-4 2.5Z"/>',
    play: '<path fill="currentColor" stroke="none" d="M7 4.7a.8.8 0 0 1 1.2-.7l12 7.3a.8.8 0 0 1 0 1.4l-12 7.3a.8.8 0 0 1-1.2-.7Z"/>',
    pause: '<path fill="currentColor" stroke="none" d="M6 4h4v16H6zm8 0h4v16h-4z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    music: '<path d="M9 17V6l10-2v11M9 9l10-2"/><ellipse cx="6" cy="17" rx="3" ry="2"/><ellipse cx="16" cy="15" rx="3" ry="2"/>',
    forward: '<path fill="currentColor" stroke="none" d="m5 5 11 7-11 7zm12 0h2v14h-2z"/>',
    back: '<path fill="currentColor" stroke="none" d="m19 5-11 7 11 7zM5 5h2v14H5z"/>',
    shuffle: '<path d="M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c4 0 6-12 10-12h5m-4-4 4 4-4 4"/>',
    repeat: '<path d="m16 2 4 4-4 4m4-4H8a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h12a4 4 0 0 0 4-4v-1"/>',
    volume: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>',
    muted: '<path d="M4 9h4l5-4v14l-5-4H4zm13 1 4 4m0-4-4 4"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };
  function icon(target, name) {
    target.innerHTML = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" data-shape="' + name + '">' + shapes[name] + '</svg>';
  }
  all('[data-icon]').forEach(node => icon(node, node.dataset.icon));
  const make = (tag, className = '', value = '') => {
    const node = document.createElement(tag);
    node.className = className;
    if (value) node.textContent = value;
    return node;
  };
  const setText = (id, value) => { byId(id).textContent = value; };
  const setImage = (id, src) => {
    const node = byId(id);
    node.hidden = !src;
    if (src) node.src = src;
    else node.removeAttribute('src');
  };
  const audio = byId('audio');
  const search = byId('search');
  const panel = byId('panel');
  const seek = byId('seek');
  const volume = byId('volume');
  const library = new Map(catalog.tracks.map(track => [track.id, track]));
  const defaults = catalog.tracks.map(track => track.id);
  const genres = [...new Set(catalog.tracks.map(track => track.genre))];
  function loadPrefs() {
    try {
      const prefs = JSON.parse(storage.getItem(storageKey)) ?? {};
      return {
        saved: Array.isArray(prefs.saved) ? prefs.saved.filter(id => defaults.includes(id)) : [],
        volume: typeof prefs.volume === 'number' && prefs.volume >= 0 && prefs.volume <= 1 ? prefs.volume : .8
      };
    } catch { return {saved: [], volume: .8}; }
  }
  const prefs = loadPrefs();
  const saved = new Set(prefs.saved);
  function persist() {
    try {
      storage.setItem(storageKey, JSON.stringify({saved: [...saved].filter(id => defaults.includes(id)), volume: audio.volume}));
    } catch { /* Playback is independent of browser storage. */ }
  }
  audio.volume = prefs.volume;
  let current = defaults[0];
  let order = [...defaults];
  let queueSource = [...defaults];
  let shuffled = false;
  let repeating = false;
  let view = 'discover';
  let filter = '';
  let panelMode = '';
  let feedbackTimer;
  const times = new Map();
  const labelTime = value => {
    const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  };

  function notify(message) {
    const status = byId('feedback');
    clearTimeout(feedbackTimer);
    status.textContent = message;
    status.hidden = false;
    feedbackTimer = setTimeout(() => { status.hidden = true; }, 2800);
  }
  function thumbnail(track) {
    if (track.cover) {
      const img = make('img');
      img.alt = '';
      img.src = track.cover;
      return img;
    }
    const fallback = make('span', 'file-thumb');
    icon(fallback, 'music');
    return fallback;
  }
  function nextId(delta) {
    const index = order.indexOf(current);
    return order[(index + delta + order.length) % order.length];
  }
  function syncSave() {
    const mixSaved = defaults.every(id => saved.has(id));
    byId('save-mix').setAttribute('aria-pressed', String(mixSaved));
    setText('save-mix-label', mixSaved ? 'Mix saved' : 'Save mix');
    byId('save-now').setAttribute('aria-pressed', String(saved.has(current)));
    byId('save-now').setAttribute('aria-label', saved.has(current) ? 'Remove current track from saved' : 'Save current track');
    setText('saved-count', saved.size ? String(saved.size) : '');
    all('.track-save').forEach(button => {
      const {id} = button.dataset;
      const isSaved = saved.has(id);
      button.setAttribute('aria-pressed', String(isSaved));
      button.setAttribute('aria-label', (isSaved ? 'Remove ' : 'Save ') + library.get(id).name + (isSaved ? ' from saved' : ''));
    });
  }
  function syncTransport() {
    const active = !audio.paused && !audio.ended;
    icon(byId('play').firstElementChild, active ? 'pause' : 'play');
    byId('play').setAttribute('aria-label', active ? 'Pause' : 'Play');
    byId('shuffle').setAttribute('aria-pressed', String(shuffled));
    byId('repeat').setAttribute('aria-pressed', String(repeating));
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    seek.disabled = !duration;
    seek.max = duration || 1;
    seek.value = Math.min(audio.currentTime, duration);
    seek.style.setProperty('--fill', (duration ? Number(seek.value) / duration * 100 : 0) + '%');
    seek.setAttribute('aria-valuetext', labelTime(audio.currentTime));
    setText('elapsed', labelTime(audio.currentTime));
    setText('length', labelTime(duration));
    const effectiveMuted = audio.muted || audio.volume === 0;
    icon(byId('mute').firstElementChild, effectiveMuted ? 'muted' : 'volume');
    byId('mute').setAttribute('aria-label', effectiveMuted ? 'Unmute' : 'Mute');
    byId('mute').setAttribute('aria-pressed', String(effectiveMuted));
    volume.value = audio.muted ? 0 : audio.volume;
    volume.style.setProperty('--fill', (Number(volume.value) * 100) + '%');
    const panelPlay = byId('panel-play');
    if (panelPlay) panelPlay.textContent = active ? 'Pause' : 'Play';
    byId('panel-shuffle')?.setAttribute('aria-pressed', String(shuffled));
    byId('panel-repeat')?.setAttribute('aria-pressed', String(repeating));
  }
  function syncNow() {
    const track = library.get(current);
    setImage('now-cover', track.cover);
    setImage('mini-cover', track.cover);
    byId('audio-fallback').hidden = byId('mini-fallback').hidden = Boolean(track.cover);
    setText('now-title', track.name);
    setText('mini-title', track.name);
    setText('now-artist', track.artist);
    setText('mini-artist', track.artist);
    setText('now-genre', track.genre);
    const next = library.get(nextId(1));
    byId('next-preview').disabled = order.length < 2;
    setText('next-title', order.length < 2 ? 'End of queue' : next.name);
    setText('next-artist', order.length < 2 ? '' : next.artist);
    all('.track').forEach(node => {
      const isCurrent = node.dataset.id === current;
      node.classList.toggle('is-current', isCurrent);
      if (isCurrent) node.setAttribute('aria-current', 'true');
      else node.removeAttribute('aria-current');
    });
    syncSave();
    syncTransport();
    if (panel.open && panelMode === 'queue') renderPanel();
  }

  async function play() {
    try { await audio.play(); }
    catch (error) {
      if (error.name !== 'AbortError') notify('This audio could not be played.');
    }
  }
  function toggle() {
    if (audio.paused || audio.ended) void play();
    else audio.pause();
  }
  function select(id, start = true) {
    if (!library.has(id)) return;
    if (id !== current || !audio.getAttribute('src')) {
      current = id;
      audio.src = library.get(id).audio;
    }
    syncNow();
    if (start) void play();
  }
  function randomize(rest) {
    const output = [...rest];
    for (let index = output.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [output[index], output[other]] = [output[other], output[index]];
    }
    return output;
  }
  function setOrder(ids, start) {
    queueSource = [...new Set(ids.includes(start) ? ids : [start, ...ids])];
    order = shuffled ? [start, ...randomize(queueSource.filter(id => id !== start))] : [...queueSource];
  }
  function jump(delta, wrap = true) {
    if (!wrap && order.indexOf(current) === order.length - 1) return;
    if (delta < 0 && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const id = nextId(delta);
    if (id === current) audio.currentTime = 0;
    select(id);
  }
  function visibleIds() {
    const term = search.value.trim().toLocaleLowerCase();
    return [...library.values()].filter(track =>
      (view === 'discover' ? defaults.includes(track.id) : view === 'saved' ? saved.has(track.id) : track.local)
      && (!filter || track.genre === filter)
      && (!term || [track.name, track.artist, track.genre].some(field => field.toLocaleLowerCase().includes(term)))
    ).map(track => track.id);
  }
  function saveTrack(id) {
    const adding = !saved.has(id);
    if (adding) saved.add(id);
    else saved.delete(id);
    persist();
    if (view === 'saved') renderTracks();
    else syncSave();
    notify(adding ? 'Track saved.' : 'Track removed from saved.');
  }
  function playSelection(ids, id) {
    if (id === current && !audio.paused) { audio.pause(); return; }
    setOrder(ids, id);
    select(id);
  }

  function renderTracks() {
    const ids = visibleIds();
    const results = Boolean(search.value.trim());
    const featured = view === 'discover' && !results;
    byId('hero').hidden = !featured;
    const title = results ? 'Search results' : {discover: 'Tracklist', saved: 'Saved tracks', local: 'Local files'}[view];
    setText('tracks-heading', title);
    setText('track-count', ids.length + (ids.length === 1 ? ' track' : ' tracks'));
    query('.table-head').hidden = !ids.length;
    byId('empty').hidden = Boolean(ids.length);
    setText('empty-copy', results ? 'No tracks match your search.' : view === 'saved' ? 'Your saved tracks will appear here.' : view === 'local' ? 'Import audio from this device to start listening.' : 'No tracks in this genre.');
    setText('empty-action', results ? 'Clear search' : view === 'local' ? 'Import audio' : 'Back to all tracks');
    byId('filters').hidden = view !== 'discover' || results;
    byId('local-import').hidden = view !== 'local' || (!ids.length && !results);
    const list = byId('tracks');
    list.replaceChildren();
    for (const [index, id] of ids.entries()) {
      const track = library.get(id);
      const row = make('li', 'track');
      row.dataset.id = id;
      const playButton = make('button', 'track-main');
      playButton.type = 'button';
      playButton.setAttribute('aria-label', 'Select ' + track.name);
      const copy = make('span', 'track-copy');
      copy.append(make('strong', '', track.name), make('small', '', track.artist));
      playButton.append(thumbnail(track), copy);
      playButton.addEventListener('click', () => playSelection(ids, id));
      const favorite = make('button', 'icon track-save');
      favorite.type = 'button';
      favorite.dataset.id = id;
      icon(favorite, 'heart');
      favorite.addEventListener('click', () => {
        saveTrack(id);
        if (!favorite.isConnected) {
          const focusTarget = byId('empty').hidden ? query('.track-main') : byId('empty-action');
          focusTarget?.focus();
        }
      });
      const length = make('span', 'duration', times.has(id) ? labelTime(times.get(id)) : '—');
      row.append(make('span', 'index', String(index + 1).padStart(2, '0')),
        playButton, make('span', 'genre', track.genre), favorite, length);
      list.append(row);
    }
    syncNow();
  }
  function switchView(name) {
    view = name;
    filter = '';
    search.value = '';
    all('.nav-link').forEach(item => {
      if (item.dataset.view === name) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    syncFilters();
    renderTracks();
  }
  function syncFilters() {
    all('.filter').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
  }

  function renderPanel() {
    const content = byId('panel-content');
    const focusedId = content.contains(root.activeElement) ? root.activeElement.dataset.id : null;
    content.replaceChildren();
    if (panelMode === 'queue') {
      setText('panel-title', 'Playback queue');
      const list = make('ol', 'queue-list');
      for (const id of order) {
        const track = library.get(id);
        const row = make('li');
        const button = make('button', 'queue-item');
        button.type = 'button';
        button.dataset.id = id;
        if (id === current) button.setAttribute('aria-current', 'true');
        const title = make('span');
        title.append(make('strong', '', track.name), make('small', '', track.artist));
        button.append(thumbnail(track), title);
        button.addEventListener('click', () => select(id));
        if (focusedId === id) requestAnimationFrame(() => { if (panel.open) button.focus(); });
        row.append(button);
        list.append(row);
      }
      content.append(list);
    } else {
      setText('panel-title', 'Now playing');
      const track = library.get(current);
      const artwork = track.cover ? thumbnail(track) : make('div', 'panel-fallback');
      if (track.cover) artwork.className = 'panel-image';
      else icon(artwork, 'wave');
      const caption = make('div', 'panel-caption');
      caption.append(make('h3', '', track.name), make('small', '', track.artist));
      const playButton = make('button', 'primary', audio.paused ? 'Play' : 'Pause');
      playButton.id = 'panel-play';
      playButton.type = 'button';
      playButton.addEventListener('click', toggle);
      const actions = make('div', 'panel-actions');
      for (const [command, label, active, onClick] of [
        ['shuffle', 'Shuffle', shuffled, toggleShuffle],
        ['repeat', 'Repeat track', repeating, toggleRepeat]
      ]) {
        const button = make('button', 'icon outlined');
        button.type = 'button';
        button.id = 'panel-' + command;
        button.setAttribute('aria-label', label);
        button.setAttribute('aria-pressed', String(active));
        icon(button, command);
        button.addEventListener('click', onClick);
        actions.append(button);
      }
      actions.insertBefore(playButton, actions.lastElementChild);
      content.append(artwork, caption, actions);
    }
  }
  function openPanel(mode) {
    panelMode = mode;
    renderPanel();
    if (!panel.open) panel.showModal();
    all('[data-queue]').forEach(item => item.setAttribute('aria-expanded', String(mode === 'queue')));
  }
  panel.addEventListener('close', () => {
    all('[data-queue]').forEach(item => item.setAttribute('aria-expanded', 'false'));
    panelMode = '';
  });
  byId('close-panel').addEventListener('click', () => panel.close());
  all('[data-queue]').forEach(button => button.addEventListener('click', () => openPanel('queue')));
  byId('open-player').addEventListener('click', () => openPanel('player'));
  all('[data-view]').forEach(button => button.addEventListener('click', () => {
    switchView(button.dataset.view);
    if (button.hasAttribute('data-open-feature')) byId('hero').scrollIntoView({block: 'nearest'});
  }));
  for (const genre of ['', ...genres]) {
    const button = make('button', 'filter', genre || 'All');
    button.type = 'button';
    button.dataset.filter = genre;
    button.addEventListener('click', () => {
      filter = genre;
      syncFilters();
      renderTracks();
    });
    byId('filters').append(button);
  }
  search.addEventListener('input', () => {
    filter = '';
    syncFilters();
    renderTracks();
  });
  byId('empty-action').addEventListener('click', () => {
    if (search.value.trim()) { search.value = ''; renderTracks(); search.focus(); }
    else if (view === 'local') byId('file-picker').click();
    else { switchView('discover'); byId('tracks-heading').scrollIntoView({block: 'nearest'}); }
  });
  byId('play-mix').addEventListener('click', () => {
    setOrder(defaults, defaults[0]);
    if (current === defaults[0]) audio.currentTime = 0;
    select(defaults[0]);
  });
  byId('save-mix').addEventListener('click', () => {
    const remove = defaults.every(id => saved.has(id));
    defaults.forEach(id => remove ? saved.delete(id) : saved.add(id));
    persist();
    syncSave();
    notify(remove ? 'Mix removed from saved.' : 'Mix saved to your library.');
  });
  byId('save-now').addEventListener('click', () => saveTrack(current));
  byId('play').addEventListener('click', toggle);
  byId('previous').addEventListener('click', () => jump(-1));
  byId('next').addEventListener('click', () => jump(1));
  byId('next-preview').addEventListener('click', () => jump(1));
  function toggleShuffle() {
    shuffled = !shuffled;
    setOrder(queueSource, current);
    syncNow();
    notify(shuffled ? 'Shuffle on.' : 'Shuffle off.');
  }
  function toggleRepeat() {
    repeating = !repeating;
    audio.loop = repeating;
    syncTransport();
    notify(repeating ? 'Repeat track on.' : 'Repeat track off.');
  }
  byId('shuffle').addEventListener('click', toggleShuffle);
  byId('repeat').addEventListener('click', toggleRepeat);
  byId('mute').addEventListener('click', () => {
    if (!audio.volume) audio.volume = .5;
    else audio.muted = !audio.muted;
    syncTransport();
  });
  volume.addEventListener('input', () => {
    const value = Number(volume.value);
    audio.volume = value;
    audio.muted = false;
    syncTransport();
  });
  seek.addEventListener('input', () => {
    if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value);
    syncTransport();
  });
  ['play', 'pause', 'timeupdate', 'durationchange', 'loadedmetadata'].forEach(event => audio.addEventListener(event, syncTransport));
  audio.addEventListener('volumechange', () => { syncTransport(); persist(); });
  audio.addEventListener('ended', () => { syncTransport(); jump(1, false); });
  audio.addEventListener('error', () => { syncTransport(); notify('This file format could not be decoded.'); });
  function readDuration(track) {
    const reader = new Audio();
    durationReaders.add(reader);
    reader.preload = 'metadata';
    reader.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(reader.duration)) {
        times.set(track.id, Math.round(reader.duration));
        const row = all('.track').find(item => item.dataset.id === track.id);
        if (row) row.lastElementChild.textContent = labelTime(times.get(track.id));
      }
      disposeReader();
    }, {once: true, signal: controller.signal});
    function disposeReader() {
      durationReaders.delete(reader);
      reader.removeAttribute('src');
      reader.load();
    }
    reader.addEventListener('error', disposeReader, {once: true, signal: controller.signal});
    reader.src = track.audio;
  }
  all('[data-import]').forEach(button => button.addEventListener('click', () => byId('file-picker').click()));
  byId('file-picker').addEventListener('change', event => {
    let count = 0;
    for (const file of event.target.files) {
      if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|flac|m4a|webm)$/i.test(file.name)) continue;
      const id = ['local', file.name, file.size, file.lastModified].join(':');
      if (library.has(id)) continue;
      const track = {id, audio: URL.createObjectURL(file), name: file.name.replace(/\.[^.]+$/, ''),
        artist: 'Your device', genre: 'Local file', local: true};
      imported.add(track.audio);
      library.set(id, track);
      readDuration(track);
      count++;
    }
    event.target.value = '';
    switchView('local');
    notify(count ? count + (count === 1 ? ' audio file added.' : ' audio files added.') : 'No new audio files added.');
  });
  document.addEventListener('keydown', event => {
    const target = event.composedPath()[0];
    if (event.altKey || event.ctrlKey || event.metaKey || panel.open
      || /^(INPUT|BUTTON|TEXTAREA|SELECT|A)$/.test(target?.tagName) || target?.isContentEditable) return;
    if (event.key === '/') { event.preventDefault(); search.focus(); }
    if (event.code === 'Space') { event.preventDefault(); toggle(); }
  }, {signal: controller.signal});

  const workspace = query('.workspace');
  const largeRegions = ['rail', 'main', 'now'];
  if (positions.library === 'right') {
    largeRegions.splice(largeRegions.indexOf('rail'), 1);
    largeRegions.push('rail');
  }
  if (positions['now-playing'] === 'left') {
    largeRegions.splice(largeRegions.indexOf('now'), 1);
    largeRegions.unshift('now');
  }
  const smallRegions = largeRegions.filter(region => region !== 'now');
  const column = {rail: 'var(--rail-width)', main: 'minmax(0,1fr)', now: 'var(--now-width)'};
  for (const [breakpoint, regions] of [['desktop', largeRegions], ['tablet', smallRegions]]) {
    workspace.style.setProperty('--' + breakpoint + '-areas', '"' + regions.join(' ') + '"');
    workspace.style.setProperty('--' + breakpoint + '-columns', regions.map(region => column[region]).join(' '));
  }
  workspace.dataset.feature = positions.feature ?? 'before-tracks';
  const player = byId('player');
  player.dataset.edge = positions.player ?? 'bottom';
  root.host.dataset.playerEdge = player.dataset.edge;
  if (player.dataset.edge === 'top') workspace.before(player);
  query('.topbar').dataset.search = positions.search ?? 'start';
  const topQueue = byId('top-queue');
  topQueue.dataset.desktopHidden = String(positions.queue === 'player');
  query('.player-side [data-queue]').hidden = positions.queue === 'header';
  const transport = query('.transport-buttons');
  transport.dataset.alignment = positions.controls ?? 'center';
  if (controls) controls.forEach(id => transport.append(byId(id)));

  all('[data-brand]').forEach(node => { node.textContent = catalog.title; });
  query('.skip').addEventListener('click', event => { event.preventDefault(); byId('main').focus(); });
  setText('feature-title', catalog.feature.title);
  setText('feature-description', catalog.feature.description);
  setText('collection-title', catalog.feature.title);
  setImage('hero-image', catalog.feature.cover);
  setImage('collection-image', catalog.feature.cover || catalog.tracks[0].cover);
  switchView('discover');
  select(current, false);
  catalog.tracks.forEach(readDuration);

  return () => {
    controller.abort();
    clearTimeout(feedbackTimer);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    for (const reader of durationReaders) {
      reader.removeAttribute('src');
      reader.load();
    }
    for (const url of imported) URL.revokeObjectURL(url);
  };
}
