import assert from 'node:assert/strict';
import test from 'node:test';
import { BIOMETRIC_MODE, OCR_MANUAL_MODE, getKycMode, isOcrManualKyc } from '../utils/kycMode.js';

const originalMode = process.env.KYC_MODE;

test.after(() => {
  if (originalMode === undefined) delete process.env.KYC_MODE;
  else process.env.KYC_MODE = originalMode;
});

test('KYC mode defaults to the safe OCR/manual pilot', () => {
  delete process.env.KYC_MODE;
  assert.equal(getKycMode(), OCR_MANUAL_MODE);
  assert.equal(isOcrManualKyc(), true);
});

test('biometric mode requires explicit configuration', () => {
  process.env.KYC_MODE = BIOMETRIC_MODE;
  assert.equal(getKycMode(), BIOMETRIC_MODE);
  assert.equal(isOcrManualKyc(), false);
});

test('invalid KYC mode fails closed', () => {
  process.env.KYC_MODE = 'unknown-mode';
  assert.throws(() => getKycMode(), (error) => {
    assert.equal(error.code, 'KYC_MODE_INVALID');
    assert.equal(error.statusCode, 503);
    return true;
  });
});
