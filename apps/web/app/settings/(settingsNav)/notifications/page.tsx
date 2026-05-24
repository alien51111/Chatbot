import NotificationsSettingsPage from "@/features/settings/pages/NotificationsSettingsPage";
import { SettingsPageGuard } from "@/features/settings/components/SettingsPageGuard";

export default function NotificationsSettingsRoute() {
  return (
    <SettingsPageGuard page="notifications">
      <NotificationsSettingsPage />
    </SettingsPageGuard>
  );
}
