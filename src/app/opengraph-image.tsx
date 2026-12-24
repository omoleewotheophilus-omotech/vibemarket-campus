import { ImageResponse } from "next/og";

export const alt = "VibeMarket — Your Campus. Your Marketplace. vibemarket.com.ng";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Branded 1200x630 social card, generated from code (no binary asset). */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column",
        justifyContent: "center", padding: "90px",
        background: "linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%)",
        color: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div style={{ width: 110, height: 110, borderRadius: 26, background: "#ffffff",
            color: "#6d28d9", display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 76, fontWeight: 800 }}>V</div>
          <div style={{ fontSize: 68, fontWeight: 800 }}>VibeMarket</div>
        </div>
        <div style={{ marginTop: 64, fontSize: 56, fontWeight: 800, lineHeight: 1.15 }}>
          Your Campus. Your Marketplace.
        </div>
        <div style={{ marginTop: 28, fontSize: 33, color: "#ede9fe", lineHeight: 1.4 }}>
          Buy and sell on Lagos campuses — LASUSTECH, UNILAG, LASU, YABATECH and more.
        </div>
        <div style={{ marginTop: 48, display: "flex" }}>
          <div style={{ background: "#ffffff", color: "#6d28d9", borderRadius: 999,
            padding: "16px 36px", fontSize: 32, fontWeight: 700 }}>vibemarket.com.ng</div>
        </div>
      </div>
    ),
    size,
  );
}
