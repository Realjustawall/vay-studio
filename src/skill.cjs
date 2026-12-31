'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const topics = [
  [/\.html?\b|\.[cm]?js\b|\.css\b|javascript|html|\.vayb\b/i, 'STUDIO_WEB.md'],
  [/vay[-_ ]?db|database|sqlite|دیتابیس|پایگاه داده/i, 'VAY_DB.md'],
  [/canvas|widget|Ui\{|کامپوننت/i, 'CANVAS.md'],
  [/debug|native|دیباگ/i, 'NATIVE_BUILDS.md'],
  [/style|css|theme|layout|استایل|ظاهر/i, 'EMBEDDED_CSS.md'],
  [/motion|animation|animate|انیمیشن|پویانمایی/i, 'ANIMATION_LIBRARIES_LINUX.md'],
  [/component|import|library|کامپوننت|کتابخانه/i, 'COMPONENTS.md'],
  [/table|record|ledger|database|جدول|رکورد/i, 'RECORDS.md'],
  [/script|click|button|ui|interface|رابط|اسکریپت|دکمه/i, 'UI_AUTHORING.md'],
  [/audio|music|player|صوت|پخش/i, 'AUDIO_DECK.md'],
  [/nav|image|asset|media|تصویر|ناوبری/i, 'NAVIGATION_ASSETS.md'],
  [/build|companion|android|windows|linux|ساخت|اندروید|ویندوز/i, 'VAY_PROJECT.md']
];

function referenceContext(entry, reference, query, limit) {
  const lean = entry.split('## Reference routing')[0].replace(/^---[\s\S]*?---\s*/, '').trim();
  if (!reference) return lean;
  const words = [...new Set(query.toLowerCase().match(/[\p{L}\d_-]{2,}/gu) ?? [])].slice(0, 40);
  const paragraphs = reference.split(/\n\s*\n/).map((text, index) => {
    const lower = text.toLowerCase();
    return { text, index, score: words.filter(word => lower.includes(word)).length };
  });
  paragraphs.sort((a, b) => b.score - a.score || a.index - b.index);
  const selected = [];
  let length = 0;
  for (const { text } of paragraphs) {
    if (!text.trim() || length + text.length > limit) continue;
    selected.push(text);
    length += text.length;
    if (selected.length >= 5) break;
  }
  return lean + '\n\nRelevant reference excerpts:\n' + selected.join('\n\n');
}

async function loadSkill(directory, query) {
  const [entry, contract] = await Promise.all(['SKILL.md', 'PROMPT.md'].map(name =>
    fs.readFile(path.join(directory, name), 'utf8')));
  const applicable = topics.filter(([pattern]) => pattern.test(query)).slice(0, 3).map(([, file]) =>
    'specification/' + file);
  const selected = ['spec/grammar.md', ...applicable];
  const excerpts = await Promise.all(selected.map(async id => {
    const text = await fs.readFile(path.join(directory, 'references', id), 'utf8');
    const section = referenceContext('', text, query, Math.floor(3400 / selected.length)).trim();
    return '[' + id + ']\n' + section;
  }));
  return referenceContext(entry, '', query, 0) + '\n\n' + contract.trim() + '\n\n' + excerpts.join('\n\n');
}

module.exports = { loadSkill, referenceContext };
