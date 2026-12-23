import { ImageResponse } from "next/og";
export const dynamic = "force-static";
export function GET() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#6d28d9", color: "#fff", fontSize: 180 * 0.55, fontWeight: 900, borderRadius: 180 * 0.22 }}>V</div>,
    { width: 180, height: 180 });
}
