const TIERS = [
  { maxDimension: 1200, quality: 0.74 },
  { maxDimension: 1000, quality: 0.66 },
  { maxDimension: 840, quality: 0.58 },
] as const;

export const MAX_PHOTO_DATA_URL_LENGTH = 360_000;
export const MAX_ACCEPTED_DATA_URL_LENGTH = 540_000;
export const MAX_CARD_PHOTO_LENGTH = 1_200_000;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

export function totalPhotoLength(steps: ReadonlyArray<{ photo?: string }>): number {
  return steps.reduce((total, step) => total + (step.photo?.length ?? 0), 0);
}

export class PhotoError extends Error {}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new PhotoError('这张照片暂时读不出来，请换一张 JPG 或 PNG 试试。'));
    };
    image.src = url;
  });
}

export async function fileToPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new PhotoError('请选择照片文件。');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new PhotoError('照片太大，请换一张小于 15MB 的。');
  }

  const image = await loadImage(file);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) {
    throw new PhotoError('这台设备暂时不能处理照片。');
  }

  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) {
    throw new PhotoError('这张照片暂时读不出来，请换一张试试。');
  }

  let smallest = '';
  const surface = getComputedStyle(document.documentElement)
    .getPropertyValue('--surface')
    .trim();
  for (const tier of TIERS) {
    const scale = Math.min(1, tier.maxDimension / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    context.fillStyle = `rgb(${surface})`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    smallest = canvas.toDataURL('image/jpeg', tier.quality);
    if (smallest.length <= MAX_PHOTO_DATA_URL_LENGTH) return smallest;
  }

  if (smallest.length > MAX_ACCEPTED_DATA_URL_LENGTH) {
    throw new PhotoError('照片压缩后还是太大，请换一张更简单的照片。');
  }
  return smallest;
}
