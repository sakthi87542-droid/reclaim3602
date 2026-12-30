let ioInstance = null;

export function initSocket(io) {
  ioInstance = io;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

export function emitToRole(role, event, payload) {
  if (!ioInstance || !role) return;
  ioInstance.to(`role:${role}`).emit(event, payload);
}

export function emitToInstitution(institutionId, event, payload) {
  if (!ioInstance || !institutionId) return;
  ioInstance.to(`institution:${institutionId.toString()}`).emit(event, payload);
}

export function broadcastDashboardUpdate(topic = 'general') {
  if (!ioInstance) return;
  ioInstance.emit('dashboard:update', { topic, timestamp: new Date().toISOString() });
}
