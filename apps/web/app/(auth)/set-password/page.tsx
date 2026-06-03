import type { Metadata } from "next";
import { Suspense } from "react";
import { SetPasswordPage } from "@/features/auth";

export const metadata: Metadata = {
  title: "Set password — Vitas Dashboard",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SetPasswordPage />
    </Suspense>
  );
}
