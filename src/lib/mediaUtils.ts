const MAX_IMAGE_CHARS = 210000;

export async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('कृपया केवल फोटो (JPG, PNG, WebP) चुनें।');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('फोटो लोड नहीं हो सकी।'));
      el.src = bitmapUrl;
    });

    const attempts = [
      { maxDim: 900, quality: 0.82 },
      { maxDim: 720, quality: 0.72 },
      { maxDim: 560, quality: 0.6 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(1, attempt.maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('ब्राउज़र कैनवास उपलब्ध नहीं है।');
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= MAX_IMAGE_CHARS) {
        return dataUrl;
      }
    }

    throw new Error('फोटो का साइज बहुत बड़ा है, कृपया छोटी फोटो चुनें।');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function validateVideoFile(file: File): Promise<{ duration: number }> {
  const validTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
  const extOk = /\.(mp4|webm|mov)$/i.test(file.name);
  if (!validTypes.includes(file.type) && !extOk) {
    throw new Error('कृपया केवल MP4, WebM या MOV वीडियो चुनें।');
  }
  if (file.size > 100 * 1024 * 1024) {
    throw new Error('वीडियो का साइज 100MB से अधिक नहीं होना चाहिए।');
  }

  const videoUrl = URL.createObjectURL(file);
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => resolve(video.duration);
      video.onerror = () => reject(new Error('वीडियो पढ़ा नहीं जा सका।'));
      video.src = videoUrl;
    });
    if (Number.isFinite(duration) && duration > 60.5) {
      throw new Error('वीडियो की अवधि 60 सेकंड से कम होनी चाहिए।');
    }
    return { duration };
  } finally {
    URL.revokeObjectURL(videoUrl);
  }
}

export async function uploadProductVideo(file: File): Promise<{ url: string; fileName: string }> {
  const response = await fetch('/api/upload-video', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'video/mp4',
      'x-file-name': encodeURIComponent(file.name),
    },
    body: file,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || 'वीडियो अपलोड नहीं हो सका।');
  }

  return (await response.json()) as { url: string; fileName: string };
}
