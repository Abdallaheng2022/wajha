export type PageMeta = { page: number; limit: number; total: number };
export type ListResponse<T> = { data: T[]; meta: PageMeta };
export type ItemResponse<T> = { data: T };
export type ApiErrorBody = { error: { code: string; message: string; details?: unknown } };
