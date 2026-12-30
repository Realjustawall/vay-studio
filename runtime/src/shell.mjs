import {mountUITrace} from './ui-trace.mjs';
import {mountDeck} from './project-deck.mjs';
import {exposeDeck} from './deck-catalog.mjs';
import React, {useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './render.mjs';
import {mountInteractions} from './ui-interaction.mjs';
import {hostStorage} from './native-client.mjs';

const element = document.getElementById('root');
const [ir, namespace, host = 'web', artwork, icons, css = ''] = JSON.parse(new TextDecoder().decode(
  Uint8Array.from(atob(element.dataset.xny), char => char.charCodeAt(0))
));
element.removeAttribute('data-xny');
const assetTemplate = document.getElementById('xny-program-assets');
const programAssets = assetTemplate ? JSON.parse(assetTemplate.content.textContent) : {};
assetTemplate?.remove();
if (XNY_DECK) exposeDeck(element,ir.instructions,programAssets,namespace);
function ProjectReady({children}) {
  useLayoutEffect(() => {
    const cleanup = XNY_INTERACTION ? mountInteractions(element,ir.instructions,namespace) : undefined;
    const trace = XNY_UI_TRACE ? mountUITrace(element) : undefined;
    element.dataset.xtyReady = 'true';
    element.dispatchEvent(new Event('xty:ready'));
    if (XNY_AUTO_DECK) mountDeck({}, {iconRows:true});
    return () => { cleanup?.(); trace?.(); };
  }, []);
  return children;
}
async function start() {
  const records = new Map();
  const storage = host === 'gallery' ? {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value)
  } : host === 'web' ? {
    getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value)
  } : await hostStorage(host);
  const app = React.createElement(App, {ir, namespace, storage, platform: host, artwork, icons, programAssets, css});
  createRoot(element).render((XNY_UI_TRACE || XNY_AUTO_DECK || XNY_INTERACTION || ir.capabilities.includes('web-modules')) ? React.createElement(ProjectReady, null, app) : app);
}
start().catch(() => {
  const alert = document.createElement('p');
  alert.setAttribute('role', 'alert');
  alert.textContent = 'The application database could not be opened.';
  element.append(alert);
});
