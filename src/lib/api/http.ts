import { Platform } from 'react-native';

// Generic client name only; no user data is ever sent in headers.
const USER_AGENT = 'NutriTrack/1.0 (mobile app)';

export class HttpError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

interface Options {
  method?: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch + JSON with timeout and exponential backoff for busy public APIs. */
export async function fetchJson<T>(url: string, opts: Options = {}): Promise<T> {
  const { retries = 2, timeoutMs = 20000 } = opts;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
      // Browsers forbid setting User-Agent; native apps should identify themselves.
      if (Platform.OS !== 'web') headers['User-Agent'] = USER_AGENT;
      const res = await fetch(url, {
        method: opts.method ?? 'GET',
        body: opts.body,
        headers,
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) throw new HttpError(`HTTP ${res.status}`, res.status);
      try {
        return JSON.parse(text) as T;
      } catch {
        // Overloaded services sometimes answer 200 with an HTML error page.
        throw new HttpError('Service temporarily unavailable');
      }
    } catch (e) {
      lastError = e;
      const status = e instanceof HttpError ? e.status : undefined;
      if (status && status >= 400 && status < 500 && status !== 429) break;
      if (attempt < retries) await sleep(800 * 2 ** attempt);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network error');
}
