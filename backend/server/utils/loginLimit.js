import { normalizeEmail } from './validation.js'

const loginAttempts = new Map()
const attemptWindowMs = 5 * 60 * 1000

function removeExpiredAttempts() {
  const now = Date.now()
  for (const [clientKey, attempt] of loginAttempts) {
    if (attempt.resetAt <= now) loginAttempts.delete(clientKey)
  }
}

const cleanupTimer = setInterval(removeExpiredAttempts, 60 * 1000)
cleanupTimer.unref()

export function getClientKey(req) {
  return `${req.ip || req.socket.remoteAddress || 'unknown'}:${normalizeEmail(req.body?.email)}`
}

export function canAttemptLogin(clientKey) {
  const attempt = loginAttempts.get(clientKey)
  if (!attempt) return true

  if (attempt.resetAt <= Date.now()) {
    loginAttempts.delete(clientKey)
    return true
  }

  return attempt.count < 5
}

export function registerFailedAttempt(clientKey) {
  const attempt = loginAttempts.get(clientKey)
  const now = Date.now()

  if (!attempt || attempt.resetAt <= now) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + attemptWindowMs })
    return
  }

  attempt.count += 1
}

export function clearFailedAttempts(clientKey) {
  loginAttempts.delete(clientKey)
}
