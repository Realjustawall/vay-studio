import {spawn} from 'node:child_process';
import {open, stat} from 'node:fs/promises';
import {asSeconds} from './media-range.mjs';

const formats = 'mov,matroska,webm,ogg,mp3,flac,wav,aac,aiff,avi,mpc,asf,png_pipe,jpeg_pipe,webp_pipe,gif';
const inputs = ['-protocol_whitelist', 'fd,pipe', '-format_whitelist', formats, '-probesize', '5000000', '-analyzeduration', '5000000'];
const cap = 64 * 1024 * 1024;

export const mediaPresets = Object.freeze({
  wav: {mime: 'audio/wav', args: ['-map', '0:a:0', '-vn', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', '-f', 'wav']},
  mp4: {mime: 'video/mp4', args: ['-map', '0:V:0', '-map', '0:a:0?', '-vf',
    "scale=w='min(1280,iw)':h=-2", '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-threads', '2', '-c:a', 'aac', '-b:a', '128k', '-f', 'mp4']},
  jpg: {mime: 'image/jpeg', args: ['-map', '0:v:0', '-frames:v', '1', '-vf', "scale=w='min(1200,iw)':h=-2",
    '-c:v', 'mjpeg', '-q:v', '3', '-f', 'image2']}
});

async function invoke(name, fd, args, timeout, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('Media job cancelled.')); return; }
    const executable = process.env['XNY_' + name.toUpperCase()] || (process.platform === 'win32' ? name + '.exe' : name);
    const child = spawn(executable, args, {stdio: [fd, 'pipe', 'pipe'], windowsHide: true});
    let failure;
    let length = 0;
    const chunks = [];
    function stop(message) {
      failure ??= new Error(message);
      child.kill();
    }
    const timer = setTimeout(() => stop('Media processing timed out.'), timeout);
    const abort = () => stop('Media job cancelled.');
    signal?.addEventListener('abort', abort, {once: true});
    if (signal?.aborted) abort();
    child.stdout.on('data', chunk => {
      length += chunk.length;
      if (length > 512 * 1024) stop('Media metadata exceeded the allowed size.');
      else chunks.push(chunk);
    });
    child.stderr.resume();
    child.once('error', error => { failure ??= error.code === 'ENOENT' ?
      new Error(name + ' is unavailable. Install it or set XNY_' + name.toUpperCase() + '.') : new Error('Could not launch ' + name + '.'); });
    child.once('close', code => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (failure) return reject(failure);
      if (code !== 0) return reject(new Error('Unsupported or damaged media, or the requested stream is missing.'));
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
  });
}
async function fromFile(name, path, args, timeout, signal) {
  const descriptor = await open(path, 'r');
  try { return await invoke(name, descriptor.fd, args, timeout, signal); }
  finally { await descriptor.close(); }
}

export async function inspectMedia(path, signal) {
  const raw = await fromFile('ffprobe', path, ['-v', 'error', '-max_alloc', '67108864', ...inputs,
    '-show_entries', 'format=format_name,duration:stream=codec_type,codec_name,width,height:stream_disposition=attached_pic',
    '-of', 'json', 'fd:'], 12000, signal);
  const info = JSON.parse(raw);
  const container = String(info.format?.format_name ?? '').split(',')[0];
  const streams = Array.isArray(info.streams) ? info.streams : [];
  const video = streams.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic);
  const sound = streams.find(stream => stream.codec_type === 'audio');
  const pictures = {png_pipe: 'image/png', jpeg_pipe: 'image/jpeg', webp_pipe: 'image/webp', gif: 'image/gif'};
  let kind;
  let mime;
  if (Object.hasOwn(pictures, container) && video) { kind = 'image'; mime = pictures[container]; }
  else if (video) {
    kind = 'video';
    mime = {mov: 'video/mp4', matroska: 'video/webm', webm: 'video/webm', avi: 'video/x-msvideo', asf: 'video/x-ms-asf', ogg: 'video/ogg'}[container];
  } else if (sound) {
    kind = 'audio';
    mime = {mov: 'audio/mp4', matroska: 'audio/webm', webm: 'audio/webm', mp3: 'audio/mpeg', flac: 'audio/flac',
      wav: 'audio/wav', ogg: 'audio/ogg', aac: 'audio/aac', aiff: 'audio/aiff', asf: 'audio/x-ms-wma'}[container];
  }
  if (!mime) throw new Error('No supported audio, video, or image stream was found.');
  const duration = Number(info.format?.duration);
  return {kind, mime, duration: Number.isFinite(duration) && duration > 0 ? duration : null,
    codec: String((video ?? sound)?.codec_name ?? '').slice(0, 40),
    width: Number.isSafeInteger(video?.width) ? video.width : null,
    height: Number.isSafeInteger(video?.height) ? video.height : null};
}
export async function convertMedia(path, output, preset, signal, clip) {
  if (!Object.hasOwn(mediaPresets, preset)) throw new Error('Unknown conversion preset.');
  await fromFile('ffmpeg', path, ['-v', 'error', '-nostdin', '-n', '-max_alloc', '67108864',
    '-filter_threads', '2', ...inputs, '-threads', '2', ...(clip ? ['-ss', asSeconds(clip.start)] : []), '-i', 'fd:',
    '-map_metadata', '-1', '-map_chapters', '-1', '-t', clip ? asSeconds(clip.end - clip.start) : '900', '-fs', String(cap),
    ...mediaPresets[preset].args, output], 90000, signal);
  const result = await stat(output);
  if (!result.size || result.size >= cap) throw new Error('Converted file exceeded the output limit.');
  return {length: result.size, mime: mediaPresets[preset].mime};
}
