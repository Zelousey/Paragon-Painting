'use client';

// Prepares a photo for the public portfolio in the browser, before upload:
//  - applies the phone's rotation,
//  - drops ALL metadata (a canvas re-draw keeps pixels only, so GPS location, phone model and
//    dates never reach the website),
//  - makes a large (max 2000 px) and a small (max 640 px) JPEG.
export async function preparePortfolioPhoto(file: File): Promise<{ large: Blob; small: Blob }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`${file.name}: this browser can’t read that photo format. Try a JPEG or PNG (on iPhone: Settings → Camera → Formats → Most Compatible).`);
  }
  const render = (max: number, quality: number) =>
    new Promise<Blob>((resolve, reject) => {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Could not process the photo.'));
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the photo.'))), 'image/jpeg', quality);
    });
  const [large, small] = [await render(2000, 0.85), await render(640, 0.8)];
  bitmap.close();
  return { large, small };
}
