import PersonalInformationSettingsPage from "@/features/settings/pages/PersonalInformationSettingsPage";
import { SettingsPageGuard } from "@/features/settings/components/SettingsPageGuard";

export default function PersonalSettingsRoute() {
  return (
    <SettingsPageGuard page="personal">
      <PersonalInformationSettingsPage />
    </SettingsPageGuard>
  );
}
