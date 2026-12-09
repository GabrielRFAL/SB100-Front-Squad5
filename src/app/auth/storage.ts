export const AUTH_TOKEN_STORAGE_KEY = 'sb100_auth_token';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getStoredAuthToken(storage: StorageLike | null = getDefaultStorage()): string | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  }
}

export function saveStoredAuthToken(
  token: string,
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim());
    return true;
  } catch {
    return false;
  }
}

export function clearStoredAuthToken(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignora falha de armazenamento.
  }
}
