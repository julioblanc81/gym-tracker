import { migrateState } from './model.js';
import { APP_VERSION } from './defaults.js';
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export function exportBackup(state, now = new Date()) {
  return JSON.stringify({ format: 'gym-tracker-backup', appVersion: APP_VERSION, exportedAt: now.toISOString(), data: state }, null, 2);
}
export function parseBackup(raw) {
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES) throw new Error('El respaldo supera el máximo de 10 MB.');
  let envelope;
  try { envelope = JSON.parse(raw); } catch { throw new Error('El archivo no contiene JSON válido.'); }
  if (envelope?.format !== 'gym-tracker-backup' || !envelope.data) throw new Error('Este archivo no es un respaldo de Gym Tracker.');
  return migrateState(envelope.data);
}
