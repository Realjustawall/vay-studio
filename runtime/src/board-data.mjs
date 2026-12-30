export const boardCardLimit = 200;
export const boardTitleLimit = 100;
export const boardNoteLimit = 240;

function plainText(value, limit, required = true) {
  return typeof value === 'string' && value.isWellFormed() && value.length <= limit &&
    (!required || Boolean(value.trim())) && !/[\u0000-\u001f]/u.test(value);
}

function priority(value) {
  return Number.isInteger(value) && value >= 0 && value <= 2;
}

export function boardDefinition(columnSource, cardSource) {
  let columns;
  let seeds;
  try {
    columns = JSON.parse(columnSource);
    seeds = JSON.parse(cardSource);
  } catch {
    return null;
  }
  if (!Array.isArray(columns) || columns.length < 2 || columns.length > 6 ||
      !columns.every(name => plainText(name, 30) && name === name.trim()) ||
      new Set(columns).size !== columns.length || !Array.isArray(seeds) || seeds.length > boardCardLimit) return null;
  const lanes = columns.map(() => []);
  for (const [index, seed] of seeds.entries()) {
    if (!Array.isArray(seed) || seed.length < 3 || seed.length > 4) return null;
    const [lane, title, importance, note = ''] = seed;
    if (!Number.isInteger(lane) || !lanes[lane] || !plainText(title, boardTitleLimit) ||
        !plainText(note, boardNoteLimit, false) || !priority(importance)) return null;
    lanes[lane].push({id: index + 1, title, priority: importance, note});
  }
  return {columns, initial: {v: 1, lanes, nextId: seeds.length + 1}};
}

export function restoreBoard(raw, initial) {
  if (raw === null) return initial;
  if (raw.length > 200_000) throw new Error('Stored board exceeds its size limit.');
  const value = JSON.parse(raw);
  if (!value || value.v !== 1 || !Number.isSafeInteger(value.nextId) || value.nextId < 1 ||
      !Array.isArray(value.lanes) || value.lanes.length !== initial.lanes.length ||
      !value.lanes.every(Array.isArray)) throw new Error('Invalid stored board.');
  const cards = value.lanes.flat();
  const ids = new Set();
  if (cards.length > boardCardLimit || !cards.every(card => {
    if (!card || !Number.isSafeInteger(card.id) || card.id < 1 || card.id >= value.nextId || ids.has(card.id) ||
        !plainText(card.title, boardTitleLimit) || !plainText(card.note, boardNoteLimit, false) ||
        !priority(card.priority)) return false;
    ids.add(card.id);
    return true;
  })) throw new Error('Invalid stored card.');
  return value;
}

export function locateCard(board, id) {
  for (const [lane, cards] of board.lanes.entries()) {
    const index = cards.findIndex(card => card.id === id);
    if (index >= 0) return {lane, index, card: cards[index]};
  }
  return null;
}

export function moveCard(board, id, lane, before = null) {
  const origin = locateCard(board, id);
  if (!origin || !Number.isInteger(lane) || !board.lanes[lane] || before === id) return board;
  const target = board.lanes[lane];
  const anchor = before === null ? target.length : target.findIndex(card => card.id === before);
  if (anchor < 0) return board;
  const index = lane === origin.lane && origin.index < anchor ? anchor - 1 : anchor;
  if (lane === origin.lane && index === origin.index) return board;
  const lanes = board.lanes.map(cards => cards.slice());
  lanes[origin.lane].splice(origin.index, 1);
  lanes[lane].splice(index, 0, origin.card);
  return {...board, lanes};
}

export function saveCard(board, lane, id, {title, note, priority: importance}) {
  if (!board.lanes[lane] || !plainText(title, boardTitleLimit) || !plainText(note, boardNoteLimit, false) ||
      !priority(importance)) return board;
  const lanes = board.lanes.map(cards => cards.slice());
  if (id !== null) {
    const origin = locateCard(board, id);
    if (!origin || origin.lane !== lane) return board;
    lanes[lane][origin.index] = {id, title, note, priority: importance};
    return {...board, lanes};
  }
  if (lanes.flat().length >= boardCardLimit || board.nextId >= Number.MAX_SAFE_INTEGER) return board;
  lanes[lane].push({id: board.nextId, title, note, priority: importance});
  return {...board, lanes, nextId: board.nextId + 1};
}

export function removeCard(board, id) {
  const origin = locateCard(board, id);
  if (!origin) return board;
  const lanes = board.lanes.slice();
  lanes[origin.lane] = lanes[origin.lane].filter(card => card.id !== id);
  return {...board, lanes};
}
