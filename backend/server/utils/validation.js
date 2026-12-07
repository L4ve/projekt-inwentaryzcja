const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

export function isValidEmail(email) {
  return email.length <= 254 && emailPattern.test(email)
}

export function parsePositiveInteger(value) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : null
}

export function validateItem(data) {
  if (typeof data.inventory_number !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(data.inventory_number.trim()))
    return 'Numer inwentarzowy ma nieprawidłowy format'

  if (data.manufacturer !== null && data.manufacturer !== undefined && typeof data.manufacturer !== 'string')
    return 'Producent musi być tekstem.'
  if (typeof data.manufacturer === 'string' && data.manufacturer.length > 100)
    return 'Producent nie może mieć więcej niż 100 znaków.'
  if (data.model !== null && data.model !== undefined && typeof data.model !== 'string')
    return 'Model musi być tekstem.'
  if (typeof data.model === 'string' && data.model.length > 100)
    return 'Model nie może mieć więcej niż 100 znaków.'

  const purchaseDate = data.purchase_date
  if (purchaseDate !== null && purchaseDate !== undefined && purchaseDate !== '') {
    if (typeof purchaseDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
      return 'Data zakupu musi być prawidłową datą w formacie RRRR-MM-DD.'
    }

    const parsedDate = new Date(`${purchaseDate}T00:00:00.000Z`)
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== purchaseDate)
      return 'Data zakupu musi być prawidłową datą w formacie RRRR-MM-DD.'
  }

  const price = data.purchase_price
  if (price !== null && price !== undefined && !(typeof price === 'string' && price.trim() === '')) {
    if (typeof price !== 'number' && typeof price !== 'string')
      return 'Cena zakupu musi być liczbą.'

    const purchasePrice = Number(price)
    if (!Number.isFinite(purchasePrice))
      return 'Cena zakupu musi być liczbą.'
    if (purchasePrice < 0)
      return 'Cena zakupu nie może być ujemna.'
    if (purchasePrice > 99999999.99)
      return 'Cena zakupu nie może przekraczać 99 999 999,99.'
  }

  return null
}
