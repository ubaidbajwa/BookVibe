const normalizeIdempotencyKey = (value) => {
  const key = typeof value === 'string' ? value.trim() : '';
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(key)) {
    const error = new Error('A valid Idempotency-Key header is required.');
    error.statusCode = 400;
    error.code = 'INVALID_IDEMPOTENCY_KEY';
    throw error;
  }
  return key;
};

export { normalizeIdempotencyKey };
