import React, {useRef, useState} from 'react';
const h = React.createElement;

export function SplitPane({initial, orientation, first, second}) {
  const box = useRef(null);
  const pointer = useRef(null);
  const [share, setShare] = useState(initial);
  const vertical = orientation === 1;
  const update = value => setShare(Math.max(20, Math.min(80, Math.round(value))));
  const rtl = () => getComputedStyle(box.current).direction === 'rtl';
  function drag(event) {
    if (pointer.current !== event.pointerId) return;
    const rect = box.current.getBoundingClientRect();
    const distance = vertical ? event.clientY - rect.top :
      rtl() ? rect.right - event.clientX : event.clientX - rect.left;
    update(100 * distance / (vertical ? rect.height : rect.width));
  }
  function key(event) {
    let move;
    if (event.key === 'Home') move = 20;
    else if (event.key === 'End') move = 80;
    else if (vertical && event.key === 'ArrowUp') move = share - 4;
    else if (vertical && event.key === 'ArrowDown') move = share + 4;
    else if (!vertical && event.key === 'ArrowLeft') move = share + (rtl() ? 4 : -4);
    else if (!vertical && event.key === 'ArrowRight') move = share + (rtl() ? -4 : 4);
    else return;
    event.preventDefault();
    update(move);
  }
  return h('div', {className: 'xny-split-shell'},
    h('div', {ref: box, className: 'xny-split', 'data-axis': vertical ? 'block' : 'inline',
      style: {'--split-first': share + '%'}},
    h('div', {className: 'xny-split-panel'}, first),
    h('div', {className: 'xny-split-handle', role: 'separator', tabIndex: 0,
      'aria-label': 'Resize panels', 'aria-orientation': vertical ? 'horizontal' : 'vertical',
      'aria-valuemin': 20, 'aria-valuemax': 80, 'aria-valuenow': share,
      onKeyDown: key, onPointerDown: event => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        pointer.current = event.pointerId;
      }, onPointerMove: drag, onLostPointerCapture: () => { pointer.current = null; }}),
    h('div', {className: 'xny-split-panel'}, second)));
}
