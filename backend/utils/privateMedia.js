/**
 * Helpers for storing and reading identity documents without returning public
 * Cloudinary delivery URLs to clients.
 */

import cloudinary from '../middlewares/cloudinary.js';

const KYC_STORAGE_TYPE = 'authenticated';

const getPrivateMediaUrl = (media) => {
  if (!media?.public_id) return null;

  return cloudinary.utils.private_download_url(
    media.public_id,
    media.format || 'jpg',
    {
      resource_type: 'image',
      type: media.storageType || 'upload',
      expires_at: Math.floor(Date.now() / 1000) + 300,
      attachment: false,
    },
  );
};

const toStoredPrivateMedia = (upload) => ({
  public_id: upload.public_id,
  format: upload.format || 'jpg',
  storageType: KYC_STORAGE_TYPE,
});

const destroyKycMedia = async (media, client = cloudinary) => {
  if (!media?.public_id) return null;
  const result = await client.uploader.destroy(media.public_id, {
    resource_type: 'image',
    type: media.storageType || 'upload',
    invalidate: true,
  });
  if (result?.result !== 'ok' && result?.result !== 'not found') {
    throw new Error('KYC image deletion was not confirmed by Cloudinary.');
  }
  return result;
};

export { KYC_STORAGE_TYPE, getPrivateMediaUrl, toStoredPrivateMedia, destroyKycMedia };
