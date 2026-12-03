import type { Metadata, Viewport } from "next";
import { Geist, Unbounded } from "next/font/google";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteNotices } from "@/components/layout/site-notices";
import { MotionProvider } from "@/components/motion/motion-provider";
import { ToastProvider } from "@/components/ui/toast";
import { AuthProvider } from "@/hooks/use-auth";
import { PointsProvider } from "@/hooks/use-points";
import { RealtimeProvider } from "@/hooks/use-realtime";
import { siteConfig } from "@/lib/config";
import { getApiStatus, getCurrentStream, getStreamer } from "@/services/public";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin", "cyrillic"] });
const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin", "cyrillic"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: "SAFTAZ — Mobile Legends стример", template: "%s | SAFTAZ" },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: ["Saftaz", "MLBB", "Mobile Legends", "стример", "Монгол", "LIVE", "giveaway", "esports"],
  openGraph: {
    type: "website",
    locale: "mn_MN",
    siteName: siteConfig.name,
    url: siteConfig.url,
    title: "SAFTAZ — Mobile Legends стример",
    description: siteConfig.description,
  },
  twitter: { card: "summary_large_image", title: "SAFTAZ", description: siteConfig.description },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: "#0B0B12",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [current, streamer, apiUp] = await Promise.all([getCurrentStream(), getStreamer(), getApiStatus()]);
  return (
    <html lang="mn" className={`${geist.variable} ${unbounded.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* Refraction map for the liquid-glass header (used via backdrop-filter: url(#liquid)) */}
        <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
          <filter id="liquid" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.006 0.02" numOctaves={2} seed={11} result="n" />
            <feGaussianBlur in="n" stdDeviation="2.5" result="nb" />
            <feDisplacementMap in="SourceGraphic" in2="nb" scale={26} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
        <AuthProvider>
          <ToastProvider>
          <PointsProvider>
          <RealtimeProvider initial={current}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2">
            Агуулга руу шилжих
          </a>
          <SiteHeader live={current.live} />
          <SiteNotices apiDown={!apiUp && !siteConfig.enableDemo} />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter socials={streamer.socials} />
          <MotionProvider />
          </RealtimeProvider>
          </PointsProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
