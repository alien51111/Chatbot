import type { Metadata, Viewport } from "next";
import "./globals.css";
import ConditionalDashboardLayout from "@/features/layout/components/ConditionalDashboardLayout";
import { AppProviders } from "@/lib/providers/AppProviders";
import { CompanySettingsProvider } from "@/lib/context/CompanySettingsContext";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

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
              <ConditionalDashboardLayout>{children}</ConditionalDashboardLayout>
            </CompanySettingsProvider>
          </LanguageProvider>
        </AppProviders>
      </body>
    </html>
  );
}
