import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://tokentrim.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "TokenTrim by Meterline — Cut Your LLM API Bill in 60 Seconds",
    template: "%s | TokenTrim by Meterline",
  },
  description:
    "Free deterministic LLM cost audit. Find safer model downgrades, prompt caching, batch pricing, and complexity routing savings across 6 providers.",
  openGraph: {
    title: "TokenTrim by Meterline — LLM Cost Optimizer",
    description:
      "Describe your AI workload in plain English or enter token volumes manually. Get an instant, defensible breakdown of model downgrades, caching, batch, and routing savings.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim by Meterline — LLM Cost Optimizer",
    description:
      "Instant deterministic cost breakdown across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Together AI.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased selection:bg-emerald-100 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
