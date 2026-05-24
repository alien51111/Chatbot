import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../../config/supabase.service';
import { MEDIA_TYPES } from '../../../common/constants/platform';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { CompleteUploadDto, CreateUploadDto } from './dto/upload.dto';

const ALLOWED_MIME: Record<string, string[]> = {
  [MEDIA_TYPES.IMAGE]: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  [MEDIA_TYPES.DOCUMENT]: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  [MEDIA_TYPES.AUDIO]: ['audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/webm'],
  [MEDIA_TYPES.VIDEO]: ['video/mp4', 'video/webm', 'video/quicktime'],
};

function formatUpload(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    conversationId: row.conversation_id,
    mediaType: row.media_type,
    fileName: row.file_name,
    mimeType: row.mime_type,
    storagePath: row.storage_path,
    publicUrl: row.public_url,
    sizeBytes: row.size_bytes,
    status: row.status,
    createdAt: row.created_at,
  };
}

@Injectable()
export class UploadsService extends TenantAwareService {
  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly config: ConfigService,
  ) {
    super(supabase, tenantScope);
  }

  private validateMime(mediaType: string, mimeType: string) {
    const allowed = ALLOWED_MIME[mediaType];
    if (!allowed?.includes(mimeType)) {
      throw new BadRequestException(
        `Unsupported mime type ${mimeType} for media type ${mediaType}`,
      );
    }
  }

  async create(profile: Profile, dto: CreateUploadDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    this.validateMime(dto.mediaType, dto.mimeType);

    const storagePath = `${scopedCompanyId}/${dto.mediaType}/${Date.now()}-${dto.fileName}`;

    const { data, error } = await this.db
      .from('media_uploads')
      .insert({
        company_id: scopedCompanyId,
        conversation_id: dto.conversationId,
        media_type: dto.mediaType,
        file_name: dto.fileName,
        mime_type: dto.mimeType,
        storage_path: storagePath,
        status: 'pending',
        uploaded_by: profile.id,
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to create upload');

    const bucket = this.config.get<string>('SUPABASE_STORAGE_BUCKET', 'chat-media');
    const { data: signed, error: signError } = await this.db.storage
      .from(bucket)
      .createSignedUploadUrl(storagePath);

    if (signError) throw signError;

    return {
      upload: formatUpload(data),
      signedUrl: signed?.signedUrl,
      token: signed?.token,
    };
  }

  async complete(
    profile: Profile,
    id: string,
    dto: CompleteUploadDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const bucket = this.config.get<string>('SUPABASE_STORAGE_BUCKET', 'chat-media');

    const { data: publicData } = this.db.storage
      .from(bucket)
      .getPublicUrl(dto.storagePath);

    const { data, error } = await this.db
      .from('media_uploads')
      .update({
        storage_path: dto.storagePath,
        public_url: publicData.publicUrl,
        size_bytes: dto.sizeBytes,
        status: 'ready',
      })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Upload not found');
    return { upload: formatUpload(data) };
  }

  async get(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('media_uploads')
      .select('*')
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .single();

    if (error || !data) throw new NotFoundException('Upload not found');
    return { upload: formatUpload(data) };
  }
}
