import crypto from 'crypto';
import { CustodyHistory } from '../models/index.js';

export async function recordCustodyEvent({
  foundItem,
  eventType,
  eventTitle,
  previousCustodian = null,
  newCustodian = null,
  newCustodianName = '',
  institution,
  transferLocation,
  transferReason,
  responsibleStaff,
  confirmationStatus = 'confirmed',
  idempotencyKey = undefined,
}) {
  if (idempotencyKey) {
    const existing = await CustodyHistory.findOne({ idempotencyKey });
    if (existing) return existing;
  }

  // Link to the latest event for tamper-evident hash chain
  const lastEvent = await CustodyHistory.findOne({ foundItemId: foundItem._id })
    .sort({ serverTimestamp: -1, createdAt: -1 })
    .select('recordHash');

  const previousHash = lastEvent?.recordHash || 'GENESIS';
  const eventId = `CUS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const event = await CustodyHistory.create({
    eventId,
    foundItemId: foundItem._id,
    itemCode: foundItem.itemCode,
    eventType,
    eventTitle,
    previousCustodianId: previousCustodian?._id || null,
    previousCustodianName: previousCustodian?.fullName || 'N/A',
    newCustodianId: newCustodian?._id || null,
    newCustodianName: newCustodianName || newCustodian?.fullName || institution?.name || 'Institution Custody',
    institutionId: institution._id,
    institutionName: institution.name,
    transferLocation,
    transferReason,
    responsibleStaffId: responsibleStaff._id,
    responsibleStaffName: responsibleStaff.fullName,
    confirmationStatus,
    idempotencyKey,
    previousHash,
  });

  return event;
}
