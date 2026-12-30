import { AuditLog, Notification } from '../models/index.js';
import { emitToUser } from './socketService.js';

export async function logAudit({ actor, action, entityType, entityId = '', status = 'success', ipAddress = '', details = {} }) {
  try {
    await AuditLog.create({
      actorId: actor?._id || null,
      actorEmail: actor?.email || 'system',
      actorRole: actor?.role || 'system',
      action,
      entityType,
      entityId: entityId ? entityId.toString() : '',
      status,
      ipAddress,
      details,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write audit log:', err.message);
  }
}

export async function createNotification({ userId, type, title, message, link = '', metadata = {} }) {
  if (!userId) return null;
  try {
    const notification = await Notification.create({
      userId,
      type,
      title,
      message,
      link,
      metadata,
    });
    emitToUser(userId, 'notification:new', notification);
    return notification;
  } catch (err) {
    console.error('[Notification] Failed to create notification:', err.message);
    return null;
  }
}
