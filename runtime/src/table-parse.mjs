// Self-contained so CSV tools can share this parser with their offline worker.
export function parseDelimited(text, delimiter = ",", maxRows = 100000) {
  const rows = [];
  let field = '';
  let row = [];
  let mode = 0;
  let pending = false;
  function saveField() {
    if (row.length === 64) throw new Error('CSV exceeds 64 columns.');
    row.push(field);
    field = '';
    mode = 0;
  }
  function saveRow() {
    saveField();
    if (rows.length >= maxRows + 1) throw new Error('CSV exceeds 100,000 data rows.');
    if (rows.length > 0 && row.length !== rows[0].length) {
      throw new Error('Column count differs on record ' + (rows.length + 1) + '.');
    }
    rows.push(row);
    row = [];
    pending = false;
  }
  function append(char) {
    field += char;
    if (field.length > 32768) throw new Error('A CSV field exceeds the character limit.');
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    pending = true;
    if (mode === 1) {
      if (char === '"') {
        if (text[i + 1] === '"') { append('"'); i++; }
        else mode = 2;
      } else append(char);
    } else if (char === delimiter) saveField();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      saveRow();
    } else if (char === '"' && mode === 0 && field.length === 0) mode = 1;
    else {
      if (mode === 2 || char === '"') throw new Error('Unexpected quote on record ' + (rows.length + 1) + '.');
      append(char);
    }
  }
  if (mode === 1) throw new Error('Unclosed quoted CSV field.');
  if (pending) saveRow();
  if (!rows.length) throw new Error('CSV file is empty.');
  const labels = rows.shift();
  if (labels.some(label => !label.trim()) || new Set(labels).size !== labels.length) {
    throw new Error('CSV header requires unique nonempty column labels.');
  }
  return {labels, rows};
}
