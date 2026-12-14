import { AuditLog } from '../models/index.js'

export const actions = {
  create: 1,
  update: 2,
  delete: 3,
  statusChange: 6,
  move: 8,
}

export async function saveLog(userId, itemId, actionId, details) {
  try {
    await AuditLog.create({
      user_id: userId,
      item_id: itemId,
      action_id: actionId,
      details,
    })
  } catch (err) {
    console.error('LOG ERROR:', err)
  }
}