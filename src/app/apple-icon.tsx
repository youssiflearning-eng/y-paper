import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FEF0F0", borderRadius: 38 }}>
      <svg width="112" height="112" viewBox="0 0 112 112" fill="none">
        <rect x="14" y="12" width="84" height="88" rx="18" fill="#FFFFFF" stroke="#5D022A" strokeWidth="5" />
        <path d="m31 57 17 17 34-38" stroke="#5D022A" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>,
    size,
  );
}
