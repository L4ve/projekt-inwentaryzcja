import assert from 'node:assert/strict'
import test from 'node:test'
import { Op } from 'sequelize'
import { Session } from '../models/index.js'
import { createSession } from './session.js'

test('createSession usuwa wygasłe sesje przed utworzeniem nowej', async (context) => {
  let destroyedWhere = null
  context.mock.method(Session, 'destroy', async (options) => {
    destroyedWhere = options.where
  })
  context.mock.method(Session, 'create', async () => ({}))

  const res = { setHeader() {} }
  await createSession(res, 7)

  assert.ok(destroyedWhere?.expires_at?.[Op.lt] instanceof Date)
})
