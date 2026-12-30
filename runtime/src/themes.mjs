import {fontProfiles} from './typography.mjs';

const entries = [
  ['Spruce', '#14574a', '#a7edd1'], ['Atlantic', '#164f83', '#a9dbff'],
  ['Copper', '#923d26', '#ffc2a3'], ['Graphite', '#303c46', '#c4d2df'],
  ['Cedar', '#3e5b24', '#cbe899'], ['Bordeaux', '#812b40', '#ffb9c9'],
  ['Ochre', '#725208', '#f7d775'], ['Lagoon', '#12626e', '#92e8ef'],
  ['Orchard', '#754c21', '#ffcc98'], ['Crimson', '#992834', '#ffbcc0'],
  ['Harbor', '#31577d', '#a4d8ff'], ['Juniper', '#365b45', '#b4e5be'],
  ['Sage', '#4b5e39', '#d2e7b5'], ['Ember', '#9a4112', '#ffb781'],
  ['Slate', '#4b5561', '#d4dae1'], ['Mineral', '#22576a', '#a6d9e8'],
  ['Forest', '#20562f', '#a6e2ae'], ['Carmine', '#7f3240', '#edbec7'],
  ['Khaki', '#595526', '#e3dc9f'], ['Petrol', '#214b51', '#9edcd5'],
  ['Midnight', '#253f62', '#b5caf3'], ['Clay', '#7b4739', '#efc3b4'],
  ['Chestnut', '#6c4131', '#ecc1a7'], ['Moss', '#48592c', '#ccdf9f'],
  ['Porcelain', '#3b4a70', '#bfccf2', '#fdfbf8', '#161923'],
  ['Inkstone', '#292e38', '#dbdde6', '#fafafa', '#17191e'],
  ['Mulberry', '#703554', '#f3bbd8', '#fff8fb', '#251922'],
  ['Periwinkle', '#4b47a2', '#d2cafd', '#faf9ff', '#1d1b2b'],
  ['Cobalt', '#234aa2', '#b5caff', '#f7f9ff', '#141b2c'],
  ['Riso', '#8a3c4d', '#ffb9c9', '#fffaf3', '#23191b'],
  ['Glacier', '#1e556e', '#adddf4', '#f8fcff', '#151e25'],
  ['Oolong', '#654533', '#eac8a9', '#fdf8f0', '#24201b'],
  ['Brick', '#883e33', '#fcbba9', '#fff9f5', '#241a18'],
  ['Pine', '#254f45', '#a8dcca', '#f8fbf8', '#17231f'],
  ['Olive', '#50582c', '#daeaac', '#fafaf3', '#1d2419'],
  ['Saffron', '#765012', '#f5d490', '#fffaf0', '#241c15'],
  ['Nightfall', '#494c7c', '#b9c2f4', '#f9f9ff', '#171926'],
  ['Maroon', '#733e50', '#f4c2cf', '#fcf7f8', '#251b22'],
  ['Steel', '#354c5c', '#c4dbea', '#f7fafb', '#151d25'],
  ['Carbon', '#34363a', '#ece7d9', '#fbfaf7', '#191a1c']
];
export const palettes = Object.freeze(entries.map(([name, light, dark, surfaceLight, surfaceDark]) =>
  Object.freeze({name, light, dark, surfaceLight, surfaceDark})));
export const layouts = Object.freeze(['Centered', 'Wide', 'Sidebar', 'Dashboard', 'Focus']);
export const densities = Object.freeze(['Comfortable', 'Compact', 'Spacious']);
export const appearances = Object.freeze(['System', 'Light', 'Dark']);
export const defaults = Object.freeze([24, 0, 0, 0]);
export const totalCombinations = palettes.length * layouts.length * densities.length * appearances.length * fontProfiles.length;

export function designCatalog() {
  const key = name => name.toLowerCase();
  return palettes.flatMap(({name}, palette) => layouts.flatMap((layout, layoutId) =>
    densities.flatMap((density, densityId) => appearances.flatMap((appearance, appearanceId) =>
      fontProfiles.map(font => ({
        key: [name, layout, density, appearance, font.key].map(key).join('/'),
        theme: [palette, layoutId, densityId, appearanceId],
        font: font.id
      }))
    ))
  ));
}

export function themeAttributes([palette, layout, density, appearance]) {
  const tones = palettes[palette];
  return {className: 'xny-themed', 'data-layout': layout, 'data-density': density, 'data-appearance': appearance,
    style: {'--theme-light': tones.light, '--theme-dark': tones.dark,
      '--paper-light': tones.surfaceLight, '--paper-dark': tones.surfaceDark}};
}
