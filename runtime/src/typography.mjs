export const fontProfiles = Object.freeze([
  {id: 1, key: 'vazirmatn', family: 'Vazirmatn'},
  {id: 2, key: 'notosansarabic', family: 'Noto Sans Arabic'},
  {id: 3, key: 'notonaskharabic', family: 'Noto Naskh Arabic'},
  {id: 4, key: 'notokufiarabic', family: 'Noto Kufi Arabic'},
  {id: 5, key: 'readexpro', family: 'Readex Pro'},
  {id: 6, key: 'estedad', family: 'Estedad'},
  {id: 7, key: 'alexandria', family: 'Alexandria'},
  {id: 8, key: 'cairo', family: 'Cairo'},
  {id: 9, key: 'markazitext', family: 'Markazi Text'},
  {id: 10, key: 'lalezar', family: 'Lalezar'},
  {id: 11, key: 'ibmplexsansarabic', family: 'IBM Plex Sans Arabic'}
].map(Object.freeze));

export function fontFor(language, selection = 0) {
  if (selection) return fontProfiles[selection - 1];
  const base = language?.split('-')[0];
  return ['fa', 'ps', 'ckb'].includes(base) ? fontProfiles[0]
    : ['ar', 'ur'].includes(base) ? fontProfiles[2] : null;
}

export function fontForProgram(ir, language) {
  const selection = ir.instructions.find(op => op.mnemonic === 'Ty')?.args[0];
  const profile = fontFor(language, selection);
  if (profile || language) return profile;
  const usesArabicScript = ir.instructions.some(op => op.args.some(value =>
    typeof value === 'string' && /\p{Script=Arabic}/u.test(value)));
  return usesArabicScript ? fontProfiles[0] : null;
}
