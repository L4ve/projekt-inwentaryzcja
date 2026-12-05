import { json } from '../utils/docs.js'

function getStatus(req, res) {
  res.status(200).json({
    status: 'ok',
    message: 'API działa',
  })
}

getStatus.apiDoc = {
  tags: ['Status'],
  summary: 'Sprawdzenie, czy API działa',
  description: 'Dostęp: bez logowania.',
  responses: {
    200: json('API działa', {
      type: 'object',
      properties: { status: { type: 'string' }, message: { type: 'string' } },
    }, { status: 'ok', message: 'API działa' }),
  },
}

export default [
  { path: '/status', module: { get: getStatus } },
]
