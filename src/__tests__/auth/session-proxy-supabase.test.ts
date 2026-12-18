import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { mockCookiesGet, mockCookiesSet, mockCookiesDelete, mockSql } =
  vi.hoisted(() => ({
    mockCookiesGet: vi.fn(),
    mockCookiesSet: vi.fn(),
    mockCookiesDelete: vi.fn(),
    mockSql: vi.fn(async () => []),
  }));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookiesGet,
    set: mockCookiesSet,
    delete: mockCookiesDelete,
  })),
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/lib/db", () => ({
  sql: mockSql,
}));

import { SESSION_COOKIE_NAME } from "@/lib/auth-secret";
import {
  getAuthenticatedUser,
  isLocalDevAuthBypassEnabled,
  signSessionToken,
} from "@/lib/session";
import { proxy } from "@/proxy";
import {
  getSupabaseConfig,
  getSupabaseServerConfig,
  supabaseRestSelect,
} from "@/lib/supabase";

const TEST_USER = {
  id: "79a278d0-9e03-4a2f-96d8-1ad917f13ccf",
  email: "atleta@triathlon5150.test",
};

describe("Flujo real de sesión (src/lib/session.ts)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      AUTH_SECRET: "test-secret-key-with-more-than-32-characters-123456",
      NODE_ENV: "test",
    };
    delete process.env.VERCEL;
    delete process.env.ALLOW_LOCAL_DEV_AUTH_BYPASS;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("devuelve null cuando no existe cookie de sesión (sin bypass de atleta fijo)", async () => {
    mockCookiesGet.mockReturnValue(undefined);

    const user = await getAuthenticatedUser();
    expect(user).toBeNull();
    expect(mockSql).not.toHaveBeenCalled();
  });

  it("devuelve el usuario verificado cuando existe un JWT válido en la cookie", async () => {
    const token = await signSessionToken(TEST_USER);
    mockCookiesGet.mockReturnValue({ value: token });

    const user = await getAuthenticatedUser();
    expect(user).toEqual(TEST_USER);
  });

  it("devuelve null si la cookie contiene un JWT alterado o inválido", async () => {
    const token = await signSessionToken(TEST_USER);
    mockCookiesGet.mockReturnValue({ value: `${token}tampered` });

    const user = await getAuthenticatedUser();
    expect(user).toBeNull();
  });

  it("impide activar el bypass local en producción o en Vercel incluso si ALLOW_LOCAL_DEV_AUTH_BYPASS=true", async () => {
    const env = process.env as Record<string, string | undefined>;
    env.ALLOW_LOCAL_DEV_AUTH_BYPASS = "true";

    env.NODE_ENV = "production";
    expect(isLocalDevAuthBypassEnabled()).toBe(false);

    env.NODE_ENV = "development";
    env.VERCEL = "1";
    expect(isLocalDevAuthBypassEnabled()).toBe(false);

    mockCookiesGet.mockReturnValue(undefined);
    expect(await getAuthenticatedUser()).toBeNull();
  });
});

describe("Protección de rutas en Proxy (src/proxy.ts)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      AUTH_SECRET: "test-secret-key-with-more-than-32-characters-123456",
      NODE_ENV: "production",
    };
    delete process.env.ALLOW_LOCAL_DEV_AUTH_BYPASS;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("permite acceder a /login sin sesión sin redirigir a /", async () => {
    const req = new NextRequest("https://triathlon-5150-tracker.vercel.app/login");
    const res = await proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("redirige /login a / cuando el usuario ya tiene sesión válida", async () => {
    const token = await signSessionToken(TEST_USER);
    const req = new NextRequest("https://triathlon-5150-tracker.vercel.app/login", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });

    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://triathlon-5150-tracker.vercel.app/"
    );
  });

  it("redirige rutas privadas a /login cuando no hay sesión válida", async () => {
    const req = new NextRequest(
      "https://triathlon-5150-tracker.vercel.app/calendar"
    );
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://triathlon-5150-tracker.vercel.app/login?next=%2Fcalendar"
    );
  });

  it("devuelve 401 JSON en rutas /api/* privadas sin sesión", async () => {
    const req = new NextRequest(
      "https://triathlon-5150-tracker.vercel.app/api/backup"
    );
    const res = await proxy(req);

    expect(res.status).toBe(401);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toMatch(/no autorizado/i);
  });

  it("permite /api/calendar/ics sin cookie de sesión (usa su propio token)", async () => {
    const req = new NextRequest(
      "https://triathlon-5150-tracker.vercel.app/api/calendar/ics?token=abc"
    );
    const res = await proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("permite acceso a rutas privadas y API con cookie JWT válida", async () => {
    const token = await signSessionToken(TEST_USER);
    const pageReq = new NextRequest(
      "https://triathlon-5150-tracker.vercel.app/wellness",
      { headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` } }
    );
    const apiReq = new NextRequest(
      "https://triathlon-5150-tracker.vercel.app/api/backup",
      { headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` } }
    );

    const pageRes = await proxy(pageReq);
    const apiRes = await proxy(apiReq);

    expect(pageRes.status).toBe(200);
    expect(apiRes.status).toBe(200);
  });
});

describe("Separación cliente público vs servidor en Supabase (src/lib/supabase.ts)", () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_public_key_123",
      SUPABASE_SERVICE_ROLE_KEY: "eyJservice.role.jwt",
    };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
  });

  it("mantiene separadas la configuración pública y la de servidor", () => {
    expect(getSupabaseConfig()?.key).toBe("sb_publishable_public_key_123");
    expect(getSupabaseServerConfig()?.key).toBe("eyJservice.role.jwt");
  });

  it("envía Authorization Bearer <accessToken> + apikey pública cuando se pasa JWT de usuario", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await supabaseRestSelect("profiles", "select=id", {
      accessToken: "eyJuser.jwt.token",
    });

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe("sb_publishable_public_key_123");
    expect(headers.Authorization).toBe("Bearer eyJuser.jwt.token");
  });

  it("usa SUPABASE_SERVICE_ROLE_KEY en modo useServiceRole y falla explícitamente si falta (sin degradar a anon)", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;

    const okRes = await supabaseRestSelect("profiles", "select=id", {
      useServiceRole: true,
    });
    expect(okRes.ok).toBe(true);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe("eyJservice.role.jwt");
    expect(headers.Authorization).toBe("Bearer eyJservice.role.jwt");

    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_SECRET_KEY;

    const failRes = await supabaseRestSelect("profiles", "select=id", {
      useServiceRole: true,
    });
    expect(failRes.ok).toBe(false);
    if (!failRes.ok) {
      expect(failRes.error).toMatch(/SUPABASE_SERVICE_ROLE_KEY/i);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rechaza combinar accessToken de usuario con useServiceRole", async () => {
    const res = await supabaseRestSelect("profiles", "select=id", {
      accessToken: "eyJuser.jwt.token",
      useServiceRole: true,
    });
    expect(res.ok).toBe(false);
  });
});
