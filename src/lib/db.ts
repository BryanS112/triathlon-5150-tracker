import postgres from "postgres";

const DEFAULT_DATABASE_URL =
  "postgresql://postgres@localhost:5432/triathlon_5150";

export function getDatabaseUrl(): string {
  return (process.env.DATABASE_URL || DEFAULT_DATABASE_URL).trim();
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL || DEFAULT_DATABASE_URL);
}

function isLocalHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === "localhost" || h === "127.0.0.1" || h === "::1";
}

function parseConnectionParams(urlStr: string) {
  let host = "localhost";
  let port = 5432;
  let username = "postgres";
  let password = "";
  let database = "triathlon_5150";

  const match = urlStr.match(
    /^postgres(?:ql)?:\/\/([^:]+):(.*)@([^:/?]+)(?::(\d+))?\/([^?]+)/i
  );
  if (match) {
    const [, rawUser, rawPass, rawHost, portStr, rawDb] = match;
    try {
      password = decodeURIComponent(rawPass);
    } catch {
      password = rawPass;
    }
    host = rawHost.trim();
    port = portStr ? Number(portStr) : 5432;
    username = decodeURIComponent(rawUser).trim();
    database = decodeURIComponent(rawDb).trim();
  } else {
    const parsed = new URL(urlStr);
    host = parsed.hostname || "localhost";
    port = parsed.port ? Number(parsed.port) : 5432;
    username = decodeURIComponent(parsed.username || "postgres");
    password = decodeURIComponent(parsed.password || "");
    database = decodeURIComponent(
      parsed.pathname.replace(/^\//, "") || "triathlon_5150"
    );
  }

  // En entornos serverless IPv4 (como Vercel), el host directo db.<ref>.supabase.co
  // solo resuelve IPv6 (AAAA) y queda colgado. Redirigir automáticamente al Transaction Pooler IPv4 (:6543).
  const directSupaMatch = host.match(/^db\.([a-z0-9]+)\.supabase\.co$/i);
  if (directSupaMatch) {
    const projectRef = directSupaMatch[1];
    host =
      process.env.SUPABASE_POOLER_HOST?.trim() ||
      "aws-1-us-east-2.pooler.supabase.com";
    port = 6543;
    if (username === "postgres") {
      username = `postgres.${projectRef}`;
    }
  } else if (host.includes("pooler.supabase.com")) {
    // Si usa Session Pooler (:5432) en serverless, pasar a Transaction Pooler (:6543) para no agotar conexiones
    if (port === 5432 && process.env.VERCEL) {
      port = 6543;
    }
  }

  return { host, port, username, password, database };
}

function createSqlClient() {
  const params = parseConnectionParams(getDatabaseUrl());
  const remote = !isLocalHost(params.host);

  return postgres({
    host: params.host,
    port: params.port,
    username: params.username,
    password: params.password,
    database: params.database,
    ssl: remote ? { rejectUnauthorized: false } : false,
    prepare: false,
    fetch_types: false,
    max: remote ? 3 : 10,
    idle_timeout: remote ? 5 : 20,
    max_lifetime: 180,
    connect_timeout: 5,
    // Timeouts adicionales soportados en runtime por postgres v4 para evitar cuelgues de 300s
    ...({
      query_timeout: 8,
      queue_timeout: 5,
    } as Record<string, unknown>),
    types: {
      // OID 1082 = DATE -> mantener siempre como string "YYYY-MM-DD"
      date: {
        to: 1082,
        from: [1082],
        serialize: (value: string) => value,
        parse: (value: string) => value,
      },
      // OID 1700 = NUMERIC -> convertir a number de JS
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (value: number | string) => String(value),
        parse: (value: string) => Number(value),
      },
      // OID 1114 / 1184 = TIMESTAMP / TIMESTAMPTZ -> string ISO
      timestamptz: {
        to: 1184,
        from: [1114, 1184],
        serialize: (value: string | Date) =>
          value instanceof Date ? value.toISOString() : value,
        parse: (value: string) => new Date(value).toISOString(),
      },
    },
  });
}

const globalForDb = globalThis as unknown as {
  __triathlonSql?: ReturnType<typeof createSqlClient>;
};

export const sql = globalForDb.__triathlonSql ?? createSqlClient();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__triathlonSql = sql;
}
