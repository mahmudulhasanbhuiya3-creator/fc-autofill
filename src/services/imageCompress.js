/**
 * Client-side image resizer & JPEG compressor for Android tablet camera photos.
 * Keeps Bengali NID/BRN text sharp (max 1024px) while reducing 5MB+ photos to ~70-110KB
 * so multi-member uploads finish quickly even on mobile data.
 */

export function compressImageFile(file, { maxDim = 1024, quality = 0.72 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No image file selected.'));

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        const kb = Math.round((base64.length * 3) / 4 / 1024);

        resolve({
          mimeType: 'image/jpeg',
          base64,
          dataUrl,
          width,
          height,
          kb,
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
