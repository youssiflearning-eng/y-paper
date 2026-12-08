import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: "#5D022A", color: "#FEF0F0", fontFamily: "Arial, sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 32, fontWeight: 700 }}>
        <svg width="54" height="54" viewBox="0 0 42 42" fill="none"><path d="M6 5h30v32H6z" stroke="#FEF0F0" strokeWidth="3"/><path d="m12 21 7 7 13-16" stroke="#FEF0F0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
        Y-Paper
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22, maxWidth: 900 }}>
        <div style={{ fontSize: 24, letterSpacing: 3, textTransform: "uppercase", color: "#FEF0F0" }}>Cambridge IGCSE revision</div>
        <div style={{ fontSize: 78, lineHeight: 1.05, fontWeight: 700, letterSpacing: -4 }}>Find your next question.</div>
        <div style={{ fontSize: 28, color: "#FFFFFF" }}>Papers, topics and revision resources in one clear place.</div>
      </div>
      <div style={{ fontSize: 20, borderTop: "1px solid #FEF0F0", paddingTop: 20 }}>Cambridge International only</div>
    </div>,
    size,
  );
}
