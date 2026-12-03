import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaManager } from "@/components/pwa/PwaManager";
import { ChristmasSnowfall } from "@/components/features/ChristmasEffects";

export const metadata: Metadata = {
  title: {
    default: "Tolaram Secret Santa 2026 — Ho Ho Ho! Less guessing. More gifting.",
    template: "%s | Tolaram Secret Santa",
  },
  description:
    "Tolaram Secret Santa 2026 — Discover gift vibes, share wishlists, chat anonymously with your Santa, trade mystery clues, and unwrap at the Christmas Grand Reveal.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Tolaram Santa",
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
  themeColor: "#991B1B",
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
        <ChristmasSnowfall />
        <PwaManager />
        {children}
      </body>
    </html>
  );
}
