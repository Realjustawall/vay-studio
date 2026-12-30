import {UiGlyph} from './ui-glyph.mjs';
import React, {useEffect, useId, useRef, useState} from 'react';
import {asSeconds, centiseconds, clipRange, maximumClip, minimumClip} from './media-range.mjs';
import {openMediaClient} from './media-client.mjs';

const h = React.createElement;
const filters = [['all', 'All files'], ['audio', 'Audio'], ['video', 'Video'], ['image', 'Stills'], ['saved', 'Favorites']];
const names = {audio: 'Audio', video: 'Video', image: 'Still'};
const marks = {audio: '≋', video: '▷', image: '◈'};

const durationLabel = seconds => Number.isFinite(seconds) && seconds >= 0 ?
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') : '—';
const sizeLabel = size => size < 1048576 ? Math.max(1, Math.round(size / 1024)) + ' KB' :
  (size / 1048576).toFixed(1) + ' MB';

function MediaTransport({item, client, previous, next, activateNext, volume, setVolume, autoPlay}) {
  const player = useRef(null);
  const scope = useRef(null);
  const audioGraph = useRef(null);
  const [source, setSource] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fault, setFault] = useState('');
  const type = item?.kind;
  const playable = type === 'audio' || type === 'video';
  useEffect(() => {
    if (!item || !client) return;
    let mounted = true;
    let objectURL;
    Promise.resolve().then(() => client.file(item.id)).then(file => {
      if (!mounted) return;
      if (!file) throw new Error('The stored file is unavailable.');
      if (typeof file === 'string') setSource(file);
      else { objectURL = URL.createObjectURL(file); setSource(objectURL); }
    }).catch(error => { if (mounted) setFault(error.message); });
    return () => { mounted = false; if (objectURL) URL.revokeObjectURL(objectURL); };
  }, [item?.id, client]);
  useEffect(() => {
    if (player.current) player.current.volume = volume;
  }, [source, volume]);
  useEffect(() => () => { audioGraph.current?.context.close().catch(() => {}); }, []);
  useEffect(() => {
    const analyser = audioGraph.current?.analyser;
    const canvas = scope.current;
    const brush = canvas?.getContext('2d');
    if (!analyser || !brush || !playing) return;
    const signal = new Uint8Array(analyser.fftSize);
    const {width, height} = canvas;
    let frame;
    function draw() {
      analyser.getByteTimeDomainData(signal);
      brush.clearRect(0, 0, width, height);
      brush.beginPath();
      brush.moveTo(0, signal[0] * height / 256);
      for (let i = 1; i < signal.length; i++) {
        brush.lineTo(i * width / (signal.length - 1), signal[i] * height / 256);
      }
      brush.strokeStyle = '#b7dec0';
      brush.lineWidth = 2;
      brush.stroke();
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => { cancelAnimationFrame(frame); brush.clearRect(0, 0, width, height); };
  }, [playing]);
  function startMeter(element) {
    if (type !== 'audio' || !globalThis.AudioContext) return;
    if (!audioGraph.current) {
      let context;
      try {
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        analyser.connect(context.destination);
        context.createMediaElementSource(element).connect(analyser);
        audioGraph.current = {context, analyser};
      } catch {
        context?.close().catch(() => {});
        return;
      }
    }
    audioGraph.current.context.resume().catch(() => {});
  }
  const syncTime = event => {
    const element = event.currentTarget;
    setSeconds(element.currentTime);
    setDuration(Number.isFinite(element.duration) ? element.duration : 0);
  };
  const toggle = async () => {
    if (!player.current) return;
    if (!player.current.paused) { player.current.pause(); return; }
    try { setFault(''); startMeter(player.current); await player.current.play(); }
    catch { setFault('Playback could not start.'); }
  };
  return h(React.Fragment, null,
    h('div', {className: 'media-monitor' + (type === 'image' || type === 'video' ? ' media-monitor-visual' : '')},
      source && type === 'image' && h('img', {src: source, alt: item.title, onError: () => setFault('The image could not be decoded.')}),
      source && playable && h(type, {ref: player, src: source, preload: 'metadata', playsInline: true,
        autoPlay, onLoadedMetadata: syncTime, onDurationChange: syncTime, onTimeUpdate: syncTime,
        onPlay: () => setPlaying(true), onPause: () => setPlaying(false),
        onEnded: () => { setPlaying(false); activateNext(); },
        onError: () => setFault('This device cannot play the original format.')}),
      (!type || type === 'audio') && h('div', {className: 'media-wave'},
        h('canvas', {ref: scope, width: 640, height: 112, 'aria-hidden': true}),
        h('span', null, type === 'audio' ? 'Audio signal' : 'No media loaded')),
      fault && h('span', {className: 'media-fault', role: 'alert'}, fault)),
    h('div', {className: 'media-item-title'}, h('strong', null, item?.title ?? 'Nothing selected'),
      item && h('span', null, [names[type], item.codec?.toUpperCase(), sizeLabel(item.size),
        item.width && item.height ? item.width + ' × ' + item.height : ''].filter(Boolean).join(' · '))),
    h('div', {className: 'media-timeline'},
      h('span', null, durationLabel(seconds)),
      h('input', {type: 'range', min: 0, max: duration || 1, step: 0.05, value: seconds,
        'aria-label': 'Seek', disabled: !duration, onChange: event => { player.current.currentTime = Number(event.target.value); }}),
      h('span', null, durationLabel(duration || item?.duration))),
    h('div', {className: 'media-controls'},
      h('button', {type: 'button', disabled: !previous, 'aria-label': 'Previous file', onClick: previous}, h(UiGlyph, {name: 'before'})),
      h('button', {type: 'button', className: 'media-play', disabled: !playable || !source, 'aria-label': playing ? 'Pause' : 'Play',
        onClick: toggle}, h(UiGlyph, {name: playing ? 'pause' : 'play'})),
      h('button', {type: 'button', disabled: !next, 'aria-label': 'Next file', onClick: next}, h(UiGlyph, {name: 'after'})),
      h('label', {className: 'media-volume'}, h('span', null, 'Volume'),
        h('input', {type: 'range', min: 0, max: 1, step: .05, value: volume,
          onChange: event => setVolume(Number(event.target.value))}))));
}

function TrimVideo({duration, busy, onExport}) {
  const endLimit = Math.floor(duration * 100);
  const [start, setStart] = useState('0.00');
  const [end, setEnd] = useState(asSeconds(Math.min(maximumClip, endLimit)));
  const range = clipRange(centiseconds(start), centiseconds(end), duration);
  return h('details', {className: 'media-trim'}, h('summary', null, 'Trim video'),
    h('div', {className: 'media-trim-fields'},
      h('label', null, 'Start (seconds)', h('input', {type: 'number', min: 0, max: asSeconds(endLimit), step: .01,
        value: start, onChange: event => setStart(event.target.value)})),
      h('label', null, 'End (seconds)', h('input', {type: 'number', min: .1, max: asSeconds(endLimit), step: .01,
        value: end, onChange: event => setEnd(event.target.value)}))),
    h('button', {type: 'button', disabled: !range || Boolean(busy), onClick: () => onExport('mp4', range)}, 'Export clip'),
    !range && h('p', null, 'Choose a range of 0.10 seconds to 15 minutes within the video.'));
}

export function MediaWorkspace({title, description, platform, artwork}) {
  const persistent = platform === 'windows' || platform === 'android';
  const [client, setClient] = useState(null);
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [volume, setVolume] = useState(.75);
  const [autoPlay, setAutoPlay] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const input = useRef(null);
  const titleId = useId();
  useEffect(() => {
    let mounted = true;
    let connection;
    setBusy('Reading library…');
    openMediaClient(platform).then(async ready => {
      connection = ready;
      if (!mounted) { ready.close?.(); return; }
      const entries = await ready.list();
      if (mounted) {
        setClient(ready); setItems(entries); setSelected(entries[0]?.id ?? null);
      }
    }).catch(failure => { if (mounted) setError(failure.message); })
      .finally(() => { if (mounted) setBusy(''); });
    return () => { mounted = false; connection?.close?.(); };
  }, [platform]);
  const visible = items.filter(item => (filter === 'all' || filter === item.kind || (filter === 'saved' && item.favorite)) &&
    item.title.toLowerCase().includes(query.trim().toLowerCase()));
  const item = items.find(entry => entry.id === selected);
  const position = visible.findIndex(entry => entry.id === selected);
  const before = position > 0 ? visible[position - 1] : null;
  const after = position >= 0 ? visible[position + 1] : null;
  const select = (entry, play = false) => { setSelected(entry.id); setAutoPlay(play); setError(''); };
  async function importFiles(event) {
    const files = Array.from(event.target.files).slice(0, 100);
    event.target.value = '';
    if (!files.length) return;
    const added = [];
    const faults = [];
    setNotice('');
    setError('');
    try {
      for (const [index, file] of files.entries()) {
        setBusy('Importing ' + (index + 1) + ' of ' + files.length + '…');
        try {
          added.push(await client.add(file));
        } catch (failure) { faults.push(file.name + '. ' + failure.message); }
      }
      if (added.length) {
        setItems(current => [...added, ...current]); setFilter('all'); setQuery(''); select(added[0]);
        setNotice(added.length + (added.length === 1 ? ' file imported.' : ' files imported.'));
      }
      if (faults.length) setError(faults[0] + (faults.length > 1 ? ' ' + (faults.length - 1) + ' other imports failed.' : ''));
    } finally { setBusy(''); }
  }
  async function favorite(entry) {
    const value = Number(!entry.favorite);
    setError('');
    if (persistent) setBusy('Updating favorites…');
    try {
      const updated = await client.favorite(entry.id, value);
      setItems(current => current.map(other => other.id === entry.id ? updated : other));
    } catch (failure) { setError(failure.message); }
    finally { if (persistent) setBusy(''); }
  }
  async function remove(entry) {
    if (!window.confirm('Remove “' + entry.title + '” from this library? The original file stays on your device.')) return;
    setError('');
    setBusy('Removing file…');
    try {
      await client.remove(entry.id);
      setItems(current => current.filter(other => other.id !== entry.id));
      setSelected(null);
      setNotice('File removed from the library.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  }
  async function exportFile(preset, clip) {
    setError('');
    setNotice('');
    setBusy('Converting to ' + preset.toUpperCase() + '…');
    try {
      const url = URL.createObjectURL(await client.export(item.id, preset, clip));
      const download = document.createElement('a');
      download.href = url;
      download.download = item.title.replace(/\.[^.]+$/, '') + (clip ? '-clip.' : '-export.') + preset;
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setNotice(preset.toUpperCase() + ' export ready.');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  }
  return h('section', {className: 'media-workspace', 'aria-labelledby': titleId},
    h('header', {className: 'media-hero', style: artwork ? {'--media-art': 'url(' + artwork + ')'} : undefined},
      h('div', {className: 'media-hero-copy'}, h('h1', {id: titleId}, title), h('p', null, description),
        h('div', {className: 'media-hero-actions'},
          h('button', {type: 'button', className: 'media-import', disabled: !client || Boolean(busy), onClick: () => input.current.click()}, '+ Add files'),
          h('span', {className: 'media-mode'}, persistent ? 'Local storage' : 'Session storage')),
        h('input', {ref: input, type: 'file', hidden: true, multiple: true, onChange: importFiles,
          'aria-label': 'Choose media files', accept: 'audio/*,video/*,image/*,.mkv,.avi,.flac,.opus'}))),
    h('div', {className: 'media-notices'},
      h('span', {role: 'status'}, busy || notice),
      error && h('p', {role: 'alert'}, error)),
    h('div', {className: 'media-layout'},
      h('section', {className: 'media-library', 'aria-label': 'Library'},
        h('header', {className: 'media-section-heading'}, h('h2', null, 'Library'), h('span', null, items.length + (items.length === 1 ? ' file' : ' files'))),
        h('input', {type: 'search', 'aria-label': 'Search files', placeholder: 'Search files', value: query,
          onChange: event => setQuery(event.target.value)}),
        h('div', {className: 'media-filters', role: 'group', 'aria-label': 'Filter by type'}, filters.map(([id, name]) =>
          h('button', {key: id, type: 'button', 'aria-pressed': id === filter, onClick: () => setFilter(id)}, name))),
        visible.length ? h('ul', {className: 'media-list'}, visible.map(entry =>
          h('li', {key: entry.id},
            h('button', {type: 'button', className: 'media-record', 'aria-current': entry.id === selected ? 'true' : undefined,
              onClick: () => select(entry)},
              h('span', {className: 'media-kind', 'data-kind': entry.kind, 'aria-hidden': true}, marks[entry.kind]),
              h('span', {className: 'media-record-name'}, h('strong', null, entry.title), h('span', null, names[entry.kind])),
              h('span', {className: 'media-record-time'}, entry.duration ? durationLabel(entry.duration) : sizeLabel(entry.size))),
            h('button', {type: 'button', className: 'media-star', 'aria-label': 'Favorite ' + entry.title, 'aria-pressed': Boolean(entry.favorite),
              disabled: Boolean(busy), onClick: () => favorite(entry)}, entry.favorite ? '★' : '☆')))) :
          h('p', {className: 'media-empty'}, items.length ? 'No files match your search or filter.' : 'Add files to start your library.')),
      h('section', {className: 'media-deck', 'aria-label': 'Playback and preview'},
        h('header', {className: 'media-section-heading'}, h('h2', null, 'Playback'), h('span', null, item ? names[item.kind] : 'Idle')),
        h(MediaTransport, {key: item?.id ?? 'empty', item, client, previous: before && (() => select(before)), next: after && (() => select(after)),
          activateNext: () => { if (after && after.kind !== 'image') select(after, true); }, volume, setVolume, autoPlay}),
        item && h('div', {className: 'media-exports', role: 'group', 'aria-label': 'File actions'},
          client?.export && (item.kind === 'image' ? ['jpg'] : item.kind === 'audio' ? ['wav'] : ['mp4', 'jpg']).map(preset =>
            h('button', {key: preset, type: 'button', disabled: Boolean(busy), onClick: () => exportFile(preset)},
              'Export ' + preset.toUpperCase())),
          h('button', {type: 'button', className: 'media-remove', disabled: Boolean(busy), onClick: () => remove(item)}, 'Remove from library')),
        client?.export && item?.kind === 'video' && item.duration * 100 >= minimumClip &&
          h(TrimVideo, {key: 'trim:' + item.id, duration: item.duration, busy, onExport: exportFile}))));
}

