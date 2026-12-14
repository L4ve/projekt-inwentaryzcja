import { initialize } from 'express-openapi'
import swaggerUi from 'swagger-ui-express'
import { authCookieName } from './config.js'
import authRoutes from './routes/auth.js'
import itemsRoutes from './routes/items.js'
import locationsRoutes from './routes/locations.js'
import logsRoutes from './routes/logs.js'
import statusRoutes from './routes/status.js'
import statusesRoutes from './routes/statuses.js'
import usersRoutes from './routes/users.js'
import { json, schema } from './utils/docs.js'

function error(description, message) {
  return json(description, schema('Error'), { error: message })
}

const apiDoc = {
  openapi: '3.0.3',
  info: {
    title: 'API ewidencji sprzętu',
    version: '1.0.0',
    description: 'Dokumentacja jest generowana z kodu tras przez express-openapi. '
      + 'Aby wywołać chronione endpointy, najpierw zaloguj się przez POST /auth/login.',
  },
  servers: [{ url: '/api' }],
  // express-openapi tylko opisuje trasy, walidację danych robi nasz kod
  'x-express-openapi-disable-middleware': true,
  paths: {},
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: authCookieName },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: { error: { type: 'string' } },
      },
      Message: {
        type: 'object',
        properties: { message: { type: 'string' } },
      },
      Item: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          inventory_number: { type: 'string', example: 'INV-2024-001' },
          manufacturer: { type: 'string', nullable: true, example: 'Dell' },
          model: { type: 'string', nullable: true, example: 'Latitude 5540' },
          purchase_date: { type: 'string', format: 'date', nullable: true, example: '2024-03-12' },
          purchase_price: { type: 'string', nullable: true, example: '4899.00' },
          location_id: { type: 'integer', nullable: true, example: 1 },
          status_id: { type: 'integer', example: 1 },
          assigned_to: { type: 'integer', nullable: true, example: 2 },
        },
      },
      ItemInput: {
        type: 'object',
        required: ['inventory_number'],
        properties: {
          inventory_number: { type: 'string', example: 'INV-2024-100' },
          manufacturer: { type: 'string', nullable: true, example: 'Dell' },
          model: { type: 'string', nullable: true, example: 'Latitude 5540' },
          purchase_date: { type: 'string', format: 'date', nullable: true, example: '2024-03-12' },
          purchase_price: { type: 'number', nullable: true, minimum: 0, example: 4899 },
          location_id: { type: 'integer', nullable: true, example: 1 },
          status_id: { type: 'integer', example: 1 },
          assigned_to: { type: 'integer', nullable: true, example: null },
        },
      },
      ItemPatch: {
        type: 'object',
        properties: {
          inventory_number: { type: 'string', example: 'INV-2024-100' },
          manufacturer: { type: 'string', nullable: true, example: 'Dell' },
          model: { type: 'string', nullable: true, example: 'Latitude 5540' },
          purchase_date: { type: 'string', format: 'date', nullable: true, example: '2024-03-12' },
          purchase_price: { type: 'number', nullable: true, minimum: 0, example: 4899 },
          location_id: { type: 'integer', nullable: true, example: 1 },
          status_id: { type: 'integer', example: 1 },
          assigned_to: { type: 'integer', nullable: true, example: null },
        },
      },
      ItemDetails: {
        allOf: [
          schema('Item'),
          {
            type: 'object',
            properties: {
              status: schema('Status'),
              location: { allOf: [schema('Location')], nullable: true },
              assignedUser: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'integer' },
                  email: { type: 'string' },
                  role_id: { type: 'integer' },
                  UserRole: { type: 'object', properties: { role: { type: 'string' } } },
                },
              },
            },
          },
        ],
      },
      Status: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          name: { type: 'string', example: 'active' },
        },
      },
      Location: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          building: { type: 'string', example: 'Budynek A' },
          room: { type: 'string', example: '101' },
        },
      },
      Role: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 2 },
          role: { type: 'string', example: 'manager' },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 2 },
          email: { type: 'string', example: 'manager@example.com' },
          roleId: { type: 'integer', example: 2 },
          role: { type: 'string', nullable: true, example: 'manager' },
        },
      },
      LogEntry: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          item_id: { type: 'integer', nullable: true, example: 1 },
          user_id: { type: 'integer', example: 1 },
          action_id: { type: 'integer', example: 1 },
          details: { type: 'string', example: 'Dodano INV-2024-001' },
          created_at: { type: 'string', format: 'date-time', example: '2026-11-29T18:14:19.000Z' },
          user: { type: 'object', properties: { email: { type: 'string', example: 'admin@example.com' } } },
          action: { type: 'object', properties: { name: { type: 'string', example: 'create' } } },
          item: {
            type: 'object',
            nullable: true,
            properties: { inventory_number: { type: 'string', example: 'INV-2024-001' } },
          },
        },
      },
    },
    responses: {
      BadRequest: error('Nieprawidłowe dane', 'Nieprawidłowe dane sprzętu.'),
      Unauthorized: error('Brak zalogowania', 'Wymagane logowanie.'),
      Forbidden: error('Brak uprawnień', 'Brak uprawnień.'),
      NotFound: error('Nie znaleziono', 'Przedmiot nie znaleziony.'),
      Conflict: error('Konflikt z istniejącymi danymi', 'Numer przedmiotu już istnieje.'),
      TooManyRequests: error('Za dużo prób', 'Zbyt wiele prób logowania. Spróbuj ponownie później.'),
      ServerError: error('Błąd serwera', 'Błąd serwera.'),
    },
  },
}

export async function setupApi(app) {
  const api = await initialize({
    app,
    apiDoc,
    paths: [
      ...statusRoutes,
      ...authRoutes,
      ...usersRoutes,
      ...itemsRoutes,
      ...locationsRoutes,
      ...logsRoutes,
      ...statusesRoutes,
    ],
    docsPath: '/openapi.json',
  })

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(api.apiDoc))
  return api
}
