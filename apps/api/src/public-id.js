import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LENGTH = 24;

export function generatePublicId() {
  const bytes = randomBytes(LENGTH);
  let id = '';
  for (let i = 0; i < LENGTH; i++) id += ALPHABET[bytes[i] % ALPHABET.length];
  return id;
}

export function buildQrPayload({ publicId, eventId }) {
  return JSON.stringify({ t: 'badge', id: publicId, e: eventId });
}

export function parseQrPayload(raw) {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj.t !== 'badge' || typeof obj.id !== 'string') return null;
      return { publicId: obj.id, eventId: obj.e ?? null };
    } catch {
      return null;
    }
  }
  return { publicId: trimmed, eventId: null };
}
