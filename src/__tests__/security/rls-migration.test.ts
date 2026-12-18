import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const rlsSql = fs.readFileSync(
  path.join(ROOT, "supabase/migrations/004_auth_rls.sql"),
  "utf8"
);
const rebindSql = fs.readFileSync(
  path.join(ROOT, "scripts/rebind-auth-user.sql"),
  "utf8"
);

const DOMAIN_TABLES = [
  "profiles",
  "training_phases",
  "planned_sessions",
  "completed_activities",
  "gym_exercises",
  "strength_sets",
  "daily_wellness",
  "training_zones",
  "integration_connections",
];

describe("Migración 004_auth_rls.sql — Contratos RLS y privilegios mínimos", () => {
  it("se ejecuta dentro de una transacción explícita begin/commit", () => {
    expect(rlsSql).toMatch(/\bbegin;/i);
    expect(rlsSql).toMatch(/\bcommit;/i);
  });

  it("revoca acceso del rol anon en esquema, tablas, secuencias, funciones y privilegios por defecto", () => {
    expect(rlsSql).toMatch(/revoke usage on schema public from anon/i);
    expect(rlsSql).toMatch(/revoke all on all tables in schema public from anon/i);
    expect(rlsSql).toMatch(/revoke all on all sequences in schema public from anon/i);
    expect(rlsSql).toMatch(/revoke execute on all functions in schema public from anon/i);
    expect(rlsSql).toMatch(/alter default privileges in schema public revoke all on tables from anon/i);
  });

  it("habilita RLS en todas las 9 tablas de dominio", () => {
    for (const table of DOMAIN_TABLES) {
      const pattern = new RegExp(
        `alter table public\\.${table} enable row level security`,
        "i"
      );
      expect(rlsSql).toMatch(pattern);
    }
  });

  it("purga políticas heredadas en pg_policies antes de crear políticas auth.uid()", () => {
    expect(rlsSql).toMatch(/from pg_policies/i);
    expect(rlsSql).toMatch(/drop policy if exists/i);
    expect(rlsSql).toMatch(/using \(id = auth\.uid\(\)\)/i);
    expect(rlsSql).toMatch(/with check \(id = auth\.uid\(\)\)/i);
    expect(rlsSql).toMatch(/using \(user_id = auth\.uid\(\)\)/i);
    expect(rlsSql).toMatch(/with check \(user_id = auth\.uid\(\)\)/i);
  });

  it("restringe access_token y refresh_token de integration_connections al cliente authenticated", () => {
    expect(rlsSql).toMatch(
      /revoke all on public\.integration_connections from anon, authenticated/i
    );
    const grantMatch = rlsSql.match(
      /grant select \(([^)]+)\)[\s\S]*?on public\.integration_connections to authenticated/i
    );
    expect(grantMatch).not.toBeNull();
    const grantedCols = grantMatch?.[1] ?? "";
    expect(grantedCols).not.toMatch(/access_token/i);
    expect(grantedCols).not.toMatch(/refresh_token/i);
  });

  it("endurece vistas heredadas con security_invoker = true y bloquea public.users si existe", () => {
    expect(rlsSql).toMatch(/set \(security_invoker = true\)/i);
    expect(rlsSql).toMatch(/to_regclass\('public\.users'\)/i);
    expect(rlsSql).toMatch(/revoke all on public\.users from anon, authenticated/i);
    expect(rlsSql).toMatch(/alter table public\.users enable row level security/i);
  });
});

describe("Script scripts/rebind-auth-user.sql — Integridad referencial y colisiones UNIQUE", () => {
  it("es transaccional y falla de forma segura si no se reemplazó el correo marcador", () => {
    expect(rebindSql).toMatch(/\bbegin;/i);
    expect(rebindSql).toMatch(/\bcommit;/i);
    expect(rebindSql).toMatch(/raise exception.*TU_EMAIL_EN_SUPABASE_AUTH/i);
  });

  it("preserva weight_is_confirmed en profiles y resuelve colisiones UNIQUE en completed_activities re-apuntando FKs hijas", () => {
    expect(rebindSql).toMatch(
      /weight_is_confirmed = \(public\.profiles\.weight_is_confirmed or excluded\.weight_is_confirmed\)/i
    );
    expect(rebindSql).toMatch(/set parent_brick_id = c_old\.id/i);
    expect(rebindSql).toMatch(/update public\.strength_sets ss[\s\S]*set activity_id = c_old\.id/i);
  });

  it("fusiona daily_wellness y conserva el updated_at más reciente en training_zones e integration_connections", () => {
    expect(rebindSql).toMatch(/coalesce\(w_old\.sleep_hours, w_new\.sleep_hours\)/i);
    expect(rebindSql).toMatch(/z_new\.updated_at > z_old\.updated_at/i);
    expect(rebindSql).toMatch(/i_new\.updated_at > i_old\.updated_at/i);
  });
});
