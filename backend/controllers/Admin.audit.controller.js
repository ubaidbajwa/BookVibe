import AuditEvent from '../models/AuditEventModel.js';

const SAFE_ACTION_PATTERN = /^[a-z][a-z0-9_.-]{0,127}$/;

const getAuditEvents = async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
    const query = {};
    if (req.query.action) {
      if (!SAFE_ACTION_PATTERN.test(req.query.action)) {
        return res.status(400).json({ success: false, message: 'Invalid audit action filter.' });
      }
      query.action = req.query.action;
    }
    if (req.query.targetType) {
      if (!SAFE_ACTION_PATTERN.test(req.query.targetType)) {
        return res.status(400).json({ success: false, message: 'Invalid audit target filter.' });
      }
      query.targetType = req.query.targetType;
    }
    if (req.query.from || req.query.to) {
      query.createdAt = {};
      if (req.query.from) query.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) query.createdAt.$lte = new Date(req.query.to);
      if (Object.values(query.createdAt).some((date) => Number.isNaN(date.getTime()))) {
        return res.status(400).json({ success: false, message: 'Invalid audit date filter.' });
      }
    }

    const [events, total] = await Promise.all([
      AuditEvent.find(query)
        .select('-metadata.transactionRef')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditEvent.countDocuments(query),
    ]);
    return res.json({
      success: true,
      events,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('[getAuditEvents]', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load audit events.' });
  }
};

export { getAuditEvents };
