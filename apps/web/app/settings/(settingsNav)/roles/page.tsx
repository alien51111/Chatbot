import RolesSettingsPage from "@/features/settings/pages/RolesSettingsPage";
import { SettingsPageGuard } from "@/features/settings/components/SettingsPageGuard";

export default function RolesSettingsRoute() {
  return (
    <SettingsPageGuard page="roles">
      <RolesSettingsPage />
    </SettingsPageGuard>
  );
}
