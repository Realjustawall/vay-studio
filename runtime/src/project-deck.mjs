import {makeGlyph} from './glyph-paths.mjs';
import {all,find,ready} from './project-ui.mjs';
import {deckCatalog} from './deck-catalog.mjs';
export {deckCatalog};
import {moveQueue,playlistName,readDeckPreferences,shuffleSequence,storeDeckPreferences,updatePlaylist} from './deck-state.mjs';

const duration = value => {
  const seconds = Number.isFinite(value) ? Math.max(0,Math.floor(value)) : 0;
  return Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
};
const element = (tag,className,text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
};
const button = (text,label,handler) => {
  const node = element('button','deck-action',text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label',label);
  node.addEventListener('click',handler);
  return node;
};

function paintGlyph(node, name) {
  const prior = node.querySelector('.xny-design-icon,.deck-glyph');
  if (prior?.dataset.glyph === name) return;
  const svg = makeGlyph(document,name,'deck-glyph');
  if (prior) prior.replaceWith(svg);
  else node.prepend(svg);
}

function showControl(node,label,glyph) {
  if (!node) return;
  if (!node.hasAttribute('data-xty-icon-mode')) { node.textContent = label; return; }
  if (node.getAttribute('aria-label') !== label) {
    node.setAttribute('aria-label',label);
    node.title = label;
  }
  const text = node.querySelector('[data-xty-icon-label]');
  if (text && text.textContent !== label) text.textContent = label;
  if (glyph) paintGlyph(node,glyph);
}

export async function mountDeck(names = {}, {iconRows = false} = {}) {
  const root = await ready();
  const catalog = deckCatalog(root);
  if (!catalog) throw new Error('Declare audio assets with Ad before mounting the deck.');
  const at = name => find(names[name] ?? name,root);
  const controls = new Map();
  function each(name, update) {
    if (!controls.has(name)) controls.set(name,all(names[name] ?? name,root));
    controls.get(name).forEach(update);
  }
  const canvas = root.querySelector('main') ?? root;
  const audio = new Audio();
  const tracks = new Map(catalog.tracks.map(track => [track.id,track]));
  const bundled = new Set(tracks.keys());
  const slot = 'xny-deck:' + catalog.namespace;
  let stored;
  try { stored = JSON.parse(localStorage.getItem(slot)); } catch {}
  const prefs = readDeckPreferences(stored,bundled);
  const imports = new Set();
  let importBytes = 0;
  const pick = element('input','deck-file');
  pick.type = 'file';
  pick.accept = 'audio/*,.wav,.mp3,.ogg,.flac,.m4a,.webm';
  pick.multiple = true;
  pick.hidden = true;
  root.append(pick);
  const selection = at('playlist-choice');
  const playlistSelect = selection && element('select','deck-select');
  if (playlistSelect) {
    playlistSelect.setAttribute('aria-label','Target playlist');
    selection.append(playlistSelect);
  }
  for (const name of ['status','dialog-status']) at(name)?.setAttribute('role','status');
  audio.volume = prefs.volume;
  audio.preload = 'metadata';
  each('seek', node => { node.min = 0; node.step = .05; });
  each('volume', node => { node.min = 0; node.max = 1; node.step = .01; });
  const session = navigator.mediaSession;
  const nativeAudio = globalThis.XnyAudio;
  const sessionActions = new Set();
  const actions = new AbortController();
  const {signal} = actions;
  let current = null;
  const initialBookmark = prefs.bookmark;
  let pendingResume = initialBookmark;
  let lastCheckpoint = 0;
  let view = 'all';
  let queue = [];
  let previous = [];
  let context = [...tracks.keys()];
  let repeat = 0;
  let shuffle = false;
  let shuffledRemaining = [];
  const search = at('search');
  if (search && !search.placeholder) search.placeholder = 'Search library';
  const playlistNameField = at('playlist-name');
  if (playlistNameField && !playlistNameField.placeholder) playlistNameField.placeholder = 'Playlist name';
  const text = (name,value) => each(name,node => { if (node.textContent !== value) node.textContent = value; });
  const notify = message => {
    text('status',message);
    text('dialog-status',message);
  };
  const listen = (name,type,handler) => each(name,node => node.addEventListener(type,handler,{signal}));
  const control = (name,label,glyph) => each(name,node => showControl(node,label,glyph));
  const rowAction = (label,name,handler,glyph) => {
    const node = button(iconRows ? '' : label,name,handler);
    if (iconRows) {
      node.dataset.xtyIconMode = '0';
      node.title = name;
      paintGlyph(node,glyph);
    }
    return node;
  };
  const press = (name,value) => each(name,node => node.setAttribute('aria-pressed',String(value)));
  function persist() {
    try { localStorage.setItem(slot,JSON.stringify(storeDeckPreferences(prefs,bundled,audio.volume))); } catch {}
  }
  function listTracks() {
    if (view === 'favorites') return [...prefs.favorites];
    if (view === 'history') return prefs.recent;
    return prefs.lists.get(view)?.tracks ?? [...tracks.keys()];
  }
  function checkpoint(force = false) {
    if (!current || !bundled.has(current) || !Number.isFinite(audio.currentTime)) return;
    if (pendingResume?.id === current) return;
    const time = Math.min(86400,(audio.ended ? 0 : audio.currentTime));
    if (!force && Math.abs(time-lastCheckpoint) < 5) return;
    prefs.bookmark = {id:current,time};
    lastCheckpoint = time;
    persist();
  }
  function clock() {
    text('elapsed',duration(audio.currentTime));
    text('length',duration(audio.duration));
    control('play',audio.paused ? 'Play' : 'Pause',audio.paused ? 'play' : 'pause');
    if (session) session.playbackState = audio.paused ? 'paused' : 'playing';
    const playing = !audio.paused && !audio.ended;
    if (canvas.dataset.deckPlaying !== String(playing)) canvas.dataset.deckPlaying = String(playing);
    const length = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    each('seek', seek => {
      seek.disabled = !length;
      seek.max = length || 1;
      seek.value = audio.currentTime;
      seek.style.setProperty('--deck-level', (length ? Math.min(1,audio.currentTime/length)*100 : 0) + '%');
      seek.setAttribute('aria-valuetext',duration(audio.currentTime) + ' of ' + duration(length));
    });
  }
  function volumeState() {
    each('volume', node => {
      node.value = audio.volume;
      node.style.setProperty('--deck-level', (audio.muted ? 0 : audio.volume*100) + '%');
    });
    press('mute',audio.muted);
    control('mute',audio.muted ? 'Unmute' : 'Mute',audio.muted ? 'muted' : 'volume');
  }
  function artwork(slot, track) {
    const cover = track.cover;
    if (cover) {
      const image = element('img','deck-now-image');
      image.alt = '';
      image.src = cover;
      slot.replaceChildren(image);
    } else slot.replaceChildren(makeGlyph(document,'file','deck-glyph'));
  }
  function play() {
    if (!current) return;
    if (nativeAudio && !nativeAudio.requestFocus()) { notify('Audio is in use by another app.'); return; }
    audio.play().catch(error => {
      if (error.name !== 'AbortError') {
        nativeAudio?.releaseFocus();
        notify('This track could not start.');
      }
    });
  }
  function setContext(ids,start) {
    context = ids;
    if (shuffle) shuffledRemaining = shuffleSequence(ids,start);
  }
  function choose(id,start = true) {
    const track = tracks.get(id);
    if (!track) return;
    if (shuffle) shuffledRemaining = shuffledRemaining.filter(item=>item!==id);
    if (current && current !== id) previous = [...previous.slice(-63),current];
    if (id !== current) {
      if (current) pendingResume = null;
      current = id;
      lastCheckpoint = 0;
      audio.src = track.src;
      text('now-title',track.title);
      text('now-artist',track.artist);
      each('now-cover',slot => artwork(slot,track));
      text('now-genre',track.genre);
      if (session && typeof MediaMetadata !== 'undefined') session.metadata = new MediaMetadata({
        title:track.title,artist:track.artist,artwork:track.cover ? [{src:track.cover}] : []
      });
    } else if (audio.ended) audio.currentTime = 0;
    if (start) {
      checkpoint(true);
      prefs.recent = [id,...prefs.recent.filter(item => item !== id)].slice(0,32);
      persist();
      play();
    }
    const activeSaved = prefs.favorites.has(current);
    control('save-now',activeSaved ? 'Saved' : 'Save','favorite');
    press('save-now',activeSaved);
    renderRows();
    renderQueue();
  }
  function nextId(automatic) {
    if (queue.length) return queue.shift();
    if (shuffle && context.length > 1) {
      if (!shuffledRemaining.length && (!automatic || repeat === 2)) {
        shuffledRemaining = shuffleSequence(context,current);
      }
      return shuffledRemaining.shift();
    }
    const index = context.indexOf(current);
    return context[index+1] ?? (!automatic || repeat === 2 ? context[0] : null);
  }
  function next(automatic = false) {
    const candidate = nextId(automatic);
    if (candidate === current && audio.ended) audio.currentTime = 0;
    if (candidate) choose(candidate);
    else clock();
  }
  function save(id) {
    if (!id) return;
    if (prefs.favorites.has(id)) prefs.favorites.delete(id);
    else prefs.favorites.add(id);
    persist();
    if (current) control('save-now',prefs.favorites.has(current) ? 'Saved' : 'Save','favorite');
    press('save-now',prefs.favorites.has(current));
    renderRows();
  }
  function setView(name) {
    view = name;
    const label = {all:'Track library',favorites:'Favorites',history:'Recently played'}[view] ?? prefs.lists.get(view)?.name;
    text('view-title',label);
    for (const id of ['all','favorites','history']) press(id,view === id);
    renderRows();
    renderLists();
  }
  function renderRows() {
    const mount = at('tracks');
    if (!mount) return;
    const query = at('search')?.value.trim().toLocaleLowerCase() ?? '';
    const visible = listTracks().filter(id => {
      const row = tracks.get(id);
      return row && (row.title + ' ' + row.artist + ' ' + row.genre).toLocaleLowerCase().includes(query);
    });
    text('track-count',visible.length + (visible.length === 1 ? ' track' : ' tracks'));
    const rows = visible.map((id,index) => {
      const track = tracks.get(id);
      const row = element('div','deck-track');
      row.dataset.current = String(current === id);
      const info = button('', 'Play ' + track.title, () => {setContext(visible,id); choose(id);});
      info.className = 'deck-track-title';
      const identity = element('span','deck-track-identity');
      identity.append(element('strong','',track.title),element('small','',track.artist));
      if (track.cover) {
        const image = element('img','deck-cover'); image.alt = ''; image.src = track.cover;
        info.append(image);
      } else info.append(element('span','deck-cover deck-cover-empty',String(index+1).padStart(2,'0')));
      info.append(identity);
      const saved = rowAction(prefs.favorites.has(id) ? 'Saved' : 'Save','Favorite ' + track.title,()=>save(id),'favorite');
      saved.setAttribute('aria-pressed',String(prefs.favorites.has(id)));
      const add = rowAction('Queue','Queue ' + track.title,()=>{
        if (queue.length >= 250) { notify('The queue is full.'); return; }
        queue.push(id); renderQueue(); notify('Queued ' + track.title + '.');
      },'queue');
      const playlist = rowAction(prefs.lists.has(view) ? 'Remove' : 'Add',
        (prefs.lists.has(view) ? 'Remove ' : 'Add ') + track.title + ' ' + (prefs.lists.has(view) ? 'from playlist' : 'to playlist'),
        () => {
          const selected = playlistSelect?.value;
          if (!updatePlaylist(prefs,prefs.lists.has(view) ? 'remove' : 'add',prefs.lists.has(view) ? view : selected,id)) {
            notify(selected ? 'Playlist is full or already contains this track.' : 'Create or choose a playlist first.'); return;
          }
          persist(); renderRows(); notify('Playlist updated.');
        },prefs.lists.has(view) ? 'minus' : 'plus');
      const controls = element('div','deck-row-actions');
      controls.append(saved,add,playlist);
      row.append(info,element('span','deck-genre',track.genre),controls);
      return row;
    });
    mount.replaceChildren(...(rows.length ? rows : [element('p','deck-empty','No matching tracks.')]));
  }
  function renderQueue() {
    const mount = at('queue');
    if (!mount) return;
    const upcoming = queue.length ? queue : shuffle ? shuffledRemaining : context.slice(Math.max(0,context.indexOf(current)+1));
    mount.replaceChildren(...upcoming.slice(0,250).map((id,index) => {
      const row = element('div','deck-queue-row');
      const track = tracks.get(id);
      const title = button('', 'Play queued ' + track.title,()=>{
        if (queue.length) {
          queue.splice(index,1);
        }
        choose(id);
      });
      title.className = 'deck-queue-title';
      title.append(element('strong','',track.title),element('small','',track.artist));
      row.append(element('span','deck-queue-index',String(index+1).padStart(2,'0')),title);
      if (queue.length) {
        const edit = (arrow,label,step,glyph) => rowAction(arrow,label + ' ' + track.title,()=>{
          queue = step ? moveQueue(queue,index,step) : queue.filter((_,position)=>position !== index);
          renderQueue();
        },glyph);
        row.append(edit('↑','Move up',-1,'up'),edit('↓','Move down',1,'down'),edit('×','Remove from queue',0,'close'));
      }
      return row;
    }));
    if (!upcoming.length) mount.append(element('p','deck-empty','The queue is empty.'));
    text('queue-kind',queue.length ? 'MANUAL QUEUE' : 'FROM THIS SESSION');
  }
  function renderLists() {
    const mount = at('playlists');
    if (mount) mount.replaceChildren(...(prefs.lists.size ? [...prefs.lists.values()].map(list => {
      const node = button(list.name,'Open playlist ' + list.name,()=>setView(list.id));
      node.setAttribute('aria-pressed',String(list.id===view));
      return node;
    }) : [element('p','deck-empty','Create a playlist to collect tracks.')]));
    const choice = playlistSelect;
    if (choice) {
      const selected = choice.value;
      choice.replaceChildren(...[...prefs.lists.values()].map(list=>{
        const option=element('option','',list.name);
        option.value=list.id;
        return option;
      }));
      if (prefs.lists.has(selected)) choice.value=selected;
    }
  }
  function changeList(action) {
    const field = at('playlist-name');
    const selected = playlistSelect?.value;
    const id = action === 'create' ? 'p-' + Array.from(crypto.getRandomValues(new Uint32Array(4)), word => word.toString(36)).join('-') : selected;
    if (!updatePlaylist(prefs,action,id,playlistName(field?.value))) { notify('Choose a playlist and enter a name when needed.'); return; }
    if (field) field.value = '';
    persist();
    setView(action === 'delete' ? 'all' : id);
    if (playlistSelect && action !== 'delete') playlistSelect.value = id;
    notify(action === 'delete' ? 'Playlist deleted.' : 'Playlist saved.');
  }

  for (const name of ['all','favorites','history']) listen(name,'click',()=>setView(name));
  for (const [name,action] of [['create-list','create'],['rename-list','rename'],['delete-list','delete']]) {
    listen(name,'click',()=>changeList(action));
  }
  listen('search','input',renderRows);
  listen('play-session','click',()=>{
    const order=[...bundled];
    setContext(order,order[0]);
    if(order.length) choose(order[0]);
  });
  listen('play','click',()=>{if (audio.paused) { if (current) choose(current); } else audio.pause();});
  listen('next','click',()=>next());
  function goPrevious() {
    if (audio.currentTime>3) { audio.currentTime=0; return; }
    const last=previous.pop();
    if (last) { choose(last); previous.pop(); }
    else if (current) audio.currentTime=0;
  }
  listen('previous','click',goPrevious);
  listen('save-now','click',()=>save(current));
  listen('repeat','click',()=>{
    repeat=(repeat+1)%3; audio.loop=repeat===1;
    control('repeat',['Repeat off','Repeat one','Repeat all'][repeat],repeat===1 ? 'repeatOne' : 'repeat'); press('repeat',repeat>0);
  });
  listen('shuffle','click',()=>{
    shuffle=!shuffle;
    shuffledRemaining=shuffle ? shuffleSequence(context,current) : [];
    press('shuffle',shuffle);
    renderQueue();
  });
  listen('volume','input',event=>{
    audio.volume=Number(event.target.value);
    audio.muted=false;
    persist();
    volumeState();
  });
  listen('mute','click',()=>{
    audio.muted=!audio.muted;
    volumeState();
  });
  listen('seek','input',event=>{
    if (!Number.isFinite(audio.duration)) return;
    audio.currentTime=Number(event.target.value);
    clock();
  });
  volumeState();
  listen('import-files','click',()=>pick.click());
  pick.addEventListener('change',()=>{
    let added=0;
    for (const file of pick.files) {
      if (imports.size === 64 || file.size > 64*1024*1024 || importBytes + file.size > 256*1024*1024 || !file.size ||
        !/\.(wav|mp3|ogg|flac|m4a|webm|aac|opus)$/i.test(file.name)) continue;
      const id='local:'+file.name+':'+file.size+':'+file.lastModified;
      if (tracks.has(id)) continue;
      const src=URL.createObjectURL(file);
      imports.add(src);
      importBytes += file.size;
      tracks.set(id,{id,src,title:file.name.replace(/\.[^.]+$/,''),artist:'Your device',genre:'Local file'});
      added++;
    }
    pick.value='';
    setView('all');
    notify(added ? 'Added ' + added + ' local audio files.' : 'No supported files added.');
  },{signal});
  for (const event of ['timeupdate','durationchange','play','pause']) audio.addEventListener(event,clock,{signal});
  audio.addEventListener('loadedmetadata',()=>{
    if (pendingResume?.id !== current) return;
    const target = Math.min(pendingResume.time,Math.max(0,audio.duration-.25));
    pendingResume = null;
    if (Number.isFinite(target)) audio.currentTime = target;
  },{signal});
  audio.addEventListener('timeupdate',()=>checkpoint(),{signal});
  audio.addEventListener('pause',()=>checkpoint(true),{signal});
  window.addEventListener('pagehide',()=>checkpoint(true),{signal});
  audio.addEventListener('ended',()=>{
    nativeAudio?.releaseFocus();
    next(true);
  },{signal});
  if (nativeAudio) {
    audio.addEventListener('pause',()=>{ if (audio.paused) nativeAudio.releaseFocus(); },{signal});
    window.addEventListener('xty:pause-audio',()=>audio.pause(),{signal});
  }
  audio.addEventListener('error',()=>notify('This audio format could not be decoded.'),{signal});
  for (const [action,handler] of [
    ['play',()=>current && choose(current)],['pause',()=>audio.pause()],['nexttrack',()=>next()],
    ['previoustrack',goPrevious],['seekto',event=>{
      if (Number.isFinite(audio.duration) && typeof event.seekTime === 'number') audio.currentTime = event.seekTime;
    }]
  ]) {
    if (!session) break;
    try { session.setActionHandler(action,handler); sessionActions.add(action); } catch {}
  }
  if (context.length) choose(initialBookmark?.id ?? context[0],false);
  setView('all');
  clock();

  return () => {
    actions.abort();
    nativeAudio?.releaseFocus();
    for (const action of sessionActions) session.setActionHandler(action,null);
    if (session) { session.metadata = null; session.playbackState = 'none'; }
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    imports.forEach(url=>URL.revokeObjectURL(url));
    pick.remove();
  };
}
