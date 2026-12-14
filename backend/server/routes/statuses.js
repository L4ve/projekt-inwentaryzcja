import { ItemStatus } from '../models/index.js'
import { errors, json, schema } from '../utils/docs.js'

async function getStatuses(req, res) {
  try {
    const statuses = await ItemStatus.findAll({ attributes: ['id', 'name'] })
    res.json(statuses)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

getStatuses.apiDoc = {
  tags: ['Statusy'],
  summary: 'Lista statusów sprzętu',
  description: 'Dostęp: bez logowania.',
  responses: {
    200: json('Lista statusów', { type: 'array', items: schema('Status') }),
    ...errors(500),
  },
}

export default [
  { path: '/statuses', module: { get: getStatuses } },
]
