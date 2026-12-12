import oracledb from "oracledb";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

let pool: oracledb.Pool | undefined;
let creatingPool: Promise<oracledb.Pool> | undefined;

export function loadEnv(): void {
  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
    if (!process.env[key]) process.env[key] = value;
  }
}

export async function getPool(): Promise<oracledb.Pool> {
  if (pool) return pool;
  if (creatingPool) return creatingPool;

  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const connectString = process.env.DB_CONNECT_STRING;
  const missing: string[] = [];
  if (!user) missing.push("DB_USER");
  if (!password) missing.push("DB_PASSWORD");
  if (!connectString) missing.push("DB_CONNECT_STRING");
  if (missing.length) throw new Error(`Missing database configuration: ${missing.join(", ")}`);
  if (!user || !password || !connectString) throw new Error("Database configuration is incomplete.");

  creatingPool = oracledb.createPool({
    user,
    password,
    connectString,
    poolMin: 1,
    poolMax: 6,
    poolIncrement: 1,
    poolTimeout: 60,
  }).then((created) => {
    pool = created;
    return created;
  }).finally(() => {
    creatingPool = undefined;
  });
  return creatingPool;
}

export async function withConnection<T>(
  action: (connection: oracledb.Connection) => Promise<T>,
): Promise<T> {
  const connection = await (await getPool()).getConnection();
  try {
    return await action(connection);
  } finally {
    await connection.close();
  }
}

export async function withTransaction<T>(
  action: (connection: oracledb.Connection) => Promise<T>,
): Promise<T> {
  return withConnection(async (connection) => {
    try {
      const result = await action(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  });
}

export function rowsAsObjects(rows: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => {
    const record = row as Record<string, unknown>;
    return Object.fromEntries(Object.entries(record).map(([key, value]) => [key.toLowerCase(), value]));
  });
}

export async function closePool(): Promise<void> {
  if (!pool) return;
  const current = pool;
  pool = undefined;
  await current.close(5);
}

export { oracledb };
