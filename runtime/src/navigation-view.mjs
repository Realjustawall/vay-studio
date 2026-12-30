import React, {useEffect, useRef, useState} from 'react';
import {UiGlyph} from './ui-glyph.mjs';

const h = React.createElement;
const positions = ['top', 'bottom', 'left', 'right'];
const mobileRule = '(max-width: 46rem)';

function iconButton(name, label, props) {
  return h('button', {type: 'button', className: 'xny-nav-control', 'aria-label': label, title: label, ...props},
    h(UiGlyph, {name}));
}

function useCompactViewport() {
  const [small, setSmall] = useState(() => globalThis.matchMedia(mobileRule).matches);
  useEffect(() => {
    const media = globalThis.matchMedia(mobileRule);
    const changed = event => setSmall(event.matches);
    setSmall(media.matches);
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, []);
  return small;
}

export function NavigationShell({position, mode, title, mark, pages, active, onSelect, direction, persian, children}) {
  const local = (fa, en) => persian ? fa : en;
  const [edge, setEdge] = useState(positions[position]);
  const [collapsed, setCollapsed] = useState(mode === 1 ? true : null);
  const [settings, setSettings] = useState(false);
  const [fullOpen, setFullOpen] = useState(false);
  const small = useCompactViewport();
  const compact = collapsed ?? small;
  const dialog = useRef(null);
  const fullscreen = useRef(null);
  const opener = useRef(null);

  function openFull(trigger) {
    opener.current = trigger;
    if (!dialog.current.open) dialog.current.showModal();
    setFullOpen(true);
  }
  useEffect(() => {
    if (mode === 2) openFull(fullscreen.current);
  }, [mode]);

  function select(index, close) {
    onSelect(index);
    if (close) dialog.current.close();
  }
  function moveFocus(event) {
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const current = buttons.indexOf(event.target);
    if (current < 0) return;
    const rtl = direction === 'rtl';
    const offset = {ArrowLeft:rtl ? 1 : -1, ArrowRight:rtl ? -1 : 1, ArrowUp:-1, ArrowDown:1}[event.key];
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
      offset ? (current + offset + buttons.length) % buttons.length : null;
    if (next === null) return;
    event.preventDefault();
    buttons[next]?.focus();
  }
  const links = inDialog => pages.map(({label}, index) =>
    h('button', {type: 'button', key: index, 'aria-current': index === active ? 'page' : undefined,
      className: 'xny-nav-page', onClick: () => select(index, inDialog)}, label));
  const brand = className => h('div', {className: 'xny-nav-brand ' + className},
    mark && h('span', {className: 'xny-nav-mark'}, mark), h('strong', null, title));
  const edgeLabels = persian ? ['بالا', 'پایین', 'چپ', 'راست'] : ['Top', 'Bottom', 'Left', 'Right'];

  return h('div', {className: 'xny-nav-shell', 'data-position': edge, 'data-compact': compact},
    h('header', {className: 'xny-nav-bar', dir: direction},
      h('div', {className: 'xny-nav-strip'}, brand(''),
        h('div', {className: 'xny-nav-controls'},
          pages.length > 0 && iconButton(compact ? 'menu' : 'minimize', compact ? local('باز کردن نوار', 'Expand navigation') :
            local('جمع کردن نوار', 'Minimize navigation'), {'aria-expanded': !compact, onClick: () => setCollapsed(!compact)}),
          iconButton('fullscreen', local('ناوبری تمام‌صفحه', 'Fullscreen navigation'), {
            ref: fullscreen, 'aria-haspopup': 'dialog', 'aria-expanded': fullOpen,
            onClick: event => openFull(event.currentTarget)
          }),
          iconButton('layout', local('تنظیم جای نوار', 'Navigation position'), {
            'aria-expanded': settings, onClick: () => setSettings(!settings)
          }))),
      settings && h('div', {className: 'xny-nav-settings'},
        h('label', null, local('جای نوار ناوبری', 'Navigation placement'),
          h('select', {'aria-label': local('جای نوار ناوبری', 'Navigation placement'),
            value: edge, onChange: event => setEdge(event.target.value)},
          positions.map((position, index) => h('option', {key: position, value: position}, edgeLabels[index]))))),
      pages.length > 0 && h('nav', {hidden: compact, className: 'xny-nav-pages', onKeyDown:moveFocus,
        'aria-label': local('صفحه‌ها', 'Pages')}, links(false))),
    h('div', {className: 'xny-nav-content', dir: direction}, children),
    h('dialog', {ref: dialog, className: 'xny-nav-full', dir: direction, 'aria-label': local('ناوبری تمام‌صفحه', 'Fullscreen navigation'),
      onClose: () => { setFullOpen(false); opener.current?.focus({preventScroll: true}); }},
    h('div', {className: 'xny-nav-full-inner'},
      h('header', {className: 'xny-nav-full-header'}, brand('xny-nav-brand-large'),
        iconButton('close', local('بستن ناوبری تمام‌صفحه', 'Close fullscreen navigation'), {
          autoFocus: true, onClick: () => dialog.current.close()
        })),
      pages.length > 0 && h('nav', {className: 'xny-nav-full-pages', onKeyDown:moveFocus,
        'aria-label': local('صفحه‌ها در نمای تمام‌صفحه', 'Fullscreen pages')}, links(true)))));
}
