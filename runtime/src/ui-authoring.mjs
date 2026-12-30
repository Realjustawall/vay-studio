export const audioRegions = Object.freeze({
  library: ['left', 'right'],
  'now-playing': ['left', 'right'],
  player: ['top', 'bottom'],
  search: ['start', 'center', 'end'],
  controls: ['start', 'center', 'end'],
  queue: ['header', 'player', 'both'],
  feature: ['before-tracks', 'after-tracks']
});

export const audioControlNames = Object.freeze(['shuffle', 'previous', 'play', 'next', 'repeat']);

export function playbackControls(text) {
  const names = text.split(',').map(name => name.trim());
  return names.length === audioControlNames.length &&
    audioControlNames.every(name => names.includes(name)) ? names : null;
}

export function authoredSurface(args, assets) {
  if (!args) return {};
  const [gap, radius, texture, opacity] = args;
  const image = assets[texture]?.source;
  return {
    '--xny-ui-gap': gap + 'px',
    '--xny-ui-radius': radius + 'px',
    '--xny-ui-texture': image ? 'url("' + image + '")' : 'none',
    '--xny-ui-texture-opacity': String(opacity / 100)
  };
}
