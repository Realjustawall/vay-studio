import {assetReference} from './asset-reference.mjs';

export const boxes = new Set(['div', 'section', 'article', 'header', 'footer', 'aside', 'nav', 'figure', 'ul', 'ol', 'li']);
export const textTags = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'strong', 'em', 'small', 'code', 'figcaption', 'label']);
const namePattern = /^[a-z][a-z0-9-]{0,31}$/;
export function namedElement(text) {
  const values = text ? text.split(/ +/) : [];
  const id = values[0]?.startsWith('#') ? values.shift().slice(1) : undefined;
  if ((id !== undefined && !/^[a-z][a-z0-9-]{0,127}$/.test(id)) || values.length > 8 ||
      new Set(values).size !== values.length || !values.every(value => namePattern.test(value))) return null;
  return {id, 'data-xny-el': values.length ? values.join(' ') : undefined};
}

const properties = new Set(`
  display position inset inset-block inset-block-start inset-block-end inset-inline inset-inline-start inset-inline-end
  top right bottom left z-index isolation aspect-ratio box-sizing overflow overflow-x overflow-y
  width min-width max-width height min-height max-height inline-size min-inline-size max-inline-size block-size min-block-size max-block-size
  padding padding-top padding-right padding-bottom padding-left padding-block padding-block-start padding-block-end padding-inline padding-inline-start padding-inline-end
  margin margin-top margin-right margin-bottom margin-left margin-block margin-block-start margin-block-end margin-inline margin-inline-start margin-inline-end
  grid-template grid-template-areas grid-area grid-template-columns grid-template-rows grid-auto-columns grid-auto-rows grid-auto-flow grid-column grid-row grid-column-start grid-column-end grid-row-start grid-row-end
  gap row-gap column-gap flex flex-direction flex-wrap flex-grow flex-shrink flex-basis order
  align-items align-content align-self justify-items justify-content justify-self place-items place-content place-self
  color color-scheme background background-color background-image background-position background-size background-repeat background-blend-mode background-attachment
  border border-top border-right border-bottom border-left border-block border-inline border-inline-start border-inline-end border-block-start border-block-end
  border-color border-width border-style border-radius border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius
  outline outline-width outline-color outline-style outline-offset box-shadow text-shadow opacity filter backdrop-filter mix-blend-mode
  font-family font-size font-weight font-style line-height letter-spacing text-align text-transform text-decoration text-underline-offset
  text-wrap white-space word-break overflow-wrap text-overflow font-variant-numeric list-style list-style-type
  object-fit object-position transform transform-origin translate rotate scale transition transition-duration transition-property transition-timing-function
  animation animation-name animation-delay animation-duration animation-timing-function animation-fill-mode
  animation-play-state animation-iteration-count animation-direction
  clip-path mask-image mask-position mask-repeat mask-size
  cursor pointer-events accent-color caret-color scroll-margin-top scroll-snap-type scroll-snap-align overscroll-behavior
  container-type container-name background-clip background-origin mask-mode mask-composite
  perspective perspective-origin transform-style backface-visibility transform-box
  text-decoration-color text-decoration-thickness text-decoration-style font-stretch font-feature-settings
  font-variation-settings text-orientation writing-mode text-indent word-spacing
  scroll-padding scroll-margin scroll-behavior scroll-snap-stop scrollbar-color scrollbar-width
  transition-delay transition-behavior color-interpolation visibility user-select resize
  shape-outside shape-margin border-image border-image-slice border-image-source
  box-decoration-break column-count column-width column-rule
`.trim().split(/\s+/));
const functions = new Set(`
  calc clamp min max minmax repeat fit-content rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix
  linear-gradient radial-gradient conic-gradient repeating-linear-gradient repeating-radial-gradient repeating-conic-gradient
  var translate translatex translatey translate3d rotate rotatex rotatey scale scalex scaley skew skewx skewy
  polygon circle ellipse inset path perspective matrix matrix3d translatez rotatez rotate3d scale3d skew
  blur brightness contrast drop-shadow grayscale hue-rotate invert opacity saturate sepia cubic-bezier steps
`.trim().split(/\s+/));
const states = new Set(['hover', 'focus', 'focus-visible', 'focus-within', 'active', 'disabled', 'checked']);
const layers = new Set(['before','after']);
const specialStates = new Map([
  ['first', ':first-child'], ['last', ':last-child'], ['odd', ':nth-child(odd)'], ['even', ':nth-child(even)'],
  ['pressed', '[aria-pressed="true"]'], ['expanded', '[aria-expanded="true"]'],
  ['has-checked', ':has(input:checked)'], ['has-focus', ':focus-within'],
  ['open', '[open]'], ['empty', ':empty'], ['target', ':target']
]);
const parts = new Map([
  ['button', 'button'], ['link', 'a[href]'], ['image', 'img'], ['video', 'video'], ['audio', 'audio'],
  ['player', '.xny-direct-player'], ['stage', '.xny-direct-stage'],
  ['input', 'input'], ['slider', 'input[type="range"]'], ['select', 'select'], ['heading', ':is(h1,h2,h3,h4,h5,h6)']
]);
const preferences = new Map([
  ['portrait','(orientation:portrait)'], ['landscape','(orientation:landscape)'],
  ['contrast','(prefers-contrast:more)'], ['fine','(pointer:fine)'],
  ['dark', '(prefers-color-scheme:dark)'], ['light', '(prefers-color-scheme:light)'],
  ['reduce', '(prefers-reduced-motion:reduce)'], ['motion', '(prefers-reduced-motion:no-preference)'],
  ['hoverable', '(hover:hover)'], ['touch', '(pointer:coarse)']
]);

function styleCondition(text) {
  if (!text) return {state: '', queries: [], container: null};
  const terms = text.split('&').map(term => term.trim());
  let state = '';
  let container = null;
  let scope = "";
  const queries = [];
  if (terms.length > 4) return null;
  for (const term of terms) {
    if (states.has(term) || specialStates.has(term)) {
      state += specialStates.get(term) ?? ':' + term;
      continue;
    }
    const trigger = /^when=([a-z][a-z0-9-]{0,31}):(checked|hover|focus-visible|pressed|expanded)$/.exec(term);
    if (trigger) {
      const suffix = specialStates.get(trigger[2]) ?? ':' + trigger[2];
      scope += ':has([data-xny-el~="' + trigger[1] + '"]' + suffix + ')';
      continue;
    }
    const position = /^item=([1-9][0-9]{0,3})$/.exec(term);
    if (position) { state += ':nth-child(' + position[1] + ')'; continue; }
    if (preferences.has(term)) { queries.push(preferences.get(term)); continue; }
    const width = /^([a-z][a-z0-9-]{0,31})?(<=|>=)([1-9][0-9]{0,3})$/.exec(term);
    if (!width || Number(width[3]) > 4096) return null;
    const [, name, direction, pixels] = width;
    const query = '(' + (direction === '<=' ? 'max' : 'min') + '-width:' + pixels + 'px)';
    if (name) {
      if (container) return null;
      container = name + ' ' + query;
    } else queries.push(query);
  }
  return {state, queries, container, scope};
}

function styleTargets(text) {
  const targets = text.split(',').map(target => target.trim());
  if (targets.length > 8) return null;
  const parsed = targets.map(target => {
    const [names, part, excess] = target.split('/');
    const path = names.split('>').map(name => name.trim());
    if (excess !== undefined || (part !== undefined && !parts.has(part) && !layers.has(part)) || path.length > 6 ||
        !path.every((name, index) => (index === 0 && name === '@') || namePattern.test(name))) return null;
    return {path, part: parts.get(part), layer: layers.has(part) ? '::' + part : ''};
  });
  return parsed.every(Boolean) && parsed.every(item => !!item.layer === !!parsed[0].layer) ? parsed : null;
}

function declarationValue(text) {
  const tokens = /\s+|asset\("([^"]+)"\)|"[^"]*"|'[^']*'|(--[a-z][a-z0-9-]*)(?![a-z0-9-])|([a-z][a-z0-9-]*)\(|[a-z][a-z0-9-]*|#[0-9a-f]{3,8}(?![a-z0-9])|(?:\d*\.\d+|\d+)(?:[a-z]+|%)?|[(),+*/-]/igy;
  if (!text || /[\x00-\x1f\x7f<>@{}\\;!]/u.test(text)) return null;
  const chunks = [];
  let depth = 0;
  let offset = 0;
  while (offset < text.length) {
    const token = tokens.exec(text);
    if (!token) return null;
    offset = tokens.lastIndex;
    const [raw, asset, variable, fn] = token;
    if (asset !== undefined) {
      if (!assetReference(asset, 'image')) return null;
      chunks.push({asset});
      continue;
    }
    if (raw === '/' && (text[offset] === '*' || text[offset] === '/')) return null;
    if (variable && !/^--(?:x-[a-z][a-z0-9-]*|xny-(?:accent|paper|ink|muted))$/.test(variable)) return null;
    if (fn && !functions.has(fn.toLowerCase())) return null;
    if (fn || raw === '(') depth++;
    if (raw === ')' && --depth < 0) return null;
    if (depth > 10) return null;
    chunks.push(raw);
  }
  return depth === 0 ? chunks : null;
}

export function describeStyleRule([target, when, input]) {
  const targets = styleTargets(target);
  if (!targets) return {error: 'Invalid CSS target', operand: 0};
  const condition = styleCondition(when);
  if (!condition) return {error: 'Invalid CSS condition', operand: 1};
  const declarations = [];
  for (const line of input.split(';')) {
    if (!line.trim()) continue;
    const colon = line.indexOf(':');
    if (colon < 1) return {error: 'Expected property:value in CSS declaration', operand: 2};
    const key = line.slice(0, colon).trim();
    if (!properties.has(key) && !/^--x-[a-z][a-z0-9-]{0,38}$/.test(key)) {
      return {error: 'Unsupported CSS property ' + key, operand: 2, declaration: key};
    }
    const tokens = declarationValue(line.slice(colon + 1).trim());
    if (!tokens) return {error: 'Invalid CSS syntax or asset for ' + key, operand: 2, declaration: key};
    declarations.push({key, tokens});
    if (declarations.length > 40) return {error: 'A CSS rule supports up to 40 declarations', operand: 2};
  }
  return declarations.length ? {targets, ...condition, declarations} :
    {error: 'A CSS rule needs a declaration', operand: 2};
}

export function parseStyleRule(args) {
  const rule = describeStyleRule(args);
  return rule.error ? null : rule;
}

const animatable = new Set(['opacity', 'transform', 'translate', 'rotate', 'scale',
  'transform-origin', 'color', 'background-color', 'border-color', 'box-shadow', 'filter', 'clip-path', 'background-position', 'border-radius', 'letter-spacing', 'backdrop-filter']);

export function keyframe([name, position, input]) {
  const declarations = parseStyleRule(['@', '', input])?.declarations;
  if (!/^x-[a-z][a-z0-9-]{0,31}$/.test(name) ||
      !declarations?.every(({key, tokens}) => animatable.has(key) && tokens.every(token => typeof token === 'string'))) return null;
  return {name, position, declarations};
}

export function authoredCss(instructions, assets, shadow = false) {
  const root = shadow ? ':host' : '[data-xny-style]';
  const bodyFor = declarations => declarations.map(({key, tokens}) => key + ':' + tokens.map(token =>
    typeof token === 'string' ? token : 'url("' + assets[token.asset].source + '")').join('')).join(';');
  const animations = new Map();
  for (const {mnemonic, args} of instructions) {
    if (mnemonic !== 'Kf') continue;
    const {name, position, declarations} = keyframe(args);
    const frames = animations.get(name) ?? [];
    frames.push({position, declarations});
    animations.set(name, frames);
  }
  const keyframesCss = [...animations].map(([name, frames]) => '@keyframes ' + name + '{' +
    frames.sort((a, b) => a.position - b.position).map(({position, declarations}) =>
      position + '%{' + bodyFor(declarations) + '}').join('') + '}');
  const rules = instructions.filter(op => op.mnemonic === 'Cs').map(op => {
    const {targets, state, queries, container, scope = '', declarations} = parseStyleRule(op.args);
    const selectors = targets.map(({path, part, layer}) => {
      const blocks = path.filter(name => name !== '@').map(name => '[data-xny-el~="' + name + '"]').join('>');
      const tail = [blocks, part].filter(Boolean).join(' ');
      const prefix = scope && shadow ? ':host' : root + scope;
      if (shadow && scope) return prefix + ' :is(*' + scope + ')' + (tail ? ' ' + tail : '') + state + layer;
      if (shadow && !tail && state) return ':host(' + state + ')' + layer;
      return prefix + (tail ? ' ' + tail : '') + state + layer;
    }).join(',');
    const rule = selectors + '{' + (targets[0].layer ? 'content:"";' : '') + bodyFor(declarations) + '}';
    const placed = container ? '@container ' + container + '{' + rule + '}' : rule;
    return queries.length ? '@media ' + queries.join(' and ') + '{' + placed + '}' : placed;
  });
  return [...keyframesCss, ...rules].join('\n');
}
