import { Item, ItemStatus, Location, User, UserRole } from '../models/index.js'
import { adminOrManager, onlyAdmin, requireAuth } from '../middleware/auth.js'
import { parsePositiveInteger, validateItem } from '../utils/validation.js'
import { actions, saveLog } from '../utils/auditLog.js'
import { body, errors, idParameter, json, loggedIn, schema } from '../utils/docs.js'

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

async function getItemsWithDetails(req, res) {
  try {
    const items = await Item.findAll({
      include: [
        { model: ItemStatus, as: 'status', attributes: ['id', 'name'] },
        { model: Location, as: 'location', attributes: ['id', 'building', 'room'] },
        {
          model: User,
          as: 'assignedUser',
          attributes: ['id', 'email', 'role_id'],
          include: { model: UserRole, as: 'UserRole', attributes: ['role'] },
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
      manufacturer = null,
      model = null,
      purchase_date = null,
      purchase_price = null,
      location_id = null,
      status_id = 1,
      assigned_to = null,
    } = req.body

    const normalizedInventoryNumber = typeof inventory_number === 'string'
      ? inventory_number.trim()
      : inventory_number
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
    const currentPrice = item.purchase_price
    const purchasePriceChanged = currentPrice === null || currentPrice === undefined
      ? purchase_price !== null
      : purchase_price === null || Number(currentPrice) !== purchase_price
    const changed = item.inventory_number !== inventory_number
      || item.manufacturer !== manufacturer
      || item.model !== model
      || item.purchase_date !== purchase_date
      || purchasePriceChanged
      || item.location_id !== location_id
      || Number(item.status_id) !== status_id
      || item.assigned_to !== assigned_to

    if (changed) {
      await item.update(updatedValues)

      if (oldStatusId !== status_id) {
        const oldStatus = await ItemStatus.findByPk(oldStatusId)

        await saveLog(
          req.user.id,
          item.id,
          actions.statusChange,
          `Zmiana statusu ${inventory_number}: ${statusLabels[oldStatus?.name] || oldStatus?.name} -> ${statusLabels[status.name] || status.name}`,
        )
      } else {
        await saveLog(
          req.user.id,
          item.id,
          actions.update,
          `Edytowano ${inventory_number}`,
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

    await item.update({ location_id: location.id })
    await saveLog(
      req.user.id,
      item.id,
      actions.update,
      `Przeniesiono ${item.inventory_number} do ${location.building}, ${location.room}`,
    )

    res.json({ message: 'Przedmiot przeniesiony.' })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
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
  description: 'Dostęp: bez logowania.',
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

export default [
  { path: '/items', module: { get: getItems, post: [requireAuth, onlyAdmin, createItem] } },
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