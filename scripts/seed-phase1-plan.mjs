import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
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
    database: decodeURIComponent(
      parsed.pathname.replace(/^\//, "") || "triathlon_5150"
    ),
  };
}

function addDaysISO(baseISO, daysToAdd) {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function computeEndDateTime(isoDate, timeHHMM, durationMin) {
  const [h, m] = timeHHMM.split(":").map(Number);
  const total = h * 60 + m + durationMin;
  const dayOffset = Math.floor(total / 1440);
  const mins = ((total % 1440) + 1440) % 1440;
  const endDateISO = dayOffset ? addDaysISO(isoDate, dayOffset) : isoDate;
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return { endDateISO, endTimeHHMM: `${hh}:${mm}` };
}

function escapeCsvCell(value) {
  const normalized = String(value ?? "").replace(/\r?\n/g, " ");
  if (/[",\n;]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

const DISCIPLINE_LABELS = {
  run: "Carrera",
  bike: "Ciclismo",
  swim: "Natación",
  gym: "Gimnasio",
  brick: "Brick / Combinado",
  study: "Estudio",
  rest: "Descanso",
};

const WEEKLY_TEMPLATE = [
  // Lunes (offset 0)
  {
    dayOffset: 0,
    scheduled_time: "06:00",
    discipline: "run",
    title: "🏃 Entreno AM · Carrera Z2",
    target_duration_min: 60,
    target_rpe: 3.5,
    notes:
      "35-45 min · RPE 3-4. Trote continuo conversacional (ritmo suave) antes de torso para bajo conflicto.",
  },
  {
    dayOffset: 0,
    scheduled_time: "08:30",
    discipline: "study",
    title: "🔐 Estudio · Curso de Ciberseguridad",
    target_duration_min: 150,
    target_rpe: null,
    notes:
      "Bloque 1 (2.5 h): Teoría, arquitectura de redes/seguridad y toma de notas estructuradas.",
  },
  {
    dayOffset: 0,
    scheduled_time: "14:30",
    discipline: "study",
    title: "🇬🇧 Estudio · Inglés",
    target_duration_min: 90,
    target_rpe: null,
    notes:
      "Bloque 1 (1.5 h): Listening activo, vocabulario técnico y gramática.",
  },
  {
    dayOffset: 0,
    scheduled_time: "18:00",
    discipline: "gym",
    title: "🏋️ Entreno PM · Gimnasio Push",
    target_duration_min: 90,
    target_rpe: 7,
    notes:
      "Pecho, hombro y tríceps (10-16 series semanales por grupo, RIR 1-2).",
  },
  // Martes (offset 1)
  {
    dayOffset: 1,
    scheduled_time: "06:00",
    discipline: "bike",
    title: "🚴 Entreno AM · Bici Evolution Pro Z2",
    target_duration_min: 60,
    target_rpe: 3.5,
    notes:
      "45-60 min · RPE 3-4 · 80-95 RPM. Cadencia fluida en Zona 2 antes de pierna pesada.",
  },
  {
    dayOffset: 1,
    scheduled_time: "08:30",
    discipline: "study",
    title: "🔐 Estudio · Curso de Ciberseguridad",
    target_duration_min: 150,
    target_rpe: null,
    notes:
      "Bloque 2 (2.5 h): Laboratorios prácticos, análisis de vulnerabilidades y ejercicios.",
  },
  {
    dayOffset: 1,
    scheduled_time: "14:30",
    discipline: "study",
    title: "🇬🇧 Estudio · Inglés",
    target_duration_min: 90,
    target_rpe: null,
    notes:
      "Bloque 2 (1.5 h): Speaking (shadowing / práctica oral) y lectura técnica.",
  },
  {
    dayOffset: 1,
    scheduled_time: "18:00",
    discipline: "gym",
    title: "🏋️ Entreno PM · Gimnasio Legs A (Carga Global)",
    target_duration_min: 90,
    target_rpe: 8,
    notes:
      "1) Movilidad rodilla/tobillo 2x10/lado (RPE 4) | 2) Sentadilla española isométrica 2x30s (RPE 5) | 3) Peso muerto 1P 2x8/lado (RPE 4) | 4) Saltos en cajón 3x4 explosivo | 5) Sentadilla frontal/goblet talones en disco 3x6-8 (RIR 2) | 6) Peso muerto rumano 3x6-8 (RIR 2) | 7) Sentadilla búlgara 2x8/pierna (RIR 2) | 8) Curl femoral sentado 2x10-12 (RIR 1-2) | 9) Extensión rodilla 2x12-15 (RIR 1-2) | 10) Superserie gemelo unilateral + tibial anterior 3x12-15 / 15-20 (RIR 1-2).",
  },
  // Miércoles (offset 2)
  {
    dayOffset: 2,
    scheduled_time: "06:00",
    discipline: "run",
    title: "🏃 Entreno AM · Carrera Z2",
    target_duration_min: 60,
    target_rpe: 3.5,
    notes:
      "30-40 min · RPE 3-4. Carrera continua suave. Sin pierna pesada hoy.",
  },
  {
    dayOffset: 2,
    scheduled_time: "08:30",
    discipline: "study",
    title: "🔐 Estudio · Curso de Ciberseguridad",
    target_duration_min: 150,
    target_rpe: null,
    notes:
      "Bloque 3 (2.5 h): Criptografía / Seguridad ofensiva-defensiva y práctica guiada.",
  },
  {
    dayOffset: 2,
    scheduled_time: "14:30",
    discipline: "study",
    title: "🇬🇧 Estudio · Inglés",
    target_duration_min: 90,
    target_rpe: null,
    notes:
      "Bloque 3 (1.5 h): Writing (redacción técnica/ensayos cortos) y revisión de errores.",
  },
  {
    dayOffset: 2,
    scheduled_time: "18:00",
    discipline: "gym",
    title: "🏋️ Entreno PM · Gimnasio Pull",
    target_duration_min: 90,
    target_rpe: 7,
    notes:
      "Espalda, bíceps y deltoide posterior (10-16 series semanales por grupo, RIR 1-2).",
  },
  // Jueves (offset 3)
  {
    dayOffset: 3,
    scheduled_time: "06:00",
    discipline: "bike",
    title: "🚴 Entreno AM · Bici Evolution Pro Z2",
    target_duration_min: 60,
    target_rpe: 3.5,
    notes:
      "45-60 min · RPE 3-4. Cadencia cómoda sin esfuerzo máximo.",
  },
  {
    dayOffset: 3,
    scheduled_time: "08:30",
    discipline: "study",
    title: "🔐 Estudio · Curso de Ciberseguridad",
    target_duration_min: 150,
    target_rpe: null,
    notes:
      "Bloque 4 (2.5 h): Retos prácticos / CTF / resolución de laboratorios.",
  },
  {
    dayOffset: 3,
    scheduled_time: "14:30",
    discipline: "study",
    title: "🇬🇧 Estudio · Inglés",
    target_duration_min: 90,
    target_rpe: null,
    notes:
      "Bloque 4 (1.5 h): Simulacro tipo Duolingo English Test (comprensión auditiva, lectura y producción oral).",
  },
  {
    dayOffset: 3,
    scheduled_time: "18:00",
    discipline: "gym",
    title: "🏋️ Entreno PM · Gimnasio Lower B (Unilateral y Tendones)",
    target_duration_min: 90,
    target_rpe: 7.5,
    notes:
      "1) Movilidad rodilla/tobillo 2x10/lado (RPE 4) | 2) Poliquin step-up/step-down 2x10/pierna (RPE 5-6) | 3) Tibialis raises 2x15 (RPE 4-5) | 4) Prensa unilateral 3x8-10/pierna (RIR 1-2) | 5) Hip thrust 2x8-10 (RIR 2) | 6) Zancadas inversas 2x8-10/pierna (RIR 2) | 7) Desplante isométrico puntas de pies 2x25-30s/lado (RPE 7-8) | 8) Talones sentado sóleo 2x12-15 (RIR 1-2) | 9) Flexores cadera peso en pie 2x12-15/pierna (RIR 1-2) | 10) Superserie aducción + abducción 2x12-15 (RIR 1-2) | 11) Plancha Copenhague 2x20-25s/lado (RPE 7).",
  },
  // Viernes (offset 4)
  {
    dayOffset: 4,
    scheduled_time: "06:00",
    discipline: "bike",
    title: "🚴 Entreno AM · Bici Evolution Pro Calidad",
    target_duration_min: 60,
    target_rpe: 7.5,
    notes:
      "Calentamiento 10 min suave + 6-8 bloques de 3 min a RPE 7-8 con pausa de 2 min suave + 10 min enfriamiento. Día intenso de bici sin pierna pesada.",
  },
  {
    dayOffset: 4,
    scheduled_time: "08:30",
    discipline: "study",
    title: "🔐 Estudio · Curso de Ciberseguridad",
    target_duration_min: 150,
    target_rpe: null,
    notes:
      "Bloque 5 (2.5 h): Repaso semanal, documentación en Notion y proyecto práctico.",
  },
  {
    dayOffset: 4,
    scheduled_time: "14:30",
    discipline: "study",
    title: "🇬🇧 Estudio · Inglés",
    target_duration_min: 90,
    target_rpe: null,
    notes:
      "Bloque 5 (1.5 h): Conversación / inmersión (podcasts o videos técnicos en inglés sin subtítulos en español).",
  },
  {
    dayOffset: 4,
    scheduled_time: "18:00",
    discipline: "gym",
    title: "🏋️ Entreno PM · Gimnasio Upper",
    target_duration_min: 90,
    target_rpe: 7,
    notes:
      "Torso completo (10-16 series semanales por grupo, RIR 1-2).",
  },
  // Sábado (offset 5)
  {
    dayOffset: 5,
    scheduled_time: "06:00",
    discipline: "brick",
    title: "🚴🏃 Entreno AM · Brick (Bici Z2 + Trote)",
    target_duration_min: 135,
    target_rpe: 5,
    notes:
      "Tirada larga en Evolution Pro Z2 (90-120 min, RPE 3-4) seguida inmediatamente de trote corto y fácil de transición (10-15 min).",
  },
  {
    dayOffset: 5,
    scheduled_time: "10:00",
    discipline: "study",
    title: "🔐🇬🇧 Repaso Semanal · Ciberseguridad + Inglés",
    target_duration_min: 90,
    target_rpe: null,
    notes:
      "Consolidación ligera de apuntes de la semana (1.5 h). Tarde libre y sin gimnasio.",
  },
  // Domingo (offset 6)
  {
    dayOffset: 6,
    scheduled_time: "09:00",
    discipline: "rest",
    title: "🧘 Descanso Total / Movilidad",
    target_duration_min: 60,
    target_rpe: 1,
    notes:
      "Recuperación completa, movilidad articular suave y revisión del semáforo semanal (sueño, fatiga, tobillo/tibia). Sin gimnasio.",
  },
];

const PHASE_NAME = "Fase 1 · Base Híbrida (Sin Natación)";
const PHASE_START = "2026-11-30";
const PHASE_END = "2027-01-24";
const PHASE_OBJECTIVE =
  "Horario maestro de vacaciones (8 semanas): Base aeróbica Z2 en carrera y ciclismo Evolution Pro + fuerza híbrida (Push, Legs A, Pull, Lower B, Upper) + Brick sabatino + Curso de Ciberseguridad e Inglés.";

const DEFAULT_ATHLETE_ID = "00000000-0000-4000-8000-000000005150";
const DEFAULT_ATHLETE_EMAIL = "brayan.sandoval@local.5150";

async function main() {
  const databaseUrl =
    process.env.DATABASE_URL ||
    "postgresql://postgres@localhost:5432/triathlon_5150";
  const params = parseConnectionParams(databaseUrl);

  const sql = postgres({
    host: params.host,
    port: params.port,
    username: params.username,
    password: params.password,
    database: params.database,
    max: 1,
    connect_timeout: 10,
    onnotice: () => {},
  });

  try {
    // 1. Permitir RPE decimal (3.5, 7.5) y disciplina 'study' en planned_sessions
    await sql.unsafe(`
      alter table public.planned_sessions
      alter column target_rpe type numeric(3,1)
      using target_rpe::numeric(3,1);
    `);

    await sql.unsafe(`
      alter table public.planned_sessions
      drop constraint if exists planned_sessions_discipline_check;
      alter table public.planned_sessions
      add constraint planned_sessions_discipline_check
      check (discipline in ('run', 'bike', 'swim', 'gym', 'brick', 'study', 'rest'));
    `);

    // 2. Resolver el atleta único (Brayan Sandoval)
    const existingUsers = await sql`
      select u.id, u.email
      from public.users u
      left join public.profiles p on p.id = u.id
      order by (p.id is not null) desc, u.created_at asc
      limit 1
    `;

    let userId = existingUsers[0]?.id;
    if (!userId) {
      userId = DEFAULT_ATHLETE_ID;
      await sql`
        insert into public.users (id, email, password_hash)
        values (${userId}, ${DEFAULT_ATHLETE_EMAIL}, 'single-athlete-local')
        on conflict (id) do nothing
      `;
    }

    await sql`
      insert into public.profiles (
        id,
        full_name,
        target_race_name,
        target_race_date,
        height_cm,
        weight_kg
      )
      values (
        ${userId},
        'Brayan Sandoval',
        '5150 Cartagena',
        '2027-09-05',
        170,
        68
      )
      on conflict (id) do update set
        full_name = coalesce(nullif(btrim(public.profiles.full_name), ''), 'Brayan Sandoval')
    `;

    // 3. Crear o actualizar la Fase 1
    const existingPhase = await sql`
      select id
      from public.training_phases
      where user_id = ${userId}
        and (phase_order = 1 or name = ${PHASE_NAME})
      order by phase_order asc
      limit 1
    `;

    let phaseId;
    if (existingPhase[0]) {
      phaseId = existingPhase[0].id;
      await sql`
        update public.training_phases
        set
          name = ${PHASE_NAME},
          start_date = ${PHASE_START},
          end_date = ${PHASE_END},
          objective = ${PHASE_OBJECTIVE},
          phase_order = 1
        where id = ${phaseId}
      `;
    } else {
      const inserted = await sql`
        insert into public.training_phases (
          user_id,
          name,
          start_date,
          end_date,
          objective,
          phase_order
        )
        values (
          ${userId},
          ${PHASE_NAME},
          ${PHASE_START},
          ${PHASE_END},
          ${PHASE_OBJECTIVE},
          1
        )
        returning id
      `;
      phaseId = inserted[0].id;
    }

    // 4. Construir los 184 bloques de las 8 semanas (2026-11-30 a 2027-01-24)
    const targetSessions = [];
    for (let week = 0; week < 8; week++) {
      for (const item of WEEKLY_TEMPLATE) {
        const dateISO = addDaysISO(PHASE_START, week * 7 + item.dayOffset);
        targetSessions.push({
          scheduled_date: dateISO,
          scheduled_time: `${item.scheduled_time}:00`,
          time_hhmm: item.scheduled_time,
          discipline: item.discipline,
          title: item.title,
          target_duration_min: item.target_duration_min,
          target_rpe: item.target_rpe,
          notes: item.notes,
        });
      }
    }

    // Limpiar sesiones 'planned' previas en el rango que no tengan actividad completada asociada
    await sql`
      delete from public.planned_sessions ps
      where ps.user_id = ${userId}
        and ps.scheduled_date >= ${PHASE_START}
        and ps.scheduled_date <= ${PHASE_END}
        and ps.status = 'planned'
        and not exists (
          select 1
          from public.completed_activities ca
          where ca.planned_session_id = ps.id
        )
    `;

    let insertedCount = 0;
    let updatedCount = 0;

    for (const s of targetSessions) {
      const existingSlot = await sql`
        select id
        from public.planned_sessions
        where user_id = ${userId}
          and scheduled_date = ${s.scheduled_date}
          and scheduled_time = ${s.scheduled_time}
        limit 1
      `;

      if (existingSlot[0]) {
        await sql`
          update public.planned_sessions
          set
            phase_id = ${phaseId},
            discipline = ${s.discipline},
            title = ${s.title},
            target_duration_min = ${s.target_duration_min},
            target_distance_km = null,
            target_rpe = ${s.target_rpe},
            notes = ${s.notes},
            updated_at = now()
          where id = ${existingSlot[0].id}
        `;
        updatedCount++;
      } else {
        await sql`
          insert into public.planned_sessions (
            user_id,
            phase_id,
            scheduled_date,
            scheduled_time,
            discipline,
            title,
            target_duration_min,
            target_distance_km,
            target_rpe,
            notes,
            status
          )
          values (
            ${userId},
            ${phaseId},
            ${s.scheduled_date},
            ${s.scheduled_time},
            ${s.discipline},
            ${s.title},
            ${s.target_duration_min},
            null,
            ${s.target_rpe},
            ${s.notes},
            'planned'
          )
        `;
        insertedCount++;
      }
    }

    // 5. Generar archivo CSV estático en public/plan-maestro-notion-calendar.csv
    const csvHeaders = [
      "Name",
      "Date",
      "End Date",
      "Hora",
      "Disciplina",
      "Duración",
      "RPE",
      "Detalle / Rutina",
      "Estado",
    ];
    const csvRows = [csvHeaders.join(",")];
    for (const s of targetSessions) {
      const endInfo = computeEndDateTime(
        s.scheduled_date,
        s.time_hhmm,
        s.target_duration_min
      );
      const timeRange = `${s.time_hhmm} – ${endInfo.endTimeHHMM}`;
      const discLabel = DISCIPLINE_LABELS[s.discipline] || s.discipline;
      const nameCol = `${timeRange} | ${s.title}`;
      const dateCol = `${s.scheduled_date}T${s.time_hhmm}:00-05:00`;
      const endDateCol = `${endInfo.endDateISO}T${endInfo.endTimeHHMM}:00-05:00`;
      const durCol =
        s.target_duration_min != null ? `${s.target_duration_min} min` : "";
      const rpeCol = s.target_rpe != null ? String(s.target_rpe) : "";

      csvRows.push(
        [
          escapeCsvCell(nameCol),
          escapeCsvCell(dateCol),
          escapeCsvCell(endDateCol),
          escapeCsvCell(timeRange),
          escapeCsvCell(discLabel),
          escapeCsvCell(durCol),
          escapeCsvCell(rpeCol),
          escapeCsvCell(s.notes),
          escapeCsvCell("Planificado"),
        ].join(",")
      );
    }

    const publicCsvPath = path.join(
      ROOT_DIR,
      "public",
      "plan-maestro-notion-calendar.csv"
    );
    fs.writeFileSync(
      publicCsvPath,
      "\uFEFF" + csvRows.join("\r\n"),
      "utf8"
    );

    // 6. Asegurar token de calendario .ics para iPhone
    const existingIcs = await sql`
      select config->>'ics_token' as ics_token
      from public.integration_connections
      where user_id = ${userId} and provider = 'calendar_ics'
      limit 1
    `;

    let icsToken = existingIcs[0]?.ics_token;
    if (!icsToken || !/^[a-f0-9]{48,128}$/i.test(icsToken)) {
      icsToken = randomBytes(24).toString("hex");
      const configJson = JSON.stringify({ ics_token: icsToken });
      await sql`
        insert into public.integration_connections (
          user_id,
          provider,
          config,
          updated_at
        )
        values (
          ${userId},
          'calendar_ics',
          ${configJson}::jsonb,
          now()
        )
        on conflict (user_id, provider) do update set
          config = excluded.config,
          updated_at = now()
      `;
    }

    const lanIps = [];
    const nets = os.networkInterfaces();
    for (const entries of Object.values(nets)) {
      if (!entries) continue;
      for (const net of entries) {
        if (net.family === "IPv4" && !net.internal && net.address) {
          lanIps.push(net.address);
        }
      }
    }

    console.log(`✓ Atleta ID: ${userId}`);
    console.log(
      `✓ Fase activa: ${PHASE_NAME} (${PHASE_START} -> ${PHASE_END}) [id=${phaseId}]`
    );
    console.log(
      `✓ Horario Maestro (8 semanas): ${insertedCount} insertadas, ${updatedCount} actualizadas (total ${targetSessions.length} bloques)`
    );
    console.log(`✓ CSV exportado: ${publicCsvPath}`);
    console.log(`✓ Token ICS: ${icsToken}`);
    for (const ip of lanIps) {
      console.log(
        `✓ URL iPhone (${ip}): http://${ip}:3000/api/calendar/ics?token=${icsToken}`
      );
    }
  } finally {
    await sql.end();
  }
}

await main();
