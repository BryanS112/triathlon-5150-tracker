import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, ".env.local"));
loadEnvFile(path.join(ROOT_DIR, ".env"));

/**
 * Extrae { host, port, username, password, database } soportando
 * contraseñas con caracteres especiales ('.', '@', ':', '#', etc.).
 */
function parseConnectionParams(urlStr) {
  const match = urlStr.match(
    /^postgres(?:ql)?:\/\/([^:]+):(.*)@([^:/?]+)(?::(\d+))?\/([^?]+)/i
  );
  if (match) {
    const [, rawUser, rawPass, host, portStr, rawDb] = match;
    let password = rawPass;
    try {
      password = decodeURIComponent(rawPass);
    } catch {
      password = rawPass;
    }
    return {
      host,
      port: portStr ? Number(portStr) : 5432,
      username: decodeURIComponent(rawUser),
      password,
      database: decodeURIComponent(rawDb),
    };
  }

  const parsed = new URL(urlStr);
  return {
    host: parsed.hostname || "localhost",
    port: parsed.port ? Number(parsed.port) : 5432,
    username: decodeURIComponent(parsed.username || "postgres"),
    password: decodeURIComponent(parsed.password || ""),
    database: decodeURIComponent(parsed.pathname.replace(/^\//, "") || "triathlon_5150"),
  };
}

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgresql://postgres:brayan123.@localhost:5432/triathlon_5150";

if (
  databaseUrl.includes("TU_CLAVE_POSTGRES") ||
  databaseUrl.includes("PEGA_AQUI_TU_CLAVE_DE_POSTGRES")
) {
  console.error(
    "❌ ERROR: Aún tienes un marcador de contraseña en DATABASE_URL dentro de .env.local.\n" +
      "Reemplázalo por la contraseña real de tu usuario 'postgres' local antes de ejecutar npm run db:init."
  );
  process.exit(1);
}

const sqlFilePath = path.join(ROOT_DIR, "db", "init.sql");
if (!fs.existsSync(sqlFilePath)) {
  console.error(`❌ ERROR: No se encontró el archivo ${sqlFilePath}`);
  process.exit(1);
}

const connParams = parseConnectionParams(databaseUrl);

async function ensureDatabaseExists(params) {
  const dbName = params.database;
  if (!dbName || !/^[a-zA-Z0-9_]+$/.test(dbName)) return;

  const adminSql = postgres({
    host: params.host,
    port: params.port,
    username: params.username,
    password: params.password,
    database: "postgres",
    max: 1,
    connect_timeout: 10,
    onnotice: () => {},
  });

  try {
    const existing = await adminSql`
      select 1 from pg_database where datname = ${dbName}
    `;
    if (existing.length === 0) {
      console.log(`📦 Creando base de datos '${dbName}' en PostgreSQL local...`);
      await adminSql.unsafe(`create database "${dbName}"`);
      console.log(`✓ Base de datos '${dbName}' creada.`);
    }
  } finally {
    await adminSql.end();
  }
}

async function main() {
  console.log(
    `🚀 Conectando a PostgreSQL (${connParams.username}@${connParams.host}:${connParams.port}/${connParams.database})...`
  );

  try {
    await ensureDatabaseExists(connParams);
  } catch (err) {
    console.warn(
      "⚠️ Aviso al verificar/crear la base de datos desde 'postgres':",
      err instanceof Error ? err.message : err
    );
  }

  const sql = postgres({
    host: connParams.host,
    port: connParams.port,
    username: connParams.username,
    password: connParams.password,
    database: connParams.database,
    max: 1,
    connect_timeout: 10,
    onnotice: () => {},
  });

  try {
    const schemaSql = fs.readFileSync(sqlFilePath, "utf8");
    await sql.unsafe(schemaSql);
    console.log("✓ Esquema SQL (db/init.sql) aplicado correctamente.");
    console.log(
      "✓ Tablas listas: users, profiles, training_phases, planned_sessions, training_zones, completed_activities (workout_sessions), gym_exercises, strength_sets, daily_wellness (wellness_logs), integration_connections."
    );
  } catch (err) {
    console.error(
      "❌ Error al ejecutar db/init.sql:",
      err instanceof Error ? err.message : err
    );
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

await main();
