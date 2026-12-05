import { Router } from 'express'
import { Item, ItemStatus, Location, User, UserRole } from '../models/index.js'
import { adminOrManager, onlyAdmin, requireAuth } from '../middleware/auth.js'
import { parsePositiveInteger, validateItem } from '../utils/validation.js'
import { actions, saveLog } from '../utils/auditLog.js'

const router = Router()

router.param('id', (req, res, next, id) => {
  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(404).json({ error: 'Przedmiot nie znaleziony.' })
  }
  next()
})

async function exists(Model, id) {
  const validId = parsePositiveInteger(id)
  return validId !== null && Boolean(await Model.findByPk(validId))
}

// UWAGA: '/details' musi być przed '/:id', inaczej "details" zostanie potraktowane jako id
router.get('/details', async (req, res) => {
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
})

router.get('/:id', async (req, res) => {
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
})

router.get('/', async (req, res) => {
  try {
    const items = await Item.findAll()
    res.status(200).json(items)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
})

router.post('/', requireAuth, onlyAdmin, async (req, res) => {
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

    const validationError = validateItem({ inventory_number, purchase_price })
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
      inventory_number,
      manufacturer,
      model,
      purchase_date,
      purchase_price,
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
})

router.patch('/:id', requireAuth, onlyAdmin, async (req, res) => {
  try {
    const item = await Item.findByPk(req.params.id)
    if (!item) {
      return res.status(404).json({ error: 'Przedmiot nie znaleziony.' })
    }

    const oldStatusId = item.status_id

    const inventory_number = typeof req.body.inventory_number === 'string'
      ? req.body.inventory_number.trim()
      : ''
    const manufacturer = req.body.manufacturer || null
    const model = req.body.model || null
    const purchase_date = req.body.purchase_date || null
    const purchase_price = req.body.purchase_price === null || req.body.purchase_price === ''
      ? null
      : Number(req.body.purchase_price)
    const location_id = req.body.location_id === null || req.body.location_id === ''
      ? null
      : Number(req.body.location_id)
    const status_id = Number(req.body.status_id)
    const assigned_to = req.body.assigned_to === null || req.body.assigned_to === ''
      ? null
      : Number(req.body.assigned_to)

    const validationError = validateItem({ inventory_number, purchase_price })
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

    await item.update({
      inventory_number,
      manufacturer,
      model,
      purchase_date,
      purchase_price,
      location_id,
      status_id,
      assigned_to,
    })

    if (oldStatusId !== status_id) {
      const oldStatus = await ItemStatus.findByPk(oldStatusId)

      await saveLog(
        req.user.id,
        item.id,
        actions.statusChange,
        `Zmiana statusu ${inventory_number}: ${oldStatus?.name} -> ${status.name}`,
      )
    } else {
      await saveLog(
        req.user.id,
        item.id,
        actions.update,
        `Edytowano ${inventory_number}`,
      )
    }

    res.status(200).json({ message: 'Przedmiot zaktualizowany.', item })
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Numer przedmiotu już istnieje.' })
    }
    console.error(err)
    res.status(500).json({ error: 'Błąd serwera.' })
  }
})

router.delete('/:id', requireAuth, onlyAdmin, async (req, res) => {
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
})

router.patch('/:id/location', requireAuth, adminOrManager, async (req, res) => {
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
})

export default router