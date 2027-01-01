import { open, stat } from 'node:fs/promises';

const MAX_KYC_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const detectImageMime = (header) => {
  const jpeg = header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const png = header.length >= 8 && header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = header.length >= 12 && header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP';
  if (jpeg) return 'image/jpeg';
  if (png) return 'image/png';
  if (webp) return 'image/webp';
  return null;
};

const validateImageUpload = async (file, { maxBytes = MAX_KYC_IMAGE_BYTES } = {}) => {
  if (!file?.tempFilePath) {
    const error = new Error('Image upload is missing.');
    error.statusCode = 400;
    throw error;
  }
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const error = new Error('Only JPEG, PNG or WebP images are accepted for identity verification.');
    error.statusCode = 400;
    throw error;
  }
  const claimedSize = Number(file.size);
  if (!Number.isSafeInteger(claimedSize) || claimedSize < 1 || claimedSize > maxBytes) {
    const error = new Error('Identity images must be 10 MB or smaller.');
    error.statusCode = 400;
    throw error;
  }

  const actualSize = (await stat(file.tempFilePath)).size;
  if (actualSize < 1 || actualSize > maxBytes || actualSize !== claimedSize) {
    const error = new Error('Identity image size is invalid or exceeds 10 MB.');
    error.statusCode = 400;
    throw error;
  }

  const handle = await open(file.tempFilePath, 'r');
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    if (detectImageMime(header.subarray(0, bytesRead)) !== file.mimetype) {
      const error = new Error('The uploaded file is not a valid JPEG, PNG or WebP image.');
      error.statusCode = 400;
      throw error;
    }
  } finally {
    await handle.close();
  }
};

export { ALLOWED_MIME_TYPES, MAX_KYC_IMAGE_BYTES, validateImageUpload };
