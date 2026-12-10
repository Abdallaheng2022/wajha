import { z } from "zod";

/** Server-only environment, validated once at startup. Fails fast with a clear message. */
const Schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.url(),
  MEILI_URL: z.url().default("http://localhost:7700"),
  MEILI_MASTER_KEY: z.string().min(1),
  REDIS_URL: z.url().default("redis://localhost:6390"),
  // Outgoing mail (any SMTP provider, e.g. smtp://user:pass@host:587). Unset = links are only shown to the admin.
  SMTP_URL: z.url().optional(),
  MAIL_FROM: z.string().min(3).default("Wajha <no-reply@wajha.local>"),
  OVERPASS_URL: z.url().default("https://overpass-api.de/api/interpreter"),
});

const parsed = Schema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment variables (see apps/web/.env.local):\n${issues}`);
}

export const env = parsed.data;
