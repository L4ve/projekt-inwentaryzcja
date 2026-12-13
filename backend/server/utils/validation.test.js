import assert from 'node:assert/strict'
import test from 'node:test'
import { validateItem } from './validation.js'

test('validateItem akceptuje prawidłowy numer inwentarzowy i nieujemną cenę', () => {
  assert.equal(validateItem({ inventory_number: 'INV-001', purchase_price: 0 }), null)
  assert.equal(validateItem({ inventory_number: ' INV-001 ', purchase_price: '12.50' }), null)
})

test('validateItem odrzuca nieprawidłowe numery inwentarzowe', () => {
  for (const inventory_number of ['', '   ', '-INV-001', 'INV/001', 'x'.repeat(101), 123]) {
    assert.equal(
      validateItem({ inventory_number, purchase_price: null }),
      'Numer inwentarzowy ma nieprawidłowy format',
    )
  }
})

test('validateItem akceptuje brakującą lub pustą cenę zakupu', () => {
  assert.equal(validateItem({ inventory_number: 'INV-001', purchase_price: null }), null)
  assert.equal(validateItem({ inventory_number: 'INV-001' }), null)
  assert.equal(validateItem({ inventory_number: 'INV-001', purchase_price: '' }), null)
})

test('validateItem zwraca różne błędy dla nieprawidłowej i ujemnej ceny zakupu', () => {
  for (const purchase_price of ['not-a-price', Infinity, NaN]) {
    assert.equal(validateItem({ inventory_number: 'INV-001', purchase_price }), 'Cena zakupu musi być liczbą.')
  }

  for (const purchase_price of [-0.01, '-1']) {
    assert.equal(validateItem({ inventory_number: 'INV-001', purchase_price }), 'Cena zakupu nie może być ujemna.')
  }
})

test('validateItem odrzuca wartości przekraczające limity bazy danych', () => {
  assert.equal(
    validateItem({ inventory_number: 'INV-001', manufacturer: 'x'.repeat(101) }),
    'Producent nie może mieć więcej niż 100 znaków.',
  )
  assert.equal(
    validateItem({ inventory_number: 'INV-001', model: 'x'.repeat(101) }),
    'Model nie może mieć więcej niż 100 znaków.',
  )
  assert.equal(
    validateItem({ inventory_number: 'INV-001', purchase_date: '2024-13-45' }),
    'Data zakupu musi być prawidłową datą w formacie RRRR-MM-DD.',
  )
  assert.equal(
    validateItem({ inventory_number: 'INV-001', purchase_date: 'abc' }),
    'Data zakupu musi być prawidłową datą w formacie RRRR-MM-DD.',
  )
  assert.equal(
    validateItem({ inventory_number: 'INV-001', purchase_price: 99999999.991 }),
    'Cena zakupu nie może przekraczać 99 999 999,99.',
  )
  assert.equal(
    validateItem({ inventory_number: 'INV-001', purchase_price: 100000000 }),
    'Cena zakupu nie może przekraczać 99 999 999,99.',
  )
})

test('validateItem akceptuje graniczną cenę zakupu', () => {
  assert.equal(validateItem({ inventory_number: 'INV-001', purchase_price: 99999999.99 }), null)
})
