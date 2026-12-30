import crypto from 'crypto';
import QRCode from 'qrcode';

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function generateCollectionQR(payloadSummary = {}) {
  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const shortCode = `RC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  // QR contains ONLY the opaque one-time token (no private user data!)
  const qrPayload = JSON.stringify({
    v: 1,
    t: rawToken,
    c: shortCode,
    ref: payloadSummary.itemCode || '',
  });

  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0A2540',
      light: '#FFFFFF',
    },
  });

  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48-hour expiry

  return { rawToken, tokenHash, shortCode, qrDataUrl, expiresAt };
}
