import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { CompaniesService } from '../companies/companies.service';
import {
  DEFAULT_BUSINESS_HOURS,
  DEFAULT_LANGUAGE,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_TIMEZONE,
  GeneralSettingsData,
  NotificationPreferencesData,
} from './settings.types';
import {
  UpdateGeneralSettingsDto,
  UpdateNotificationPreferencesDto,
} from './dto/settings.dto';

type CompanySettingsJson = {
  general?: Partial<GeneralSettingsData>;
  notifications?: Partial<NotificationPreferencesData>;
};

@Injectable()
export class SettingsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly tenantScope: TenantScopeService,
    private readonly companiesService: CompaniesService,
  ) {}

  private get db() {
    return this.supabase.client;
  }

  private async resolveCompanyId(profile: Profile, companyId?: string): Promise<string> {
    if (companyId ?? profile.company_id) {
      return this.tenantScope.resolveCompanyId(profile, companyId);
    }

    const created = await this.companiesService.create(profile, {
      name: 'Vitas',
      slug: `vitas-${profile.id.slice(0, 8)}`,
    });

    return created.company.id as string;
  }

  private async loadCompany(companyId: string) {
    const { data, error } = await this.db
      .from('companies')
      .select('*')
      .eq('id', companyId)
      .single();

    if (error || !data) throw error ?? new Error('Company not found');
    return data;
  }

  private parseCompanySettings(raw: unknown): CompanySettingsJson {
    if (!raw || typeof raw !== 'object') return {};
    return raw as CompanySettingsJson;
  }

  private async mergeCompanySettings(
    companyId: string,
    patch: CompanySettingsJson,
  ): Promise<Record<string, unknown>> {
    const company = await this.loadCompany(companyId);
    const current = this.parseCompanySettings(company.settings);

    const merged = {
      ...current,
      general: { ...current.general, ...patch.general },
      notifications: { ...current.notifications, ...patch.notifications },
    };

    const { data, error } = await this.db
      .from('companies')
      .update({ settings: merged })
      .eq('id', companyId)
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to update settings');
    return data;
  }

  async getGeneral(profile: Profile, companyId?: string): Promise<{ settings: GeneralSettingsData; companyId: string }> {
    const scopedCompanyId = await this.resolveCompanyId(profile, companyId);
    const company = await this.loadCompany(scopedCompanyId);
    const stored = this.parseCompanySettings(company.settings).general ?? {};

    return {
      companyId: scopedCompanyId,
      settings: {
        companyName: (company.name as string) ?? 'Vitas',
        logoUrl: stored.logoUrl ?? '',
        timezone: stored.timezone ?? DEFAULT_TIMEZONE,
        language: stored.language ?? DEFAULT_LANGUAGE,
        businessHours: stored.businessHours ?? DEFAULT_BUSINESS_HOURS,
      },
    };
  }

  async updateGeneral(
    profile: Profile,
    dto: UpdateGeneralSettingsDto,
    companyId?: string,
  ) {
    const scopedCompanyId = await this.resolveCompanyId(profile, companyId);

    if (dto.companyName) {
      await this.db
        .from('companies')
        .update({ name: dto.companyName })
        .eq('id', scopedCompanyId);
    }

    const generalPatch: Partial<GeneralSettingsData> = {};
    if (dto.logoUrl !== undefined) generalPatch.logoUrl = dto.logoUrl;
    if (dto.timezone !== undefined) generalPatch.timezone = dto.timezone;
    if (dto.language !== undefined) generalPatch.language = dto.language;
    if (dto.businessHours !== undefined) generalPatch.businessHours = dto.businessHours;

    if (Object.keys(generalPatch).length > 0) {
      await this.mergeCompanySettings(scopedCompanyId, { general: generalPatch });
    }

    return this.getGeneral(profile, scopedCompanyId);
  }

  async getNotifications(
    profile: Profile,
    companyId?: string,
  ): Promise<{ preferences: NotificationPreferencesData; companyId: string }> {
    const scopedCompanyId = await this.resolveCompanyId(profile, companyId);
    const company = await this.loadCompany(scopedCompanyId);
    const stored = this.parseCompanySettings(company.settings).notifications ?? {};

    return {
      companyId: scopedCompanyId,
      preferences: {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        ...stored,
      },
    };
  }

  async updateNotifications(
    profile: Profile,
    dto: UpdateNotificationPreferencesDto,
    companyId?: string,
  ) {
    const scopedCompanyId = await this.resolveCompanyId(profile, companyId);

    const notificationsPatch: Partial<NotificationPreferencesData> = {};
    if (dto.emailLeads !== undefined) notificationsPatch.emailLeads = dto.emailLeads;
    if (dto.emailEscalation !== undefined) {
      notificationsPatch.emailEscalation = dto.emailEscalation;
    }
    if (dto.emailDailySummary !== undefined) {
      notificationsPatch.emailDailySummary = dto.emailDailySummary;
    }
    if (dto.emailWeeklyDigest !== undefined) {
      notificationsPatch.emailWeeklyDigest = dto.emailWeeklyDigest;
    }

    await this.mergeCompanySettings(scopedCompanyId, {
      notifications: notificationsPatch,
    });

    return this.getNotifications(profile, scopedCompanyId);
  }
}
