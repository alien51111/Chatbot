import type { Metadata } from "next";
import "./globals.css";
import DashboardLayout from "./components/layout/DashboardLayout";
import { CompanySettingsProvider } from "./context/CompanySettingsContext";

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
    <html lang="en">
      <body suppressHydrationWarning>
        <CompanySettingsProvider>
          <DashboardLayout>{children}</DashboardLayout>
        </CompanySettingsProvider>
      </body>
    </html>
  );
}
