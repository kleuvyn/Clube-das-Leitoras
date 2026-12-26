import type { Metadata } from "next";
import { Plus_Jakarta_Sans, DM_Sans } from "next/font/google";
import "./globals.css";
import RootClient from "./RootClient";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://clubedasleitoras.com.br";

export const metadataBase = new URL(siteUrl);

export const metadata: Metadata = {
  title: {
    default: "Clube das Leitoras",
    template: "%s | Clube das Leitoras",
  },
  description:
    "Clube das Leitoras em Brasília: leituras compartilhadas, livro do mês, encontros, rodas e Páginas Literárias.",
  metadataBase: new URL(siteUrl),
  applicationName: "Clube das Leitoras",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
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
    url: siteUrl,
    siteName: "Clube das Leitoras",
    type: "website",
    locale: "pt_BR",
    images: [
      {
        url: "/og-image.png?v=2027",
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
    images: ["/og-image.png?v=2027"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} ${dmSans.variable}`}>
      <body>
        <RootClient>{children}</RootClient>
      </body>
    </html>
  );
}
