// Web key-value storage (used for browser previews; the mobile apps use kv.ts).
export async function getJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export async function setJSON(key: string, value: unknown): Promise<void> {
  window.localStorage.setItem(key, JSON.stringify(value));
}

export async function removeKey(key: string): Promise<void> {
  window.localStorage.removeItem(key);
}
