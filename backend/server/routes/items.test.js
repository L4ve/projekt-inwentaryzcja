import assert from 'node:assert/strict'
import test from 'node:test'
import { AuditLog, Item, ItemStatus, Location, User } from '../models/index.js'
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
