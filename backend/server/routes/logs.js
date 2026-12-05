import { Router } from 'express'
import { AuditAction, AuditLog, Item, User } from '../models/index.js'
import { adminOrManager, requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/', requireAuth, adminOrManager, async (req, res) => {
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
})

export default router