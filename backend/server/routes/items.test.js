import assert from 'node:assert/strict'
import test from 'node:test'
import { AuditLog, Item, ItemStatus, Location, User } from '../models/index.js'
import { sequelize } from '../db.js'
import routes from './items.js'

const updateItem = routes.find(({ path }) => path === '/items/{id}').module.patch.at(-1)

async function patchItem(t, item, body) {
  t.mock.method(Item, 'findByPk', async () => item)
  t.mock.method(ItemStatus, 'findByPk', async (id) => ({ id, name: 'active' }))
  t.mock.method(Location, 'findByPk', async (id) => ({ id }))
  t.mock.method(User, 'findByPk', async (id) => ({ id }))
  t.mock.method(AuditLog, 'create', async () => {})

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

const importItems = routes.find(({ path }) => path === '/items/import').module.post.at(-1)

// import z podmienioną bazą: zapisuje, ile razy wywołano zapisy
async function runImport(t, rows, existingItems = []) {
  const calls = { itemBulk: 0, logBulk: 0, savedItems: [], logs: [] }
  t.mock.method(ItemStatus, 'findAll', async () => [1, 2, 3, 4, 5].map((id) => ({ id })))
  t.mock.method(Location, 'findAll', async () => [{ id: 1 }, { id: 2 }])
  t.mock.method(User, 'findAll', async () => [{ id: 1 }])
  t.mock.method(Item, 'findAll', async ({ where }) => {
    // przed zapisem import pyta o sprzęt, który już jest w bazie,
    // a po zapisie o id zapisanych przedmiotów (do logów)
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
