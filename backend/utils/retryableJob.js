const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runRetryableJob = async (name, task, { attempts = 3, baseDelayMs = 500, failureModel = null, logger = console } = {}) => {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = await task();
      return { success: true, attempts: attempt, result };
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await wait(baseDelayMs * (2 ** (attempt - 1)));
    }
  }
  logger.error(`[JobFailure] ${name} failed after ${attempts} attempts:`, lastError?.message || 'Unknown error');
  if (failureModel) {
    try {
      await failureModel.create({ jobName: name, attempts, errorMessage: lastError?.message || 'Unknown error' });
    } catch (recordError) {
      logger.error(`[JobFailure] Could not persist failure for ${name}:`, recordError.message);
    }
  }
  return { success: false, attempts, error: lastError };
};

export { runRetryableJob };
