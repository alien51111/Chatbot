import IntegrationsSettingsPage from "@/features/settings/pages/IntegrationsSettingsPage";
import { SettingsPageGuard } from "@/features/settings/components/SettingsPageGuard";

export default function IntegrationsSettingsRoute() {
  return (
    <SettingsPageGuard page="integrations">
      <IntegrationsSettingsPage />
    </SettingsPageGuard>
  );
}
