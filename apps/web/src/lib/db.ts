import { Pool } from "pg";

const g = globalThis as unknown as { __wajhaPool?: Pool };

export const db =
  g.__wajhaPool ??
  new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

if (process.env.NODE_ENV !== "production") g.__wajhaPool = db;

export const LOCAL_NOW = "(now() AT TIME ZONE 'Europe/Istanbul')";
