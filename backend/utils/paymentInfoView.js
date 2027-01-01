const maskValue = (value, visible = 4) => {
  if (!value) return undefined;
  const normalized = String(value).trim();
  if (normalized.length <= visible) return '*'.repeat(normalized.length);
  return `${'*'.repeat(Math.max(4, normalized.length - visible))}${normalized.slice(-visible)}`;
};

const toPaymentInfoView = (info) => {
  if (!info) return null;
  const plain = info.toObject ? info.toObject() : info;
  return {
    _id: plain._id,
    hostId: plain.hostId,
    paymentMethod: plain.paymentMethod,
    isVerified: plain.isVerified,
    verifiedAt: plain.verifiedAt,
    bankDetails: plain.paymentMethod === 'bank_transfer' ? {
      bankName: plain.bankDetails?.bankName,
      accountTitle: plain.bankDetails?.accountTitle,
      accountNumber: maskValue(plain.bankDetails?.accountNumber),
      iban: maskValue(plain.bankDetails?.iban),
      branchCode: maskValue(plain.bankDetails?.branchCode),
    } : undefined,
    mobileWallet: ['easypaisa', 'jazzcash'].includes(plain.paymentMethod) ? {
      provider: plain.mobileWallet?.provider,
      accountName: plain.mobileWallet?.accountName,
      phoneNumber: maskValue(plain.mobileWallet?.phoneNumber),
    } : undefined,
  };
};

export { maskValue, toPaymentInfoView };
