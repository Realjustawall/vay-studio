import React, {useMemo} from 'react';
import {App} from './render.mjs';
import {appCapabilities} from './registry.mjs';
import {parse, Diagnostic} from './language.mjs';

export function createXnyComponent(source, {components = {}, actions = {}} = {}) {
  const componentMap = new Map(Object.entries(components));
  const actionMap = new Map(Object.entries(actions));
  const ir = parse(source, [...appCapabilities.filter(grant => !['program-assets', 'web-modules', 'ui-interaction', 'audio-deck'].includes(grant)), 'host-extension']);
  for (const {mnemonic, args} of ir.instructions) {
    if ((mnemonic === 'Rc' && !componentMap.get(args[0])) ||
        (mnemonic === 'Ax' && typeof actionMap.get(args[0]) !== 'function')) {
      throw new Diagnostic('XNY-E019', 'React host has not registered ' + args[0], null);
    }
  }
  const host = {components: componentMap, actions: actionMap};
  return function XnyReactApp({storage, namespace = 'react', icons} = {}) {
    const memory = useMemo(() => {
      const records = new Map();
      return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
    }, []);
    return React.createElement(App, {ir, namespace, storage: storage ?? memory, host, icons});
  };
}
