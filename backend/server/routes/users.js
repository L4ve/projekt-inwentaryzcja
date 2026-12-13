import bcrypt from 'bcryptjs'
import { Session, User, UserRole } from '../models/index.js'
import { onlyAdmin, requireAuth } from '../middleware/auth.js'
import { isValidEmail, normalizeEmail, parsePositiveInteger } from '../utils/validation.js'
import { body, errors, idParameter, json, loggedIn, schema } from '../utils/docs.js'

async function getUsers(req, res) {
  try {
    const users = await User.findAll({
      attributes: ['id', 'email', 'role_id'],
      include: { model: UserRole, as: 'UserRole', attributes: ['role'] },
      order: [['id', 'ASC']],
    })
    res.json(users.map(formatUser))
  } catch (err) {
    console.error('ADMIN USERS ERROR:', err)
    res.status(500).json({ error: 'Nie udało się pobrać użytkowników.' })
  }
}

async function getRoles(req, res) {
  try {
    const roles = await UserRole.findAll({
      where: { role: ['admin', 'manager'] },
      attributes: ['id', 'role'],
      order: [['id', 'ASC']],
    })
    res.json(roles)
  } catch (err) {
    console.error('ADMIN ROLES ERROR:', err)
    res.status(500).json({ error: 'Nie udało się pobrać ról.' })
  }
}

async function createUser(req, res) {
  const email = normalizeEmail(req.body?.email)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const roleId = Number(req.body?.roleId)

  if (!isValidEmail(email)) return res.status(400).json({ error: 'Podaj prawidłowy adres email.' })
  const passwordError = checkPassword(password)
  if (passwordError) return res.status(400).json({ error: passwordError })
  if (!Number.isInteger(roleId) || roleId <= 0) return res.status(400).json({ error: 'Wybierz prawidłową rolę.' })

  try {
    const role = await UserRole.findByPk(roleId)
    if (!role) return res.status(400).json({ error: 'Nieprawidłowa rola.' })
    const user = await User.create({
      email,
      password_hash: await bcrypt.hash(password, 12),
      role_id: role.id,
    })
    res.status(201).json(formatUser(await User.findByPk(user.id, {
      attributes: ['id', 'email', 'role_id'],
      include: { model: UserRole, as: 'UserRole', attributes: ['role'] },
    })))
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ error: 'Ten adres email jest już zajęty.' })
    console.error('ADMIN CREATE USER ERROR:', err)
    res.status(500).json({ error: 'Nie udało się utworzyć użytkownika.' })
  }
}

async function changeRole(req, res) {
  const userId = parsePositiveInteger(req.params.id)
  const roleId = parsePositiveInteger(req.body?.roleId)
  if (!userId || !roleId) return res.status(400).json({ error: 'Nieprawidłowe dane użytkownika.' })

  try {
    const user = await User.findByPk(userId)
    const role = await UserRole.findByPk(roleId)
    if (!user || !role) return res.status(404).json({ error: 'Użytkownik lub rola nie istnieje.' })
    if (user.id === req.user.id && role.role !== 'admin') return res.status(400).json({ error: 'Nie możesz odebrać sobie roli administratora.' })
    if (user.role_id === 1 && role.id !== 1 && await countAdmins() <= 1) {
      return res.status(400).json({ error: 'System musi mieć co najmniej jednego administratora.' })
    }

    await user.update({ role_id: role.id })
    res.json({ message: 'Rola została zmieniona.' })
  } catch (err) {
    console.error('ADMIN UPDATE ROLE ERROR:', err)
    res.status(500).json({ error: 'Nie udało się zmienić roli.' })
  }
}

async function deleteUser(req, res) {
  try {
    const userId = parsePositiveInteger(req.params.id)
    const user = userId ? await User.findByPk(userId) : null
    if (!user) return res.status(404).json({ error: 'Użytkownik nie istnieje.' })
    if (user.id === req.user.id) return res.status(400).json({ error: 'Nie możesz usunąć własnego konta.' })
    if (user.role_id === 1 && await countAdmins() <= 1) return res.status(400).json({ error: 'Nie można usunąć ostatniego administratora.' })

    await user.destroy()
    res.status(204).send()
  } catch (err) {
    if (err.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(409).json({ error: 'Nie można usunąć użytkownika, bo ma wpisy w dzienniku zdarzeń.' })
    }
    console.error('ADMIN DELETE USER ERROR:', err)
    res.status(500).json({ error: 'Nie udało się usunąć użytkownika.' })
  }
}

// Admin zmienia swoje hasło (manager nie może zmieniać hasła – ustawia mu je admin)
async function changeOwnPassword(req, res) {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''

  const passwordError = checkPassword(newPassword)
  if (passwordError) return res.status(400).json({ error: passwordError })

  try {
    const user = await User.findByPk(req.user.id)
    const isCorrect = await bcrypt.compare(currentPassword, user.password_hash)
    if (!isCorrect) return res.status(400).json({ error: 'Obecne hasło jest nieprawidłowe.' })

    await user.update({ password_hash: await bcrypt.hash(newPassword, 12) })
    res.json({ message: 'Hasło zostało zmienione.' })
  } catch (err) {
    console.error('CHANGE OWN PASSWORD ERROR:', err)
    res.status(500).json({ error: 'Nie udało się zmienić hasła.' })
  }
}

// Admin ustawia nowe hasło innemu użytkownikowi (np. gdy ktoś zapomniał hasła)
async function setUserPassword(req, res) {
  const userId = parsePositiveInteger(req.params.id)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  if (!userId) return res.status(400).json({ error: 'Nieprawidłowe dane użytkownika.' })
  if (userId === req.user.id) return res.status(400).json({ error: 'Swoje hasło zmień przyciskiem „Zmień hasło” przy swoim koncie.' })

  const passwordError = checkPassword(password)
  if (passwordError) return res.status(400).json({ error: passwordError })

  try {
    const user = await User.findByPk(userId)
    if (!user) return res.status(404).json({ error: 'Użytkownik nie istnieje.' })

    await user.update({ password_hash: await bcrypt.hash(password, 12) })
    // wylogowanie tej osoby ze wszystkich urządzeń
    await Session.destroy({ where: { user_id: user.id } })
    res.json({ message: 'Hasło zostało ustawione.' })
  } catch (err) {
    console.error('ADMIN SET PASSWORD ERROR:', err)
    res.status(500).json({ error: 'Nie udało się ustawić hasła.' })
  }
}

// Zwraca komunikat błędu albo null, gdy hasło jest w porządku
function checkPassword(password) {
  if (password.length < 12 || password.length > 128) return 'Hasło musi mieć od 12 do 128 znaków.'
  if (password.trim() === '') return 'Hasło nie może składać się z samych spacji.'
  return null
}

function formatUser(user) {
  return {
    id: user.id,
    email: user.email,
    roleId: user.role_id,
    role: user.UserRole?.role || null,
  }
}

async function countAdmins() {
  return User.count({ where: { role_id: 1 } })
}

const adminOnly = 'Dostęp: tylko admin.'

getUsers.apiDoc = {
  tags: ['Użytkownicy'],
  summary: 'Lista użytkowników',
  description: adminOnly,
  security: loggedIn,
  responses: {
    200: json('Lista użytkowników', { type: 'array', items: schema('User') }),
    ...errors(401, 403, 500),
  },
}

getRoles.apiDoc = {
  tags: ['Użytkownicy'],
  summary: 'Lista ról, które można nadać',
  description: adminOnly,
  security: loggedIn,
  responses: {
    200: json('Lista ról', { type: 'array', items: schema('Role') }, [
      { id: 1, role: 'admin' },
      { id: 2, role: 'manager' },
    ]),
    ...errors(401, 403, 500),
  },
}

createUser.apiDoc = {
  tags: ['Użytkownicy'],
  summary: 'Dodanie użytkownika',
  description: `${adminOnly} Hasło musi mieć od 12 do 128 znaków i nie może składać się z samych spacji.`,
  security: loggedIn,
  requestBody: body({
    type: 'object',
    required: ['email', 'password', 'roleId'],
    properties: {
      email: { type: 'string' },
      password: { type: 'string', minLength: 12, maxLength: 128 },
      roleId: { type: 'integer' },
    },
  }, { email: 'nowy@example.com', password: 'bardzo-dlugie-haslo', roleId: 2 }),
  responses: {
    201: json('Utworzono użytkownika', schema('User')),
    409: json('Email zajęty', schema('Error'), { error: 'Ten adres email jest już zajęty.' }),
    ...errors(400, 401, 403, 500),
  },
}

changeRole.apiDoc = {
  tags: ['Użytkownicy'],
  summary: 'Zmiana roli użytkownika',
  description: `${adminOnly} Nie można odebrać roli ostatniemu adminowi ani sobie.`,
  security: loggedIn,
  requestBody: body({
    type: 'object',
    required: ['roleId'],
    properties: { roleId: { type: 'integer' } },
  }, { roleId: 1 }),
  responses: {
    200: json('Rola zmieniona', schema('Message'), { message: 'Rola została zmieniona.' }),
    404: json('Brak użytkownika lub roli', schema('Error'), { error: 'Użytkownik lub rola nie istnieje.' }),
    ...errors(400, 401, 403, 500),
  },
}

deleteUser.apiDoc = {
  tags: ['Użytkownicy'],
  summary: 'Usunięcie użytkownika',
  description: `${adminOnly} Nie można usunąć siebie ani ostatniego admina.`,
  security: loggedIn,
  responses: {
    204: { description: 'Usunięto' },
    404: json('Brak użytkownika', schema('Error'), { error: 'Użytkownik nie istnieje.' }),
    409: json('Użytkownik ma wpisy w logach', schema('Error'), {
      error: 'Nie można usunąć użytkownika, bo ma wpisy w dzienniku zdarzeń.',
    }),
    ...errors(400, 401, 403, 500),
  },
}

changeOwnPassword.apiDoc = {
  tags: ['Użytkownicy'],
  summary: 'Zmiana własnego hasła',
  description: `${adminOnly} Trzeba podać obecne hasło. `
    + 'Nowe hasło musi mieć od 12 do 128 znaków i nie może składać się z samych spacji. Manager nie może zmienić hasła – ustawia mu je admin.',
  security: loggedIn,
  requestBody: body({
    type: 'object',
    required: ['currentPassword', 'newPassword'],
    properties: {
      currentPassword: { type: 'string' },
      newPassword: { type: 'string', minLength: 12, maxLength: 128 },
    },
  }, { currentPassword: 'obecne-haslo-123', newPassword: 'nowe-bardzo-dlugie-haslo' }),
  responses: {
    200: json('Hasło zmienione', schema('Message'), { message: 'Hasło zostało zmienione.' }),
    ...errors(400, 401, 403, 500),
  },
}

setUserPassword.apiDoc = {
  tags: ['Użytkownicy'],
  summary: 'Ustawienie hasła innemu użytkownikowi',
  description: `${adminOnly} Nie działa dla własnego konta. Użytkownik zostaje wylogowany ze wszystkich urządzeń.`,
  security: loggedIn,
  requestBody: body({
    type: 'object',
    required: ['password'],
    properties: { password: { type: 'string', minLength: 12, maxLength: 128 } },
  }, { password: 'nowe-bardzo-dlugie-haslo' }),
  responses: {
    200: json('Hasło ustawione', schema('Message'), { message: 'Hasło zostało ustawione.' }),
    404: json('Brak użytkownika', schema('Error'), { error: 'Użytkownik nie istnieje.' }),
    ...errors(400, 401, 403, 500),
  },
}

export default [
  { path: '/admin/users', module: { get: [requireAuth, onlyAdmin, getUsers], post: [requireAuth, onlyAdmin, createUser] } },
  { path: '/admin/roles', module: { get: [requireAuth, onlyAdmin, getRoles] } },
  {
    path: '/admin/users/{id}',
    module: {
      parameters: [idParameter],
      patch: [requireAuth, onlyAdmin, changeRole],
      delete: [requireAuth, onlyAdmin, deleteUser],
    },
  },
  {
    path: '/admin/users/{id}/password',
    module: { parameters: [idParameter], patch: [requireAuth, onlyAdmin, setUserPassword] },
  },
  { path: '/admin/password', module: { patch: [requireAuth, onlyAdmin, changeOwnPassword] } },
]
