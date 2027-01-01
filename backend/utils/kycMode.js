const OCR_MANUAL_MODE = 'ocr_manual';
const BIOMETRIC_MODE = 'biometric';

const getKycMode = () => {
  const configured = String(process.env.KYC_MODE || OCR_MANUAL_MODE).trim().toLowerCase();
  if (![OCR_MANUAL_MODE, BIOMETRIC_MODE].includes(configured)) {
    const error = new Error(`Unsupported KYC_MODE: ${configured}`);
    error.code = 'KYC_MODE_INVALID';
    error.statusCode = 503;
    throw error;
  }
  return configured;
};

const isOcrManualKyc = () => getKycMode() === OCR_MANUAL_MODE;

const requireBiometricKyc = (req, res, next) => {
  try {
    if (getKycMode() !== BIOMETRIC_MODE) {
      return res.status(404).json({
        success: false,
        code: 'KYC_FEATURE_DISABLED',
        message: 'Biometric verification is not enabled for this pilot.',
      });
    }
    return next();
  } catch (error) {
    return res.status(503).json({
      success: false,
      code: error.code || 'KYC_MODE_INVALID',
      message: 'KYC verification mode is not configured safely.',
    });
  }
};

export { OCR_MANUAL_MODE, BIOMETRIC_MODE, getKycMode, isOcrManualKyc, requireBiometricKyc };
