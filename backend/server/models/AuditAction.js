import { DataTypes } from 'sequelize'
import { sequelize } from '../db.js'

export const AuditAction = sequelize.define('AuditAction', {
  name: DataTypes.STRING,
}, { tableName: 'audit_action', timestamps: false })