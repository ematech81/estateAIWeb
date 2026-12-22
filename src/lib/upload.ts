import { api, ApiClientError } from './api';

const MAX_EDGE = 1920;
const JPEG_QUALITY = 0.82;
const SMALL_ENOUGH_BYTES = 500 * 1024;

// Phone photos are often several MB, which is what makes uploading slow.
// Scaling them down first is plenty for how listings are displayed. Anything
// the browser can't decode is uploaded as it is.
async function shrinkImage(file: File): Promise<Blob> {
  if (file.size <= SMALL_ENOUGH_BYTES || file.type === 'image/gif') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    // JPEG has no transparency; without this, clear areas turn black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

// The image itself goes straight from the browser to Cloudinary — our
// backend only signs the request (see api/src/modules/uploads), it never
// receives or proxies the file bytes.
export async function uploadImage(file: File): Promise<string> {
  const { timestamp, signature, apiKey, cloudName, folder, allowedFormats } = await api.getUploadSignature();

  const form = new FormData();
  form.append('file', await shrinkImage(file));
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);
  form.append('folder', folder);
  // Part of what the API signed, so it has to be sent exactly as given.
  if (allowedFormats) form.append('allowed_formats', allowedFormats);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiClientError(body.error?.message ?? 'Image upload failed', res.status);
  }

  return body.secure_url as string;
}
