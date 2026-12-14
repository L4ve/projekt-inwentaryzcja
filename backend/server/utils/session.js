import { createHash, randomBytes } from 'node:crypto'
import { Op } from 'sequelize'
import { authCookieName, isProduction } from '../config.js'
import { Session } from '../models/index.js'

const cookieAttrs = isProduction ? 'SameSite=Lax; Secure' : 'SameSite=Lax'

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function getCookie(req, name) {
  const cookies = req.headers.cookie?.split(';') || []
  const cookie = cookies.find((entry) => entry.trim().startsWith(`${name}=`))
  return cookie ? cookie.trim().slice(name.length + 1) : null
}

export async function createSession(res, userId) {
  await Session.destroy({
    where: {
      expires_at: { [Op.lt]: new Date() },
    },
  })
  const sessionToken = randomBytes(32).toString('base64url')
  await Session.create({
    token_hash: hashToken(sessionToken),
    user_id: userId,
    expires_at: new Date(Date.now() + 8 * 60 * 60 * 1000),
  })

  const cookie = `${authCookieName}=${sessionToken}; HttpOnly; ${cookieAttrs}; Path=/; Max-Age=28800`
  res.setHeader('Set-Cookie', cookie)
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${authCookieName}=; HttpOnly; ${cookieAttrs}; Path=/; Max-Age=0`)
}
