import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function HomeOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 68,
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 28,
            fontWeight: 700,
          }}
        >
          <span
            style={{
              backgroundColor: "#059669",
              color: "#ffffff",
              padding: "8px 16px",
              borderRadius: 12,
            }}
          >
            TT
          </span>
          <span>TokenTrim by Meterline</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>
            Cut your LLM API bill without rewriting your app.
          </div>
          <div style={{ fontSize: 28, color: "#94a3b8" }}>
            Deterministic model downgrades, prompt caching, batch pricing &amp; routing math across 6 providers.
          </div>
        </div>

        <div style={{ fontSize: 22, color: "#34d399", fontWeight: 600 }}>
          Free Audit · No Login Required · Verified Dec 2026 Pricing
        </div>
      </div>
    ),
    size,
  );
}
