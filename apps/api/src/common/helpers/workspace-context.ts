import { SupabaseService } from '../../config/supabase.service';
import {
  BusinessHourDay,
  DEFAULT_BUSINESS_HOURS,
  DEFAULT_LANGUAGE,
  DEFAULT_TIMEZONE,
  GeneralSettingsData,
} from '../../modules/v1/settings/settings.types';
import { buildBusinessHoursAiContext, isWithinBusinessHours } from './business-hours.util';

export type WorkspaceContext = {
  companyName: string;
  timezone: string;
  language: string;
  businessHours: BusinessHourDay[];
  isOpen: boolean;
  nextOpenLabel: string;
  aiInstruction: string;
};

function parseGeneralSettings(raw: unknown): Partial<GeneralSettingsData> {
  if (!raw || typeof raw !== 'object') return {};
  const settings = raw as { general?: Partial<GeneralSettingsData> };
  return settings.general ?? {};
}

export async function loadWorkspaceContext(
  supabase: SupabaseService,
  companyId: string | null,
): Promise<WorkspaceContext | null> {
  if (!companyId) return null;

  const { data: company, error } = await supabase.client
    .from('companies')
    .select('name, settings')
    .eq('id', companyId)
    .maybeSingle();

  if (error || !company) return null;

  const stored = parseGeneralSettings(company.settings);
  const businessHours = stored.businessHours ?? DEFAULT_BUSINESS_HOURS;
  const timezone = stored.timezone ?? DEFAULT_TIMEZONE;
  const language = stored.language ?? DEFAULT_LANGUAGE;
  const companyName = (company.name as string) ?? 'Company';
  const hoursContext = buildBusinessHoursAiContext({
    companyName,
    timezone,
    language,
    businessHours,
  });

  return {
    companyName,
    timezone,
    language,
    businessHours,
    isOpen: hoursContext.isOpen,
    nextOpenLabel: hoursContext.nextOpenLabel,
    aiInstruction: hoursContext.instruction,
  };
}

export { isWithinBusinessHours };
