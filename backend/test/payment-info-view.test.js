import test from 'node:test';
import assert from 'node:assert/strict';
import { maskValue, toPaymentInfoView } from '../utils/paymentInfoView.js';

test('payment view masks account and wallet identifiers', () => {
  assert.equal(maskValue('1234567890'), '******7890');
  const view = toPaymentInfoView({
    _id: 'info-1', paymentMethod: 'bank_transfer', isVerified: true,
    bankDetails: { bankName: 'Bank', accountTitle: 'Ubaid', accountNumber: '1234567890', iban: 'PK00ABC' },
  });
  assert.equal(view.bankDetails.accountNumber, '******7890');
  assert.equal(view.bankDetails.iban, '****0ABC');
});

test('payment view does not include raw sensitive fields', () => {
  const view = toPaymentInfoView({ paymentMethod: 'easypaisa', mobileWallet: { phoneNumber: '03001234567' } });
  assert.equal(view.mobileWallet.phoneNumber, '*******4567');
  assert.equal(view.mobileWallet.accountNumber, undefined);
});
