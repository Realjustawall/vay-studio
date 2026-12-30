'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const topics = [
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
  const words = query.toLowerCase().match(/[\p{L}\d_-]{3,}/gu) ?? [];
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
  const entry = await fs.readFile(path.join(directory, 'SKILL.md'), 'utf8');
  const topic = topics.find(([pattern]) => pattern.test(query));
  const relative = topic ? path.join('specification', topic[1]) : path.join('spec', 'grammar.md');
  const reference = await fs.readFile(path.join(directory, 'references', relative), 'utf8');
  return referenceContext(entry, reference, query, 4200);
}

module.exports = { loadSkill, referenceContext };
