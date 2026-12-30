import {numberColumn, readTable} from './table.mjs';

export const chartModes = Object.freeze(['line', 'scatter', 'bar']);
const chartLimit = 2000;

export function seriesNames(value) {
  const names = value.split('|').map(name => name.trim());
  return names.length <= 6 && names.every(Boolean) && new Set(names).size === names.length ? names : null;
}

export function previewPaths(value) {
  const paths = value ? value.split('|').map(path => path.trim()) : [];
  return paths.length <= 8 && paths.every(Boolean) && new Set(paths).size === paths.length ? paths : null;
}

export function chartData(text, format, xName, names, mode) {
  const table = readTable(text, format);
  if (!table.rows.length || table.rows.length > chartLimit) throw new Error('Chart requires 1–2,000 source rows.');
  if (!table.labels.includes(xName) || names.some(name => !table.labels.includes(name) || name === xName)) {
    throw new Error('Chart columns must exist and differ from the X column.');
  }
  const x = numberColumn(table, xName);
  const values = names.map(name => numberColumn(table, name));
  if ([x, ...values].some(column => column.some(value => value !== null &&
      (Math.abs(value) > 1e100 || (value !== 0 && Math.abs(value) < 1e-100))))) {
    throw new Error('Chart values must be within the supported decimal range.');
  }
  const points = x.flatMap((value, row) => value === null ? [] : [{x: value, ys: values.map(column => column[row]), row}]);
  points.sort((a, b) => a.x - b.x || a.row - b.row);
  if (!points.length || !points.some(point => point.ys.some(value => value !== null))) {
    throw new Error('Chart requires at least one numeric pair.');
  }
  if (mode === 'bar' && points.some((point, index) => point.x === points[index - 1]?.x)) {
    throw new Error('Bar charts require unique numeric X values.');
  }
  return points;
}

const steps = [1, 2, 2.5, 5, 10];
export function chartScale(min, max, tickCount, {zero = false, outward = false} = {}) {
  if (zero) { min = Math.min(min, 0); max = Math.max(max, 0); }
  if (min === max) {
    const padding = Math.max(Math.abs(min) * 0.1, 1);
    min -= padding;
    max += padding;
  }
  const interval = (max - min) / tickCount;
  const unit = 10 ** Math.floor(Math.log10(interval));
  const step = steps.find(value => value >= interval / unit) * unit;
  const epsilon = outward ? 1e-10 : -1e-10;
  const start = Math[(outward ? 'floor' : 'ceil')](min / step + epsilon);
  const end = Math[(outward ? 'ceil' : 'floor')](max / step - epsilon);
  const ticks = Array.from({length: Math.min(20, Math.max(0, end - start + 1))}, (_, index) =>
    (start + index) * step);
  return {min: outward ? Math.min(min, ticks[0] ?? min) : min,
    max: outward ? Math.max(max, ticks.at(-1) ?? max) : max, ticks};
}

export function nearestPoint(points, x) {
  let left = 0;
  let right = points.length - 1;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (points[middle].x < x) left = middle + 1;
    else right = middle;
  }
  return left > 0 && x - points[left - 1].x <= points[left].x - x ? left - 1 : left;
}
