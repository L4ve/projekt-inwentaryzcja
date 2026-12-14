import assert from 'node:assert/strict'
import test from 'node:test'
import express from 'express'
import { setupApi } from './openapi.js'

test('dokumentacja API opisuje wszystkie trasy', async () => {
  const api = await setupApi(express())

  const routes = []
  for (const [path, pathDoc] of Object.entries(api.apiDoc.paths)) {
    for (const method of ['get', 'post', 'patch', 'delete']) {
      if (pathDoc[method]) {
        routes.push(`${method.toUpperCase()} ${path}`)
      }
    }
  }

  assert.deepEqual(routes.sort(), [
    'DELETE /admin/users/{id}',
    'DELETE /items/{id}',
    'GET /admin/roles',
    'GET /admin/users',
    'GET /auth/me',
    'GET /items',
    'GET /items/details',
    'GET /items/{id}',
    'GET /locations',
    'GET /logs',
    'GET /status',
    'GET /statuses',
    'PATCH /admin/password',
    'PATCH /admin/users/{id}',
    'PATCH /admin/users/{id}/password',
    'PATCH /items/{id}',
    'PATCH /items/{id}/location',
    'POST /admin/users',
    'POST /auth/login',
    'POST /auth/logout',
    'POST /items',
    'POST /items/import',
  ])
})

test('każda trasa ma opis, dostęp i odpowiedzi', async () => {
  const api = await setupApi(express())

  for (const [path, pathDoc] of Object.entries(api.apiDoc.paths)) {
    for (const method of ['get', 'post', 'patch', 'delete']) {
      const doc = pathDoc[method]
      if (!doc) continue

      assert.ok(doc.summary, `${method} ${path}: brak summary`)
      assert.match(doc.description, /Dostęp:/, `${method} ${path}: brak informacji o dostępie`)
      assert.ok(Object.keys(doc.responses).length > 0, `${method} ${path}: brak odpowiedzi`)
    }
  }
})

test('dokumentacja PATCH przedmiotu opisuje częściową aktualizację', async () => {
  const api = await setupApi(express())
  const patch = api.apiDoc.paths['/items/{id}'].patch

  assert.match(patch.description, /pominięte pola pozostają bez zmian/)
  assert.match(patch.description, /null lub pusty ciąg czyści opcjonalne pola/)
  assert.deepEqual(patch.requestBody.content['application/json'].schema, {
    $ref: '#/components/schemas/ItemPatch',
  })
  assert.equal(api.apiDoc.components.schemas.ItemPatch.required, undefined)
})
