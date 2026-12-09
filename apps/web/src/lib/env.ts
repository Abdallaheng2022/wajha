import { z } from "zod";

/** Server-only environment, validated once at startup. Fails fast with a clear message. */
const Schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.url(),
  MEILI_URL: z.url().default("http://localhost:7700"),
  MEILI_MASTER_KEY: z.string().min(1),
  REDIS_URL: z.url().default("redis://localhost:6390"),
  OVERPASS_URL: z.url().default("https://overpass-api.de/api/interpreter"),
});

const parsed = Schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment variables (see apps/web/.env.local):\n${issues}`);
}

export const env = parsed.data;
