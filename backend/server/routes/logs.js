import { AuditAction, AuditLog, Item, User } from '../models/index.js'
import { adminOrManager, requireAuth } from '../middleware/auth.js'
import { errors, json, loggedIn, schema } from '../utils/docs.js'

async function getLogs(req, res) {
  try {
    const logs = await AuditLog.findAll({
      include: [
        { model: User, as: 'user', attributes: ['email'] },
        { model: AuditAction, as: 'action', attributes: ['name'] },
        { model: Item, as: 'item', attributes: ['inventory_number'] },
      ],
      order: [['created_at', 'DESC'], ['id', 'DESC']],
      limit: 200,
    })

    res.json(logs)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

getLogs.apiDoc = {
  tags: ['Logi'],
  summary: 'Ostatnie 200 wpisów dziennika zdarzeń',
  description: 'Dostęp: admin lub manager.',
  security: loggedIn,
  responses: {
    200: json('Lista wpisów, od najnowszego', { type: 'array', items: schema('LogEntry') }),
    ...errors(401, 403, 500),
  },
}

export default [
  { path: '/logs', module: { get: [requireAuth, adminOrManager, getLogs] } },
]
