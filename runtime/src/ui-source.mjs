import {widgets} from './widgets.mjs';
import {palettes} from './themes.mjs';

export const colorCount = 3600;

export function colors(index) {
  if (!Number.isInteger(index) || index < 0 || index >= colorCount) throw new Error('Choose a color number from 0 to 3599.');
  const hue = index % 360;
  const tone = Math.floor(index / 360);
  const dark = tone < 5;
  const saturation = 35 + (tone % 5) * 13;
  const hsl = (s,l) => 'hsl(' + hue + ',' + s + '%,' + l + '%)';
  return {
    bg:hsl(20,dark ? 8 : 96), card:hsl(17,dark ? 13 : 100),
    ink:hsl(12,dark ? 96 : 12), edge:hsl(saturation,dark ? 25 : 86),
    accent:hsl(saturation,dark ? 77 : 31)
  };
}

export function instance(kind,index) {
  if (!Object.hasOwn(widgets,kind)) throw new Error('Unknown component: ' + kind);
  return [kind,'block'+index,...widgets[kind]];
}

export function compose(items, index, width=260, gap=16, radius=20) {
  if (![width,gap,radius].every(Number.isInteger) || width<120 || width>800 || gap<0 || gap>80 || radius<0 || radius>100)
    throw new Error('Invalid layout dimensions.');
  const tokens = Object.entries(colors(index)).map(([key,value]) => '--x-'+key+':'+value).join(';');
  const grid = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,'+width+'px),1fr));gap:'+gap+'px;align-content:start';
  const lines = ['@A.','Cn{}',...items.map(args => 'Ui{' + args.map(value => JSON.stringify(value)).join(',') + '}')];
  lines.push('Cs{"@","'+tokens+';background:var(--x-bg);color:var(--x-ink);padding:clamp(16px,4vw,48px);'+grid+'"}');
  if (items.length) lines.push('Cs{"ui-box","border-radius:'+radius+'px"}');
  return lines.join('\n')+'\n';
}

export function themed(item, index) {
  if (!Number.isInteger(index) || !palettes[index]) throw new Error('Unknown palette.');
  return item.source.replace(/Th\{\d+,/, 'Th{'+index+',')+'\n';
}
