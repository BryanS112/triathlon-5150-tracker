import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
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

const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://postgres@localhost:5432/triathlon_5150";
const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
  .trim()
  .replace(/\/+$/, "");
const SUPABASE_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ""
).trim();

const FALLBACK_ATHLETE_ID = "00000000-0000-4000-8000-000000005150";
const FALLBACK_ATHLETE_EMAIL = "brayan.sandoval@local.5150";

function buildHeaders(extra = {}) {
  const headers = {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json",
    ...extra,
  };
  if (SUPABASE_KEY.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  }
  return headers;
}

async function supabaseUpsert(table, rows, onConflict) {
  if (!rows || rows.length === 0) return { ok: true, count: 0 };
  const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${qs}`, {
    method: "POST",
    headers: buildHeaders({
      Prefer: "resolution=merge-duplicates,return=minimal",
    }),
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, status: res.status, error: text.slice(0, 240) };
  }
  return { ok: true, count: rows.length };
}

async function supabaseCount(table) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=id&limit=1`, {
    method: "GET",
    headers: buildHeaders({ Prefer: "count=exact" }),
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, status: res.status, error: text.slice(0, 180) };
  }
  const cr = res.headers.get("content-range") || "";
  const total = cr.includes("/") ? cr.split("/")[1] : "?";
  return { ok: true, count: Number(total) };
}

async function main() {
  const sql = postgres(DATABASE_URL, {
    max: 1,
    connect_timeout: 10,
    onnotice: () => {},
    types: {
      date: {
        to: 1082,
        from: [1082],
        serialize: (v) => v,
        parse: (v) => v,
      },
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (v) => String(v),
        parse: (v) => Number(v),
      },
      timestamptz: {
        to: 1184,
        from: [1114, 1184],
        serialize: (v) => (v instanceof Date ? v.toISOString() : v),
        parse: (v) => new Date(v).toISOString(),
      },
    },
  });

  let backup;
  let userId = FALLBACK_ATHLETE_ID;

  try {
    const users = await sql`select id, email from public.users order by created_at asc limit 1`;
    if (users[0]) userId = users[0].id;

    const [
      profiles,
      training_phases,
      planned_sessions,
      completed_activities,
      daily_wellness,
      training_zones,
      gym_exercises,
      strength_sets,
    ] = await Promise.all([
      sql`select * from public.profiles where id = ${userId} limit 1`,
      sql`select * from public.training_phases where user_id = ${userId} order by phase_order asc`,
      sql`select * from public.planned_sessions where user_id = ${userId} order by scheduled_date asc`,
      sql`select * from public.completed_activities where user_id = ${userId} order by activity_date desc`,
      sql`select * from public.daily_wellness where user_id = ${userId} order by log_date desc`,
      sql`select * from public.training_zones where user_id = ${userId} order by discipline asc`,
      sql`select * from public.gym_exercises where user_id = ${userId} or user_id is null order by created_at asc`,
      sql`select * from public.strength_sets where user_id = ${userId} order by created_at asc`,
    ]);

    backup = {
      version: 1,
      app: "triathlon-5150-tracker",
      exportedAt: new Date().toISOString(),
      athlete: profiles[0] ?? null,
      training_phases,
      planned_sessions,
      completed_activities,
      daily_wellness,
      training_zones,
      gym_exercises,
      strength_sets,
    };

    const backupDir = path.join(ROOT_DIR, "backups");
    fs.mkdirSync(backupDir, { recursive: true });
    const backupFile = path.join(backupDir, "triathlon-5150-backup.json");
    fs.writeFileSync(backupFile, JSON.stringify(backup, null, 2), "utf8");

    console.log(`✓ Respaldo local exportado: ${backupFile}`);
    console.log(
      `  Resumen local -> phases=${training_phases.length}, planned_sessions=${planned_sessions.length}, completed_activities=${completed_activities.length}, daily_wellness=${daily_wellness.length}, training_zones=${training_zones.length}, gym_exercises=${gym_exercises.length}, strength_sets=${strength_sets.length}`
    );
  } finally {
    await sql.end();
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error("❌ Faltan NEXT_PUBLIC_SUPABASE_URL o clave publicable en .env.local");
    process.exit(1);
  }

  console.log(`\n🚀 Sincronizando hacia Supabase (${SUPABASE_URL})...`);

  const userRes = await supabaseUpsert(
    "users",
    [{ id: userId, email: FALLBACK_ATHLETE_EMAIL, password_hash: "single-athlete-local" }],
    "id"
  );
  if (!userRes.ok && userRes.status !== 404) {
    console.warn(`  ⚠️ users: ${userRes.status} ${userRes.error}`);
  } else if (userRes.status === 404) {
    console.log("  ℹ️ users: tabla no presente en Supabase (se omite si usa auth.users)");
  }

  const profileRow = {
    id: userId,
    full_name: backup.athlete?.full_name || "Brayan Sandoval",
    target_race_name: backup.athlete?.target_race_name || "5150 Cartagena",
    target_race_date: backup.athlete?.target_race_date || "2027-09-05",
    weight_kg: backup.athlete?.weight_kg ?? 68,
    height_cm: backup.athlete?.height_cm ?? 170,
    weight_is_confirmed: backup.athlete?.weight_is_confirmed ?? false,
  };

  const syncPlan = [
    { table: "profiles", rows: [profileRow], conflict: "id" },
    { table: "training_phases", rows: backup.training_phases, conflict: "id" },
    { table: "planned_sessions", rows: backup.planned_sessions, conflict: "id" },
    { table: "training_zones", rows: backup.training_zones, conflict: "user_id,discipline" },
    {
      table: "completed_activities",
      rows: backup.completed_activities.map(({ session_load: _omit, ...rest }) => {
        void _omit;
        return rest;
      }),
      conflict: "id",
    },
    { table: "gym_exercises", rows: backup.gym_exercises, conflict: "id" },
    { table: "strength_sets", rows: backup.strength_sets, conflict: "id" },
    { table: "daily_wellness", rows: backup.daily_wellness, conflict: "user_id,log_date" },
  ];

  let allOk = true;
  for (const step of syncPlan) {
    const res = await supabaseUpsert(step.table, step.rows, step.conflict);
    if (!res.ok) {
      allOk = false;
      console.error(`  ❌ ${step.table}: ERROR ${res.status} -> ${res.error}`);
    } else {
      console.log(`  ✓ ${step.table}: ${res.count} filas sincronizadas`);
    }
  }

  console.log("\n=== CONTEO ACTUAL EN SUPABASE ===");
  for (const step of syncPlan) {
    const c = await supabaseCount(step.table);
    if (c.ok) {
      console.log(`  ${step.table}: ${c.count}`);
    } else {
      console.log(`  ${step.table}: ERROR ${c.status} (${c.error})`);
    }
  }

  if (!allOk) {
    process.exitCode = 1;
  }
}

await main();
