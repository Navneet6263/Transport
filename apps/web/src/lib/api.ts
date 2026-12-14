/** Thin fetch wrapper for the NestJS API (proxied at /api by next.config.ts). */

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
}

export function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const qs = params.toString();
  return `/api${path}${qs ? `?${qs}` : ''}`;
}

export async function api<T = unknown>(path: string, { method = 'GET', body, query }: Options = {}): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(buildUrl(path, query), {
    method,
    credentials: 'same-origin',
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (res.status === 401 && typeof window !== 'undefined' && path !== '/auth/login') {
    // Clear the stale cookie first, otherwise middleware would bounce /login back to /dashboard.
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    throw new ApiError('Session expired', 401);
  }
  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const data = text ? safeJson(text) : undefined;
  if (!res.ok) throw new ApiError(errorMessage(data, res.status), res.status);
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Nest validation errors come as { message: string | string[] }. Show the first one. */
function errorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const m = (data as { message: unknown }).message;
    if (Array.isArray(m) && m.length) return String(m[0]);
    if (typeof m === 'string') return m;
  }
  if (status === 403) return 'You do not have permission to do this';
  if (status >= 500) return 'Something went wrong on the server. Please try again.';
  return 'Request failed';
}

/** Open a file endpoint (PDF / Excel) – uses the session cookie, so a plain link works. */
export function fileUrl(path: string, query?: Query): string {
  return buildUrl(path, query);
}
