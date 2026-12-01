import postgres from "postgres";

const DEFAULT_DATABASE_URL =
  "postgresql://postgres@localhost:5432/triathlon_5150";

export function getDatabaseUrl(): string {
  return process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL || DEFAULT_DATABASE_URL);
}

function parseConnectionParams(urlStr: string) {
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
    database: decodeURIComponent(
      parsed.pathname.replace(/^\//, "") || "triathlon_5150"
    ),
  };
}

function isLocalHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === "localhost" || h === "127.0.0.1" || h === "::1";
}

function createSqlClient() {
  const url = getDatabaseUrl();
  const params = parseConnectionParams(url);
  const remote = !isLocalHost(params.host);
  const isPooler =
    params.host.includes("pooler.supabase.com") || params.port === 6543;

  return postgres({
    host: params.host,
    port: params.port,
    username: params.username,
    password: params.password,
    database: params.database,
    ssl: remote ? "require" : false,
    prepare: isPooler ? false : true,
    max: remote ? 3 : 10,
    idle_timeout: remote ? 10 : 20,
    max_lifetime: 300,
    connect_timeout: 8,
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
