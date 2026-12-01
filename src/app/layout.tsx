import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaManager } from "@/components/pwa/PwaManager";

export const metadata: Metadata = {
  title: {
    default: "likewise. — Christmas Secret Santa 2026 | Less guessing. More gifting.",
    template: "%s | likewise.",
  },
  description:
    "Christmas Secret Santa 2026 — Discover gift vibes, chat anonymously, trade mystery clues, and unwrap your Secret Santa at the Grand Reveal.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "likewise.",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#193E35",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased bg-cream text-ink selection:bg-festive-gold/30">
        <PwaManager />
        {children}
      </body>
    </html>
  );
}
