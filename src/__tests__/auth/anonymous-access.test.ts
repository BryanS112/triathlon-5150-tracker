import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetAuthenticatedUser,
  mockSql,
  mockRevalidatePath,
  mockCookiesGet,
} = vi.hoisted(() => {
  const sqlFn = Object.assign(
    vi.fn(async () => []),
    { begin: vi.fn(async () => []) }
  );
  return {
    mockGetAuthenticatedUser: vi.fn(),
    mockSql: sqlFn,
    mockRevalidatePath: vi.fn(),
    mockCookiesGet: vi.fn(),
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: vi.fn(async () => undefined),
  };
});

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookiesGet,
    set: vi.fn(),
    delete: vi.fn(),
  })),
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/lib/db", () => ({
  sql: mockSql,
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return {
    ...actual,
    getAuthenticatedUser: mockGetAuthenticatedUser,
  };
});

import { verifySessionToken } from "@/lib/session";
import { GET as backupGET, POST as backupPOST } from "@/app/api/backup/route";
import { GET as icsGET } from "@/app/api/calendar/ics/route";
import {
  createPlannedSession,
  deletePlannedSession,
  updateSessionStatus,
} from "@/app/(app)/calendar/actions";
import { upsertDailyWellness } from "@/app/(app)/wellness/actions";
import { updateAthleteProfile } from "@/app/(app)/zones/actions";
import { logEnduranceActivity } from "@/app/(app)/endurance/actions";

describe("Acceso anónimo (sin sesión válida) — Rechazo obligatorio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAuthenticatedUser.mockResolvedValue(null);
    mockSql.mockResolvedValue([]);
  });

  it("verifySessionToken rechaza tokens vacíos, malformados o alterados", async () => {
    expect(await verifySessionToken("")).toBeNull();
    expect(await verifySessionToken("not-a-jwt")).toBeNull();
    expect(await verifySessionToken("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.invalidsig")).toBeNull();
  });

  it("GET /api/backup devuelve 401 sin usuario autenticado y no consulta la BD", async () => {
    const res = await backupGET();
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/no autorizado/i);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it("POST /api/backup devuelve 401 sin usuario autenticado", async () => {
    const req = new Request("http://localhost:3000/api/backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sync-supabase" }),
    });
    const res = await backupPOST(req);
    expect(res.status).toBe(401);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it("GET /api/calendar/ics devuelve 401 sin token o con token inválido", async () => {
    const reqNoToken = new Request("http://localhost:3000/api/calendar/ics");
    const resNoToken = await icsGET(reqNoToken);
    expect(resNoToken.status).toBe(401);

    const reqBadToken = new Request(
      "http://localhost:3000/api/calendar/ics?token=short_invalid"
    );
    const resBadToken = await icsGET(reqBadToken);
    expect(resBadToken.status).toBe(401);
    expect(mockSql).not.toHaveBeenCalled();
  });

  it("Server Actions rechazan mutaciones sin sesión sin ejecutar SQL", async () => {
    const validUuid = "11111111-1111-4111-8111-111111111111";

    const r1 = await createPlannedSession({
      scheduled_date: "2026-12-20",
      scheduled_time: "06:00",
      discipline: "run",
      title: "Rodaje Z2",
      target_duration_min: 45,
      target_distance_km: 8,
      target_rpe: 5,
      status: "planned",
      notes: null,
    });
    expect(r1.ok).toBe(false);

    const r2 = await updateSessionStatus(validUuid, "completed");
    expect(r2.ok).toBe(false);

    const r3 = await deletePlannedSession(validUuid);
    expect(r3.ok).toBe(false);

    const r4 = await upsertDailyWellness({
      log_date: "2026-12-20",
      sleep_hours: 7.5,
      sleep_quality: 4,
      fatigue: 3,
      soreness: 2,
      ankle_status: "green",
      resting_hr: 52,
      weight_kg: 68,
      notes: null,
    });
    expect(r4.ok).toBe(false);

    const r5 = await updateAthleteProfile({
      full_name: "Atacante",
      target_race_name: "Test",
      target_race_date: "2027-09-05",
      height_cm: 170,
      weight_kg: 68,
      weight_is_confirmed: true,
    });
    expect(r5.ok).toBe(false);

    const r6 = await logEnduranceActivity({
      activity_date: "2026-12-20",
      discipline: "run",
      title: "Test anónimo",
      duration_min: 30,
      distance_km: 5,
      elevation_gain_m: null,
      avg_cadence: null,
      avg_hr: null,
      max_hr: null,
      bike_type: null,
      swim_environment: null,
      rpe: 5,
      notes: null,
      planned_session_id: null,
    });
    expect(r6.ok).toBe(false);

    expect(mockSql).not.toHaveBeenCalled();
  });
});
