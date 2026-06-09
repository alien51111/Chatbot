import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginPage } from "@/features/auth";

export const metadata: Metadata = {
  title: "Sign in — Vitas Dashboard",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginPage />
    </Suspense>
  );
}
