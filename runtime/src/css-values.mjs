import {lexer} from 'css-tree';

const browserMath = new Set(['var(', 'calc(', 'min(', 'max(', 'clamp(']);

export function invalidCssProperty(declarations) {
  for (const {key, tokens} of declarations) {
    // Variables resolve after cascade. The browser evaluates math using actual layout units.
    if (key.startsWith('--') || tokens.some(token => typeof token === 'string' &&
        browserMath.has(token.toLowerCase()))) continue;
    const value = tokens.map(token => typeof token === 'string' ? token : 'url("about:blank")').join('');
    const {error} = lexer.matchProperty(key, value);
    if (error && error.name !== 'SyntaxReferenceError') return key;
  }
  return null;
}
