import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import fileUpload from 'express-fileupload';
import { validateImageUpload } from '../utils/validateImageUpload.js';

const createSyntheticFile = async (bytes, mimetype) => {
  const directory = await mkdtemp(join(tmpdir(), 'bookvibe-upload-test-'));
  const path = join(directory, 'identity-image.bin');
  await writeFile(path, bytes);
  return {
    directory,
    tempFilePath: path,
    mimetype,
    size: bytes.length,
  };
};

test('upload validation accepts a JPEG signature with an allowed MIME type', async () => {
  const file = await createSyntheticFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]), 'image/jpeg');
  try {
    await assert.doesNotReject(() => validateImageUpload(file));
  } finally {
    await rm(file.directory, { recursive: true, force: true });
  }
});

test('upload validation rejects a renamed text file', async () => {
  const file = await createSyntheticFile(Buffer.from('not an image'), 'image/jpeg');
  try {
    await assert.rejects(
      () => validateImageUpload(file),
      (error) => error.statusCode === 400 && /valid JPEG/.test(error.message),
    );
  } finally {
    await rm(file.directory, { recursive: true, force: true });
  }
});

test('upload validation rejects unsupported MIME types and oversized files', async () => {
  const file = await createSyntheticFile(Buffer.from([0xff, 0xd8, 0xff]), 'application/pdf');
  try {
    await assert.rejects(
      () => validateImageUpload(file),
      (error) => error.statusCode === 400 && /JPEG, PNG or WebP/.test(error.message),
    );

    file.mimetype = 'image/jpeg';
    file.size = 10 * 1024 * 1024 + 1;
    await assert.rejects(
      () => validateImageUpload(file),
      (error) => error.statusCode === 400 && /10 MB/.test(error.message),
    );
  } finally {
    await rm(file.directory, { recursive: true, force: true });
  }
});

test('upload validation rejects MIME/signature mismatch and forged size', async () => {
  const file = await createSyntheticFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/png');
  try {
    await assert.rejects(() => validateImageUpload(file), (error) => error.statusCode === 400);
    file.mimetype = 'image/jpeg';
    file.size = 3;
    await assert.rejects(() => validateImageUpload(file), (error) => error.statusCode === 400 && /size/.test(error.message));
  } finally {
    await rm(file.directory, { recursive: true, force: true });
  }
});

test('multipart HTTP upload rejects a disguised identity document before processing', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'bookvibe-http-upload-test-'));
  const app = express();
  app.use(fileUpload({ useTempFiles: true, tempFileDir: directory, limits: { fileSize: 1024 } }));
  let processed = false;
  app.post('/kyc', async (req, res) => {
    try {
      await validateImageUpload(req.files?.image);
      processed = true;
      res.sendStatus(204);
    } catch (error) {
      res.status(error.statusCode || 500).json({ message: error.message });
    }
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const form = new FormData();
    form.append('image', new Blob(['not a JPEG'], { type: 'image/jpeg' }), 'cnic.jpg');
    const response = await fetch(`http://127.0.0.1:${server.address().port}/kyc`, { method: 'POST', body: form });
    assert.equal(response.status, 400);
    assert.equal(processed, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
