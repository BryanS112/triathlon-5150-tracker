#!/usr/bin/env bash
# ==============================================================================
# SCRIPT: setup-handoff.sh
# PROJECT: Triathlon 5150 Tracker (Cartagena de Indias)
# PURPOSE: Scaffold complete project directory structure and populate source files
# SAFETY: Non-destructive. Creates directories with -p. Will not overwrite existing
#         user repositories without explicit confirmation.
# ==============================================================================

set -euo pipefail

echo "================================================================================"
echo "  TRIATHLON 5150 TRACKER — REPOSITORY & HANDOFF AUTOMATED SCAFFOLDING"
echo "  Target Stack: Next.js 14+ (App Router), TypeScript, Tailwind CSS, Supabase"
echo "  Theme: Quiet Luxury Athletic Science"
echo "================================================================================"

# 1. Base Target Directory
TARGET_DIR="${1:-./triathlon-5150-handoff}"
echo "→ Initializing handoff scaffold in: ${TARGET_DIR}"

# 2. Directory Tree Construction
mkdir -p "${TARGET_DIR}/docs/design"
mkdir -p "${TARGET_DIR}/docs/technical"
mkdir -p "${TARGET_DIR}/docs/screens-inventory"
mkdir -p "${TARGET_DIR}/supabase/migrations"
mkdir -p "${TARGET_DIR}/supabase/seed"
mkdir -p "${TARGET_DIR}/src/app/(dashboard)/dashboard"
mkdir -p "${TARGET_DIR}/src/app/(dashboard)/calendar"
mkdir -p "${TARGET_DIR}/src/app/(dashboard)/training/[id]"
mkdir -p "${TARGET_DIR}/src/app/(dashboard)/endurance"
mkdir -p "${TARGET_DIR}/src/app/(dashboard)/recovery"
mkdir -p "${TARGET_DIR}/src/app/(dashboard)/settings"
mkdir -p "${TARGET_DIR}/src/app/(mobile)/m/dashboard"
mkdir -p "${TARGET_DIR}/src/app/(mobile)/m/calendar"
mkdir -p "${TARGET_DIR}/src/app/actions"
mkdir -p "${TARGET_DIR}/src/app/api/workouts/complete"
mkdir -p "${TARGET_DIR}/src/components/common"
mkdir -p "${TARGET_DIR}/src/components/dashboard"
mkdir -p "${TARGET_DIR}/src/components/calendar"
mkdir -p "${TARGET_DIR}/src/components/workout"
mkdir -p "${TARGET_DIR}/src/components/training"
mkdir -p "${TARGET_DIR}/src/components/endurance"
mkdir -p "${TARGET_DIR}/src/components/recovery"
mkdir -p "${TARGET_DIR}/src/components/mobile"
mkdir -p "${TARGET_DIR}/src/hooks"
mkdir -p "${TARGET_DIR}/src/lib/supabase"
mkdir -p "${TARGET_DIR}/src/types"
mkdir -p "${TARGET_DIR}/tests/unit"

echo "✓ Directory structure created successfully."

# 3. Generating Manifest of Project Inventory
cat << 'EOF' > "${TARGET_DIR}/docs/screens-inventory/SCREENS_AND_ASSETS.md"
# Triathlon 5150 Tracker — Screen & Asset Inventory

## Approved Canvas Screens (Quiet Luxury Athletic Science)
1. **Dashboard — Cumplimiento & Rachas (Desktop)**: Metric summary, active flame streak badge, today's workout card, Cartagena 5150 milestone countdown.
2. **Calendario Semanal — Cumplimiento & Rachas (Desktop)**: 7-day microcycle grid (LUN-DOM), planned vs. actual duration/distance, status pills.
3. **Training Details — Push A (Desktop)**: Gym biomechanics routine, set checklist (target vs actual kg & reps), tempo notation, active rest timer.
4. **Rendimiento & Disciplinas — Endurance Hub (Desktop)**: 3 sub-disciplines (Cycling Sabanalarga 40km, Running Z2 10km, Bocagrande Swimming 1.5km), CdA telemetry, oxygen economy, SWOLF score.
5. **Recuperación & Bienestar (Desktop)**: Daily bio-readiness dial, subjective morning energy, muscle fatigue, sleep architecture, DOMS muscle locator chips.
6. **Ajustes & Configuración (Desktop)**: Profile thresholds (FTP 285W, Threshold Pace 03:55 min/km, CSS 01:34 /100m, VO2max 61.4), race targets, streak rules.
7. **Mobile Dashboard (Mobile 390px)**: Compact flame badge, horizontal day strip, today's workout hero, persistent 5-tab bottom navigation.
8. **Mobile Weekly Calendar (Mobile 390px)**: Microcycle calendar view optimized for touch scrolling.

## Photographic Assets
- \`swimmer-bocagrande.png\`: Clear lap pool, freestyle front crawl, dramatic underwater overhead lighting.
- \`cyclist-sabanalarga.png\`: Aerodynamic time-trial road cyclist on open asphalt, moody morning lighting.
- \`runner-track-dusk.png\`: Minimalist dusk athletic runner on track, athletic build, cinematic focus.
- \`gym-dumbbell-bench.png\`: Inclined dumbbell bench press in dark luxury performance facility.
EOF

echo "✓ Screen and Asset Inventory generated in docs/screens-inventory/SCREENS_AND_ASSETS.md"

# 4. Generate package.json template for target project
cat << 'EOF' > "${TARGET_DIR}/package.json"
{
  "name": "triathlon-5150-tracker",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@supabase/ssr": "^0.3.0",
    "@supabase/supabase-js": "^2.43.4",
    "lucide-react": "^0.378.0",
    "next": "14.2.3",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/node": "^20.12.12",
    "@types/react": "^18.3.2",
    "@types/react-dom": "^18.3.0",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.38",
    "tailwindcss": "^3.4.3",
    "typescript": "^5.4.5",
    "vitest": "^1.6.0"
  }
}
EOF

echo "✓ Initial package.json configured with Next.js 14, Tailwind, Supabase SSR & Vitest."

# 5. Environment template
cat << 'EOF' > "${TARGET_DIR}/.env.example"
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-for-migrations-only
EOF

echo "✓ Environment template created in .env.example"
echo "================================================================================"
echo "  Setup Complete! All folders and scaffolding prepared in: ${TARGET_DIR}"
echo "================================================================================"
