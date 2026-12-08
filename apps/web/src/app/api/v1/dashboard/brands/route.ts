import { ok, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { listImportBrands } from "@/server/services/imports.service";

export const GET = route(async () => {
  const user = await requireUser();
  const brands = await listImportBrands(user);
  return ok(brands, { page: 1, limit: brands.length, total: brands.length });
});
