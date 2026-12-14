import { sequelize } from '../db.js'
import { authCookieName } from '../config.js'
import { AuditLog, Item, ItemStatus, Location, Session, User, UserRole } from '../models/index.js'
import { adminOrManager, onlyAdmin, requireAuth } from '../middleware/auth.js'
import { parsePositiveInteger, validateItem } from '../utils/validation.js'
import { actions, saveLog } from '../utils/auditLog.js'
import { body, errors, idParameter, json, loggedIn, schema } from '../utils/docs.js'
import { getCookie, hashToken } from '../utils/session.js'

const statusLabels = {
  active: 'Aktywny',
  in_repair: 'W naprawie',
  in_storage: 'W magazynie',
  retired: 'Wycofany',
  lost: 'Zaginiony',
}

function checkItemId(req, res, next) {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(404).json({ error: 'Przedmiot nie znaleziony.' })
  }
  next()
}

async function exists(Model, id) {
  const validId = parsePositiveInteger(id)
  return validId !== null && Boolean(await Model.findByPk(validId))
}

async function hasAuthenticatedUser(req) {
  const sessionToken = getCookie(req, authCookieName)
  if (!sessionToken) return false

  const session = await Session.findOne({ where: { token_hash: hashToken(sessionToken) } })
  if (!session || session.expires_at <= new Date()) return false

  const user = await User.findByPk(session.user_id, {
    include: { model: UserRole, as: 'UserRole' },
  })
  return user?.UserRole?.role === 'admin' || user?.UserRole?.role === 'manager'
}

async function getItemsWithDetails(req, res) {
  try {
    const showAssignedUserDetails = await hasAuthenticatedUser(req)
    const items = await Item.findAll({
      include: [
        { model: ItemStatus, as: 'status', attributes: ['id', 'name'] },
        { model: Location, as: 'location', attributes: ['id', 'building', 'room'] },
        {
          model: User,
          as: 'assignedUser',
          attributes: showAssignedUserDetails ? ['id', 'email', 'role_id'] : ['id'],
          ...(showAssignedUserDetails && {
            include: { model: UserRole, as: 'UserRole', attributes: ['role'] },
          }),
        },
      ],
    })

    res.status(200).json(items)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

async function getItem(req, res) {
  try {
    const item = await Item.findByPk(req.params.id)
    if (!item) {
      return res.status(404).json({ error: 'Przedmiot nie znaleziony.' })
    }

    res.status(200).json(item)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

async function getItems(req, res) {
  try {
    const items = await Item.findAll()
    res.status(200).json(items)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

async function createItem(req, res) {
  try {
    const {
      inventory_number,
      manufacturer: manufacturerInput = null,
      model: modelInput = null,
      purchase_date = null,
      purchase_price = null,
      location_id = null,
      status_id = 1,
      assigned_to = null,
    } = req.body

    const normalizedInventoryNumber = typeof inventory_number === 'string'
      ? inventory_number.trim()
      : inventory_number
    const manufacturer = typeof manufacturerInput === 'string' && manufacturerInput.trim() === ''
      ? null
      : manufacturerInput
    const model = typeof modelInput === 'string' && modelInput.trim() === ''
      ? null
      : modelInput
    const normalizedPurchasePrice = typeof purchase_price === 'string' && purchase_price.trim() === ''
      ? null
      : purchase_price
    const normalizedPurchaseDate = purchase_date === '' ? null : purchase_date
    const validationError = validateItem({
      inventory_number: normalizedInventoryNumber,
      manufacturer,
      model,
      purchase_date: normalizedPurchaseDate,
      purchase_price: normalizedPurchasePrice,
    })
    if (validationError) {
      return res.status(400).json({ error: validationError })
    }

    const references = await Promise.all([
      exists(ItemStatus, status_id),
      location_id === null || exists(Location, location_id),
      assigned_to === null || exists(User, assigned_to),
    ])

    if (!references.every(Boolean)) {
      return res.status(400).json({ error: 'Wybrany status, lokalizacja lub użytkownik nie istnieje.' })
    }

    const item = await Item.create({
      inventory_number: normalizedInventoryNumber,
      manufacturer,
      model,
      purchase_date: normalizedPurchaseDate,
      purchase_price: normalizedPurchasePrice === null ? null : Number(normalizedPurchasePrice),
      location_id,
      status_id,
      assigned_to,
    })

    await saveLog(
      req.user.id,
      item.id,
      actions.create,
      `Dodano ${item.inventory_number}`,
    )

    res.status(201).json(item)
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Numer przedmiotu już istnieje.' })
    }

    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

async function updateItem(req, res) {
  try {
    const item = await Item.findByPk(req.params.id)
    if (!item) {
      return res.status(404).json({ error: 'Przedmiot nie znaleziony.' })
    }

    const inventoryNumberInput = req.body.inventory_number
    const inventory_number = inventoryNumberInput === undefined
      ? item.inventory_number
      : typeof inventoryNumberInput === 'string'
        ? inventoryNumberInput.trim()
        : inventoryNumberInput
    const manufacturer = req.body.manufacturer === undefined
      ? item.manufacturer
      : req.body.manufacturer || null
    const model = req.body.model === undefined
      ? item.model
      : req.body.model || null
    const purchase_date = req.body.purchase_date === undefined
      ? item.purchase_date
      : req.body.purchase_date || null
    const purchasePriceInput = req.body.purchase_price === undefined
      ? item.purchase_price
      : req.body.purchase_price
    const purchase_price = purchasePriceInput === null
      || (typeof purchasePriceInput === 'string' && purchasePriceInput.trim() === '')
      ? null
      : Number(purchasePriceInput)
    const location_id = req.body.location_id === undefined
      ? item.location_id
      : req.body.location_id === null || req.body.location_id === ''
        ? null
        : Number(req.body.location_id)
    const status_id = req.body.status_id === undefined
      ? Number(item.status_id)
      : Number(req.body.status_id)
    const assigned_to = req.body.assigned_to === undefined
      ? item.assigned_to
      : req.body.assigned_to === null || req.body.assigned_to === ''
        ? null
        : Number(req.body.assigned_to)

    const validationError = validateItem({
      inventory_number,
      manufacturer,
      model,
      purchase_date,
      purchase_price: purchasePriceInput,
    })
    if (validationError || !Number.isInteger(status_id) || status_id <= 0) {
      return res.status(400).json({ error: validationError || 'Nieprawidłowe dane sprzętu.' })
    }

    const [status, location, assignedUser] = await Promise.all([
      ItemStatus.findByPk(status_id),
      location_id === null ? null : Location.findByPk(parsePositiveInteger(location_id)),
      assigned_to === null ? null : User.findByPk(parsePositiveInteger(assigned_to)),
    ])

    if (!status || (location_id !== null && !location) || (assigned_to !== null && !assignedUser)) {
      return res.status(400).json({ error: 'Wybrany status, lokalizacja lub użytkownik nie istnieje.' })
    }

    const updatedValues = {
      inventory_number,
      manufacturer,
      model,
      purchase_date,
      purchase_price,
      location_id,
      status_id,
      assigned_to,
    }

    const oldStatusId = Number(item.status_id)
    const oldInventoryNumber = item.inventory_number
    const currentPrice = item.purchase_price
    const purchasePriceChanged = currentPrice === null || currentPrice === undefined
      ? purchase_price !== null
      : purchase_price === null || Number(currentPrice) !== purchase_price
    const changed = item.inventory_number !== inventory_number
      || item.manufacturer !== manufacturer
      || item.model !== model
      || item.purchase_date !== purchase_date
      || purchasePriceChanged
      || (item.location_id == null ? null : Number(item.location_id)) !== location_id
      || Number(item.status_id) !== status_id
      || (item.assigned_to == null ? null : Number(item.assigned_to)) !== assigned_to

    if (changed) {
      const fieldChanges = []
      if (oldInventoryNumber !== inventory_number) {
        fieldChanges.push(['numer inwentarzowy', oldInventoryNumber, inventory_number])
      }
      if (item.manufacturer !== manufacturer) fieldChanges.push(['producent', item.manufacturer, manufacturer])
      if (item.model !== model) fieldChanges.push(['model', item.model, model])
      if (item.purchase_date !== purchase_date) fieldChanges.push(['data zakupu', item.purchase_date, purchase_date])
      if (purchasePriceChanged) fieldChanges.push(['cena zakupu', currentPrice, purchase_price])
      if ((item.location_id == null ? null : Number(item.location_id)) !== location_id) {
        fieldChanges.push(['lokalizacja ID', item.location_id, location_id])
      }
      if ((item.assigned_to == null ? null : Number(item.assigned_to)) !== assigned_to) {
        fieldChanges.push(['przypisany użytkownik ID', item.assigned_to, assigned_to])
      }

      await item.update(updatedValues)

      if (oldStatusId !== status_id) {
        const oldStatus = await ItemStatus.findByPk(oldStatusId)

        await saveLog(
          req.user.id,
          item.id,
          actions.statusChange,
          `Zmiana statusu ${oldInventoryNumber}: ${statusLabels[oldStatus?.name] || oldStatus?.name} -> ${statusLabels[status.name] || status.name}`,
        )
      }

      if (fieldChanges.length > 0) {
        const changeDetails = fieldChanges
          .map(([label, oldValue, newValue]) => `${label} ${oldValue ?? '—'} -> ${newValue ?? '—'}`)
          .join('; ')
        await saveLog(
          req.user.id,
          item.id,
          actions.update,
          `Edytowano ${oldInventoryNumber}: ${changeDetails}`,
        )
      }
    }

    res.status(200).json({ message: 'Przedmiot zaktualizowany.', item })
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Numer przedmiotu już istnieje.' })
    }
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

async function deleteItem(req, res) {
  try {
    const item = await Item.findByPk(req.params.id)
    if (!item) {
      return res.status(404).json({ error: 'Przedmiot nie znaleziony.' })
    }

    const inventoryNumber = item.inventory_number

    await item.destroy()
    await saveLog(
      req.user.id,
      null,
      actions.delete,
      `Usunięto ${inventoryNumber}`,
    )

    res.status(200).json({ message: 'Przedmiot usunięty.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

async function moveItem(req, res) {
  try {
    const item = await Item.findByPk(req.params.id)
    if (!item) {
      return res.status(404).json({ error: 'Przedmiot nie znaleziony.' })
    }

    const locationId = parsePositiveInteger(req.body.location_id)
    const location = locationId ? await Location.findByPk(locationId) : null
    if (!location) {
      return res.status(400).json({ error: 'Wybrana lokalizacja nie istnieje.' })
    }

    if (Number(item.location_id) === location.id) {
      return res.json({ message: 'Przedmiot już znajduje się w tej lokalizacji.' })
    }

    await item.update({ location_id: location.id })
    await saveLog(
      req.user.id,
      item.id,
      actions.move,
      `Przeniesiono ${item.inventory_number} do ${location.building}, ${location.room}`,
    )

    res.json({ message: 'Przedmiot przeniesiony.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
}

const maxImportRows = 1000

function rowToItem(row) {
  let inventoryNumber = ''
  if (typeof row.inventory_number === 'string') {
    inventoryNumber = row.inventory_number.trim()
  }

  let price = null
  if (row.purchase_price !== null && row.purchase_price !== undefined && row.purchase_price !== '') {
    price = Number(row.purchase_price)
  }

  return {
    inventory_number: inventoryNumber,
    manufacturer: row.manufacturer || null,
    model: row.model || null,
    purchase_date: row.purchase_date || null,
    purchase_price: price,
    location_id: row.location_id ? Number(row.location_id) : null,
    status_id: row.status_id ? Number(row.status_id) : 1,
    assigned_to: row.assigned_to ? Number(row.assigned_to) : null,
  }
}

function checkImportedItem(item, row, statusIds, locationIds, userIds) {
  const validationError = validateItem({
    inventory_number: item.inventory_number,
    manufacturer: item.manufacturer,
    model: item.model,
    purchase_date: item.purchase_date,
    purchase_price: row.purchase_price,
  })
  if (validationError) {
    return validationError
  }
  if (!statusIds.includes(item.status_id)) {
    return `Status o ID ${row.status_id} nie istnieje.`
  }
  if (item.location_id !== null && !locationIds.includes(item.location_id)) {
    return `Lokalizacja o ID ${row.location_id} nie istnieje.`
  }
  if (item.assigned_to !== null && !userIds.includes(item.assigned_to)) {
    return `Użytkownik o ID ${row.assigned_to} nie istnieje.`
  }
  return null
}

function isSameItem(existingItem, item) {
  let oldPrice = null
  if (existingItem.purchase_price !== null) {
    oldPrice = Number(existingItem.purchase_price)
  }

  return existingItem.manufacturer === item.manufacturer
    && existingItem.model === item.model
    && existingItem.purchase_date === item.purchase_date
    && oldPrice === item.purchase_price
    && existingItem.location_id === item.location_id
    && Number(existingItem.status_id) === item.status_id
    && existingItem.assigned_to === item.assigned_to
}

async function importItems(req, res) {
  const rows = req.body?.items
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ error: 'Brak pozycji do importu.' })
  }
  if (rows.length > maxImportRows) {
    return res.status(400).json({ error: `Można zaimportować maksymalnie ${maxImportRows} pozycji naraz.` })
  }

  try {
    const statuses = await ItemStatus.findAll({ attributes: ['id'] })
    const locations = await Location.findAll({ attributes: ['id'] })
    const users = await User.findAll({ attributes: ['id'] })
    const statusIds = statuses.map((status) => status.id)
    const locationIds = locations.map((location) => location.id)
    const userIds = users.map((user) => user.id)

    const items = []
    for (const row of rows) {
      items.push(rowToItem(row || {}))
    }

    const numbers = items.map((item) => item.inventory_number)
    const existingItems = await Item.findAll({ where: { inventory_number: numbers } })

    const errors = []
    const itemsToSave = []
    const newNumbers = []
    const usedNumbers = []
    let added = 0
    let updated = 0
    let unchanged = 0

    for (let index = 0; index < items.length; index++) {
      const item = items[index]
      const error = checkImportedItem(item, rows[index] || {}, statusIds, locationIds, userIds)
      if (error) {
        errors.push({ index, error })
        continue
      }

      // baza nie rozróżnia wielkości liter w numerze
      const numberKey = item.inventory_number.toLowerCase()
      if (usedNumbers.includes(numberKey)) {
        errors.push({ index, error: `Numer ${item.inventory_number} powtarza się w pliku.` })
        continue
      }
      usedNumbers.push(numberKey)

      const existingItem = existingItems.find((existing) => existing.inventory_number.toLowerCase() === numberKey)
      if (!existingItem) {
        newNumbers.push(numberKey)
        itemsToSave.push(item)
        added += 1
      } else if (isSameItem(existingItem, item)) {
        unchanged += 1
      } else {
        item.inventory_number = existingItem.inventory_number
        itemsToSave.push(item)
        updated += 1
      }
    }

    if (itemsToSave.length > 0) {
      await sequelize.transaction(async (transaction) => {
        // nowe numery są dodawane, istniejące aktualizowane
        await Item.bulkCreate(itemsToSave, {
          updateOnDuplicate: ['manufacturer', 'model', 'purchase_date', 'purchase_price', 'location_id', 'status_id', 'assigned_to'],
          transaction,
        })

        const savedNumbers = itemsToSave.map((item) => item.inventory_number)
        const savedItems = await Item.findAll({
          where: { inventory_number: savedNumbers },
          attributes: ['id', 'inventory_number'],
          transaction,
        })

        const logs = []
        for (const savedItem of savedItems) {
          if (newNumbers.includes(savedItem.inventory_number.toLowerCase())) {
            logs.push({
              user_id: req.user.id,
              item_id: savedItem.id,
              action_id: actions.create,
              details: `Import CSV: dodano ${savedItem.inventory_number}`,
            })
          } else {
            logs.push({
              user_id: req.user.id,
              item_id: savedItem.id,
              action_id: actions.update,
              details: `Import CSV: zaktualizowano ${savedItem.inventory_number}`,
            })
          }
        }
        await AuditLog.bulkCreate(logs, { transaction })
      })
    }

    res.status(200).json({ added, updated, unchanged, errors })
  } catch (err) {
    console.error('IMPORT ERROR:', err)
    res.status(500).json({ error: 'Nie udało się zaimportować sprzętu. Nic nie zostało zapisane.' })
  }
}

const notFound = json('Nie ma takiego przedmiotu', schema('Error'), { error: 'Przedmiot nie znaleziony.' })
const duplicate = json('Numer już istnieje', schema('Error'), { error: 'Numer przedmiotu już istnieje.' })

getItems.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Lista sprzętu (same pola tabeli)',
  description: 'Dostęp: bez logowania.',
  responses: {
    200: json('Lista sprzętu', { type: 'array', items: schema('Item') }),
    ...errors(500),
  },
}

getItemsWithDetails.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Lista sprzętu ze statusem, lokalizacją i osobą',
  description: 'Dostęp: bez logowania. Gość otrzymuje przy assignedUser tylko id; zalogowany admin lub manager otrzymuje także email, role_id i UserRole.role.',
  responses: {
    200: json('Lista sprzętu ze szczegółami', { type: 'array', items: schema('ItemDetails') }),
    ...errors(500),
  },
}

getItem.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Jeden przedmiot po id',
  description: 'Dostęp: bez logowania.',
  responses: {
    200: json('Przedmiot', schema('Item')),
    404: notFound,
    ...errors(500),
  },
}

createItem.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Dodanie przedmiotu',
  description: 'Dostęp: tylko admin. Wymagany jest tylko numer inwentarzowy, status domyślnie 1 (active).',
  security: loggedIn,
  requestBody: body(schema('ItemInput')),
  responses: {
    201: json('Dodano przedmiot', schema('Item')),
    400: json(
      'Nieprawidłowe dane: numer inwentarzowy, producent i model mogą mieć maksymalnie 100 znaków, data musi być prawidłowa, cena musi mieścić się w zakresie 0–99 999 999,99, a wskazany status, lokalizacja i użytkownik muszą istnieć.',
      schema('Error'),
      { error: 'Cena zakupu musi być liczbą.' },
    ),
    409: duplicate,
    ...errors(401, 403, 500),
  },
}

updateItem.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Edycja przedmiotu',
  description: 'Dostęp: tylko admin. Wysłane pola są aktualizowane, a pominięte pola pozostają bez zmian. Wartość null lub pusty ciąg czyści opcjonalne pola.',
  security: loggedIn,
  requestBody: body(schema('ItemPatch')),
  responses: {
    200: json('Zaktualizowano', {
      type: 'object',
      properties: { message: { type: 'string', example: 'Przedmiot zaktualizowany.' }, item: schema('Item') },
    }),
    404: notFound,
    409: duplicate,
    400: json(
      'Nieprawidłowe dane: numer inwentarzowy, producent i model mogą mieć maksymalnie 100 znaków, data musi być prawidłowa, cena musi mieścić się w zakresie 0–99 999 999,99, a wskazany status, lokalizacja i użytkownik muszą istnieć.',
      schema('Error'),
      { error: 'Cena zakupu nie może być ujemna.' },
    ),
    ...errors(401, 403, 500),
  },
}

deleteItem.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Usunięcie przedmiotu',
  description: 'Dostęp: tylko admin.',
  security: loggedIn,
  responses: {
    200: json('Usunięto', schema('Message'), { message: 'Przedmiot usunięty.' }),
    404: notFound,
    ...errors(401, 403, 500),
  },
}

moveItem.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Przeniesienie przedmiotu do innej sali',
  description: 'Dostęp: admin lub manager.',
  security: loggedIn,
  requestBody: body({
    type: 'object',
    required: ['location_id'],
    properties: { location_id: { type: 'integer' } },
  }, { location_id: 2 }),
  responses: {
    200: json('Przeniesiono', schema('Message'), { message: 'Przedmiot przeniesiony.' }),
    400: json('Nie ma takiej lokalizacji', schema('Error'), { error: 'Wybrana lokalizacja nie istnieje.' }),
    404: notFound,
    ...errors(401, 403, 500),
  },
}

importItems.apiDoc = {
  tags: ['Sprzęt'],
  summary: 'Import wielu przedmiotów naraz (CSV)',
  description: `Dostęp: tylko admin. Wszystkie wiersze w jednym zapytaniu (maks. ${maxImportRows}). `
    + 'Nowy numer inwentarzowy dodaje przedmiot, istniejący – aktualizuje go. Wiersze bez zmian są pomijane. '
    + 'Błędne wiersze są zwracane w `errors` (index = pozycja w tablicy), a poprawne zapisują się w jednej transakcji.',
  security: loggedIn,
  requestBody: body({
    type: 'object',
    required: ['items'],
    properties: { items: { type: 'array', maxItems: maxImportRows, items: schema('ItemInput') } },
  }, {
    items: [
      { inventory_number: 'INV-2024-100', manufacturer: 'Dell', model: 'Latitude 5540', status_id: 1 },
      { inventory_number: 'INV-2024-101', purchase_price: -5 },
    ],
  }),
  responses: {
    200: json('Wynik importu', {
      type: 'object',
      properties: {
        added: { type: 'integer' },
        updated: { type: 'integer' },
        unchanged: { type: 'integer' },
        errors: {
          type: 'array',
          items: { type: 'object', properties: { index: { type: 'integer' }, error: { type: 'string' } } },
        },
      },
    }, { added: 1, updated: 0, unchanged: 0, errors: [{ index: 1, error: 'Cena zakupu nie może być ujemna.' }] }),
    400: json('Pusta lub za długa lista', schema('Error'), { error: 'Brak pozycji do importu.' }),
    ...errors(401, 403, 500),
  },
}

export default [
  { path: '/items', module: { get: getItems, post: [requireAuth, onlyAdmin, createItem] } },
  { path: '/items/import', module: { post: [requireAuth, onlyAdmin, importItems] } },
  { path: '/items/details', module: { get: getItemsWithDetails } },
  {
    path: '/items/{id}',
    module: {
      parameters: [idParameter],
      get: [checkItemId, getItem],
      patch: [checkItemId, requireAuth, onlyAdmin, updateItem],
      delete: [checkItemId, requireAuth, onlyAdmin, deleteItem],
    },
  },
  {
    path: '/items/{id}/location',
    module: {
      parameters: [idParameter],
      patch: [checkItemId, requireAuth, adminOrManager, moveItem],
    },
  },
]