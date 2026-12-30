const formats = new Map([
  ['csv', ['table', 'text/csv']], ['tsv', ['table', 'text/tab-separated-values']], ['json', ['table', 'application/json']],
  ['woff2', ['font', 'font/woff2']], ['woff', ['font', 'font/woff']],
  ['ttf', ['font', 'font/ttf']], ['otf', ['font', 'font/otf']],
  ['png', ['image', 'image/png']], ['jpg', ['image', 'image/jpeg']], ['jpeg', ['image', 'image/jpeg']],
  ['webp', ['image', 'image/webp']], ['avif', ['image', 'image/avif']], ['bmp', ['image', 'image/bmp']], ['gif', ['image', 'image/gif']], ['svg', ['image', 'image/svg+xml']],
  ['wav', ['audio', 'audio/wav']], ['mp3', ['audio', 'audio/mpeg']], ['ogg', ['audio', 'audio/ogg']],
  ['m4a', ['audio', 'audio/mp4']], ['flac', ['audio', 'audio/flac']],
  ['mp4', ['video', 'video/mp4']], ['webm', ['video', 'video/webm']],
  ['pdf', ['document', 'application/pdf']], ['txt', ['text', 'text/plain']],
  ['md', ['text', 'text/plain']], ['log', ['text', 'text/plain']]
]);

export function assetReference(address, kind, allowRemote = false) {
  if (typeof address !== 'string' || /[\u0000-\u001f\u007f\\]/u.test(address)) return null;
  let path = address;
  let remote = null;
  if (address.startsWith('https://') && allowRemote) {
    const url = URL.parse(address);
    if (!url || url.protocol !== 'https:' || url.username || url.password || url.hash ||
        /[\s<>"';,]/u.test(address)) return null;
    path = url.pathname;
    remote = url.href;
  } else {
    const segments = address.split('/');
    if (segments.length < 2 || segments[0] !== 'assets' || segments.some(segment =>
      !/^[\p{L}\p{M}\p{N}_ -][\p{L}\p{M}\p{N}_. -]*$/u.test(segment) ||
      segment.trim() !== segment || segment.endsWith('.'))) return null;
  }
  const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1].toLowerCase();
  const format = formats.get(extension);
  if (!format) return null;
  const [original, mime] = format;
  const type = kind === 'preview' && extension === 'json' ? 'text' : original;
  if (kind === 'media' ? !['audio', 'video'].includes(type) :
      kind === 'preview' ? type === 'font' : kind !== type) return null;
  return {type, mime, extension, remote};
}

export const hasCustomFont = ir => ir.instructions.some(op => op.mnemonic === 'Tf');
