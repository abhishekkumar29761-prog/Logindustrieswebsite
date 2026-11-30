import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { PortalShell } from "@/components/portal-shell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.logindustries.com"),
  title: "LOG Industries | Smart Water Controllers, Locks & Door Closers",
  description: "Buy smart water tank controllers, sanitizer dispensers, smartphone security locks and automatic door closers from LOG Industries, New Delhi. Home delivery available.",
  openGraph: { type: "website", siteName: "LOG Industries", locale: "en_IN", images: [{ url: "/logindustries.png" }] },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-white text-slate-900">
        <PortalShell>{children}</PortalShell>
      </body>
    </html>
  );
}
