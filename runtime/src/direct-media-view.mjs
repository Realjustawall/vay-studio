import React, {useEffect, useRef, useState} from 'react';
import {UiGlyph} from './ui-glyph.mjs';

const h = React.createElement;
const playbackRates = [.5, .75, 1, 1.25, 1.5, 2];

function timeLabel(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const rounded = Math.floor(seconds);
  const minutes = Math.floor(rounded / 60);
  return minutes + ':' + String(rounded % 60).padStart(2, '0');
}

export function ProgramImage({entry, description, caption, persian}) {
  const [unavailable, setUnavailable] = useState(false);
  return h('figure', {className: 'xny-program-image'},
    entry && !unavailable
      ? h('img', {src: entry.source, alt: description, decoding: 'async', referrerPolicy: 'no-referrer',
        onError: () => setUnavailable(true)})
      : h('p', {role: 'status'}, persian ? 'تصویر قابل نمایش نیست.' : 'The image is unavailable.'),
    caption && h('figcaption', null, caption));
}

export function DirectPlayer({entry, title, poster, persian}) {
  const local = (fa, en) => persian ? fa : en;
  const root = useRef(null);
  const player = useRef(null);
  const full = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [minimized, minimize] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [fault, setFault] = useState('');
  const video = entry?.type === 'video';
  const enlarged = fullscreen || overlay;

  useEffect(() => {
    const changed = () => setFullscreen(document.fullscreenElement === root.current);
    const observer = new IntersectionObserver(() => {
      if (root.current && root.current.getClientRects().length === 0) player.current?.pause();
    });
    document.addEventListener('fullscreenchange', changed);
    observer.observe(root.current);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!overlay) return;
    const saved = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.current.focus();
    return () => { document.body.style.overflow = saved; };
  }, [overlay]);

  async function togglePlay() {
    const media = player.current;
    if (!media || media.error) return;
    if (!media.paused) { media.pause(); return; }
    try {
      await media.play();
      setFault('');
    } catch (error) {
      if (error.name !== 'AbortError') setFault(local('پخش شروع نشد. سازگاری فایل را بررسی کنید.', 'Playback could not start. Check the file format.'));
    }
  }

  function seek(value) {
    if (!player.current || duration <= 0) return;
    const next = Math.min(duration, Math.max(0, value));
    setPosition(next);
    player.current.currentTime = next;
  }

  async function toggleFullscreen() {
    if (overlay) {
      setOverlay(false);
      full.current?.focus();
      return;
    }
    if (document.fullscreenElement === root.current) {
      await document.exitFullscreen();
      return;
    }
    minimize(false);
    try {
      if (!root.current.requestFullscreen) throw new Error('Fullscreen API is not available');
      await root.current.requestFullscreen();
    } catch {
      setOverlay(true);
    }
  }

  function shortcuts(event) {
    if (overlay && event.key === 'Escape') {
      event.preventDefault();
      void toggleFullscreen();
      return;
    }
    if (overlay && event.key === 'Tab') {
      const controls = [...root.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')];
      const edge = event.shiftKey ? controls[0] : controls.at(-1);
      const destination = event.shiftKey ? controls.at(-1) : controls[0];
      if (edge === document.activeElement) { event.preventDefault(); destination?.focus(); }
    }
    if (event.target !== root.current) return;
    if (event.key === ' ' || event.key === 'k') {
      event.preventDefault();
      void togglePlay();
    } else if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      seek(position + (event.key === 'ArrowLeft' ? -5 : 5));
    }
  }

  const toggleLabel = playing ? local('توقف موقت', 'Pause') : local('پخش', 'Play');
  const fullscreenLabel = enlarged ? local('خروج از تمام‌صفحه', 'Exit fullscreen') : local('پلیر تمام‌صفحه', 'Fullscreen player');
  const muteLabel = muted ? local('وصل صدا', 'Unmute') : local('قطع صدا', 'Mute');
  const action = (name, label, props) => h('button', {type: 'button', className: 'xny-direct-control',
    title: label, 'aria-label': label, ...props}, h(UiGlyph, {name}));
  return h('section', {ref: root, className: 'xny-direct-player', tabIndex: 0,
    'aria-label': title, 'data-minimized': minimized, 'data-overlay': overlay, 'data-kind': video ? 'video' : 'audio',
    ...(overlay ? {role: 'dialog', 'aria-modal': true} : {}), onKeyDown: shortcuts},
    h('header', {className: 'xny-direct-header'},
      h('div', null, h('h2', null, title), h('p', null, video ? local('ویدیو', 'Video') : local('فایل صوتی', 'Audio'))),
      h('div', {className: 'xny-direct-window'},
        action(minimized ? 'restore' : 'minimize', minimized ? local('باز کردن پلیر', 'Expand player') :
          local('جمع کردن پلیر', 'Minimize player'), {disabled: enlarged, 'aria-expanded': !minimized, onClick: () => minimize(!minimized)}),
        action(enlarged ? 'restore' : 'fullscreen', fullscreenLabel, {ref: full, onClick: toggleFullscreen}))),
    h('div', {className: 'xny-direct-stage', 'aria-hidden': true},
      entry && h(video ? 'video' : 'audio', {
        ref: player, src: entry.source, preload: 'metadata', ...(video ? {poster: poster?.source, playsInline: true} : {}),
        onDurationChange: event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0),
        onTimeUpdate: event => setPosition(event.currentTarget.currentTime),
        onPlay: () => setPlaying(true), onPause: () => setPlaying(false), onEnded: () => setPlaying(false),
        onRateChange: event => setRate(event.currentTarget.playbackRate),
        onVolumeChange: event => { setVolume(event.currentTarget.volume); setMuted(event.currentTarget.muted); },
        onError: () => { setPlaying(false); setFault(local('فایل در این دستگاه قابل پخش نیست.', 'This device cannot play the file.')); }
      }),
      !video && h('div', {className: 'xny-direct-audio-art'}, h(UiGlyph, {name: 'volume'}))),
    h('div', {className: 'xny-direct-timeline', dir: 'ltr'},
      h('span', null, timeLabel(position)),
      h('input', {type: 'range', min: 0, max: duration || 1, step: .01, value: Math.min(position, duration),
        disabled: !duration, 'aria-label': local('زمان پخش', 'Playback position'),
        'aria-valuetext': timeLabel(position), onChange: event => seek(Number(event.target.value))}),
      h('span', null, timeLabel(duration))),
    h('div', {className: 'xny-direct-controls'},
      action(playing ? 'pause' : 'play', toggleLabel, {className: 'xny-direct-control xny-direct-play',
        disabled: !entry, onClick: togglePlay}),
      action(muted ? 'muted' : 'volume', muteLabel, {disabled: !entry, 'aria-pressed': muted,
        onClick: () => { setMuted(!muted); player.current.muted = !muted; }}),
      h('input', {type: 'range', className: 'xny-direct-volume', min: 0, max: 1, step: .05,
        value: muted ? 0 : volume, disabled: !entry, 'aria-label': local('بلندی صدا', 'Volume'),
        onChange: event => {
          const value = Number(event.target.value);
          setMuted(false);
          setVolume(value);
          player.current.muted = false;
          player.current.volume = value;
        }}),
      h('select', {'aria-label': local('سرعت پخش', 'Playback speed'), value: rate, disabled: !entry,
        onChange: event => {
          const value = Number(event.target.value);
          setRate(value);
          player.current.playbackRate = value;
        }},
      playbackRates.map(value => h('option', {key: value, value}, value + '×')))),
    (fault || !entry) && h('p', {role: 'status', className: 'xny-direct-error'},
      fault || local('آدرس فایل در بسته موجود نیست.', 'The source is unavailable.')));
}
