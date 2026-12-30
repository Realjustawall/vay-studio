import React, {useEffect, useRef} from 'react';
import {audioMarkup, audioStyles} from './audio-library-ui.mjs';
import {mountAudioLibrary} from './audio-library.mjs';
import {authoredSurface, playbackControls} from './ui-authoring.mjs';
import {palettes} from './themes.mjs';

export function AudioLibrary({ir, assets, namespace, storage, css}) {
  const box = useRef(null);
  const theme = ir.instructions.find(op => op.mnemonic === 'Th')?.args ?? [27, 1, 0, 2];
  const texture = ir.instructions.find(op => op.mnemonic === 'Ux')?.args;
  const locale = ir.instructions.find(op => op.mnemonic === 'Ln')?.args;
  const fonts = ir.instructions.some(op => op.mnemonic === 'Tf' || op.mnemonic === 'Ty');
  useEffect(() => {
    const host = box.current;
    const root = host.shadowRoot ?? host.attachShadow({mode: 'open'});
    const base = css ? '@layer xny-base{' + audioStyles + '}' : audioStyles;
    root.innerHTML = '<style>' + base + '</style>' + audioMarkup;
    if (css) {
      const authored = root.ownerDocument.createElement('style');
      authored.textContent = css;
      root.append(authored);
    }

    const [title, release, description, art] = ir.instructions.find(op => op.mnemonic === 'Mu').args;
    const catalog = {title, feature: {title: release, description, cover: assets[art]?.source}, tracks: []};
    const positions = Object.create(null);
    let controls;
    for (const {mnemonic, args} of ir.instructions) {
      if (mnemonic === 'Tr') {
        const [file, name, artist, genre, image] = args;
        catalog.tracks.push({id: file, name, artist, genre, audio: assets[file]?.source, cover: assets[image]?.source});
      }
      if (mnemonic === 'Px') positions[args[0]] = args[1];
      if (mnemonic === 'Pc') controls = playbackControls(args[0]);
    }
    const unmount = mountAudioLibrary(root, {catalog, positions, controls, storage,
      storageKey: 'xny:audio-library:' + namespace});
    return () => {
      unmount();
      root.replaceChildren();
    };
  }, [assets, ir, namespace, storage, css]);
  const palette = palettes[theme[0]];
  return React.createElement('div', {ref: box, className: 'xny-audio-library',
    lang: locale?.[0], 'data-appearance': theme[3],
    style: {...authoredSurface(texture, assets),
      '--accent': theme[3] === 1 ? palette.light : palette.dark,
      ...(fonts ? {} : {fontFamily: 'system-ui, sans-serif'})}});
}
