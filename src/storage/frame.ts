export async function videoFrame(blob: Blob): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('视频封面读取超时')), 5000);
      function draw() {
        if (!video.videoWidth) return;
        const ratio = Math.min(
          1,
          320 / Math.max(video.videoWidth, video.videoHeight)
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(video.videoWidth * ratio));
        canvas.height = Math.max(1, Math.round(video.videoHeight * ratio));
        canvas
          .getContext('2d')!
          .drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (b) => {
            clearTimeout(timer);
            if (b) resolve(b);
            else reject(Error('无法生成封面'));
          },
          'image/jpeg',
          0.7
        );
      }
      video.onerror = () => {
        clearTimeout(timer);
        reject(Error('无法解码视频'));
      };
      video.onloadeddata = () => {
        const position = Math.min(1, (video.duration || 0) / 2);
        if (position > 0) {
          video.onseeked = draw;
          video.currentTime = position;
        } else draw();
      };
      video.src = url;
    });
  } finally {
    video.onloadeddata = null;
    video.onseeked = null;
    video.onerror = null;
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
