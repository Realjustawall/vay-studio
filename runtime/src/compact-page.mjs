import {readFile} from 'node:fs/promises';
import {generate, parse, walk} from 'css-tree';
import {transform} from 'esbuild';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {App} from './render.mjs';

const supportedOps = new Set(['A','Ln','Th','Ty','Cn','Cs','Kf','Bx','Ge','El','Bu','Fd','Ot','Li','T','Tx','Hd','Bg','Sb','Dc','Ag','Gr','Nm']);
let stylesheet;
const styleCache = new Map();

async function usedStyles(markup) {
  const tags = new Set(['html','body','div', ...Array.from(markup.matchAll(/<([a-z0-9]+)/g), match => match[1])]);
  const classes = new Set(Array.from(markup.matchAll(/ class="([^"]+)"/g), match => match[1]).join(' ').split(/\s+/));
  // The base stylesheet filter only depends on the available tags and classes.
  // Program content, authored styles and assets stay outside this cache.
  const key = JSON.stringify([[...tags].sort(), [...classes].sort()]);
  if (styleCache.has(key)) return styleCache.get(key);
  const css = await filterStyles(tags, classes);
  if (styleCache.size >= 32) styleCache.delete(styleCache.keys().next().value);
  styleCache.set(key, css);
  return css;
}

async function filterStyles(tags, classes) {
  stylesheet ??= readFile(new URL('./style.css', import.meta.url), 'utf8');
  const tree = parse(await stylesheet);
  // Only test mandatory selectors. Nested :not(), :is() and :has() may have alternatives.
  walk(tree, {
    visit: 'Rule',
    enter(rule, item, list) {
      if (rule.prelude.type !== 'SelectorList') return;
      const selectors = rule.prelude.children;
      selectors.forEach((selector, entry) => {
        if (selector.children.some(part =>
          (part.type === 'ClassSelector' && !classes.has(part.name)) ||
          (part.type === 'TypeSelector' && part.name !== '*' && !tags.has(part.name))
        )) selectors.remove(entry);
      });
      if (selectors.isEmpty) list.remove(item);
    }
  });
  return (await transform(generate(tree), {loader:'css', minify:true})).code.trim();
}

function mountCounters(parameters) {
  const main = document.querySelector('#root > main');
  let error;
  main.querySelectorAll('section.counter').forEach((section, index) => {
    const [initial, up, down, reset] = parameters[index];
    let count = initial;
    const output = section.querySelector('output');
    section.querySelectorAll('button').forEach((button, action) => {
      button.addEventListener('click', () => {
        const next = [count - down, count + up, reset][action];
        if (!Number.isFinite(next) || Math.abs(next) > Number.MAX_SAFE_INTEGER) {
          error ??= document.createElement('p');
          error.setAttribute('role', 'alert');
          error.textContent = 'Number exceeds the supported range.';
          main.append(error);
          return;
        }
        error?.remove();
        count = next;
        output.textContent = String(count);
      });
    });
  });
}

export async function compactPage(ir) {
  if (!ir.instructions.every(op => supportedOps.has(op.mnemonic))) return;
  const markup = renderToStaticMarkup(createElement(App, {ir, storage:{}}));
  const counters = ir.instructions.filter(op => op.mnemonic === 'Nm').map(op => op.args);
  const css = await usedStyles(counters.length ? markup + '<p role="alert"></p>' : markup);
  const script = counters.length ? '(' + mountCounters.toString().replace(/\r\n?/g, '\n') + ')(' + JSON.stringify(counters) + ');' : '';
  return {markup, css, script};
}
