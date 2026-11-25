# Triathlon 5150 Tracker — Technical & Functional Implementation Handoff
**Version:** 1.0 (Production / Google AI Studio Architecture Handoff)  
**Target Stack:** Next.js (App Router), TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth, Realtime)  
**Design Identity Reference:** "Quiet Luxury Athletic Science" (`{{DATA:DESIGN_SYSTEM:DESIGN_SYSTEM_2}}` / `{{DATA:DESIGN_SYSTEM:DESIGN_SYSTEM_3}}`)

---

## 1. Executive Summary & Product Vision

**Triathlon 5150 Tracker** is a specialized, high-performance athletic preparation platform designed for amateur and elite triathletes training for standard Olympic-distance events (1.5 km Swim, 40 km Bike, 10 km Run — specifically tailored for the **Triatlón 5150 Cartagena de Indias**).

Unlike generic fitness apps that focus on counting micro-repetitions or gamified habits, this platform centers on:
1. **Macro & Microcycle Adherence:** Tracking planned vs. executed sessions across disciplines.
2. **Deterministic Streak Telemetry (🔥):** Maintaining an active, illuminated training streak based on completed planned days, respecting scheduled rest days without penalty.
3. **Multi-Discipline Tri-Phasic Conditioning:** Strength & Biomechanics (Gym), Endurance (Open Water/Pool, TT Cycling, Track/Road Running), and Physiological Bio-Readiness.
4. **Quiet Luxury Aesthetic:** Dark, focused, minimal, low cognitive load, cinematic high-contrast sports photography, refined typography, and purposeful telemetry.

---

## 2. Complete Screen Inventory & Information Architecture

The platform architecture spans **7 Core Desktop Modules** and **2 Native Mobile Views** already prototyped on the Canvas:

### 2.1 Main Dashboard (`{{DATA:SCREEN:SCREEN_12}}` / `{{DATA:SCREEN:SCREEN_36}}`)
- **Route:** `/dashboard`
- **Purpose:** Central command center. Provides immediate daily status, current training session for today, active streak counter, and microcycle completion overview.
- **Key Modules & Components:**
  - *Top Telemetry Header:* Date display (`Lunes, 14 de Abril`), Bio-Readiness status pill (`Recuperación 94% Óptima`), Weekly Volume progress bar (`68%`), Notification bell, and Profile Avatar (`Mateo Silva`).
  - *Streak & Adherence Telemetry Banner:*
    - Active illuminated fire icon (🔥) displaying consecutive completed days (e.g., `18 Días`).
    - Best Historical Streak (`26 Días`).
    - Microcycle Compliance Percentage (`83% • 5/6 Sesiones`).
    - System invariant pill: *"Los días de descanso programados protegen tu racha"*.
    - 7-Day Day-State Strip (Mon-Sun status indicators).
  - *Primary Action Card (Sesión de Hoy):*
    - Discipline badge (`Push A — Fuerza & Control Escapular`, scheduled time `16:30 hrs`, estimated duration `75m`).
    - Prominent Champagne CTA: `[ Registrar y Completar Sesión ]` (leads to logging modal or workout detail).
  - *Bio-Physiological Snapshot Widget:*
    - Recovery score radial (`94 SCORE`), Sleep duration (`7h 48m`), HRV (`86 ms`), Resting Heart Rate (`48 bpm`).
  - *Discipline Breakdown Matrix:*
    - Progress bars and actual vs planned volume for Swimming (`2.8 km`), Cycling (`82.4 km`), Running (`24.0 km`), and Gym (`2h 10m`).
  - *Next Scheduled Activity Sneak-Peek:*
    - Upcoming session teaser (`Mañana · 06:45 hrs · Pull A & Base Aeróbica Z2`).

### 2.2 Weekly Training Calendar (`{{DATA:SCREEN:SCREEN_10}}` / `{{DATA:SCREEN:SCREEN_34}}` / `{{DATA:SCREEN:SCREEN_28}}`)
- **Route:** `/calendar`
- **Purpose:** Longitudinal planning and compliance management across the 7-day microcycle.
- **Layout & Interaction:**
  - *Filter Header:* Streak indicator + Filters (`Todos`, `Completados`, `Pendientes`, `Descanso`).
  - *7-Column Daily Grid (Mon–Sun):*
    - **Header:** Day name, day number, status icon.
    - **Cards per Day:** Discipline tags, session title, scheduled time.
    - **States:**
      - `COMPLETED`: Moss Green border/check, actual duration vs planned duration, recorded RPE.
      - `PENDING / TODAY`: Highlighted with Champagne gold border, clock icon, active `Registrar` action.
      - `MISSED`: Neutral dim card with amber/red missed tag (breaks streak if day finishes without logging).
      - `SCHEDULED REST`: Designated rest badge (e.g., Sunday sauna/sleep), marked explicitly as *Protege Racha*.

### 2.3 Training Details — Push A (`{{DATA:SCREEN:SCREEN_24}}` / `{{DATA:SCREEN:SCREEN_32}}`)
- **Route:** `/training/push-a`
- **Purpose:** In-depth execution view of the scheduled strength session focused on kinetic foundation and scapular stabilization for swimming transfer.
- **Components:**
  - *Hero Header:* Microcycle phase (`Bloque 03 - Fase 1: Kinetic Foundation`), Total estimated load (`8,450 kg`), Target RPE (`8.0`), Duration (`75 min`). Buttons: `[ Modificar Rutina ]`, `[ Iniciar Sesión ]`.
  - *Exercise Matrix (Accordion / Card List):*
    - `01. Press Inclinado con Mancuernas` (4x6 @ 32 kg, tempo 3-1-X-0, technical cue).
    - `02. Aperturas en Polea / Tensión Continua` (3x10 @ 17.5 kg).
    - `03. Fondos Lastrados` (4x8 @ +16 kg).
    - `04. Prehab Escapular & Y-Raise` (3x15, focus on serratus anterior).
    - Series tracking table: Set #, Target Weight, Target Reps, Real Reps, Real RPE, Checkbox.
  - *Tactical Biometric Sidebar:*
    - Active Rest Interval Timer (`00:00 / 01:23` with Start/Reset buttons).
    - Live Heart Rate Monitor (`124 BPM · Zona 2 Fuerza`).
    - Kinetic Balance Gauge (`48% Cadena Anterior / 52% Cadena Posterior`).
    - Coach Dispatch Memo (Message from Head Coach Javier Ortiz).
    - Primary Button: `[ Finalizar y Registrar Sesión ]`.

### 2.4 Performance & Disciplines / Endurance Hub (`{{DATA:SCREEN:SCREEN_8}}` / `{{DATA:SCREEN:SCREEN_18}}`)
- **Route:** `/endurance`
- **Purpose:** High-level monitoring and telemetry across the three triathlon disciplines: Swimming, Cycling, Running.
- **Components:**
  - *Discipline Filter Tabs:* `[ Vista Integral ]`, `[ Ciclismo (40 km) ]`, `[ Carrera (10 km) ]`, `[ Natación (1.5 km) ]`.
  - *Ciclismo de Ruta — Segmento Sabanalarga:*
    - Cinematic photo (`{{DATA:IMAGE:IMAGE_21}}`), target distance (`40.0 km`), estimated power (`205 W NP`), avg speed (`36.5 km/h`), cadence (`88–92 rpm`), CdA (`0.231 m²`), weekly volume bar.
  - *Carrera a Pie — Base Aeróbica Z2 & Umbral:*
    - Cinematic photo (`{{DATA:IMAGE:IMAGE_22}}`), target distance (`10.0 km`), target pace (`4:15–4:55 /km`), avg HR (`142 bpm`), cadence (`178 spm`), O₂ economy (`208 ml O₂/kg/km`).
  - *Natación — Acondicionamiento & Técnica Subacuática:*
    - Cinematic photo (`{{DATA:IMAGE:IMAGE_20}}`), distance (`1,500 m`), projected pace (`1:38 /100m`), stroke rate (`34 cpm`), SWOLF (`31 eficiente`), prehab scapular notes.
  - *Biomechanics & Periodization Widget:*
    - Aerobic volume distribution (48% Cycling, 32% Running, 20% Swimming/Prehab) and dynamic 7-day TSB curve (`+6 pts Asimilación Controlada`).

### 2.5 Recuperación & Bienestar (`{{DATA:SCREEN:SCREEN_4}}`)
- **Route:** `/recovery`
- **Purpose:** Daily subjective and objective bio-marker logging without synthetic fabrication.
- **Components:**
  - *Readiness Score Hero:* Circular radial indicator (`94 Óptimo`), Sleep Architecture breakdown (`7h 48m`, REM, Deep, Latency), Morning Energy (`8.5/10`), Accumulated Fatigue (`2.0/10`), Mental Focus (`9.0/10`).
  - *Readiness vs. Workload (TSS) Temporal Dynamic:* 7-day overlaid bar/line trend chart comparing TSS against physiological readiness.
  - *Daily Subjective Sensation Form:*
    - Interactive Range Sliders: Wake-up Energy (1-10), Global Muscle Fatigue (1-10), Perceived Sleep Quality (1-10).
    - DOMS / Soreness Multi-Select Chips: `[ Sin Molestias ]`, `[ Deltoides Anterior / Pectoral (Leve) ]`, `[ Zona Lumbar ]`, `[ Isquiotibiales ]`, `[ Cuádriceps ]`, `[ Tendón de Aquiles ]`.
    - Free-text Observations Field (`Sensaciones al despertar...`).
    - Actions: `[ Descartar Cambios ]`, `[ Guardar Registro del Día ]`.
  - *Restoration Protocols:* Hydration density prescription (450 ml/h with 600 mg sodium), Myofascial release guide, Optimal sleep window recommendation (`22:30 hrs`).

### 2.6 Ajustes & Configuración (`{{DATA:SCREEN:SCREEN_6}}`)
- **Route:** `/settings`
- **Purpose:** User profile parameters, race goal timing calculations, weekly microcycle structure, and telemetry notifications.
- **Components:**
  - *Left Sub-Navigation Menu:* Perfil & Fisiología, Objetivo 5150 & Calendario, Planificación Semanal & Horarios, Disciplinas & Zonas de Potencia, Unidades & Métricas, Racha & Notificaciones, Sistema.
  - *Module 01: Perfil Personal & Fisiología:*
    - Photo upload/change, Competitive Category (`M 30-34`), Body Weight (`73.5 kg`), Height (`182 cm`), Resting HR (`48 bpm`), Max HR (`186 bpm`), Cycling FTP (`285 W`), Running Threshold (`03:55 min/km`), Swim CSS (`01:34 /100m`), VO2 Max (`61.4 ml/kg/min`).
  - *Module 02: Objetivo Triatlón 5150 Cartagena:*
    - Target Date (`17 Octubre 2027 · T-314d`), Race Target: `Sub 2h 15m`.
    - Pacing breakdown table: Swim 1.5k (`25m00s`), T1 (`02m00s`), Bike 40k (`1h05m00s @ 245W`), T2 (`01m30s`), Run 10k (`41m00s @ 4:06/km`). Climate safety margin (`± 3 min`).
  - *Module 03: Microciclo Semanal & Reglas de Racha (🔥):*
    - Interactive 7-day schedule assigner (LUN to DOM).
    - **Streak Rule Toggles:**
      - Toggle: *"Proteger racha durante días de descanso programado"* [ENABLED]
      - Toggle: *"No duplicar racha por sesiones múltiples en un mismo día"* [ENABLED]
      - Toggle: *"Margen de gracia por viajes o traslados (Freeze Protocol)"* [DISABLED / OPTIONAL]
  - *Module 04: Unidades & Notificaciones:*
    - Unit toggles: Metric (`KM, KG, M`) vs Imperial, Celsius (`°C`) vs Fahrenheit.
    - Notification toggles: Afternoon workout reminder (`16:00 hrs`), Streak danger alert (`20:00 hrs`), Sunday weekly summary.
  - Sticky Footer Action: `[ Guardar Preferencias ]`.

### 2.7 Mobile Views (`{{DATA:SCREEN:SCREEN_16}}` & `{{DATA:SCREEN:SCREEN_14}}`)
- **Mobile Dashboard (`/m/dashboard`):** Compact header, today's workout card with large touch CTA, horizontal metric tiles, quick volume progress, persistent 5-tab bottom navigation bar (`Dashboard`, `Calendario`, `Sesión Hoy`, `Endurance`, `Ajustes`).
- **Mobile Weekly Calendar (`/m/calendar`):** Horizontal scrollable week pill selector, active day highlight, clean daily workout list cards with check state, microcycle compliance summary, floating action button `[ + Programar Sesión ]`.

---

## 3. Strict Design System Specifications (Tokens & UI Patterns)

### 3.1 Color Palette
The platform enforces the **Quiet Luxury Athletic Science** token hierarchy:

| Token Name | Hex Code | Tailwind Equivalent / Usage |
| :--- | :--- | :--- |
| `surface-base` / `background` | `#0c0e13` | Root canvas background |
| `surface` | `#111319` | Default container background |
| `surface-container-low` | `#181b25` | Card backgrounds, list containers |
| `surface-container-high` | `#232734` | Elevated dialogs, hover cards, dropdowns |
| `border-subtle` | `#2a2f3e` / `#1f2432` | Standard card and table borders (1px) |
| `accent-champagne` | `#c7b59d` | Primary CTA, highlight borders, active tab text |
| `accent-champagne-hover` | `#b8a58b` | Hover state for primary buttons |
| `text-primary` | `#f1f5f9` | Primary headings, prominent numerical data |
| `text-secondary` | `#94a3b8` | Subtitles, table labels, inactive nav items |
| `text-muted` | `#64748b` | Minor units, timestamps, disabled indicators |
| `status-completed-green` | `#10b981` / `#5a7863` | Completed checks, positive TSB, high readiness |
| `status-streak-fire` | `#f59e0b` / `#fbbf24` | Active streak illuminated flame with amber halo |
| `status-streak-inactive` | `#475569` | Extinguished / broken streak flame |
| `status-danger-red` | `#ef4444` | Missed sessions, elevated fatigue warnings |

### 3.2 Typography Guidelines
- **Primary Typeface:** `Plus Jakarta Sans` (Original approved font).
- **Secondary / Monospace Font:** `JetBrains Mono` or tabular numerals for stopwatches, paces, and splits.
- **Hierarchy & Weights:**
  - Page Titles (H1): `text-3xl font-semibold tracking-tight text-slate-100` (Manrope/Plus Jakarta Sans 600)
  - Section Headings (H2): `text-xl font-medium tracking-tight text-slate-200`
  - Card Titles (H3): `text-base font-medium text-slate-200`
  - Prominent Metrics / Numbers: `text-2xl to text-4xl font-bold tracking-tight text-slate-100 font-mono-numeric`
  - Body Text: `text-sm font-normal text-slate-400 leading-relaxed`
  - Microcopy / Badges: `text-xs font-medium uppercase tracking-wider text-slate-400`

### 3.3 Visual & Imagery Art Direction
- **Subject Matter:** Exclusively male triathletes / endurance athletes engaged in authentic, high-effort strength training, aerodynamic cycling, track running, and open water/lap swimming.
- **Lighting & Grade:** Moody, cinematic, desaturated backgrounds with high dynamic range on muscle definition, deep navy/graphite shadows, and champagne rim lighting.
- **No Clutter:** Never place decorative stickers, illustrative doodles, or saturated neon badges. Keep cards flat with 1px border lines and `rounded-lg` or `rounded-xl` corners.

---

## 4. Deterministic Streak & Daily Completion Logic

### 4.1 State Invariants
Each calendar date $D$ within the athlete's training plan resolves to one of four states:
1. `PENDING`: Scheduled session exists, current time $\le$ end of day, not yet marked completed.
2. `COMPLETED`: Planned activity marked finished with duration, RPE, and metrics logged.
3. `MISSED`: Scheduled session was not completed by the end of date $D$ (23:59:59 local).
4. `REST_SCHEDULED`: Planned rest day defined in the weekly schedule or coach prescription.

### 4.2 Streak Calculation Engine ($S$)
Let $Streak$ be the current active sequence of valid consecutive days ending on today (or yesterday if today is still pending):

$$\text{Streak Increment Condition: } \text{Date } D \text{ is } COMPLETED \implies \text{Streak} \leftarrow \text{Streak} + 1$$

$$\text{Rest Day Invariant: } \text{Date } D \text{ is } REST\_SCHEDULED \implies \text{Streak remains preserved (no increment, no reset)}$$

$$\text{Break Condition: } \text{Date } D < Today \land \text{Date } D \text{ was scheduled } \land State(D) \ne COMPLETED \implies \text{Streak} \leftarrow 0$$

$$\text{Multi-Session Rule: } \sum \text{Sessions Completed on Date } D \ge 1 \implies \text{Counts as exactly } 1 \text{ completed day for Streak}$$

### 4.3 Visual Representation of the Fire Icon (🔥)
```tsx
// Active Streak:
<div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
  <span className="text-lg animate-pulse">🔥</span>
  <span className="text-sm font-bold text-amber-400">{currentStreak} Días Racha Activa</span>
</div>

// Inactive / Extinguished Streak:
<div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800/40 border border-slate-700/30 text-slate-500">
  <span className="text-lg opacity-40 grayscale">🔥</span>
  <span className="text-sm font-medium text-slate-500">0 Días · Racha Inactiva</span>
</div>
```

---

## 5. Supabase Database Schema & Data Modeling

Here is the exact relational PostgreSQL schema tailored for Supabase:

```sql
-- 1. PROFILES & ATHLETE PHYSIOLOGY
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  competitive_category text default 'M 30-34',
  avatar_url text,
  weight_kg numeric(5,2) not null default 73.5,
  height_cm integer not null default 182,
  resting_hr integer not null default 48,
  max_hr integer not null default 186,
  cycling_ftp_watts integer not null default 285,
  running_threshold_pace interval not null default '00:03:55',
  swim_css_pace interval not null default '00:01:34',
  vo2_max numeric(4,1) default 61.4,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. RACE TARGETS (5150 CARTAGENA)
create table public.race_goals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  event_name text default 'Triatlón Olímpico 5150 Cartagena',
  target_date date not null default '2027-10-17',
  target_total_time interval not null default '02:15:00',
  target_swim_time interval default '00:25:00',
  target_t1_time interval default '00:02:00',
  target_bike_time interval default '01:05:00',
  target_t2_time interval default '00:01:30',
  target_run_time interval default '00:41:00',
  target_bike_power_watts integer default 245,
  climate_safety_margin_min integer default 3,
  created_at timestamptz default now()
);

-- 3. SCHEDULED WEEKLY MICROCICLES (TEMPLATE)
create type public.day_of_week as enum ('LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM');
create type public.discipline_type as enum ('GYM', 'RUN', 'BIKE', 'SWIM', 'REST', 'RECOVERY');

create table public.weekly_schedule_templates (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  day day_of_week not null,
  discipline discipline_type not null,
  session_title text not null,
  scheduled_time time default '16:30',
  estimated_duration_min integer not null default 60,
  is_rest_day boolean default false,
  unique(user_id, day, discipline)
);

-- 4. SCHEDULED AND LOGGED DAILY WORKOUTS
create type public.session_status as enum ('PENDING', 'COMPLETED', 'MISSED', 'REST_SCHEDULED');

create table public.workout_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  scheduled_date date not null,
  discipline discipline_type not null,
  title text not null,
  planned_duration_min integer not null,
  actual_duration_min integer,
  planned_distance_m numeric(10,2),
  actual_distance_m numeric(10,2),
  rpe_score numeric(3,1), -- 1.0 to 10.0
  status public.session_status not null default 'PENDING',
  notes text,
  completed_at timestamptz,
  created_at timestamptz default now()
);

-- 5. STRENGTH EXERCISE LOGS (FOR GYM SESSIONS LIKE PUSH A)
create table public.exercise_set_logs (
  id uuid default gen_random_uuid() primary key,
  session_id uuid references public.workout_sessions(id) on delete cascade not null,
  exercise_name text not null,
  set_number integer not null,
  target_reps integer not null,
  actual_reps integer,
  target_weight_kg numeric(6,2) not null,
  actual_weight_kg numeric(6,2),
  rpe numeric(3,1),
  completed boolean default false
);

-- 6. DAILY RECOVERY & BIO-READINESS
create table public.daily_recovery_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  log_date date not null,
  readiness_score integer check (readiness_score between 0 and 100),
  sleep_duration_min integer not null, -- e.g. 468 = 7h48m
  sleep_quality_score numeric(3,1), -- 1.0 to 10.0
  morning_energy_score numeric(3,1), -- 1.0 to 10.0
  muscle_fatigue_score numeric(3,1), -- 1.0 to 10.0
  resting_hr integer,
  hrv_rmssd integer,
  doms_locations text[], -- array of body regions: e.g. ['deltoides_anterior', 'lumbar']
  clinical_notes text,
  created_at timestamptz default now(),
  unique(user_id, log_date)
);

-- 7. TRAINING STREAKS TELEMETRY
create table public.training_streaks (
  user_id uuid references public.profiles(id) on delete cascade primary key,
  current_streak integer default 0,
  best_streak integer default 0,
  last_evaluated_date date,
  protect_on_rest_days boolean default true,
  prevent_same_day_duplicates boolean default true,
  updated_at timestamptz default now()
);
```

---

## 6. Implementation Architecture & Engineering Roadmap

### 6.1 Recommended Next.js Folder Structure
```text
src/
├── app/
│   ├── layout.tsx                     # Global App Shell (Sidebar + Top Telemetry Header)
│   ├── page.tsx                       # Redirects to /dashboard
│   ├── (auth)/
│   │   ├── login/page.tsx
│   ├── (dashboard)/
│   │   ├── dashboard/page.tsx         # Dashboard — Cumplimiento & Rachas
│   │   ├── calendar/page.tsx          # Calendario Semanal
│   │   ├── training/
│   │   │   └── [id]/page.tsx          # Training Details (Push A, etc.)
│   │   ├── endurance/page.tsx         # Rendimiento & Disciplinas Hub
│   │   ├── recovery/page.tsx          # Recuperación & Bienestar
│   │   └── settings/page.tsx          # Ajustes & Configuración
│   └── api/
│       ├── workout/complete/route.ts  # Endpoint to mark session & recalculate streak
│       └── recovery/log/route.ts      # Endpoint to record subjective wellness
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx                # Left persistent desktop nav
│   │   ├── TopHeader.tsx              # Top bar with readiness and profile
│   │   └── MobileTabBar.tsx           # Fixed bottom tabs for mobile view
│   ├── ui/
│   │   ├── Button.tsx                 # Champagne, Outlined, and Ghost variants
│   │   ├── Card.tsx                   # Dark luxury surface container with border
│   │   ├── StreakBadge.tsx            # Active 🔥 vs Extinguished streak component
│   │   ├── StatusBadge.tsx            # Completed, Pending, Missed, Rest badges
│   │   ├── CircularProgress.tsx       # Bio-Readiness radial dial
│   │   └── RestTimer.tsx              # Active countdown stopwatch for sets
│   ├── workout/
│   │   ├── ExerciseRow.tsx
│   │   └── CompleteWorkoutModal.tsx   # Modal for duration, distance, RPE & notes
│   └── recovery/
│       ├── SensationSlider.tsx
│       └── SorenessSelector.tsx
├── hooks/
│   ├── useStreak.ts                   # Client-side reactivity for streaks
│   └── useWorkoutTimer.ts             # Precision stopwatch hook
├── lib/
│   ├── supabase/
│   │   ├── client.ts
│   │   └── server.ts
│   └── utils/
│       └── streakCalculator.ts        # Pure TypeScript deterministic streak rules
└── types/
    └── index.ts                       # Database & UI TypeScript interfaces
```

### 6.2 Component & Asset Inventory

#### Static Canvas Photo Assets Ready for Implementation:
- **Cycling Hero:** `{{DATA:IMAGE:IMAGE_21}}` (Male road cyclist on Sabanalarga route, TT aero posture).
- **Running Hero:** `{{DATA:IMAGE:IMAGE_22}}` (Male endurance runner at dusk on athletics track).
- **Swimming Hero:** `{{DATA:IMAGE:IMAGE_20}}` (Male swimmer underwater front-crawl stroke in dark pool).
- **Gym Hero:** `{{DATA:IMAGE:IMAGE_23}}` (Male athlete dumbbell incline press in dark performance training facility).

#### Icons Required (Lucide React or SVG):
- `Flame` (Streak indicator active/inactive)
- `CheckCircle2` (Session completed)
- `Clock` (Session pending)
- `Coffee` or `Moon` (Scheduled rest day)
- `Dumbbell` (Gym / Push A)
- `Bike` (Cycling Sabanalarga)
- `Footprints` (Running 10k)
- `Waves` (Swimming 1.5k)
- `HeartPulse` (VFC / Heart Rate)
- `Sliders` (Settings / Adjustments)

---

## 7. Implementation Checklist & Status Matrix

| Module / Feature | Stitch UI Design Status | Data Model Status | Google AI Studio Action Item |
| :--- | :--- | :--- | :--- |
| **Main Dashboard** | ✅ Approved (`SCREEN_12`) | ✅ Schema defined | Implement Supabase query for today's session and streak count |
| **Weekly Calendar** | ✅ Approved (`SCREEN_10`) | ✅ Schema defined | Wire up filter tabs and click-to-open workout details |
| **Training Details (Push A)** | ✅ Approved (`SCREEN_24`) | ✅ Schema defined | Implement set checking & countdown timer state machine |
| **Endurance Hub** | ✅ Approved (`SCREEN_8`) | ✅ Schema defined | Connect discipline tabs and volume progress calculation |
| **Recovery & Wellness** | ✅ Approved (`SCREEN_4`) | ✅ Schema defined | Connect subjective slider inputs and local DOMS array saving |
| **Settings & Race Target** | ✅ Approved (`SCREEN_6`) | ✅ Schema defined | Implement profile updates and microcycle schedule form |
| **Streak Engine (🔥)** | ✅ Visualized | ✅ Strict logic specified | Deploy Supabase database trigger / edge function for 00:00 midnight roll |
| **Mobile Responsive Views** | ✅ Approved (`SCREEN_14`, `16`) | ✅ Schema defined | Adapt Tailwind grid to mobile breakpoints and bottom nav |

This document serves as the authoritative technical baseline for building the functional production release in Google AI Studio.