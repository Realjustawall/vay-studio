const scale = 100;
export const maximumClip = 900 * scale;
export const minimumClip = 10;
export function clipRange(start, end, duration) {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 ||
      !Number.isFinite(duration) || end > Math.floor(duration * scale + 1e-7) ||
      end - start < minimumClip || end - start > maximumClip || end > 99999999) return null;
  return {start, end};
}
export function centiseconds(text) {
  const match = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return NaN;
  return Number(match[1]) * scale + Number((match[2] ?? '').padEnd(2, '0'));
}
export const asSeconds = ticks => (ticks / scale).toFixed(2);

