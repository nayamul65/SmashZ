export const ADMIN_PIN_STORAGE_KEY = 'smashz-admin-pin';
export const ADMIN_UNLOCK_KEY = 'smashz-admin-unlocked';

export function getDefaultCommitteePin(): string {
  const envPin = String(import.meta.env.VITE_COMMITTEE_PIN || '2580').trim();
  return /^\d{4}$/.test(envPin) ? envPin : '2580';
}

export function getActiveAdminPin(): string {
  try {
    const custom = localStorage.getItem(ADMIN_PIN_STORAGE_KEY)?.trim() ?? '';
    if (/^\d{4}$/.test(custom)) return custom;
  } catch {
    // Ignore storage errors
  }
  return getDefaultCommitteePin();
}

export function saveCustomAdminPin(pin: string): void {
  const clean = pin.trim();
  if (!/^\d{4}$/.test(clean)) {
    throw new Error('PIN must be exactly 4 digits.');
  }
  localStorage.setItem(ADMIN_PIN_STORAGE_KEY, clean);
}
