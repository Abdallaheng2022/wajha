import { z } from "zod";
import { assertSameOrigin, HttpError, ok, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { importBranches } from "@/server/services/imports.service";

const MAX_BYTES = 2 * 1024 * 1024;
const Fields = z.object({ brand_id: z.uuid(), apply: z.enum(["true", "false"]).default("false") });

/** multipart/form-data: file (.xlsx), brand_id, apply ("false" = preview only). */
export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const form = await req.formData().catch(() => { throw new HttpError(400, "invalid_input", "أرسل الملف كـ multipart/form-data"); });
  const { brand_id, apply } = parse(Fields, { brand_id: form.get("brand_id"), apply: form.get("apply") ?? undefined });
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new HttpError(400, "invalid_input", "اختر ملف Excel");
  if (file.size > MAX_BYTES) throw new HttpError(400, "invalid_file", "حجم الملف أكبر من 2 ميغابايت");
  return ok(await importBranches(user, brand_id, await file.arrayBuffer(), apply === "true"));
});
