import { Pool } from "pg";
import { env } from "@/lib/env";

const g = globalThis as unknown as { __wajhaPool?: Pool };

export const db = g.__wajhaPool ?? new Pool({ connectionString: env.DATABASE_URL, max: 10 });

if (env.NODE_ENV !== "production") g.__wajhaPool = db;

export const LOCAL_NOW = "(now() AT TIME ZONE 'Europe/Istanbul')";
