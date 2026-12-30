const maxLists = 32;
const maxTracks = 250;
export const playlistName = value => String(value ?? '').trim().slice(0,64);
const boundedIds = (value, known) => Array.isArray(value) ?
  [...new Set(value.slice(0,maxTracks).filter(id => known.has(id)))] : [];

export function readDeckPreferences(value, known) {
  const source = value && typeof value === 'object' ? value : {};
  const lists = new Map();
  for (const item of Array.isArray(source.lists) ? source.lists.slice(0,maxLists) : []) {
    if (!item || typeof item.id !== 'string' || !/^p-[a-z0-9-]{1,60}$/.test(item.id) ||
        typeof item.name !== 'string' || !playlistName(item.name) || lists.has(item.id)) continue;
    lists.set(item.id,{id:item.id,name:playlistName(item.name),tracks:boundedIds(item.tracks,known)});
  }
  const resume = source.resume;
  const bookmark = resume && known.has(resume.id) && Number.isFinite(resume.time) &&
    resume.time >= 0 && resume.time <= 86400 ? {id:resume.id,time:resume.time} : null;
  return {lists, bookmark, favorites:new Set(boundedIds(source.favorites,known)), recent:boundedIds(source.recent,known).slice(0,32),
    volume:typeof source.volume === 'number' && source.volume >= 0 && source.volume <= 1 ? source.volume : .8};
}

export function storeDeckPreferences(state, known, volume) {
  return {lists:[...state.lists.values()].map(list => ({...list,tracks:boundedIds(list.tracks,known)})),
    favorites:boundedIds([...state.favorites],known),recent:boundedIds(state.recent,known),volume,
    resume:state.bookmark && known.has(state.bookmark.id) ? state.bookmark : null};
}

export function updatePlaylist(state, action, listId, value) {
  const {lists} = state;
  const list = lists.get(listId);
  const name = playlistName(value);
  if (action === 'create' && !list && name && lists.size < maxLists) {
    lists.set(listId,{id:listId,name,tracks:[]});
    return true;
  }
  if (!list) return false;
  if (action === 'rename' && name) list.name = name;
  else if (action === 'delete') lists.delete(listId);
  else if (action === 'add' && list.tracks.length < maxTracks && !list.tracks.includes(value)) list.tracks.push(value);
  else if (action === 'remove' && list.tracks.includes(value)) list.tracks = list.tracks.filter(id => id !== value);
  else return false;
  return true;
}

export function moveQueue(items,index,delta) {
  const destination = index + delta;
  if (!Number.isInteger(index) || ![-1,1].includes(delta) || index < 0 ||
      index >= items.length || destination < 0 || destination >= items.length) return items;
  const next = items.slice();
  [next[index],next[destination]] = [next[destination],next[index]];
  return next;
}

export function shuffleSequence(items,current,random = Math.random) {
  const order = items.filter(id=>id!==current);
  for (let index=order.length-1; index>0; index--) {
    const other=Math.floor(random()*(index+1));
    [order[index],order[other]]=[order[other],order[index]];
  }
  return order;
}
