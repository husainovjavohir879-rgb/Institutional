import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { LanguageProvider } from "@/i18n";
import { AppStateProvider } from "@/context/AppStateContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "LocalCopy Pro — Verified Copy-Trading & Risk Audit",
  description:
    "Institutional-grade verified copy-trading, signal audit and risk-managed social trading platform with AI due-diligence.",
};

export const viewport: Viewport = { themeColor: "#05080f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz">
      <body className="min-h-screen antialiased">
        <LanguageProvider>
          <AppStateProvider>
            <AppShell>{children}</AppShell>
          </AppStateProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
