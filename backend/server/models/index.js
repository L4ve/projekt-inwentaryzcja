import { Item } from './Item.js'
import { ItemStatus } from './ItemStatus.js'
import { Location } from './Location.js'
import { Session } from './Session.js'
import { User } from './User.js'
import { UserRole } from './UserRole.js'
import { AuditLog } from './AuditLog.js'
import { AuditAction } from './AuditAction.js'

// --- ASOCJACJE (POWIĄZANIA) ---
Item.belongsTo(ItemStatus, { foreignKey: 'status_id', as: 'status' })
Item.belongsTo(Location, { foreignKey: 'location_id', as: 'location' })
Item.belongsTo(User, { foreignKey: 'assigned_to', as: 'assignedUser' })
User.belongsTo(UserRole, { foreignKey: 'role_id', as: 'UserRole' })

AuditLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' })
AuditLog.belongsTo(AuditAction, { foreignKey: 'action_id', as: 'action' })
AuditLog.belongsTo(Item, { foreignKey: 'item_id', as: 'item' })

export {
  Item,
  ItemStatus,
  Location,
  Session,
  User,
  UserRole,
  AuditLog,
  AuditAction,
}