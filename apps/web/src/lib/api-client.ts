import type { ApiErrorBody, ListResponse } from "@/types/api";
import type { BranchHit, EventType } from "@/types/branch";

const BASE = "/api/v1";

export class ApiClientError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiClientError(res.status, body?.error.code ?? "network", body?.error.message ?? "تعذّر الاتصال بالخادم");
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export type SearchParams = { q: string; lat?: number; lng?: number; openNow?: boolean; page?: number; limit?: number };

export function searchBranches(p: SearchParams) {
  const qs = new URLSearchParams({ q: p.q, lang: "ar", page: String(p.page ?? 1), limit: String(p.limit ?? 100) });
  if (p.lat != null && p.lng != null) { qs.set("lat", String(p.lat)); qs.set("lng", String(p.lng)); }
  if (p.openNow) qs.set("open_now", "1");
  return request<ListResponse<BranchHit>>(`/search?${qs}`);
}

/** Fire-and-forget analytics; survives page navigation thanks to sendBeacon. */
export function trackEvent(type: EventType, branch_id: string) {
  const body = JSON.stringify({ type, branch_id });
  if (!navigator.sendBeacon?.(`${BASE}/events`, new Blob([body], { type: "application/json" })))
    fetch(`${BASE}/events`, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true })
      .catch(() => {});
}
