// Kept self-contained so the bundled runtime can install it as an offline worker.
export function csvWorkerMain(parseDelimited) {
  const maxBytes = 16 * 1024 * 1024;
  let records = [];
  let header = [];
  let width = 0;
  let indexes = [];
  let requestGeneration = 0;
  let summary = null;
  function numeric(text) {
    const value = text.trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  function analyze(column) {
    if (!Number.isInteger(column) || column < 0 || column >= width) return null;
    let count = 0;
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;
    for (const index of indexes) {
      const value = numeric(records[index][column]);
      if (value === null) continue;
      count++;
      sum += value;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    const boundedSum = Number.isFinite(sum) ? sum : null;
    return {count, sum: boundedSum, mean: count && boundedSum !== null ? boundedSum / count : null,
      min: count ? min : null, max: count ? max : null};
  }

  function page(start, count) {
    const offset = Math.min(indexes.length, Math.max(0, Math.trunc(start) || 0));
    const length = Math.min(80, Math.max(0, Math.trunc(count) || 0));
    return {offset, count: indexes.length, summary, rows: indexes.slice(offset, offset + length).map(index => records[index])};
  }
  globalThis.onmessage = async ({data}) => {
    const {id, action} = data;
    try {
      if (action === 'load') {
        const generation = ++requestGeneration;
        if (!(data.file instanceof Blob) || data.file.size > maxBytes) throw new Error('Select a file up to 16 MiB.');
        const text = new TextDecoder('utf-8', {fatal: true}).decode(await data.file.arrayBuffer());
        if (generation !== requestGeneration) return;
        const result = parseDelimited(text);
        records = result.rows;
        header = result.labels;
        width = header.length;
        indexes = records.map((_, index) => index);
        summary = null;
        globalThis.postMessage({id, header, total: records.length, ...page(0, data.count)});
      } else if (action === 'query') {
        const needle = String(data.query || '').toLocaleLowerCase().trim().slice(0, 256);
        indexes = records.flatMap((row, index) => (!needle ||
          row.some(cell => cell.toLocaleLowerCase().includes(needle))) ? [index] : []);
        if (Number.isInteger(data.column) && data.column >= 0 && data.column < width) {
          const order = data.direction === -1 ? -1 : 1;
          const collator = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
          const numbers = records.map(row => numeric(row[data.column]));
          indexes.sort((a, b) => {
            const left = numbers[a], right = numbers[b];
            let compare;
            if (left !== null && right !== null) compare = left === right ? 0 : left < right ? -1 : 1;
            else if (left === null && right === null) compare = collator.compare(records[a][data.column], records[b][data.column]);
            else compare = left === null ? 1 : -1;
            return order * compare || a - b;
          });
        }
        summary = analyze(data.analysis);
        globalThis.postMessage({id, ...page(0, data.count)});
      } else if (action === 'page') globalThis.postMessage({id, ...page(data.start, data.count)});
    } catch (error) {
      globalThis.postMessage({id, error: error.message || 'CSV could not be read.'});
    }
  };
}
