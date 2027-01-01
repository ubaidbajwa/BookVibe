import test from 'node:test';
import assert from 'node:assert/strict';
import { recordFinancialLedgerEntry } from '../utils/financialLedger.js';

test('ledger entry is append-only and duplicate event keys are idempotent', async () => {
  const rows = new Map();
  const model = {
    async create(entry) {
      if (rows.has(entry.eventKey)) {
        const error = new Error('duplicate');
        error.code = 11000;
        throw error;
      }
      rows.set(entry.eventKey, entry);
      return entry;
    },
    async findOne(filter) { return rows.get(filter.eventKey); },
  };
  const entry = { eventKey: 'cash-commission:b1', entryType: 'cash_commission_debt', direction: 'debit', amount: 100 };
  const first = await recordFinancialLedgerEntry(model, entry);
  const second = await recordFinancialLedgerEntry(model, entry);
  assert.equal(first.eventKey, second.eventKey);
  assert.equal(rows.size, 1);
});

test('ledger rejects invalid or negative monetary entries', async () => {
  const model = { async create() { throw new Error('must not run'); } };
  await assert.rejects(() => recordFinancialLedgerEntry(model, { eventKey: 'bad', amount: -1 }), /Invalid financial ledger/);
  await assert.rejects(() => recordFinancialLedgerEntry(model, { eventKey: 'bad', amount: Number.NaN }), /Invalid financial ledger/);
});
