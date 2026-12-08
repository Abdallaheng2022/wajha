import { NextResponse } from "next/server";
import { z } from "zod";
import type { ApiErrorBody, PageMeta } from "@/types/api";

/** Throw from any layer; route() turns it into the standard error body. */
export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

export const ok = <T>(data: T, meta?: PageMeta, status = 200) =>
  NextResponse.json(meta ? { data, meta } : { data }, { status });

export const noContent = () => new NextResponse(null, { status: 204 });

export function fail(status: number, code: string, message: string, details?: unknown) {
  const body: ApiErrorBody = { error: { code, message, ...(details !== undefined && { details }) } };
  return NextResponse.json(body, { status });
}

/** Validate input with Zod; on failure throws a 400 with field errors. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const r = schema.safeParse(input);
  if (!r.success) throw new HttpError(400, "invalid_input", "المدخلات غير صحيحة", z.flattenError(r.error).fieldErrors);
  return r.data;
}

/** Wraps a route handler: known errors keep their status, unknown ones become a 500 without leaking details. */
export function route<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.code, e.message, e.details);
      console.error(e);
      return fail(500, "internal_error", "حدث خطأ غير متوقع");
    }
  };
}

/** Shared pagination query fields: page from 1, limit 1–100 (default 20). */
export const Pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** CSRF defence-in-depth for cookie-authenticated mutations: the Origin must match this host. */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || new URL(origin).host !== host) throw new HttpError(403, "bad_origin", "طلب من مصدر غير مسموح");
}
