const recordFinancialLedgerEntry = async (model, entry) => {
  if (!entry?.eventKey || !entry.entryType || !Number.isFinite(entry.amount) || entry.amount < 0) {
    throw new Error('Invalid financial ledger entry.');
  }
  try {
    return await model.create({ ...entry, currency: entry.currency || 'PKR' });
  } catch (error) {
    if (error?.code === 11000) return model.findOne({ eventKey: entry.eventKey });
    throw error;
  }
};

export { recordFinancialLedgerEntry };
