import type { Metadata } from "next";
import { inter, archivo } from "@/lib/fonts";
import "./globals.css";

const SITE_URL = "https://www.tracebuild.ch";
const TITLE = "TRACEBUILD - Softwarelösungen für Fachbereiche";
const DESCRIPTION =
  "TRACEBUILD entwickelt Softwarelösungen für Fachbereiche mit hohen Ansprüchen an Genauigkeit und Nachvollziehbarkeit. Erste Lösung: TRACEBUILD Architect.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "TRACEBUILD",
  openGraph: {
    type: "website",
    locale: "de_CH",
    siteName: "TRACEBUILD",
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" className={`${inter.variable} ${archivo.variable}`}>
      <body className="antialiased font-sans">{children}</body>
    </html>
  );
}
