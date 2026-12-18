import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_A = {
  id: "79a278d0-9e03-4a2f-96d8-1ad917f13ccf",
  email: "brayan@example.com",
};
const USER_B = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  email: "otro.usuario@example.com",
};
const SESSION_OF_USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const WELLNESS_OF_USER_A = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const {
  mockGetAuthenticatedUser,
  mockSql,
  mockTxSql,
  mockRevalidatePath,
  mockSupabaseSelect,
  mockSupabaseUpsert,
} = vi.hoisted(() => {
  const txSql = vi.fn(async (...args: unknown[]) => {
    void args;
    return [] as unknown[];
  });
  const sqlFn = Object.assign(
    vi.fn(async (...args: unknown[]) => {
      void args;
      return [] as unknown[];
    }),
    {
      begin: vi.fn(async (cb: (tx: typeof txSql) => Promise<void>) => {
        await cb(txSql);
      }),
    }
  );
  return {
    mockGetAuthenticatedUser: vi.fn(),
    mockSql: sqlFn,
    mockTxSql: txSql,
    mockRevalidatePath: vi.fn(),
    mockSupabaseSelect: vi.fn(async () => ({ ok: true as const, data: [] })),
    mockSupabaseUpsert: vi.fn(async () => ({ ok: true as const, count: 0 })),
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@/lib/db", () => ({
  sql: mockSql,
}));

vi.mock("@/lib/session", () => ({
  getAuthenticatedUser: mockGetAuthenticatedUser,
}));

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: () => false,
  shouldUseSupabaseRest: () => false,
  supabaseRestSelect: mockSupabaseSelect,
  supabaseRestUpsert: mockSupabaseUpsert,
}));

import { GET as backupGET, POST as backupPOST } from "@/app/api/backup/route";
import {
  deletePlannedSession,
  updateSessionStatus,
} from "@/app/(app)/calendar/actions";
import { deleteWellnessLog } from "@/app/(app)/wellness/actions";
import { logEnduranceActivity } from "@/app/(app)/endurance/actions";

describe("Aislamiento entre usuarios (Usuario B intentando acceder/alterar datos de Usuario A)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAuthenticatedUser.mockResolvedValue(USER_B);
    mockSql.mockResolvedValue([]);
    mockTxSql.mockResolvedValue([]);
  });

  it("GET /api/backup consulta exclusivamente con el user_id del usuario autenticado (USER_B)", async () => {
    const res = await backupGET();
    expect(res.status).toBe(200);
    expect(mockSql).toHaveBeenCalled();

    for (const call of mockSql.mock.calls) {
      const params = call.slice(1);
      expect(params).toContain(USER_B.id);
      expect(params).not.toContain(USER_A.id);
    }
  });

  it("POST /api/backup ignora athlete.id controlado por el cliente (USER_A) y acota todos los upserts a USER_B", async () => {
    const forgedBackup = {
      version: 1,
      app: "triathlon-5150-tracker",
      exportedAt: "2026-12-18T12:00:00.000Z",
      athlete: { id: USER_A.id, full_name: "Intento de suplantación" },
      training_phases: [],
      planned_sessions: [
        {
          id: SESSION_OF_USER_A,
          user_id: USER_A.id,
          phase_id: null,
          scheduled_date: "2026-12-20",
          scheduled_time: "06:00",
          discipline: "run",
          title: "Sesión sobrescrita",
          target_duration_min: 45,
          target_distance_km: 8,
          target_rpe: 6,
          notes: null,
          status: "planned",
          notion_page_id: null,
          created_at: "2026-12-18T00:00:00.000Z",
          updated_at: "2026-12-18T00:00:00.000Z",
        },
      ],
      completed_activities: [],
      daily_wellness: [],
      training_zones: [],
      gym_exercises: [],
      strength_sets: [],
    };

    const req = new Request("http://localhost:3000/api/backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ backup: forgedBackup }),
    });

    const res = await backupPOST(req);
    expect(res.status).toBe(200);
    expect(mockTxSql).toHaveBeenCalled();

    for (const call of mockTxSql.mock.calls) {
      const sqlText = (call[0] as TemplateStringsArray).join(" ");
      const params = call.slice(1);
      expect(params).not.toContain(USER_A.id);
      if (sqlText.includes("on conflict (id) do update")) {
        expect(sqlText).toMatch(/where public\.\w+\.user_id =/i);
      }
    }
  });

  it("updateSessionStatus y deletePlannedSession filtran por user_id = USER_B y fallan si el recurso es de USER_A", async () => {
    const upd = await updateSessionStatus(SESSION_OF_USER_A, "completed");
    expect(upd.ok).toBe(false);

    const del = await deletePlannedSession(SESSION_OF_USER_A);
    expect(del.ok).toBe(false);

    expect(mockSql).toHaveBeenCalledTimes(2);
    for (const call of mockSql.mock.calls) {
      const params = call.slice(1);
      expect(params).toContain(SESSION_OF_USER_A);
      expect(params).toContain(USER_B.id);
      expect(params).not.toContain(USER_A.id);
    }
  });

  it("deleteWellnessLog filtra por user_id = USER_B y rechaza eliminar registro de USER_A", async () => {
    const res = await deleteWellnessLog(WELLNESS_OF_USER_A);
    expect(res.ok).toBe(false);
    expect(mockSql).toHaveBeenCalledTimes(1);
    const params = mockSql.mock.calls[0].slice(1);
    expect(params).toContain(WELLNESS_OF_USER_A);
    expect(params).toContain(USER_B.id);
    expect(params).not.toContain(USER_A.id);
  });

  it("logEnduranceActivity rechaza vincular una planned_session_id perteneciente a USER_A", async () => {
    const res = await logEnduranceActivity({
      activity_date: "2026-12-20",
      discipline: "run",
      title: "Intento de vincular sesión ajena",
      duration_min: 40,
      distance_km: 7,
      elevation_gain_m: null,
      avg_cadence: null,
      avg_hr: null,
      max_hr: null,
      bike_type: null,
      swim_environment: null,
      rpe: 6,
      notes: null,
      planned_session_id: SESSION_OF_USER_A,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toMatch(/no existe o no pertenece/i);
    }
  });
});
