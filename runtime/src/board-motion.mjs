import {useEffect, useLayoutEffect, useRef, useState} from 'react';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useCardMotion(root, board) {
  const previous = useRef(null);
  function capture(id, source) {
    previous.current = new Map([...root.current.querySelectorAll('[data-board-card]')]
      .map(node => [Number(node.dataset.boardCard), node.getBoundingClientRect()]));
    if (source) previous.current.set(id, source);
  }
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = null;
    if (!before || reducedMotion()) return;
    for (const node of root.current.querySelectorAll('[data-board-card]')) {
      const first = before.get(Number(node.dataset.boardCard));
      if (!first) continue;
      const last = node.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) continue;
      const content = node.firstElementChild;
      for (const animation of content.getAnimations()) animation.cancel();
      content.animate(
        [{transform: `translate3d(${dx}px,${dy}px,0)`}, {transform: 'translate3d(0,0,0)'}],
        {duration: 380, easing: 'cubic-bezier(.18,.82,.22,1)'}
      );
    }
  }, [board, root]);
  return capture;
}

function edgeDelta(value, start, end) {
  const edge = 50;
  if (value < start + edge) return -Math.min(14, (start + edge - value) / 3);
  if (value > end - edge) return Math.min(14, (value - end + edge) / 3);
  return 0;
}

export function useBoardDrag(root, onMove) {
  const current = useRef(null);
  const overlay = useRef(null);
  const [tile, setTile] = useState(null);
  const [target, setTarget] = useState(null);

  function dropTarget(drag) {
    const element = document.elementFromPoint(drag.x, drag.y)?.closest('[data-board-lane]');
    if (!element || !root.current.contains(element)) return null;
    const lane = Number(element.dataset.boardLane);
    const siblings = [...element.querySelectorAll('[data-board-card]')];
    const next = siblings.find(node => {
      if (Number(node.dataset.boardCard) === drag.card.id) return false;
      const rect = node.getBoundingClientRect();
      return drag.y < rect.top + rect.height / 2;
    });
    return {lane, before: next ? Number(next.dataset.boardCard) : null};
  }

  function tick() {
    const drag = current.current;
    if (!drag?.active || !root.current) return;
    const scroll = root.current.querySelector('.board-lanes');
    const rect = scroll.getBoundingClientRect();
    if (drag.y >= rect.top && drag.y <= rect.bottom) {
      scroll.scrollLeft += edgeDelta(drag.x, Math.max(rect.left, 0), Math.min(rect.right, window.innerWidth));
    }
    window.scrollBy(0, edgeDelta(drag.y, 0, window.innerHeight));
    if (overlay.current) {
      const x = drag.x - drag.offsetX;
      const y = drag.y - drag.offsetY;
      overlay.current.style.transform = `translate3d(${x}px,${y}px,0)`;
    }
    const next = dropTarget(drag);
    if (drag.target?.lane !== next?.lane || drag.target?.before !== next?.before) {
      drag.target = next;
      setTarget(next);
    }
    drag.frame = requestAnimationFrame(tick);
  }

  function start(event, card) {
    if (!event.isPrimary || event.button !== 0 || current.current) return;
    const handle = event.currentTarget;
    const rect = handle.closest('[data-board-card]').getBoundingClientRect();
    current.current = {card, handle, pointer: event.pointerId, rect, x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top};
    handle.setPointerCapture(event.pointerId);
  }
  function update(event) {
    const drag = current.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.active && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= 6) {
      drag.active = true;
      setTile({card: drag.card, width: drag.rect.width, x: drag.x - drag.offsetX, y: drag.y - drag.offsetY});
      drag.frame = requestAnimationFrame(tick);
    }
  }
  function finish(event, apply = false) {
    const drag = current.current;
    if (!drag || (event && drag.pointer !== event.pointerId)) return;
    current.current = null;
    cancelAnimationFrame(drag.frame);
    if (drag.handle.hasPointerCapture(drag.pointer)) drag.handle.releasePointerCapture(drag.pointer);
    if (drag.active) {
      if (apply) {
        drag.x = event.clientX;
        drag.y = event.clientY;
        const next = dropTarget(drag);
        if (next) onMove(drag.card.id, next.lane, next.before,
          {left: drag.x - drag.offsetX, top: drag.y - drag.offsetY}, true);
      }
      setTile(null);
      setTarget(null);
    }
  }

  useEffect(() => {
    function escape(event) {
      if (event.key === 'Escape' && current.current) finish();
    }
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('keydown', escape);
      cancelAnimationFrame(current.current?.frame);
    };
  }, []);

  return {tile, target, overlay, pointer: card => ({
    onPointerDown: event => start(event, card),
    onPointerMove: update,
    onPointerUp: event => finish(event, true),
    onPointerCancel: event => finish(event),
    onLostPointerCapture: event => finish(event)
  })};
}
