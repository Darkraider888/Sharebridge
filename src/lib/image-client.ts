/** Everything here runs in the browser. Pictures are made smaller before upload, which also drops their hidden data. */

export async function openPicture(file: File, maxSide = 1600): Promise<HTMLCanvasElement> {
  const source = await load(file);
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function load(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export const toJpeg = (canvas: HTMLCanvasElement, quality = 0.82): Promise<Blob> =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('unreadable'))), 'image/jpeg', quality));

export interface Box { x: number; y: number; w: number; h: number }

/** Paints solid boxes into the picture itself. What was underneath no longer exists in the result. */
export function burnBoxes(source: HTMLCanvasElement, boxes: Box[]): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = source.width;
  out.height = source.height;
  const g = out.getContext('2d')!;
  g.drawImage(source, 0, 0);
  g.fillStyle = '#111111';
  for (const b of boxes) g.fillRect(b.x * out.width, b.y * out.height, b.w * out.width, b.h * out.height);
  return out;
}
