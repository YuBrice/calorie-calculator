import type { ProcessedPhoto } from '../types';

const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024;
const DEFAULT_MAX_DIMENSION = 1024;
const DEFAULT_JPEG_QUALITY = 0.82;
const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|heic)$/i;

function isSupportedImageFile(file: File): boolean {
  const mimeType = typeof file.type === 'string' ? file.type.trim().toLowerCase() : '';
  if (mimeType.startsWith('image/')) {
    return true;
  }

  if (mimeType === '') {
    return ALLOWED_IMAGE_EXTENSIONS.test(file.name ?? '');
  }

  return false;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

function loadWithImageElement(file: File): Promise<DecodedImage> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('無法讀取圖片尺寸，請換一張照片重試。'));
        return;
      }

      resolve({
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('無法讀取這張圖片，請確認檔案未損毀或改用 JPG / PNG 格式。'));
    };

    img.src = objectUrl;
  });
}

async function decodeImageFile(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // Fall back to HTMLImageElement decoding when createImageBitmap fails.
    }
  }

  return loadWithImageElement(file);
}

function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('圖片編碼失敗，請重新選擇照片。'));
        return;
      }

      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('圖片編碼格式異常，請重新選擇照片。'));
        return;
      }

      const base64 = result.slice(commaIndex + 1);
      if (!base64) {
        reject(new Error('圖片編碼結果為空，請重新選擇照片。'));
        return;
      }

      resolve(base64);
    };

    reader.onerror = () => {
      reject(new Error('無法讀取壓縮後的圖片資料，請重試。'));
    };

    reader.readAsDataURL(blob);
  });
}

export async function compressPhotoForAnalysis(
  file: File,
  options?: { maxDimension?: number; quality?: number },
): Promise<ProcessedPhoto> {
  if (!isSupportedImageFile(file)) {
    throw new Error('不支援的檔案格式，請選擇 JPG、PNG、WebP 或 HEIC 圖片。');
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('圖片檔案超過 20 MB 上限，請選擇較小的照片後再試。');
  }

  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    throw new Error('目前環境不支援瀏覽器圖片壓縮功能。');
  }

  const maxDimension = Math.max(
    1,
    Math.round(options?.maxDimension ?? DEFAULT_MAX_DIMENSION),
  );
  const quality = Math.min(
    1,
    Math.max(0.1, options?.quality ?? DEFAULT_JPEG_QUALITY),
  );

  const decoded = await decodeImageFile(file);

  try {
    const longestSide = Math.max(decoded.width, decoded.height);
    const scale = longestSide > maxDimension ? maxDimension / longestSide : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('無法初始化畫布來壓縮圖片，請稍後再試。');
    }

    // Fill white background so transparent PNG/WebP images convert cleanly to JPEG.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(decoded.source, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (exported) => {
          if (exported) {
            resolve(exported);
          } else {
            reject(new Error('圖片壓縮失敗，請換一張照片重試。'));
          }
        },
        'image/jpeg',
        quality,
      );
    });

    const base64 = await readBlobAsBase64(blob);
    const previewUrl = URL.createObjectURL(blob);

    return {
      base64,
      mimeType: 'image/jpeg',
      width,
      height,
      byteSize: blob.size,
      previewUrl,
    };
  } finally {
    decoded.cleanup();
  }
}
