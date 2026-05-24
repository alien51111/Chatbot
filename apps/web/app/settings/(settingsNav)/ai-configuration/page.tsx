import AiConfigurationSettingsPage from "@/features/settings/pages/AiConfigurationSettingsPage";
import { SettingsPageGuard } from "@/features/settings/components/SettingsPageGuard";

export default function AiConfigurationSettingsRoute() {
  return (
    <SettingsPageGuard page="ai-configuration">
      <AiConfigurationSettingsPage />
    </SettingsPageGuard>
  );
}
