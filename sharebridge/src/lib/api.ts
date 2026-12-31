import type { FieldErrors } from './validation';

export type Result<T> = { ok: true; data: T } | { ok: false; code: string; fields: FieldErrors };

/** Talks to the server and never throws: a lost connection becomes the code "network". */
export async function call<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: unknown): Promise<Result<T>> {
  try {
    const isForm = body instanceof FormData;
    const res = await fetch(url, {
      method,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.ok) return { ok: true, data: data as T };
    return { ok: false, code: String(data.error ?? 'server'), fields: (data.fields ?? {}) as FieldErrors };
  } catch {
    return { ok: false, code: 'network', fields: {} };
  }
}
