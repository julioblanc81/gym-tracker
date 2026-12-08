import { ILLUSTRATIONS } from './catalog.js';
export const MAX_IMAGE_CHARS = 180000;
export function validImageRef(ref, images = {}) {
  if (ref === undefined || ref === null) return true;
  if (typeof ref !== 'string') return false;
  if (ref.startsWith('builtin:')) return Object.hasOwn(ILLUSTRATIONS, ref.slice(8));
  return /^asset:[a-zA-Z0-9_-]{1,100}$/.test(ref) && Object.hasOwn(images, ref.slice(6));
}
export function validImageData(value) {
  return typeof value === 'string' && value.length <= MAX_IMAGE_CHARS && (
    /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]{20,}$/.test(value) ||
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]{20,}$/.test(value) ||
    /^data:image\/webp;base64,UklGR[A-Za-z0-9+/=]{20,}$/.test(value));
}
export function imageSource(exercise, images = {}) {
  const ref = exercise.image === undefined ? `builtin:${Object.hasOwn(ILLUSTRATIONS, exercise.id) ? exercise.id : 'generic'}` : exercise.image;
  if (ref === null) return null;
  if (!validImageRef(ref, images)) return null;
  return ref.startsWith('builtin:') ? `./illustrations/${ref.slice(8)}.svg` : images[ref.slice(6)];
}
// Raster uploads stay inside the backup, once per immutable image ID. Never fetch remote images.
export async function prepareImage(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Elegí una imagen PNG, JPG o WebP.');
  if (file.size > 8 * 1024 * 1024) throw new Error('La imagen original debe pesar menos de 8 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('No se pudo leer la imagen.')); });
    if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 24000000) throw new Error('La imagen es demasiado grande. Elegí una versión más pequeña.');
    for (const maxSide of [720, 480]) {
      const ratio = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio)); canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Este navegador no pudo procesar la imagen.');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(img, 0, 0, canvas.width, canvas.height);
      for (const quality of [.82, .65, .45]) {
        let data = canvas.toDataURL('image/webp', quality);
        if (!data.startsWith('data:image/webp;')) data = canvas.toDataURL('image/jpeg', quality);
        if (validImageData(data)) return data;
      }
    }
    throw new Error('No se pudo reducir la imagen. Elegí otra más simple.');
  } finally { URL.revokeObjectURL(url); }
}
