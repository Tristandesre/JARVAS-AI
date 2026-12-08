// Lightweight session-aware API helper for cross-origin iframe resilience
// Stores the server-signed owner token strictly in memory (never localStorage)

let inMemorySessionToken: string | null = null;
let sessionPromise: Promise<string | null> | null = null;

export async function ensureOwnerSession(): Promise<string | null> {
  if (inMemorySessionToken) return inMemorySessionToken;
  if (sessionPromise) return sessionPromise;

  sessionPromise = fetch('/api/session', { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data?.sessionToken) {
        inMemorySessionToken = String(data.sessionToken);
      }
      return inMemorySessionToken;
    })
    .catch(() => null)
    .finally(() => {
      sessionPromise = null;
    });

  return sessionPromise;
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await ensureOwnerSession();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has('x-jarvas-session')) {
    headers.set('x-jarvas-session', token);
  }
  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}

export function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read media file'));
    reader.readAsDataURL(file);
  });
}
