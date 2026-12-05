import { DataTypes } from 'sequelize'
import { sequelize } from '../db.js'

export const AuditLog = sequelize.define('AuditLog', {
  item_id: DataTypes.INTEGER,
  user_id: DataTypes.INTEGER,
  action_id: DataTypes.INTEGER,
  details: DataTypes.TEXT,
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'audit_log', timestamps: false })