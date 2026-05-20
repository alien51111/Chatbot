import React from "react";
import SettingsShell from "@/features/settings/components/SettingsShell";

export default function SettingsNavLayout({ children }: { children: React.ReactNode }) {
  return <SettingsShell>{children}</SettingsShell>;
}
