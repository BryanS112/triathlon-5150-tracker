import { ImageResponse } from "next/og";

export function generateImageMetadata() {
  return [
    {
      id: "192",
      size: { width: 192, height: 192 },
      contentType: "image/png",
    },
    {
      id: "512",
      size: { width: 512, height: 512 },
      contentType: "image/png",
    },
  ];
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const iconId = String(await id);
  const dim = iconId === "512" ? 512 : 192;
  const radius = Math.round(dim * 0.22);
  const fontSize = Math.round(dim * 0.34);
  const barWidth = Math.round(dim * 0.54);
  const barHeight = Math.max(4, Math.round(dim * 0.045));
  const subFont = Math.round(dim * 0.085);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0c0e13",
          borderRadius: radius,
          border: `${Math.max(2, Math.round(dim * 0.02))}px solid #2a2620`,
          color: "#e1e2ea",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize,
            fontWeight: 700,
            letterSpacing: "-0.05em",
            lineHeight: 1,
          }}
        >
          5150
        </div>
        <div
          style={{
            width: barWidth,
            height: barHeight,
            borderRadius: barHeight,
            background: "#c7b59d",
            marginTop: Math.round(dim * 0.055),
          }}
        />
        <div
          style={{
            display: "flex",
            marginTop: Math.round(dim * 0.045),
            fontSize: subFont,
            fontWeight: 700,
            letterSpacing: "0.18em",
            color: "#c7b59d",
          }}
        >
          CARTAGENA
        </div>
      </div>
    ),
    { width: dim, height: dim }
  );
}
