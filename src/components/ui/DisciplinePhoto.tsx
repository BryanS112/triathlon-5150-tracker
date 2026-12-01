import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { Bike, Footprints, Waves } from "lucide-react";
import { cn } from "@/lib/utils";

export type PhotoDiscipline = "swim" | "bike" | "run";

/**
 * Fotografía deportiva original del proyecto (public/images/disciplines).
 * `position` mantiene al atleta dentro del encuadre en cualquier proporción.
 */
export const DISCIPLINE_PHOTOS: Record<
  PhotoDiscipline,
  { src: string; alt: string; position: string; label: string; icon: LucideIcon }
> = {
  swim: {
    src: "/images/disciplines/swimming-pool.jpg",
    alt: "Nadador de crol en piscina olímpica",
    position: "62% 45%",
    label: "Natación",
    icon: Waves,
  },
  bike: {
    src: "/images/disciplines/cycling-road.jpg",
    alt: "Ciclista de ruta en carretera costera",
    position: "36% 55%",
    label: "Ciclismo",
    icon: Bike,
  },
  run: {
    src: "/images/disciplines/running-night.jpg",
    alt: "Corredor en pista de atletismo nocturna",
    position: "56% 40%",
    label: "Carrera",
    icon: Footprints,
  },
};

interface DisciplinePhotoProps {
  discipline: PhotoDiscipline;
  /** Texto de la etiqueta; por defecto el nombre de la disciplina. */
  label?: string;
  sizes?: string;
  priority?: boolean;
  /** Muestra u oculta la pequeña etiqueta superior. */
  showLabel?: boolean;
  className?: string;
}

/**
 * Foto limpia, sin gradientes ni cajas encima: solo una etiqueta mínima
 * en la esquina para identificar el segmento.
 */
export function DisciplinePhoto({
  discipline,
  label,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
  showLabel = true,
  className,
}: DisciplinePhotoProps) {
  const photo = DISCIPLINE_PHOTOS[discipline];
  const Icon = photo.icon;

  return (
    <figure
      className={cn(
        "relative overflow-hidden bg-[#0c0e13] ring-1 ring-inset ring-foreground/10",
        className
      )}
    >
      <Image
        src={photo.src}
        alt={photo.alt}
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover"
        style={{ objectPosition: photo.position }}
      />
      {showLabel && (
        <figcaption className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
          <Icon className="size-3.5" aria-hidden="true" />
          {label ?? photo.label}
        </figcaption>
      )}
    </figure>
  );
}
