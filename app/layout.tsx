import type { Metadata } from "next";
import { Archivo, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";

// Closest Google Fonts to the site's Adobe fonts (Larken + Roc Grotesk). See DESIGN.md.
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
});

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Prospect Review Queue",
  description: "Local review queue for a simulated LinkedIn + email prospecting workflow",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions (Grammarly, ColorZilla, Dark Reader, etc.) add attributes
    // to <html>/<body> before React hydrates. This only ignores attribute diffs on these two elements, not children.
    <html
      lang="en"
      className={`${newsreader.variable} ${archivo.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
