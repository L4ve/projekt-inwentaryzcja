import { Location } from '../models/index.js'
import { errors, json, schema } from '../utils/docs.js'

async function getLocations(req, res) {
  try {
    const locations = await Location.findAll()
    res.json(locations)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

getLocations.apiDoc = {
  tags: ['Lokalizacje'],
  summary: 'Lista lokalizacji (sal)',
  description: 'Dostęp: bez logowania.',
  responses: {
    200: json('Lista lokalizacji', { type: 'array', items: schema('Location') }),
    ...errors(500),
  },
}

export default [
  { path: '/locations', module: { get: getLocations } },
]
