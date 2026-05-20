import type { Metadata } from "next";
import "./globals.css";
import { DashboardLayout } from "@/features/layout";
import { AppProviders } from "@/lib/providers/AppProviders";
import { CompanySettingsProvider } from "@/lib/context/CompanySettingsContext";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";

export const metadata: Metadata = {
  title: "Vitas Dashboard — Unified Chatbot Platform",
  description:
    "Unified Chatbot Dashboard for Vitas Iraq. Manage Facebook, Instagram, WhatsApp, and Website conversations. AI-powered loan qualification, customer support, and analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <AppProviders>
          <LanguageProvider>
            <CompanySettingsProvider>
              <DashboardLayout>{children}</DashboardLayout>
            </CompanySettingsProvider>
          </LanguageProvider>
        </AppProviders>
      </body>
    </html>
  );
}
