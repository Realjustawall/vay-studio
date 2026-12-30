import {UiGlyph} from './ui-glyph.mjs';
import React, {useEffect, useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {boardDefinition, boardCardLimit, boardNoteLimit, boardTitleLimit, locateCard, moveCard,
  removeCard, restoreBoard, saveCard} from './board-data.mjs';
import {useBoardDrag, useCardMotion} from './board-motion.mjs';

const h = React.createElement;
const priorityNames = [['Normal', 'High', 'Urgent'], ['عادی', 'مهم', 'فوری']];

function badge(card, names) {
  return h('span', {className: 'board-priority', 'data-priority': card.priority}, names[card.priority]);
}

function Editor({column, card, names, local, onClose, onSave, onDelete}) {
  const dialog = useRef(null);
  const id = useId();
  const [title, setTitle] = useState(card?.title ?? '');
  const [note, setNote] = useState(card?.note ?? '');
  const [priority, setPriority] = useState(card?.priority ?? 0);
  useEffect(() => { dialog.current.showModal(); }, []);
  return h('dialog', {ref: dialog, className: 'board-dialog', 'aria-labelledby': id, onClose},
    h('header', null, h('p', null, column), h('h2', {id}, card ? local('ویرایش کارت', 'Edit card') : local('کارت جدید', 'New card'))),
    h('form', {onSubmit: event => {
      event.preventDefault();
      if (title.trim()) onSave({title: title.trim(), note: note.trim(), priority});
    }},
    h('label', null, local('عنوان', 'Title'),
      h('input', {required: true, autoFocus: true, maxLength: boardTitleLimit, value: title, onChange: event => setTitle(event.target.value)})),
    h('label', null, local('یادداشت', 'Note'),
      h('input', {maxLength: boardNoteLimit, value: note, onChange: event => setNote(event.target.value)})),
    h('label', null, local('اولویت', 'Priority'),
      h('select', {'aria-label': local('اولویت', 'Priority'), value: priority, onChange: event => setPriority(Number(event.target.value))},
        names.map((name, index) => h('option', {key: name, value: index}, name)))),
    h('footer', null,
      card && h('button', {type: 'button', className: 'board-delete', onClick: onDelete}, local('حذف', 'Delete')),
      h('button', {type: 'button', className: 'board-secondary', onClick: () => dialog.current.close()}, local('بستن', 'Cancel')),
      h('button', {type: 'submit', className: 'board-primary'}, local('ذخیره', 'Save card')))));
}

export default function BoardView({title, columnSource, cardSource, storage, boardKey, persian, rtl}) {
  const local = (fa, en) => persian ? fa : en;
  const names = priorityNames[Number(persian)];
  const definition = useMemo(() => boardDefinition(columnSource, cardSource), [columnSource, cardSource]);
  const {columns, initial} = definition;
  const [loaded] = useState(() => {
    try { return {board: restoreBoard(storage.getItem(boardKey), initial), blocked: typeof storage.setItem !== 'function'}; }
    catch { return {board: initial, blocked: true}; }
  });
  const [board, setBoard] = useState(loaded.board);
  const [blocked, setBlocked] = useState(loaded.blocked);
  const [undo, setUndo] = useState(null);
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState('');
  const [fault, setFault] = useState('');
  const root = useRef(null);
  const focus = useRef(null);
  const help = useId();
  const capture = useCardMotion(root, board);

  useEffect(() => {
    function sync(event) {
      if (event.key !== boardKey && event.key !== null) return;
      try {
        setBoard(restoreBoard(storage.getItem(boardKey), initial));
        setBlocked(typeof storage.setItem !== 'function');
        setUndo(null);
      } catch {
        setBlocked(true);
      }
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [boardKey, storage, initial]);

  useLayoutEffect(() => {
    if (focus.current !== null) {
      root.current.querySelector('[data-board-card="' + focus.current + '"] .board-grab')?.focus({preventScroll: true});
      focus.current = null;
    }
  }, [board]);

  function commit(change, message, {id, source} = {}) {
    if (blocked) return false;
    try {
      const latest = restoreBoard(storage.getItem(boardKey), initial);
      const next = change(latest);
      if (next === latest) return false;
      storage.setItem(boardKey, JSON.stringify(next));
      capture(id, source);
      setBoard(next);
      setUndo({before: latest, after: JSON.stringify(next)});
      setFault('');
      setNotice(message);
      return true;
    } catch {
      setFault(local('تغییر ذخیره نشد.', 'The board could not be saved.'));
      return false;
    }
  }

  function shift(id, lane, before = null, source, refocus = false) {
    const item = locateCard(board, id);
    if (!item || !columns[lane]) return;
    if (refocus) focus.current = id;
    const message = local('کارت جابه‌جا شد: ', 'Moved ') + item.card.title + ' → ' + columns[lane];
    if (!commit(latest => moveCard(latest, id, lane, before), message, {id, source})) focus.current = null;
  }

  function revert() {
    if (!undo || blocked) return;
    try {
      if (storage.getItem(boardKey) !== undo.after) {
        setUndo(null);
        return;
      }
      storage.setItem(boardKey, JSON.stringify(undo.before));
      capture();
      setBoard(undo.before);
      setUndo(null);
      setNotice(local('آخرین تغییر برگردانده شد.', 'Last change undone.'));
      setFault('');
    } catch {
      setFault(local('تغییر ذخیره نشد.', 'The board could not be saved.'));
    }
  }

  const drag = useBoardDrag(root, shift);
  function keyMove(event, lane, index, card) {
    if (!event.altKey) return;
    const cards = board.lanes[lane];
    if (event.key === 'ArrowUp' && index > 0) shift(card.id, lane, cards[index - 1].id, null, true);
    else if (event.key === 'ArrowDown' && index < cards.length - 1) shift(card.id, lane, cards[index + 2]?.id ?? null, null, true);
    else if (event.key === 'ArrowLeft') shift(card.id, lane + (rtl ? 1 : -1), null, null, true);
    else if (event.key === 'ArrowRight') shift(card.id, lane + (rtl ? -1 : 1), null, null, true);
    else return;
    event.preventDefault();
  }
  function openEditor(lane, card) {
    if (!blocked) setEditor({lane, card});
  }

  const count = board.lanes.reduce((sum, cards) => sum + cards.length, 0);
  const complete = board.lanes.at(-1).length;
  return h('section', {className: 'xny-board', ref: root, 'aria-label': title, 'data-dragging': Boolean(drag.tile)},
    h('div', {className: 'board-toolbar'},
      h('div', null, h('h2', null, title), h('p', {id: help}, local('با دستگیره بکشید یا با Alt و کلیدهای جهت کارت را حرکت دهید.',
        'Drag by the grip, or use Alt + arrow keys to move a focused card.'))),
      h('div', {className: 'board-actions'}, h('button', {type: 'button', className: 'board-secondary', disabled: !undo || blocked, onClick: revert},
        local('برگرداندن', 'Undo')),
      h('button', {type: 'button', className: 'board-primary', disabled: blocked || count >= boardCardLimit, onClick: () => openEditor(0, null)},
        local('＋ کارت جدید', '+ New card')))),
    h('div', {className: 'board-summary'},
      h('progress', {value: complete, max: count || 1, 'aria-label': local('پیشرفت برد', 'Board progress')}),
      h('span', null, complete + ' / ' + count + ' ', local('تکمیل شده', 'complete'))),
    h('div', {role: 'status', className: 'board-sr'}, notice),
    blocked && h('p', {role: 'alert'}, local('برد ذخیره‌شده خوانده نشد؛ تغییرات موقتاً بسته‌اند.',
      'Saved board is unavailable; editing is disabled to preserve stored data.')),
    fault && h('p', {role: 'alert'}, fault),
    h('div', {className: 'board-lanes', style: {'--lane-count': columns.length}}, columns.map((column, lane) => {
      const cards = board.lanes[lane];
      const over = drag.target?.lane === lane;
      return h('section', {key: column, className: 'board-lane', 'data-board-lane': lane, 'data-over': over, 'aria-label': column},
        h('header', {className: 'board-lane-header'},
          h('h3', null, h('span', {'aria-hidden': true}), column), h('span', {className: 'board-count'}, cards.length),
          h('button', {type: 'button', className: 'board-add', disabled: blocked || count >= boardCardLimit,
            'aria-label': local('کارت جدید در ', 'Add card in ') + column, onClick: () => openEditor(lane, null)}, '+')),
        h('ol', null, cards.map((card, index) => h('li', {
          key: card.id, 'data-board-card': card.id, 'data-source': drag.tile?.card.id === card.id,
          'data-before': over && drag.target.before === card.id
        }, h('article', {className: 'board-card'},
          h('div', {className: 'board-card-head'}, badge(card, names),
            h('button', {type: 'button', className: 'board-grab', disabled: blocked,
              'aria-label': local('جابه‌جایی ', 'Move ') + card.title, 'aria-describedby': help,
              onKeyDown: event => keyMove(event, lane, index, card), ...drag.pointer(card)}, h(UiGlyph, {name: 'grip'}))),
          h('button', {type: 'button', className: 'board-card-title', disabled: blocked, onClick: () => openEditor(lane, card)}, card.title),
          card.note && h('p', null, card.note),
          h('span', {className: 'board-card-id'}, '#' + String(card.id).padStart(2, '0'))))),
        !cards.length && h('li', {className: 'board-empty'}, local('کارت را اینجا رها کنید', 'Drop a card here')),
        h('li', {className: 'board-end', 'aria-hidden': true, 'data-before': over && drag.target.before === null})));
    })),
    editor && h(Editor, {column: columns[editor.lane], card: editor.card, names, local, onClose: () => setEditor(null),
      onSave: fields => {
        if (commit(latest => saveCard(latest, editor.lane, editor.card?.id ?? null, fields), local('کارت ذخیره شد.', 'Card saved.'))) setEditor(null);
      },
      onDelete: () => {
        if (commit(latest => removeCard(latest, editor.card.id), local('کارت حذف شد.', 'Card deleted.'))) setEditor(null);
      }}),
    drag.tile && createPortal(h('div', {ref: drag.overlay, className: 'board-ghost',
      style: {width: drag.tile.width, transform: `translate3d(${drag.tile.x}px,${drag.tile.y}px,0)`}, 'aria-hidden': true},
      h('article', {className: 'board-card'},
        h('div', {className: 'board-card-head'}, badge(drag.tile.card, names), h('span', null, h(UiGlyph, {name: 'grip'}))),
        h('strong', {className: 'board-card-title'}, drag.tile.card.title),
        drag.tile.card.note && h('p', null, drag.tile.card.note),
        h('span', {className: 'board-card-id'}, '#' + String(drag.tile.card.id).padStart(2, '0')))), document.body));
}
