import GeneralSettingsPage from "@/features/settings/pages/GeneralSettingsPage";
import { SettingsPageGuard } from "@/features/settings/components/SettingsPageGuard";

export default function GeneralSettingsRoute() {
  return (
    <SettingsPageGuard page="general">
      <GeneralSettingsPage />
    </SettingsPageGuard>
  );
}
