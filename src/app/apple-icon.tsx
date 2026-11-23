import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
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
          background: "#09090b",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 62,
            fontWeight: 900,
            letterSpacing: "-0.05em",
            lineHeight: 1,
          }}
        >
          5150
        </div>
        <div
          style={{
            width: 96,
            height: 8,
            borderRadius: 8,
            background: "#ea580c",
            marginTop: 10,
          }}
        />
        <div
          style={{
            display: "flex",
            marginTop: 8,
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.18em",
            color: "#f97316",
          }}
        >
          CARTAGENA
        </div>
      </div>
    ),
    { ...size }
  );
}
