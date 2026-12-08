// Native key-value storage backed by SQLite (stays on the device).
import Storage from 'expo-sqlite/kv-store';

export async function getJSON<T>(key: string): Promise<T | null> {
  const raw = await Storage.getItem(key);
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setJSON(key: string, value: unknown): Promise<void> {
  await Storage.setItem(key, JSON.stringify(value));
}

export async function removeKey(key: string): Promise<void> {
  await Storage.removeItem(key);
}
