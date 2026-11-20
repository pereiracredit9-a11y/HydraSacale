import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

// Local generated assets use the same FFmpeg installation as the video editor.
// Browser uploads are converted with canvas before reaching Storage.
export async function instagramJpeg(file, run = execute) {
  try {
    const { stdout } = await run(process.env.FFMPEG_PATH || 'ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-protocol_whitelist', 'file,pipe',
      '-i', file, '-frames:v', '1',
      '-vf', "format=rgba,split[fg][bg];[bg]drawbox=c=white:t=fill:replace=1[base];[base][fg]overlay=format=auto,scale=w='min(1440,iw)':h='min(4096,ih)':force_original_aspect_ratio=decrease,format=yuvj420p",
      '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '2', 'pipe:1',
    ], { encoding: 'buffer', timeout: 20000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
    if (stdout?.[0] !== 0xff || stdout?.[1] !== 0xd8) throw Error('invalid_jpeg');
    return stdout;
  } catch {
    throw Object.assign(Error('Não foi possível converter a imagem para JPEG. Confira o FFmpeg do editor ou envie a imagem pela tela Publicar.'), { status: 422, provider: 'instagram' });
  }
}
