export { default as DashboardLayout } from "./components/DashboardLayout";
export {
  useTheme,
  useSidebarLayout,
  ThemeContext,
  SidebarLayoutContext,
} from "./components/DashboardLayout";

export { LanguageProvider, useLanguage } from "@/lib/i18n";
export { CompanySettingsProvider, useCompanySettings, firstGraphicLetter } from "@/lib/context";
