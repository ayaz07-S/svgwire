import { GIFEncoder, quantize, applyPalette } from 'gifenc/dist/gifenc.esm.js';
import { type Scene, render, layout } from './scene.ts';

export function videoType(format: string) {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof HTMLCanvasElement === 'undefined' ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return '';
  return (
    (format === 'mp4'
      ? ['video/mp4;codecs=avc1.42E01E', 'video/mp4']
      : ['video/webm;codecs=vp8', 'video/webm']
    ).find((t) => MediaRecorder.isTypeSupported(t)) || ''
  );
}
export async function media(
  scene: Scene,
  format: string,
  scale: number,
  quality: number,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  const { w, h, duration, d } = layout(scene);
  const canvas = document.createElement('canvas');
  const width = Math.round((w * scale) / 2) * 2,
    height = Math.round((h * scale) / 2) * 2;
  if (width > 4096 || height > 4096 || width * height > 8000000)
    throw Error('Choose a smaller resolution or a shorter script.');
  if (format !== 'png' && duration > 60000) throw Error('Keep recordings under 60 seconds or use SVG.');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: format === 'gif' })!;
  async function frame(ms: number) {
    signal.throwIfAborted();
    const image = new Image();
    const url = URL.createObjectURL(new Blob([render(scene, false, ms)], { type: 'image/svg+xml' }));
    try {
      image.src = url;
      await image.decode();
      ctx.clearRect(0, 0, width, height);
      if (format !== 'png') {
        ctx.fillStyle = '#101713';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(image, 0, 0, width, height);
      progress(Math.round((ms / duration) * 100));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (format === 'png') {
    await frame(duration);
    return new Promise<Blob>((ok, fail) =>
      canvas.toBlob((b) => (b ? ok(b) : fail(Error('PNG unavailable'))), 'image/png'),
    );
  }
  if (format === 'gif') {
    const gif = GIFEncoder();
    const delay = quality === 1 ? 125 : quality === 2 ? 100 : 60;
    for (let t = 0; t < duration; t += delay) {
      await frame(t);
      const { data } = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, quality === 1 ? 64 : quality === 2 ? 128 : 256);
      gif.writeFrame(applyPalette(data, palette), width, height, {
        palette,
        delay,
        repeat: d.loop ? 0 : -1,
      });
      await new Promise((r) => setTimeout(r, 0));
    }
    gif.finish();
    return new Blob([new Uint8Array(gif.bytes())], { type: 'image/gif' });
  }
  const mimeType = videoType(format);
  if (!mimeType) throw Error('Video format unavailable. Try WebM or GIF.');
  const stream = canvas.captureStream(30);
  const chunks: Blob[] = [];
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: quality * 2500000 });
    const stopped = new Promise<void>((done) => (recorder.onstop = () => done()));
    let failed = false;
    recorder.onerror = () => {
      failed = true;
    };
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    await frame(0);
    recorder.start();
    const start = performance.now();
    try {
      while (performance.now() - start < duration && !failed) {
        await frame(performance.now() - start);
        await new Promise((r) => setTimeout(r, 32));
      }
      await frame(duration);
    } finally {
      if (recorder.state !== 'inactive') recorder.stop();
    }
    await stopped;
    if (failed || !chunks.length) throw Error('Encoding failed. Try a smaller WebM or GIF.');
    return new Blob(chunks, { type: 'video/' + format });
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}
