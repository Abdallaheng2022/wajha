import type { ApiErrorBody, ItemResponse, ListResponse } from "@/types/api";
import type { ManagedBranch, SessionUser } from "@/types/auth";
import type { BranchHit, EventType } from "@/types/branch";
import type { BrandOption, ImportPreview } from "@/types/import";
import type { Schedule } from "@/types/hours";
import type { Locality } from "@/types/locality";
import type { Offer, OfferInput } from "@/types/offer";
import type { ApprovedClaim, BrandClaim, ClaimableBrand, ClaimInput, ClaimSetup, ClaimStatus } from "@/types/claim";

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

export const searchLocalities = (q: string) =>
  request<ListResponse<Locality>>(`/localities?${new URLSearchParams({ q })}`);

/** Fire-and-forget analytics; survives page navigation thanks to sendBeacon. */
export function trackEvent(type: EventType, branch_id: string) {
  const body = JSON.stringify({ type, branch_id });
  if (!navigator.sendBeacon?.(`${BASE}/events`, new Blob([body], { type: "application/json" })))
    fetch(`${BASE}/events`, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true })
      .catch(() => {});
}

// ---- Auth & dashboard ----

const json = (method: string, body: unknown): RequestInit =>
  ({ method, body: JSON.stringify(body), headers: { "content-type": "application/json" } });

export const login = (email: string, password: string) => request<void>("/auth/login", json("POST", { email, password }));
export const logout = () => request<void>("/auth/logout", { method: "POST" });
export const getMe = () => request<ItemResponse<SessionUser>>("/auth/me");
export const listMyBranches = (page = 1, limit = 50) =>
  request<ListResponse<ManagedBranch>>(`/dashboard/branches?page=${page}&limit=${limit}`);
/** Every branch the user manages, page by page (owners of big chains have hundreds). */
export async function listAllMyBranches(): Promise<ManagedBranch[]> {
  const all: ManagedBranch[] = [];
  for (let page = 1; ; page++) {
    const r = await listMyBranches(page, 100);
    all.push(...r.data);
    if (r.data.length < 100 || all.length >= r.meta.total) return all;
  }
}
export type BulkChanges = Partial<Pick<ManagedBranch, "status" | "phone" | "whatsapp">>;
export const bulkUpdateMyBranches = (ids: string[], changes: BulkChanges) =>
  request<ListResponse<ManagedBranch>>("/dashboard/branches", json("PATCH", { ids, changes }));
export const updateMyBranch = (id: string, changes: Partial<ManagedBranch>) =>
  request<ItemResponse<ManagedBranch>>(`/dashboard/branches/${id}`, json("PATCH", changes));

// ---- Excel import ----

export const listImportBrands = () => request<ListResponse<BrandOption>>("/dashboard/brands");
export const importTemplateUrl = (brandId: string) => `${BASE}/dashboard/imports/template?brand_id=${encodeURIComponent(brandId)}`;
export function importBranches(brandId: string, file: File, apply: boolean) {
  const form = new FormData();
  form.set("brand_id", brandId);
  form.set("apply", String(apply));
  form.set("file", file);
  return request<ItemResponse<ImportPreview>>("/dashboard/imports", { method: "POST", body: form });
}

// ---- Opening hours ----

export const getBranchHours = (id: string) => request<ItemResponse<Schedule>>(`/dashboard/branches/${id}/hours`);
export const saveBranchHours = (id: string, schedule: Schedule, applyTo: string[] = []) =>
  request<ItemResponse<{ schedule: Schedule; updated: number }>>(`/dashboard/branches/${id}/hours`,
    json("PUT", { ...schedule, apply_to: applyTo }));

// ---- Offers ----

export const listOffers = (brandId: string, page = 1, limit = 50) =>
  request<ListResponse<Offer>>(`/dashboard/offers?brand_id=${encodeURIComponent(brandId)}&page=${page}&limit=${limit}`);
export const createOffer = (brandId: string, o: OfferInput) =>
  request<ItemResponse<Offer>>("/dashboard/offers", json("POST", { brand_id: brandId, ...o }));
export const updateOffer = (id: string, o: Partial<OfferInput>) =>
  request<ItemResponse<Offer>>(`/dashboard/offers/${id}`, json("PATCH", o));
export const deleteOffer = (id: string) => request<void>(`/dashboard/offers/${id}`, { method: "DELETE" });

// ---- Brand claims ----

export const getClaimableBrand = (slug: string) =>
  request<ItemResponse<ClaimableBrand>>(`/brands/${encodeURIComponent(slug)}`);
export const submitClaim = (c: ClaimInput & { website?: string }) => request<void>("/claims", json("POST", c));
export const getClaimSetup = (token: string) =>
  request<ItemResponse<ClaimSetup>>(`/claims/setup?token=${encodeURIComponent(token)}`);
export const finishClaimSetup = (token: string, password: string | null) =>
  request<ItemResponse<{ signed_in: boolean }>>("/claims/setup", json("POST", { token, password }));
export const listClaims = (status: ClaimStatus, page = 1, limit = 50) =>
  request<ListResponse<BrandClaim>>(`/admin/claims?status=${status}&page=${page}&limit=${limit}`);
export const approveClaim = (id: string) =>
  request<ItemResponse<ApprovedClaim>>(`/admin/claims/${id}/approve`, { method: "POST" });
export const rejectClaim = (id: string) => request<void>(`/admin/claims/${id}/reject`, { method: "POST" });
