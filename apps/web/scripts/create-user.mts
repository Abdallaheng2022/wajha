// Usage: npm run create-user -w @wajha/web -- <email> <password> [--admin] [--brand <slug> --role owner|branch_manager [--branches id1,id2]]
import { hash } from "@node-rs/argon2";
import pg from "pg";

const args = process.argv.slice(2);
const [email, password] = args;
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
if (!email || !password || password.length < 10) {
  console.error("usage: create-user <email> <password(min 10)> [--admin] [--brand slug --role owner|branch_manager --branches a,b]");
  process.exit(1);
}
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const passwordHash = await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
const { rows } = await db.query(
  `INSERT INTO users (email, password_hash, is_admin) VALUES (lower($1), $2, $3)
   ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, is_admin = EXCLUDED.is_admin RETURNING id`,
  [email, passwordHash, args.includes("--admin")],
);
const brand = flag("--brand");
if (brand) {
  const role = flag("--role") ?? "owner";
  const branches = flag("--branches")?.split(",") ?? null;
  const r = await db.query(
    `INSERT INTO memberships (user_id, brand_id, role, branch_ids) SELECT $1, id, $3, $4 FROM brands WHERE slug = $2
     ON CONFLICT (user_id, brand_id) DO UPDATE SET role = EXCLUDED.role, branch_ids = EXCLUDED.branch_ids`,
    [rows[0].id, brand, role, branches],
  );
  if (!r.rowCount) console.error(`brand "${brand}" not found`);
}
console.log("user", email, rows[0].id);
await db.end();
