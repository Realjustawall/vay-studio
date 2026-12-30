const formats = {
  mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', aac: 'audio/aac', m4a: 'audio/mp4',
  oga: 'audio/ogg', ogg: 'audio/ogg', opus: 'audio/ogg', mp4: 'video/mp4', mov: 'video/quicktime',
  mkv: 'video/x-matroska', webm: 'video/webm', avi: 'video/x-msvideo', ogv: 'video/ogg',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif'
};
const localLimit = 128 * 1024 * 1024;
const libraryLimit = 512 * 1024 * 1024;

function pickedFile(file) {
  const mime = formats[file.name.split('.').at(-1).toLowerCase()];
  if (!mime || file.size === 0 || file.size > localLimit) {
    throw new Error('Choose a supported media file up to 128 MiB.');
  }
  return {
    entry: {id: crypto.randomUUID(), title: file.name, size: file.size, mime, kind: mime.split('/')[0], added: Date.now(), favorite: 0},
    blob: new Blob([file], {type: mime})
  };
}
async function request(path, {body, headers} = {}) {
  const response = await fetch('media/' + path, {method: 'POST', body, headers, redirect: 'error'});
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.error || 'The local library is unavailable.');
  }
  return response;
}
const windows = {
  list: async () => (await (await request('list')).json()).items,
  add: async file => (await (await request('import', {body: file, headers: {
    'Content-Type': 'application/octet-stream', 'X-XNY-Filename': encodeURIComponent(file.name)
  }})).json()).item,
  favorite: async (id, value) => (await (await request('favorite/' + id + '/' + value)).json()).item,
  remove: async id => { await request('remove/' + id); },
  file: id => 'media/file/' + id,
  export: async (id, preset, clip) => (await request(clip ?
    'clip/' + id + '/' + clip.start + '/' + clip.end : 'convert/' + id + '/' + preset)).blob()
};
function session() {
  const entries = new Map();
  let total = 0;
  return {
    list: () => [...entries.values()].map(record => record.entry),
    add(file) {
      if (entries.size >= 100 || total + file.size > libraryLimit) throw new Error('The session library size limit has been reached.');
      const record = pickedFile(file);
      entries.set(record.entry.id, record);
      total += record.entry.size;
      return record.entry;
    },
    favorite(id, value) {
      const record = entries.get(id);
      record.entry = {...record.entry, favorite: value};
      return record.entry;
    },
    remove(id) { total -= entries.get(id).entry.size; entries.delete(id); },
    file: id => entries.get(id)?.blob
  };
}
function idbResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('The media database could not read this item.'));
  });
}
function commit(db, contents, action) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['media', 'blobs'], 'readwrite');
    const media = tx.objectStore('media');
    const blobs = tx.objectStore('blobs');
    let result;
    let fault;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(fault ?? new Error('The media database could not save this change.'));
    contents(media).onsuccess = event => {
      try { result = action(event.target.result, media, blobs); }
      catch (error) { fault = error; tx.abort(); }
    };
  });
}
async function android() {
  const opening = indexedDB.open('xny-local-media', 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore('media', {keyPath: 'id'});
    opening.result.createObjectStore('blobs');
  };
  const db = await idbResult(opening);
  db.onversionchange = () => db.close();
  const read = name => db.transaction(name).objectStore(name);
  return {
    list: async () => (await idbResult(read('media').getAll())).sort((a, b) => b.added - a.added),
    add(file) {
      const {entry, blob} = pickedFile(file);
      return commit(db, records => records.getAll(), (items, records, blobs) => {
        if (items.length >= 1000 || items.reduce((sum, item) => sum + item.size, entry.size) > libraryLimit) {
          throw new Error('The local library size limit has been reached.');
        }
        records.add(entry);
        blobs.add(blob, entry.id);
        return entry;
      });
    },
    favorite(id, value) {
      return commit(db, records => records.get(id), (entry, records) => {
        if (!entry) throw new Error('Item unavailable.');
        const updated = {...entry, favorite: value};
        records.put(updated);
        return updated;
      });
    },
    remove(id) {
      return commit(db, records => records.getKey(id), (key, records, blobs) => {
        if (key === undefined) throw new Error('Item unavailable.');
        records.delete(id);
        blobs.delete(id);
      });
    },
    file: id => idbResult(read('blobs').get(id)),
    close: () => db.close()
  };
}
export async function openMediaClient(platform) {
  if (platform === 'windows') return windows;
  if (platform === 'android') return android();
  return session();
}

