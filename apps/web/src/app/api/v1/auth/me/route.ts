import { ok, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";

export const GET = route(async () => ok(await requireUser()));
