const key = Symbol.for('xty:audio-deck');

export function exposeDeck(root, instructions, assets, namespace) {
  const tracks = instructions.filter(op => op.mnemonic === 'Ad').map(({args:[id,title,artist,genre,image]}) => ({
    id,title,artist,genre,src:assets[id]?.source,cover:assets[image]?.source
  })).filter(track => track.src);
  root[key] = {namespace,tracks};
}

export const deckCatalog = root => root[key];
