export const itemCsvColumns = [
  'inventory_number',
  'manufacturer',
  'model',
  'purchase_date',
  'purchase_price',
  'location_id',
  'status_id',
  'assigned_to',
]

function detectDelimiter(text) {
  let commas = 0
  let semicolons = 0
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]

    if (character === '"') {
      if (inQuotes && text[index + 1] === '"') {
        index += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (!inQuotes && (character === '\n' || character === '\r')) {
      break
    } else if (!inQuotes && character === ',') {
      commas += 1
    } else if (!inQuotes && character === ';') {
      semicolons += 1
    }
  }

  return semicolons > commas ? ';' : ','
}

function parseRecords(text, delimiter) {
  const records = []
  let record = []
  let field = ''
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]

    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        inQuotes = false
      } else {
        field += character
      }
    } else if (character === '"' && field === '') {
      inQuotes = true
    } else if (character === delimiter) {
      record.push(field)
      field = ''
    } else if (character === '\n' || character === '\r') {
      record.push(field)
      records.push(record)
      record = []
      field = ''
      if (character === '\r' && text[index + 1] === '\n') {
        index += 1
      }
    } else {
      field += character
    }
  }

  if (inQuotes) {
    throw new Error('Plik CSV zawiera niedomknięty cudzysłów.')
  }

  if (field !== '' || record.length > 0) {
    record.push(field)
    records.push(record)
  }

  return records
}

function unescapeSpreadsheetValue(value) {
  if (value.startsWith("''")) {
    return value.slice(1)
  }
  if (/^'[=+\-@]/.test(value)) {
    return value.slice(1)
  }
  return value
}

export function parseItemsCsv(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('Plik CSV jest pusty.')
  }

  const csv = text.replace(/^\uFEFF/, '')
  const rows = parseRecords(csv, detectDelimiter(csv))
  const headers = rows[0].map((header) => header.trim())

  if (!headers.includes('inventory_number')) {
    throw new Error('Brakuje wymaganej kolumny inventory_number.')
  }
  if (new Set(headers).size !== headers.length) {
    throw new Error('Plik CSV zawiera powtórzone nazwy kolumn.')
  }

  const records = rows.slice(1).flatMap((cells, index) => {
    if (cells.every((cell) => cell.trim() === '')) {
      return []
    }
    if (cells.length > headers.length && cells.slice(headers.length).some((cell) => cell.trim() !== '')) {
      throw new Error(`Wiersz ${index + 2} zawiera więcej pól niż nagłówek.`)
    }

    const values = Object.fromEntries(headers.map((header, column) => [
      header,
      unescapeSpreadsheetValue((cells[column] ?? '').trim()),
    ]))
    return [{ line: index + 2, values }]
  })

  if (records.length === 0) {
    throw new Error('Plik CSV nie zawiera żadnych pozycji do importu.')
  }

  return records
}

function optionalId(value, column) {
  if (!value) {
    return null
  }
  if (!/^[1-9]\d*$/.test(value)) {
    throw new Error(`Kolumna ${column} musi zawierać dodatnie ID albo być pusta.`)
  }
  return Number(value)
}

export function itemFromCsvRow(values, { locationIds, userIds }, existingItem = null) {
  const preserveExisting = existingItem !== null
  const inventoryNumber = values.inventory_number?.trim() ?? ''
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(inventoryNumber)) {
    throw new Error('Numer inwentarzowy jest wymagany i musi mieć prawidłowy format.')
  }

  let purchasePrice = existingItem?.purchase_price ?? null
  if (values.purchase_price) {
    purchasePrice = Number(values.purchase_price.replace(',', '.'))
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
      throw new Error('Cena musi być nieujemną liczbą.')
    }
  } else if (!preserveExisting) {
    purchasePrice = null
  }

  const purchaseDate = values.purchase_date || (preserveExisting ? existingItem.purchase_date ?? null : null)
  if (purchaseDate) {
    const parsedDate = new Date(`${purchaseDate}T00:00:00.000Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)
      || Number.isNaN(parsedDate.getTime())
      || parsedDate.toISOString().slice(0, 10) !== purchaseDate) {
      throw new Error('Data zakupu musi mieć prawidłowy format RRRR-MM-DD.')
    }
  }

  const existingLocationId = existingItem?.location_id ?? existingItem?.location?.id
  const locationIdValue = values.location_id || (preserveExisting && existingLocationId != null ? String(existingLocationId) : '')
  const locationId = optionalId(locationIdValue, 'location_id')
  if (locationId !== null && !locationIds.has(locationId)) {
    throw new Error(`Lokalizacja o ID ${locationId} nie istnieje.`)
  }

  const existingAssignedTo = existingItem?.assigned_to ?? existingItem?.assignedUser?.id
  const assignedToValue = values.assigned_to || (preserveExisting && existingAssignedTo != null ? String(existingAssignedTo) : '')
  const assignedTo = optionalId(assignedToValue, 'assigned_to')
  if (assignedTo !== null && !userIds.has(assignedTo)) {
    throw new Error(`Użytkownik o ID ${assignedTo} nie istnieje.`)
  }

  const existingStatusId = existingItem?.status_id ?? existingItem?.status?.id
  const statusIdValue = values.status_id || (preserveExisting && existingStatusId != null ? String(existingStatusId) : '1')
  const statusId = optionalId(statusIdValue, 'status_id')
  if (![1, 2, 3, 4, 5].includes(statusId)) {
    throw new Error(`Status o ID ${statusId} jest nieprawidłowy.`)
  }

  return {
    inventory_number: inventoryNumber,
    manufacturer: values.manufacturer || (preserveExisting ? existingItem.manufacturer ?? null : null),
    model: values.model || (preserveExisting ? existingItem.model ?? null : null),
    purchase_date: purchaseDate,
    purchase_price: purchasePrice,
    location_id: locationId,
    status_id: statusId,
    assigned_to: assignedTo,
  }
}

function escapeCsvValue(value) {
  let text = value === null || value === undefined ? '' : String(value)
  if (text.startsWith("'")) {
    text = `'${text}`
  } else if (/^[=+\-@]/.test(text)) {
    text = `'${text}`
  }
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function createItemsCsv(items) {
  const rows = [
    itemCsvColumns,
    ...items.map((item) => itemCsvColumns.map((column) => item[column] ?? '')),
  ]

  return `\uFEFF${rows.map((row) => row.map(escapeCsvValue).join(';')).join('\r\n')}\r\n`
}
