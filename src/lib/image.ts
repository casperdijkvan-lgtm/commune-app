/** Uitsnede in delen van de foto (0 t/m 1) */
export interface Crop { x: number; y: number; w: number; h: number }
export const FULL_CROP: Crop = { x: 0, y: 0, w: 1, h: 1 };
export const isFullCrop = (c: Crop) => c.w > 0.999 && c.h > 0.999;

/** Snijd een foto in de browser bij, verklein tot max. `max` px en lever een JPEG op. */
export async function resizeImage(file: Blob, crop: Crop = FULL_CROP, max = 2400, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const sw = bitmap.width * crop.w;
  const sh = bitmap.height * crop.h;
  const scale = Math.min(1, max / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas niet beschikbaar');
  ctx.drawImage(bitmap, bitmap.width * crop.x, bitmap.height * crop.y, sw, sh, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Foto verwerken mislukt'))), 'image/jpeg', quality),
  );
}
