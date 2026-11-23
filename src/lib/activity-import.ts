/**
 * Parsers de archivos de actividad (.gpx / .fit). Se ejecutan SOLO en el cliente:
 * el archivo se lee localmente y nunca se sube tal cual al servidor.
 */
export type ImportDiscipline = "run" | "bike" | "swim";

export type ImportSource = "gpx" | "fit";

export interface ParsedActivity {
  source: ImportSource;
  name: string;
  date: string; // YYYY-MM-DD (hora local)
  discipline: ImportDiscipline;
  durationMin: number;
  distanceKm: number | null;
  elevationGainM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgCadence: number | null;
  externalId: string;
}

function localISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function round(n: number, decimals = 0): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

function buildExternalId(name: string, date: string, distanceKm: number | null) {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "actividad"}|${date}|${(distanceKm ?? 0).toFixed(2)}`;
}

function guessDisciplineFromSpeed(avgKmh: number | null): ImportDiscipline {
  if (avgKmh === null) return "run";
  if (avgKmh < 4) return "swim";
  if (avgKmh <= 15) return "run";
  return "bike";
}

function guessDisciplineFromType(raw: string | null | undefined): ImportDiscipline | null {
  if (!raw) return null;
  const t = raw.toLowerCase();
  if (t.includes("run") || t.includes("trail") || t.includes("walk") || t.includes("hik")) return "run";
  if (t.includes("bik") || t.includes("cycl") || t.includes("ride")) return "bike";
  if (t.includes("swim")) return "swim";
  return null;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function parseGpx(text: string, fileName: string): ParsedActivity {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.querySelector("parsererror")) {
    throw new Error("El archivo GPX no es válido.");
  }

  const points = Array.from(doc.getElementsByTagName("trkpt"));
  if (points.length < 2) {
    throw new Error("El GPX no contiene puntos de track suficientes.");
  }

  const childText = (el: Element, tag: string): string | null => {
    // Soporta prefijos de namespace (gpxtpx:hr) comparando por localName
    const all = el.getElementsByTagName("*");
    for (let i = 0; i < all.length; i++) {
      if (all[i].localName === tag) return all[i].textContent;
    }
    return null;
  };

  let distanceKm = 0;
  let gain = 0;
  let prev = null as { lat: number; lon: number; ele: number | null } | null;
  let firstTime: Date | null = null;
  let lastTime: Date | null = null;
  const hrs: number[] = [];
  const cads: number[] = [];

  for (const pt of points) {
    const lat = parseFloat(pt.getAttribute("lat") ?? "");
    const lon = parseFloat(pt.getAttribute("lon") ?? "");
    if (Number.isNaN(lat) || Number.isNaN(lon)) continue;

    const eleRaw = childText(pt, "ele");
    const ele = eleRaw !== null ? parseFloat(eleRaw) : NaN;
    const eleVal = Number.isNaN(ele) ? null : ele;

    const timeRaw = childText(pt, "time");
    if (timeRaw) {
      const t = new Date(timeRaw);
      if (!Number.isNaN(t.getTime())) {
        if (!firstTime) firstTime = t;
        lastTime = t;
      }
    }

    const hr = parseFloat(childText(pt, "hr") ?? "");
    if (!Number.isNaN(hr) && hr > 0) hrs.push(hr);
    const cad = parseFloat(childText(pt, "cad") ?? "");
    if (!Number.isNaN(cad) && cad > 0) cads.push(cad);

    if (prev) {
      distanceKm += haversineKm(prev.lat, prev.lon, lat, lon);
      if (eleVal !== null && prev.ele !== null && eleVal > prev.ele) {
        // Umbral de 0.5 m para filtrar ruido del GPS
        const diff = eleVal - prev.ele;
        if (diff >= 0.5) gain += diff;
      }
    }
    prev = { lat, lon, ele: eleVal ?? prev?.ele ?? null };
  }

  const metaName = doc.querySelector("trk > name")?.textContent?.trim();
  const name = metaName || fileName.replace(/\.gpx$/i, "") || "Actividad GPX";
  const metaTime = doc.querySelector("metadata > time")?.textContent;
  const startDate =
    firstTime ?? (metaTime ? new Date(metaTime) : null) ?? new Date();

  const durationMin =
    firstTime && lastTime
      ? Math.max(1, Math.round((lastTime.getTime() - firstTime.getTime()) / 60000))
      : 1;

  const avgKmh =
    firstTime && lastTime && lastTime.getTime() > firstTime.getTime()
      ? distanceKm / ((lastTime.getTime() - firstTime.getTime()) / 3600000)
      : null;

  const typeRaw = doc.querySelector("trk > type")?.textContent;
  const discipline =
    guessDisciplineFromType(typeRaw) ?? guessDisciplineFromSpeed(avgKmh);

  const date = localISODate(startDate);
  const dist = distanceKm > 0 ? round(distanceKm, 2) : null;

  return {
    source: "gpx",
    name,
    date,
    discipline,
    durationMin,
    distanceKm: dist,
    elevationGainM: gain > 0 ? Math.round(gain) : null,
    avgHr: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
    maxHr: hrs.length ? Math.round(Math.max(...hrs)) : null,
    avgCadence: cads.length ? Math.round(cads.reduce((a, b) => a + b, 0) / cads.length) : null,
    externalId: buildExternalId(name, date, dist),
  };
}

export async function parseFit(
  buffer: ArrayBuffer,
  fileName: string
): Promise<ParsedActivity> {
  const { default: FitParser } = await import("fit-file-parser");
  const parser = new FitParser({ speedUnit: "km/h", lengthUnit: "m" });

  let parsed;
  try {
    parsed = await parser.parseAsync(buffer);
  } catch {
    throw new Error("No se pudo leer el archivo FIT.");
  }

  const session = parsed.sessions?.[0];
  if (!session) {
    throw new Error("El FIT no contiene datos de sesión.");
  }

  const seconds = session.total_timer_time ?? session.total_elapsed_time ?? 0;
  if (seconds <= 0) throw new Error("El FIT no contiene duración válida.");

  const startDate = session.start_time ? new Date(session.start_time) : new Date();
  const date = localISODate(startDate);
  const distM = session.total_distance ?? 0;
  const dist = distM > 0 ? round(distM / 1000, 2) : null;

  const sportRaw = String(session.sport ?? "");
  const discipline =
    guessDisciplineFromType(sportRaw) ??
    guessDisciplineFromSpeed(
      dist ? dist / (seconds / 3600) : null
    );

  // En carrera, FIT reporta cadencia por pierna: se duplica a pasos/min
  const cadRaw = session.avg_cadence ?? null;
  const cadence =
    cadRaw && cadRaw > 0
      ? Math.round(discipline === "run" ? cadRaw * 2 : cadRaw)
      : null;

  const name =
    fileName.replace(/\.fit$/i, "") ||
    `${sportRaw || "Actividad"} FIT`;

  return {
    source: "fit",
    name,
    date,
    discipline,
    durationMin: Math.max(1, Math.round(seconds / 60)),
    distanceKm: dist,
    elevationGainM: session.total_ascent ? Math.round(session.total_ascent) : null,
    avgHr: session.avg_heart_rate ? Math.round(session.avg_heart_rate) : null,
    maxHr: session.max_heart_rate ? Math.round(session.max_heart_rate) : null,
    avgCadence: cadence,
    externalId: buildExternalId(name, date, dist),
  };
}
