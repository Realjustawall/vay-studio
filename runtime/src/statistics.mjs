const bounded = value => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e100;

export function quantile(sorted, fraction) {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) throw new RangeError('Quantile must be between 0 and 1.');
  if (!sorted.length) return null;
  const index = fraction * (sorted.length - 1);
  const lower = Math.floor(index);
  return sorted[lower] + (sorted[Math.min(lower + 1, sorted.length - 1)] - sorted[lower]) * (index - lower);
}

export function describe(input) {
  let count = 0, missing = 0, mean = 0, moment = 0;
  const sorted = [];
  for (const value of input) {
    if (!bounded(value)) { missing++; continue; }
    sorted.push(value);
    const delta = value - mean;
    mean += delta / ++count;
    moment += delta * (value - mean);
  }
  sorted.sort((a,b) => a-b);
  return {count,missing,mean:count ? mean : null,min:sorted[0] ?? null,max:sorted.at(-1) ?? null,
    median:quantile(sorted,.5),p95:quantile(sorted,.95),sd:count > 1 ? Math.sqrt(Math.max(0,moment/(count-1))) : null};
}

export function regression(x, y) {
  if (x.length !== y.length) throw new Error('Paired series must have the same size.');
  let count = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  for (let i=0;i<x.length;i++) {
    if (!bounded(x[i]) || !bounded(y[i])) continue;
    const dx = x[i]-mx, dy = y[i]-my;
    mx += dx / ++count;
    my += dy / count;
    xx += dx*(x[i]-mx);
    yy += dy*(y[i]-my);
    xy += dx*(y[i]-my);
  }
  if (count < 2 || !(xx > 0)) return null;
  const slope = xy / xx;
  const intercept = my-slope*mx;
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;
  const correlation = yy > 0 ? (xy / Math.sqrt(xx)) / Math.sqrt(yy) : null;
  return {count,slope,intercept,rSquared:correlation === null ? null : Math.min(1,correlation**2)};
}

export function movingMean(series, window) {
  if (!Number.isInteger(window) || window < 1 || window > 100000) throw new RangeError('Invalid rolling window.');
  let sum = 0, count = 0;
  return Array.from(series,(value,index) => {
    if (bounded(value)) { sum += value; count++; }
    const outgoing = series[index-window];
    if (bounded(outgoing)) { sum -= outgoing; count--; }
    return index+1 >= window && count ? sum/count : null;
  });
}
