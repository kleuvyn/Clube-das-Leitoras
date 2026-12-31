import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, DM_Sans } from "next/font/google";
import "./globals.css";
import RootClient from "./RootClient";
import { DEFAULT_DESCRIPTION, DEFAULT_OG_IMAGE, jsonLd, SITE_NAME, SITE_URL } from "@/lib/seo";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
});

export const metadata: Metadata = {
  title: {
    default: "Clube das Leitoras",
    template: "%s | Clube das Leitoras",
  },
  description: DEFAULT_DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  applicationName: "Clube das Leitoras",
  appleWebApp: { capable: true, statusBarStyle: "default", title: SITE_NAME },
  formatDetection: { telephone: false },
  robots: {
    index: process.env.VERCEL_ENV !== 'preview',
    follow: process.env.VERCEL_ENV !== 'preview',
    googleBot: {
      index: process.env.VERCEL_ENV !== 'preview',
      follow: process.env.VERCEL_ENV !== 'preview',
    },
  },
  icons: {
    icon: [
      { url: "/pwa-icon-192.png?v=2027", type: "image/png", sizes: "192x192" },
      { url: "/pwa-icon-512.png?v=2027", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/pwa-icon-180.png?v=2027", sizes: "180x180" }],
    other: [{ rel: "manifest", url: "/manifest.webmanifest" }],
  },
  openGraph: {
    title: "Clube das Leitoras",
    description:
      "Onde a última página é apenas o convite para um café e uma boa conversa. Livro do mês, encontros em Brasília e rodas de leitura.",
    url: SITE_URL,
    siteName: "Clube das Leitoras",
    type: "website",
    locale: "pt_BR",
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Clube das Leitoras",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Clube das Leitoras",
    description:
      "Onde a última página é apenas o convite para um café e uma boa conversa. Livro do mês, encontros em Brasília e rodas de leitura.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#86C7C6',
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${dmSans.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/logo-clube-leitoras-completa.png` },
            { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: SITE_URL, inLanguage: 'pt-BR', publisher: { '@id': `${SITE_URL}/#organization` } },
          ],
        }) }} />
        <RootClient>{children}</RootClient>
      </body>
    </html>
  );
}
