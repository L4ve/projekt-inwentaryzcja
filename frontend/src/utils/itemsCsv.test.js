import assert from 'node:assert/strict'
import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { createItemsCsv, itemFromCsvRow, parseItemsCsv } from './itemsCsv.js'

test('CSV export round-trips quoted values and item fields', () => {
  const item = {
    inventory_number: 'INV-1',
    manufacturer: 'Acme; "Lab"',
    model: 'Desk, 2',
    purchase_date: '2024-02-29',
    purchase_price: '12.50',
    location_id: 3,
    status_id: 2,
    assigned_to: 7,
  }

  const [record] = parseItemsCsv(createItemsCsv([item]))

  assert.equal(record.values.manufacturer, item.manufacturer)
  assert.equal(record.values.model, item.model)
  assert.deepEqual(itemFromCsvRow(record.values, {
    locationIds: new Set([3]),
    userIds: new Set([7]),
  }), {
    inventory_number: 'INV-1',
    manufacturer: 'Acme; "Lab"',
    model: 'Desk, 2',
    purchase_date: '2024-02-29',
    purchase_price: 12.5,
    location_id: 3,
    status_id: 2,
    assigned_to: 7,
  })
})

test('CSV import accepts Polish semicolon files and decimal commas', () => {
  const [record] = parseItemsCsv('inventory_number;purchase_price\r\nINV-2;12,50\r\n')

  assert.equal(record.values.purchase_price, '12,50')
  assert.equal(itemFromCsvRow(record.values, {
    locationIds: new Set(),
    userIds: new Set(),
  }).purchase_price, 12.5)
})

test('CSV import preserves existing item values when fields are blank or absent', () => {
  const [record] = parseItemsCsv('inventory_number;manufacturer;purchase_price\r\nINV-5;New manufacturer;\r\n')
  const existingItem = {
    inventory_number: 'INV-5',
    manufacturer: 'Old manufacturer',
    model: 'Existing model',
    purchase_date: '2024-01-15',
    purchase_price: 42.5,
    location_id: 3,
    status_id: 2,
    assigned_to: 7,
  }

  assert.deepEqual(itemFromCsvRow(record.values, {
    locationIds: new Set([3]),
    userIds: new Set([7]),
  }, existingItem), {
    ...existingItem,
    manufacturer: 'New manufacturer',
  })
})

test('CSV export neutralizes formula values and round-trips the original text', () => {
  const formulaValues = ['=1+1', '+1', '-1', '@SUM(A1:A2)']
  const items = formulaValues.map((manufacturer, index) => ({
    inventory_number: `INV-${index + 6}`,
    manufacturer,
    model: "'=literal",
  }))

  const csv = createItemsCsv(items)
  const records = parseItemsCsv(csv)

  formulaValues.forEach((value, index) => {
    assert.ok(csv.includes(`;'${value};`))
    assert.equal(records[index].values.manufacturer, value)
    assert.equal(records[index].values.model, items[index].model)
  })
  assert.ok(csv.includes(";''=literal;"))
})

test('CSV import rejects missing headers, empty data, invalid dates and missing references', () => {
  assert.throws(() => parseItemsCsv('manufacturer,model\na,b'), /inventory_number/)
  assert.throws(() => parseItemsCsv('inventory_number\r\n'), /nie zawiera żadnych pozycji/)
  assert.throws(() => itemFromCsvRow({
    inventory_number: 'INV-3',
    purchase_date: '2024-02-31',
  }, { locationIds: new Set(), userIds: new Set() }), /Data zakupu/)
  assert.throws(() => itemFromCsvRow({
    inventory_number: 'INV-4',
    location_id: '99',
  }, { locationIds: new Set(), userIds: new Set() }), /Lokalizacja/)
})

test('reads a generated CSV file and converts its rows for import', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'inventory-csv-'))
  const filePath = join(directory, 'random-items.csv')
  const suffix = randomUUID().slice(0, 8).toUpperCase()
  const csv = createItemsCsv([
    { inventory_number: `TEST-${suffix}-1`, manufacturer: 'Example; "One"', status_id: 1 },
    { inventory_number: `TEST-${suffix}-2`, model: 'Example Two', purchase_price: '25.50', status_id: 2 },
  ])

  try {
    await writeFile(filePath, csv, 'utf8')
    const file = new File([await readFile(filePath)], 'random-items.csv', { type: 'text/csv' })
    const records = parseItemsCsv(await file.text())

    assert.equal(records.length, 2)
    assert.equal(records[0].values.inventory_number, `TEST-${suffix}-1`)
    assert.equal(records[0].values.manufacturer, 'Example; "One"')
    assert.deepEqual(itemFromCsvRow(records[1].values, {
      locationIds: new Set(),
      userIds: new Set(),
    }), {
      inventory_number: `TEST-${suffix}-2`,
      manufacturer: null,
      model: 'Example Two',
      purchase_date: null,
      purchase_price: 25.5,
      location_id: null,
      status_id: 2,
      assigned_to: null,
    })
  } finally {
    await unlink(filePath)
    await rmdir(directory)
  }
})
