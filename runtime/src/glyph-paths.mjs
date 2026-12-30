export const glyphPaths = Object.freeze( {
  play: 'M7 4.5 18 12 7 19.5V4.5Z',
  pause: 'M9 5v14m6-14v14',
  before: 'm14 7-5 5 5 5',
  after: 'm10 7 5 5-5 5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  minimize: 'M6 12h12',
  fullscreen: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  restore: 'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5',
  close: 'm6 6 12 12M18 6 6 18',
  layout: 'M3.5 5h17v14h-17zM9 5v14',
  volume: 'M3 9h4l5-4v14l-5-4H3zm12 0c2 2 2 4 0 6m2-8c3 3 3 7 0 10',
  muted: 'M3 9h4l5-4v14l-5-4H3zm12 0 5 6m0-6-5 6',
  screen: 'M3 5.5h18v13H3zM12.5 12.5H19v4h-6.5z',
  file: 'M6 3.5h8l4 4V20H6zM14 4v4h4m-9 4.5h6M9 16h6',
  upload: 'M12 16V4m-4 4 4-4 4 4M5 15v5h14v-5',
  download: 'M12 4v11m-4-4 4 4 4-4M5 16v4h14v-4',
  previous: 'm18 5-10 7 10 7zM5 5v14',
  next: 'M6 5l10 7-10 7zM19 5v14',
  favorite: 'M20.8 9c0 3.8-4.4 6.9-8.8 10-4.4-3.1-8.8-6.2-8.8-10A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.8 2Z',
  queue: 'M4 5h16M4 10h16M4 15h8m4-2v7m-3-3.5h6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  up: 'm6 14 6-6 6 6',
  down: 'm6 10 6 6 6-6',
  shuffle: 'M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c4 0 6-12 10-12h5m-4-4 4 4-4 4',
  repeat: 'm16 2 4 4-4 4m4-4H8a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h12a4 4 0 0 0 4-4v-1',
  repeatOne: 'm16 2 4 4-4 4m4-4H8a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h12a4 4 0 0 0 4-4v-1m-9-3 1-1v6',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01'
});


export function makeGlyph(document, name, className = 'xny-ui-glyph') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class',className);
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('fill','none');
  svg.setAttribute('stroke','currentColor');
  svg.setAttribute('stroke-width','1.75');
  svg.setAttribute('stroke-linecap','round');
  svg.setAttribute('stroke-linejoin','round');
  svg.dataset.glyph = name;
  const path = document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',glyphPaths[name]);
  svg.append(path);
  return svg;
}
