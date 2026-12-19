const MAX_DATA_URL_LENGTH = 58000;

/**
 * Resizes and center-crops an image file into a compact square JPEG data URL
 * suitable for storing safely in a user's Firestore profile document.
 */
export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 8 MB).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak didukung.'));
    el.src = dataUrl;
  });

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }

  // Center-crop square region
  const minSide = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.max(0, (img.naturalWidth - minSide) / 2);
  const sy = Math.max(0, (img.naturalHeight - minSide) / 2);

  // Fill subtle white base for transparent PNGs converted to JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  let quality = 0.8;
  let result = canvas.toDataURL('image/jpeg', quality);
  while (result.length > MAX_DATA_URL_LENGTH && quality > 0.35) {
    quality -= 0.1;
    result = canvas.toDataURL('image/jpeg', quality);
  }

  if (result.length > MAX_DATA_URL_LENGTH) {
    throw new Error('Gambar terlalu kompleks. Coba gunakan foto lain yang lebih sederhana.');
  }
  return result;
}
