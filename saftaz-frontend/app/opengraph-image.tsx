import { ImageResponse } from "next/og";

export const alt = "SAFTAZ — Mobile Legends streamer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "linear-gradient(120deg, #0B0B12 0%, #1d1540 55%, #0f3b33 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#38D9A9", letterSpacing: 6 }}>
          LIVE · MLBB · COMMUNITY
        </div>
        <div style={{ fontSize: 160, fontWeight: 800, letterSpacing: 8, marginTop: 20 }}>SAFTAZ</div>
        <div style={{ fontSize: 36, color: "#A1A1AA", marginTop: 12 }}>saftaz.mn</div>
      </div>
    ),
    size,
  );
}
