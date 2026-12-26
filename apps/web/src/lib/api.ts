import { supabase } from "./supabase";

/** Empty locally (Vite proxies /api to the API); the API's deployed origin in production. */
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Calls the Medisina API with the signed-in user's Supabase JWT.
 * Errors arrive as `{ error, code }` (see ApiError in @medisina/shared).
 *
 *   const { orders } = await api<{ orders: Order[] }>('/orders');
 *   await api('/pings', { body: { inventory_id } });   // body => POST
 */
export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  if (!supabase)
    throw new ApiRequestError(
      0,
      "NOT_LIVE",
      "Supabase is not configured (see apps/web/.env.example)",
    );

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`${BASE}/api${path}`, {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: {
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(res.status, json?.code ?? "UNKNOWN", json?.error ?? res.statusText);
  }
  return json as T;
}

/**
 * Uploads an image to the private `medisina-uploads` bucket via POST /uploads
 * and resolves to the storage path to save on the order/inventory row.
 * `kind` gates access: `reseta` (patient uploads) or `stock-photos` (botica).
 */
export async function uploadImage(file: File, kind: "reseta" | "stock-photos"): Promise<string> {
  if (!supabase)
    throw new ApiRequestError(
      0,
      "NOT_LIVE",
      "Supabase is not configured (see apps/web/.env.example)",
    );

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const form = new FormData();
  form.append("file", file);
  form.append("kind", kind);

  const res = await fetch(`${BASE}/api/uploads`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(res.status, json?.code ?? "UNKNOWN", json?.error ?? res.statusText);
  }
  return (json as { path: string }).path;
}

/** Resolves a stored image path to a short-lived signed URL (GET /uploads). */
export async function signedImageUrl(path: string): Promise<string> {
  if (!supabase)
    throw new ApiRequestError(
      0,
      "NOT_LIVE",
      "Supabase is not configured (see apps/web/.env.example)",
    );

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`${BASE}/api/uploads?path=${encodeURIComponent(path)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiRequestError(res.status, json?.code ?? "UNKNOWN", json?.error ?? res.statusText);
  }
  return (json as { url: string }).url;
}
