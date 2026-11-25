"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { clearSessionCookie, setSessionCookie } from "@/lib/session";

export type AuthActionResult =
  | { ok: true }
  | { ok: false; error: string };

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
}

export async function loginWithPassword(
  emailInput: string,
  password: string
): Promise<AuthActionResult> {
  const email = emailInput.trim().toLowerCase();
  if (!email || !password) {
    return {
      ok: false,
      error: "Por favor, ingresa tu correo electrónico y contraseña.",
    };
  }

  try {
    const rows = await sql<UserRow[]>`
      select id, email, password_hash
      from public.users
      where lower(email) = ${email}
      limit 1
    `;
    const user = rows[0];
    if (!user) {
      return {
        ok: false,
        error: "Credenciales inválidas. Verifica tu correo o crea tu cuenta local.",
      };
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return {
        ok: false,
        error: "Credenciales inválidas. Verifica tu correo electrónico y contraseña.",
      };
    }

    await sql`
      insert into public.profiles (id)
      values (${user.id})
      on conflict (id) do nothing
    `;

    await setSessionCookie({ id: user.id, email: user.email });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error de conexión a PostgreSQL.";
    return {
      ok: false,
      error: `No fue posible conectar con PostgreSQL: ${msg}`,
    };
  }
}

export async function registerAccount(
  emailInput: string,
  password: string,
  fullNameInput?: string
): Promise<AuthActionResult> {
  const email = emailInput.trim().toLowerCase();
  const fullName = fullNameInput?.trim() || null;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Ingresa un correo electrónico válido." };
  }
  if (!password || password.length < 6) {
    return {
      ok: false,
      error: "La contraseña debe tener al menos 6 caracteres.",
    };
  }

  try {
    const existing = await sql<{ id: string }[]>`
      select id from public.users where lower(email) = ${email} limit 1
    `;
    if (existing.length > 0) {
      return {
        ok: false,
        error: "Ya existe una cuenta registrada con ese correo electrónico.",
      };
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await sql<{ id: string; email: string }[]>`
      insert into public.users (email, password_hash)
      values (${email}, ${passwordHash})
      returning id, email
    `;
    const user = created[0];

    await sql`
      insert into public.profiles (id, full_name, target_race_name, target_race_date)
      values (${user.id}, ${fullName}, '5150 Cartagena', '2027-09-05')
      on conflict (id) do update
      set full_name = coalesce(excluded.full_name, public.profiles.full_name)
    `;

    await setSessionCookie({ id: user.id, email: user.email });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error de base de datos.";
    return {
      ok: false,
      error: `No se pudo registrar la cuenta en PostgreSQL: ${msg}`,
    };
  }
}

export async function signOut() {
  await clearSessionCookie();
  revalidatePath("/", "layout");
  redirect("/login");
}
