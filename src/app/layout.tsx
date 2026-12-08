import type { Metadata } from "next";
import { Suspense } from "react";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Navbar } from "@/components/Navbar";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
});

const plusJakarta = Plus_Jakarta_Sans({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-heading",
});

export const metadata: Metadata = {
  title: "Wayza — Plan, Connect & Settle Group Trips",
  description:
    "Collaborative multi-stop group trip planner with smart expense settlement and route matching.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${dmSans.variable} ${plusJakarta.variable} min-h-screen bg-topo antialiased`}
      >
        <ThemeProvider>
          <Suspense
            fallback={
              <div className="h-16 border-b border-[var(--border-color)]" />
            }
          >
            <Navbar />
          </Suspense>
          <main>{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}