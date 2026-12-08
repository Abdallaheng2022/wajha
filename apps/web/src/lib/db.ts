import { Pool } from "pg";

const g = globalThis as unknown as { __subePool?: Pool };

export const db =
  g.__subePool ??
  new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

if (process.env.NODE_ENV !== "production") g.__subePool = db;

export const LOCAL_NOW = "(now() AT TIME ZONE 'Europe/Istanbul')";
