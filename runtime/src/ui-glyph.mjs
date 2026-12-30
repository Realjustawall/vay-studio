import React from 'react';

import {glyphPaths} from './glyph-paths.mjs';

export function UiGlyph({name}) {
  return React.createElement('svg', {className: 'xny-ui-glyph', width: 18, height: 18, viewBox: '0 0 24 24',
    fill: 'none', stroke: 'currentColor', strokeWidth: name === 'grip' ? 3.2 : 1.8,
    strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true},
  React.createElement('path', {d: glyphPaths[name]}));
}
