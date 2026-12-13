import bcrypt from 'bcryptjs'
import { authCookieName } from '../config.js'
import { User, UserRole, Session } from '../models/index.js'
import { canLogIn, requireAuth } from '../middleware/auth.js'
import { canAttemptLogin, clearFailedAttempts, getClientKey, registerFailedAttempt } from '../utils/loginLimit.js'
import { clearSessionCookie, createSession, getCookie, hashToken } from '../utils/session.js'
import { isValidEmail, normalizeEmail } from '../utils/validation.js'
import { body, errors, json, loggedIn, schema } from '../utils/docs.js'

const dummyPasswordHash = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

async function login(req, res) {
  const clientKey = getClientKey(req)
  if (!canAttemptLogin(clientKey)) {
    return res.status(429).json({ error: 'Zbyt wiele prób logowania. Spróbuj ponownie później.' })
  }

  const email = normalizeEmail(req.body?.email)
  const password = typeof req.body?.password === 'string' ? req.body.password : ''

  if (!isValidEmail(email) || password.length < 1 || password.length > 256) {
    registerFailedAttempt(clientKey)
    return res.status(401).json({ error: 'Nieprawidłowy identyfikator lub hasło.' })
  }

  try {
    const user = await User.findOne({ where: { email },
      include: { model: UserRole, as: 'UserRole' }
    })
    const passwordHash = user?.password_hash?.replace('$2y$', '$2b$') || dummyPasswordHash
    const passwordMatches = await bcrypt.compare(password, passwordHash)

    if (!user || !passwordMatches) {
      registerFailedAttempt(clientKey)
      return res.status(401).json({ error: 'Nieprawidłowy identyfikator lub hasło.' })
    }

    const role = user.UserRole?.role
    if (!canLogIn(role)) {
      return res.status(403).json({ error: 'To konto nie ma uprawnień do logowania.' })
    }

    clearFailedAttempts(clientKey)
    await createSession(res, user.id)

    return res.status(200).json({
      user: {
        id: user.id,
        role,
      },
    })
  } catch (err) {
    console.error('LOGIN ERROR:', err)
    return res.status(500).json({
      error: 'Nie udało się zalogować.',
    })
  }
}

function getMe(req, res) {
  res.status(200).json({ user: req.user })
}

async function logout(req, res) {
  try {
    const sessionToken = getCookie(req, authCookieName)
    if (sessionToken) {
      await Session.destroy({ where: { token_hash: hashToken(sessionToken) } })
    }
  } catch (err) {
    console.error('LOGOUT ERROR:', err)
    return res.status(500).json({ error: 'Nie udało się wylogować.' })
  }

  clearSessionCookie(res)
  res.status(204).send()
}

const userExample = { user: { id: 1, role: 'admin' } }
const userSchema = {
  type: 'object',
  properties: {
    user: {
      type: 'object',
      properties: { id: { type: 'integer' }, role: { type: 'string' } },
    },
  },
}

login.apiDoc = {
  tags: ['Logowanie'],
  summary: 'Logowanie',
  description: 'Dostęp: bez logowania. Logować mogą się tylko konta admin i manager. '
    + 'Po udanym logowaniu serwer ustawia ciasteczko sesji.',
  requestBody: body({
    type: 'object',
    required: ['email', 'password'],
    properties: { email: { type: 'string' }, password: { type: 'string' } },
  }, { email: 'admin@example.com', password: 'twoje-haslo' }),
  responses: {
    200: json('Zalogowano', userSchema, userExample),
    401: json('Zły email lub hasło', schema('Error'), { error: 'Nieprawidłowy identyfikator lub hasło.' }),
    403: json('Konto bez prawa logowania', schema('Error'), { error: 'To konto nie ma uprawnień do logowania.' }),
    ...errors(429, 500),
  },
}

getMe.apiDoc = {
  tags: ['Logowanie'],
  summary: 'Sprawdzenie sesji',
  description: 'Dostęp: zalogowany użytkownik.',
  security: loggedIn,
  responses: {
    200: json('Aktualny użytkownik', userSchema, userExample),
    ...errors(401),
  },
}

logout.apiDoc = {
  tags: ['Logowanie'],
  summary: 'Wylogowanie',
  description: 'Dostęp: każdy. Usuwa sesję i ciasteczko.',
  responses: {
    204: { description: 'Wylogowano' },
    ...errors(500),
  },
}

export default [
  { path: '/auth/login', module: { post: login } },
  { path: '/auth/me', module: { get: [requireAuth, getMe] } },
  { path: '/auth/logout', module: { post: logout } },
]
