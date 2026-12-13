// Pomocnicze funkcje, żeby opisy tras (apiDoc) w plikach routes były krótkie

export function schema(name) {
  return { $ref: `#/components/schemas/${name}` }
}

export function json(description, bodySchema, example) {
  return {
    description,
    content: { 'application/json': { schema: bodySchema, example } },
  }
}

export function body(bodySchema, example) {
  return {
    required: true,
    content: { 'application/json': { schema: bodySchema, example } },
  }
}

const errorNames = {
  400: 'BadRequest',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'NotFound',
  409: 'Conflict',
  429: 'TooManyRequests',
  500: 'ServerError',
}

export function errors(...codes) {
  const result = {}
  for (const code of codes) {
    result[code] = { $ref: `#/components/responses/${errorNames[code]}` }
  }
  return result
}

export const loggedIn = [{ cookieAuth: [] }]

export const idParameter = {
  in: 'path',
  name: 'id',
  required: true,
  schema: { type: 'integer', minimum: 1 },
}
