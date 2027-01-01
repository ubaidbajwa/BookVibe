import test from 'node:test';
import assert from 'node:assert/strict';
import { runRetryableJob } from '../utils/retryableJob.js';

test('retryable job retries transient failure and succeeds', async () => {
  let attempts = 0;
  const result = await runRetryableJob('synthetic', async () => {
    attempts += 1;
    if (attempts < 3) throw new Error('temporary');
    return 'done';
  }, { attempts: 3, baseDelayMs: 0 });
  assert.equal(result.success, true);
  assert.equal(result.attempts, 3);
  assert.equal(result.result, 'done');
});

test('retryable job records final failure and does not throw', async () => {
  const failures = [];
  const logger = { error() {} };
  const failureModel = { async create(entry) { failures.push(entry); } };
  const result = await runRetryableJob('synthetic-failure', async () => { throw new Error('permanent'); }, {
    attempts: 2, baseDelayMs: 0, failureModel, logger,
  });
  assert.equal(result.success, false);
  assert.equal(result.attempts, 2);
  assert.deepEqual(failures, [{ jobName: 'synthetic-failure', attempts: 2, errorMessage: 'permanent' }]);
});
