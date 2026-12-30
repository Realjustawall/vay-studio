import {mountUITrace} from './ui-trace.mjs';
import {mountScene} from './scene-runtime.mjs';
import {isIconSource} from './icon-pattern.mjs';
import {makeGlyph} from './glyph-paths.mjs';
import {mountDeck} from './project-deck.mjs';
import {exposeDeck} from './deck-catalog.mjs';
import {namedElement} from './authored-css.mjs';
import {hasCustomFont} from './asset-reference.mjs';
import {defaults, themeAttributes} from './themes.mjs';
import {fontForProgram} from './typography.mjs';
import {dialogId} from './ui-interaction-spec.mjs';
import {mountInteractions} from './ui-interaction.mjs';

const root = document.getElementById('root');
const [ir, namespace, , , icons] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(root.dataset.xny), char => char.charCodeAt(0))));
const {instructions} = ir;
const template = document.getElementById('xny-program-assets');
const programAssets = template ? JSON.parse(template.content.textContent) : {};
template?.remove();
root.removeAttribute('data-xny');
const locale = instructions.find(op => op.mnemonic === 'Ln')?.args;
const theme = instructions.find(op => op.mnemonic === 'Th')?.args ?? defaults;
const font = fontForProgram(ir, locale?.[0]);
const main = document.createElement('main');
main.className = 'xny-canvas';
main.dataset.layout = String(theme[1]);
main.dataset.density = String(theme[2]);
main.dataset.appearance = String(theme[3]);
if (instructions.some(op => op.mnemonic === 'Cs')) main.dataset.xnyStyle = 'true';
for (const [name, value] of Object.entries(themeAttributes(theme).style)) if (value) main.style.setProperty(name, value);
if (font) main.dataset.xnyFont = font.key;
if (hasCustomFont(ir)) main.dataset.xnyCustomFont = 'true';
if (locale) {
  main.lang = locale[0];
  main.dir = ['ltr', 'rtl', 'auto'][locale[1]];
}

function element(tag, styles, text) {
  const node = document.createElement(tag);
  const names = namedElement(styles);
  if (names.id) node.id = names.id;
  if (names['data-xny-el']) {
    node.dataset.xnyEl = names['data-xny-el'];
    node.className = names['data-xny-el'];
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function glyph(reference,label) {
  const node = element('span','');
  node.className = 'xny-design-icon';
  const src = icons?.[reference];
  if (isIconSource(src)) {
    node.style.maskImage = 'url(' + src + ')';
    node.style.webkitMaskImage = node.style.maskImage;
  }
  if (label) { node.setAttribute('role','img'); node.setAttribute('aria-label',label); }
  else node.setAttribute('aria-hidden','true');
  return node;
}

const stack = [main];
const scenes = [];
for (const {mnemonic, args: [a, b, c, d]} of instructions) {
  const parent = stack.at(-1);
  switch (mnemonic) {
    case 'Bx': {
      const group = element(a, b);
      parent.append(group);
      stack.push(group);
      break;
    }
    case 'Ic': parent.append(glyph(a,b)); break;
    case 'Ix': {
      const holder = element('span',a);
      holder.append(glyph(b,c));
      parent.append(holder);
      break;
    }
    case 'Bi': {
      const control = element('button',a);
      control.type = 'button';
      control.dataset.xtyIconMode = String(d);
      control.setAttribute('aria-label',b);
      if (!d) control.title = b;
      control.append(glyph(c,''));
      if (d) {
        const label = element('span','',b);
        label.dataset.xtyIconLabel = '';
        control.append(label);
      }
      parent.append(control);
      break;
    }
    case 'Zr': {
      if (!XNY_SCENE) break;
      const canvas=element('canvas',a);
      canvas.classList.add('xny-3d-scene');
      canvas.tabIndex=0;
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label',d);
      canvas.textContent=d;
      parent.append(canvas);
      scenes.push([canvas,b,c]);
      break;
    }
    case 'Pi': {
      const figure = element('figure','');
      figure.className = 'xny-program-image';
      const img = element('img','');
      img.alt = b;
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      const unavailable = () => element('p','',locale?.[0].startsWith('fa') ?
        'تصویر قابل نمایش نیست.' : 'The image is unavailable.');
      if (programAssets[a]) {
        img.addEventListener('error', () => img.replaceWith(unavailable()), {once:true});
        img.src = programAssets[a].source;
        figure.append(img);
      } else figure.append(unavailable());
      if (c) figure.append(element('figcaption','',c));
      parent.append(figure);
      break;
    }
    case 'Ib':
    case 'Io': {
      if (!XNY_INTERACTION) break;
      const button = element('button',a,b);
      button.type = 'button';
      if (mnemonic === 'Ib') {
        button.dataset.xtySet = c;
        button.dataset.xtyValue = d;
        button.setAttribute('aria-pressed','false');
      } else {
        button.dataset.xtyOpen = c;
        button.setAttribute('aria-haspopup','dialog');
        button.setAttribute('aria-expanded','false');
      }
      parent.append(button);
      break;
    }
    case 'Ig': {
      if (!XNY_INTERACTION) break;
      const group = element(a,b);
      group.dataset.xtyWhen = c;
      group.dataset.xtyValue = d;
      group.hidden = true;
      parent.append(group);
      stack.push(group);
      break;
    }
    case 'Id': {
      if (!XNY_INTERACTION) break;
      const dialog = element('dialog',a);
      dialog.id = dialogId(b);
      dialog.classList.add('xny-interaction-dialog');
      dialog.dataset.xtyDialog = b;
      dialog.dataset.edge = d;
      const title = element('h2','',c);
      title.id = dialog.id + '--title';
      dialog.setAttribute('aria-labelledby',title.id);
      const close = element('button','');
      close.append(makeGlyph(document,'close'));
      close.type = 'button';
      close.autofocus = true;
      close.dataset.xtyClose = '';
      close.setAttribute('aria-label',locale?.[0].startsWith('fa') ? 'بستن پنل' : 'Close panel');
      const header = element('header','');
      header.append(title,close);
      dialog.append(header);
      parent.append(dialog);
      stack.push(dialog);
      break;
    }
    case 'Ge': stack.pop(); break;
    case 'El': parent.append(element(a, b, c)); break;
    case 'Bu': {
      const button = element('button', a, b);
      button.type = 'button';
      parent.append(button);
      break;
    }
    case 'Fd': {
      const input = element('input', b);
      input.type = a;
      input.setAttribute('aria-label', c);
      if (a === 'checkbox') input.defaultChecked = d === 'true';
      else input.defaultValue = d;
      parent.append(input);
      break;
    }
    case 'Ot': {
      const outlet = element('div', a);
      outlet.dataset.xtyOutlet = 'true';
      outlet.setAttribute('role', 'region');
      outlet.setAttribute('aria-label', b);
      parent.append(outlet);
      break;
    }
    case 'Li': {
      const link = element('a', '', a);
      link.className = 'xny-link';
      link.dir = 'auto';
      link.href = b;
      parent.append(link);
      break;
    }
  }
}

root.append(main);
if (XNY_SCENE) for (const scene of scenes) mountScene(...scene);
if (XNY_DECK) exposeDeck(root,instructions,programAssets,namespace);
if (XNY_INTERACTION) mountInteractions(root,instructions,namespace);
if (XNY_UI_TRACE) mountUITrace(root);
root.dataset.xtyReady = 'true';
root.dispatchEvent(new Event('xty:ready'));

if (XNY_AUTO_DECK) mountDeck({}, {iconRows:true});
