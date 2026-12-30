import {mkdir, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {parse} from '../src/language.mjs';
import {web} from '../src/build.mjs';
import {designCatalog, palettes} from '../src/themes.mjs';
import {fontProfiles} from '../src/typography.mjs';

const original = [
  'lagoon/sidebar/comfortable/dark/vazirmatn',
  'bordeaux/dashboard/spacious/light/notosansarabic',
  'ochre/focus/comfortable/light/notonaskharabic',
  'midnight/wide/compact/dark/notokufiarabic',
  'forest/centered/comfortable/system/readexpro'
];
const catalog = designCatalog();
const key = process.argv[2];
const destination = resolve(process.argv[3] ?? 'dist/theme-gallery');

export function gallerySource({key: themeKey, theme, font}) {
  return `@A.Ln{"fa-ir",1}Th{${theme.join(',')}}Ty{${font}}
    Hi{12404,"آزمایشگاه طراحی","رنگ، تایپوگرافی و چیدمان آمادهٔ XNY"}
    N{48}N{12}N{62}
    Ag{12,3}
      Pn{7590,1,"داده‌های امروز","شاخص جمع‌آوری"}Mt{0,"رکورد"}Ge{}
      Pn{8978,2,"ایستگاه فعال","وضعیت تیم میدانی"}Mt{1,"ایستگاه"}Ge{}
      Pn{7667,3,"ظرفیت باقی‌مانده","ظرفیت قابل برنامه‌ریزی"}Mt{2,"ظرفیت"}Ge{}
    Ge{}
    Ts{"جزئیات طراحی","پالت و فونت"}
      Tx{${JSON.stringify(themeKey)}}Bg{3,"پیش‌نمایش تعاملی"}
      Bt{12404,2,"بازگشت به گالری","./"}
    Ta{"محاسبات"}
      Mx{128,0,"ضرب ماتریس"}
    Ge{}`;
}

const recommended = palettes.map((_, number) => catalog.find(entry =>
  entry.theme[0] === number && entry.theme[1] === [1, 2, 1, 3][number % 4] &&
  entry.theme[2] === number % 3 && entry.theme[3] === (number % 3 === 1 ? 2 : 1) &&
  entry.font === fontProfiles[number % fontProfiles.length].id));
const selected = key
  ? [catalog.find(entry => entry.key === key)]
  : [...new Map([...recommended, ...original.map(value => catalog.find(entry => entry.key === value))]
    .map(entry => [entry.key, entry])).values()];
if (selected.some(entry => !entry)) throw new Error('Unknown theme key: ' + key);
await mkdir(destination, {recursive: true});
const links = [];
for (const item of selected) {
  const filename = item.key.replaceAll('/', '-') + '.html';
  await writeFile(join(destination, filename), await web(parse(gallerySource(item))));
  if (key || recommended.includes(item)) {
    const [palette] = item.theme;
    const label = palettes[palette].name + ' · ' + fontProfiles[item.font - 1].family;
    links.push('Li{' + JSON.stringify(label) + ',' + JSON.stringify('./' + filename) + '}');
  }
}
await writeFile(join(destination, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
await writeFile(join(destination, 'index.html'), await web(parse(
  '@A.Ln{"fa-ir",1}Th{24,1,1,1}Ty{6}Hi{12404,"طراحی XNY","پالت‌ها و خانواده‌های فونت را در یک رابط واقعی مقایسه کنید."}' +
  'Bt{11217,2,"کاتالوگ ' + catalog.length + ' کلید طراحی","./catalog.json"}Ag{13,3}' + links.join('') + 'Ge{}'
)));
console.log(destination);
