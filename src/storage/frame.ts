import { storageText as t } from '../shared/i18n/storage';
// Ignore near-black frames, while retaining dark scenes with visible details.
export function isBlankVideoFrame(pixels: Uint8ClampedArray) {
  let visible = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 24) visible++;
  }
  return visible < pixels.length / 4 * 0.005;
}

export async function isBlankCover(blob: Blob) {
  const image = await createImageBitmap(blob);
  try {
    const canvas = new OffscreenCanvas(80, 45);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, 80, 45);
    return isBlankVideoFrame(context.getImageData(0, 0, 80, 45).data);
  } finally { image.close(); }
}

export async function videoFrame(blob: Blob): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  video.playsInline = true;
  function waitFor(event: 'loadeddata' | 'seeked', action: () => void) {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => finish(Error(t.frameTimeout)), 5000);
      const ready = () => finish();
      const errorHandler = () => finish(Error(t.decode));
      function finish(error?: Error) {
        clearTimeout(timer);
        video.removeEventListener(event, ready);
        video.removeEventListener('error', errorHandler);
        error ? reject(error) : resolve();
      }
      video.addEventListener(event, ready, { once: true });
      video.addEventListener('error', errorHandler, { once: true });
      try { action(); } catch (error) { finish(error instanceof Error ? error : Error(t.readVideo)); }
    });
  }
  try {
    await waitFor('loadeddata', () => { video.src = url; });
    if (!video.videoWidth) throw Error(t.emptyFrame);
    const ratio = Math.min(1, 320 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * ratio));
    canvas.height = Math.max(1, Math.round(video.videoHeight * ratio));
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const end = Math.max(0, duration - 0.05);
    const positions = [...new Set([
      Math.min(1, duration / 2), Math.min(5, duration * 0.1),
      Math.min(15, duration * 0.25), Math.min(30, duration * 0.5)
    ].map(time => Math.min(end, time)))];
    for (const position of positions) {
      if (Math.abs(video.currentTime - position) > 0.001) {
        await waitFor('seeked', () => { video.currentTime = position; });
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (isBlankVideoFrame(context.getImageData(0, 0, canvas.width, canvas.height).data)) continue;
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(Error(t.thumbnailFailed)), 'image/jpeg', 0.7);
      });
    }
    // A generic video icon is more useful than caching an entirely black image.
    throw Error(t.noFrame);
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
