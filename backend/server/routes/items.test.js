import assert from 'node:assert/strict'
import test from 'node:test'
import { AuditLog, Item, ItemStatus, Location, Session, User } from '../models/index.js'
import { sequelize } from '../db.js'
import routes from './items.js'
import { actions } from '../utils/auditLog.js'

const updateItem = routes.find(({ path }) => path === '/items/{id}').module.patch.at(-1)
const createItem = routes.find(({ path }) => path === '/items').module.post.at(-1)
const moveItem = routes.find(({ path }) => path === '/items/{id}/location').module.patch.at(-1)
const getItemsWithDetails = routes.find(({ path }) => path === '/items/details').module.get

async function patchItem(t, item, body) {
  const logs = []
  t.mock.method(Item, 'findByPk', async () => item)
  t.mock.method(ItemStatus, 'findByPk', async (id) => ({ id, name: id === 2 ? 'in_repair' : 'active' }))
  t.mock.method(Location, 'findByPk', async (id) => ({ id }))
  t.mock.method(User, 'findByPk', async (id) => ({ id }))
  t.mock.method(AuditLog, 'create', async (log) => logs.push(log))

  let statusCode
  let responseBody
  const response = {
    status(code) {
      statusCode = code
      return this
    },
    json(body) {
      responseBody = body
      return this
    },
  }

  await updateItem({ params: { id: '1' }, body, user: { id: 1 } }, response)
  return { statusCode, responseBody, logs }
}

async function runHandler(handler, req) {
  let statusCode
  let responseBody
  const response = {
    status(code) {
      statusCode = code
      return this
    },
    json(body) {
      responseBody = body
      return this
    },
  }
  await handler(req, response)
  return { statusCode, responseBody }
}

function createItemStub(overrides = {}) {
  const item = {
    id: 1,
    inventory_number: 'INV-001',
    manufacturer: 'Dell',
    model: 'Latitude',
    purchase_date: '2024-01-15',
    purchase_price: '100.00',
    location_id: 2,
    status_id: 1,
    assigned_to: 3,
    updateCount: 0,
    async update(values) {
      Object.assign(this, values)
      this.updateCount += 1
      return this
    },
    ...overrides,
  }
  return item
}

test('PATCH without optional fields preserves existing values', async (t) => {
  const item = createItemStub()
  const result = await patchItem(t, item, { inventory_number: 'INV-001', status_id: 1 })

  assert.equal(result.statusCode, 200)
  assert.equal(item.updateCount, 0)
  assert.equal(item.manufacturer, 'Dell')
  assert.equal(item.model, 'Latitude')
  assert.equal(item.purchase_date, '2024-01-15')
  assert.equal(item.purchase_price, '100.00')
  assert.equal(item.location_id, 2)
  assert.equal(item.assigned_to, 3)
})

test('PATCH null and empty optional values clear existing values', async (t) => {
  const item = createItemStub()
  const result = await patchItem(t, item, {
    manufacturer: null,
    model: '',
    purchase_date: '',
    purchase_price: '',
    location_id: '',
    assigned_to: '',
  })

  assert.equal(result.statusCode, 200)
  assert.equal(item.updateCount, 1)
  assert.equal(item.manufacturer, null)
  assert.equal(item.model, null)
  assert.equal(item.purchase_date, null)
  assert.equal(item.purchase_price, null)
  assert.equal(item.location_id, null)
  assert.equal(item.assigned_to, null)
  assert.equal(item.inventory_number, 'INV-001')
  assert.equal(item.status_id, 1)
})

test('PATCH logs status and other field changes, including the old inventory number', async (t) => {
  const item = createItemStub()
  const { logs } = await patchItem(t, item, {
    inventory_number: 'INV-002',
    location_id: 4,
    status_id: 2,
  })

  assert.deepEqual(logs.map(({ action_id }) => action_id), [actions.statusChange, actions.update])
  assert.match(logs[0].details, /INV-001/)
  assert.match(logs[1].details, /numer inwentarzowy INV-001 -> INV-002/)
  assert.match(logs[1].details, /lokalizacja ID 2 -> 4/)
})

test('POST normalizes blank manufacturer and model to null', async (t) => {
  let savedItem
  t.mock.method(ItemStatus, 'findByPk', async (id) => ({ id }))
  t.mock.method(Location, 'findByPk', async (id) => ({ id }))
  t.mock.method(User, 'findByPk', async (id) => ({ id }))
  t.mock.method(Item, 'create', async (values) => {
    savedItem = { id: 12, ...values }
    return savedItem
  })
  t.mock.method(AuditLog, 'create', async () => {})

  const result = await runHandler(createItem, {
    body: { inventory_number: 'INV-NEW', manufacturer: '', model: '   ' },
    user: { id: 1 },
  })

  assert.equal(result.statusCode, 201)
  assert.equal(savedItem.manufacturer, null)
  assert.equal(savedItem.model, null)
})

test('move skips updates and audit entries when location is unchanged', async (t) => {
  const item = createItemStub({ location_id: 2 })
  let updateCount = 0
  item.update = async () => { updateCount += 1 }
  let logCount = 0
  t.mock.method(Item, 'findByPk', async () => item)
  t.mock.method(Location, 'findByPk', async (id) => ({ id, building: 'Budynek A', room: '203' }))
  t.mock.method(AuditLog, 'create', async () => { logCount += 1 })

  await runHandler(moveItem, { params: { id: '1' }, body: { location_id: 2 }, user: { id: 1 } })

  assert.equal(updateCount, 0)
  assert.equal(logCount, 0)
})

test('move writes the dedicated move action', async (t) => {
  const item = createItemStub({ location_id: 2 })
  const logs = []
  item.update = async (values) => Object.assign(item, values)
  t.mock.method(Item, 'findByPk', async () => item)
  t.mock.method(Location, 'findByPk', async (id) => ({ id, building: 'Budynek B', room: '101' }))
  t.mock.method(AuditLog, 'create', async (log) => logs.push(log))

  const result = await runHandler(moveItem, { params: { id: '1' }, body: { location_id: 3 }, user: { id: 1 } })

  assert.equal(result.responseBody.message, 'Przedmiot przeniesiony.')
  assert.equal(logs.length, 1)
  assert.equal(logs[0].action_id, actions.move)
})

test('public item details only request the assigned user id', async (t) => {
  let query
  t.mock.method(Item, 'findAll', async (options) => {
    query = options
    return []
  })

  const result = await runHandler(getItemsWithDetails, { headers: {} })
  const assignedUser = query.include.find(({ as }) => as === 'assignedUser')

  assert.equal(result.statusCode, 200)
  assert.deepEqual(assignedUser.attributes, ['id'])
  assert.equal(assignedUser.include, undefined)
})

test('authenticated item details include assigned user email and role', async (t) => {
  let query
  t.mock.method(Session, 'findOne', async () => ({ user_id: 1, expires_at: new Date(Date.now() + 60_000) }))
  t.mock.method(User, 'findByPk', async () => ({ UserRole: { role: 'manager' } }))
  t.mock.method(Item, 'findAll', async (options) => {
    query = options
    return []
  })

  const result = await runHandler(getItemsWithDetails, {
    headers: { cookie: 'inventory_session=valid-token' },
  })
  const assignedUser = query.include.find(({ as }) => as === 'assignedUser')

  assert.equal(result.statusCode, 200)
  assert.deepEqual(assignedUser.attributes, ['id', 'email', 'role_id'])
  assert.equal(assignedUser.include.as, 'UserRole')
})

const importItems = routes.find(({ path }) => path === '/items/import').module.post.at(-1)

async function runImport(t, rows, existingItems = []) {
  const calls = { itemBulk: 0, logBulk: 0, savedItems: [], logs: [] }
  t.mock.method(ItemStatus, 'findAll', async () => [1, 2, 3, 4, 5].map((id) => ({ id })))
  t.mock.method(Location, 'findAll', async () => [{ id: 1 }, { id: 2 }])
  t.mock.method(User, 'findAll', async () => [{ id: 1 }])
  t.mock.method(Item, 'findAll', async ({ where }) => {
    // pierwsze wywołanie: istniejący sprzęt, drugie (po zapisie): id do logów
    if (calls.itemBulk === 0) return existingItems
    return where.inventory_number.map((number, index) => ({ id: 100 + index, inventory_number: number }))
  })
  t.mock.method(Item, 'bulkCreate', async (items) => {
    calls.itemBulk += 1
    calls.savedItems = items
  })
  t.mock.method(AuditLog, 'bulkCreate', async (logs) => {
    calls.logBulk += 1
    calls.logs = logs
  })
  t.mock.method(sequelize, 'transaction', async (callback) => callback({}))

  let statusCode
  let responseBody
  const response = {
    status(code) {
      statusCode = code
      return this
    },
    json(body) {
      responseBody = body
      return this
    },
  }
  await importItems({ body: { items: rows }, user: { id: 1 } }, response)
  return { statusCode, responseBody, calls }
}

test('import zapisuje wszystkie wiersze jednym bulkCreate i jednym zapisem logów', async (t) => {
  const existing = [{ id: 5, inventory_number: 'INV-001', manufacturer: 'Dell', model: null, purchase_date: null, purchase_price: null, location_id: null, status_id: 1, assigned_to: null }]
  const rows = [
    { inventory_number: 'INV-001', manufacturer: 'HP', status_id: 1 },
    { inventory_number: 'INV-002', model: 'X1', location_id: 2 },
    { inventory_number: 'INV-003', purchase_price: '12.50' },
  ]
  const { statusCode, responseBody, calls } = await runImport(t, rows, existing)

  assert.equal(statusCode, 200)
  assert.deepEqual(responseBody, { added: 2, updated: 1, unchanged: 0, errors: [] })
  assert.equal(calls.itemBulk, 1)
  assert.equal(calls.logBulk, 1)
  assert.equal(calls.savedItems.length, 3)
  assert.equal(calls.logs.length, 3)
  assert.equal(calls.logs[0].details, 'Import CSV: zaktualizowano INV-001')
  assert.equal(calls.logs[1].details, 'Import CSV: dodano INV-002')
})

test('import pomija wiersze bez zmian i zwraca błędy z numerem pozycji', async (t) => {
  const existing = [{ id: 5, inventory_number: 'INV-001', manufacturer: 'Dell', model: null, purchase_date: null, purchase_price: '10.00', location_id: null, status_id: 1, assigned_to: null }]
  const rows = [
    { inventory_number: 'INV-001', manufacturer: 'Dell', purchase_price: '10.00', status_id: 1 },
    { inventory_number: 'INV-002', purchase_price: -5 },
    { inventory_number: 'INV-003', location_id: 9 },
    { inventory_number: 'inv-001', manufacturer: 'HP' },
  ]
  const { responseBody, calls } = await runImport(t, rows, existing)

  assert.deepEqual(responseBody, {
    added: 0,
    updated: 0,
    unchanged: 1,
    errors: [
      { index: 1, error: 'Cena zakupu nie może być ujemna.' },
      { index: 2, error: 'Lokalizacja o ID 9 nie istnieje.' },
      { index: 3, error: 'Numer inv-001 powtarza się w pliku.' },
    ],
  })
  assert.equal(calls.itemBulk, 0)
  assert.equal(calls.logBulk, 0)
})

test('import odrzuca pustą i za długą listę', async (t) => {
  assert.equal((await runImport(t, [])).statusCode, 400)
  assert.equal((await runImport(t, new Array(1001).fill({ inventory_number: 'INV-1' }))).statusCode, 400)
})
