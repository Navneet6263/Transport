import { Injectable, NotFoundException } from '@nestjs/common';
import { Setting } from '@prisma/client';
import { existsSync, unlinkSync } from 'fs';
import { storedFilePath } from '../common/upload/upload.util';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSettingsDto } from './settings.dto';

export const BRANDING_FOLDER = 'branding';
export type BrandingAsset = 'logo' | 'signature';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Always returns the settings row, creating it with defaults on first use. */
  get(): Promise<Setting> {
    return this.prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  }

  async getPublic() {
    const s = await this.get();
    const { logoPath, signaturePath, ...rest } = s;
    return { ...rest, hasLogo: !!logoPath, hasSignature: !!signaturePath };
  }

  async update(dto: UpdateSettingsDto) {
    await this.get();
    await this.prisma.setting.update({
      where: { id: 1 },
      data: {
        ...dto,
        gstin: dto.gstin?.toUpperCase(),
        pan: dto.pan?.toUpperCase(),
        bankIfsc: dto.bankIfsc?.toUpperCase(),
      },
    });
    return this.getPublic();
  }

  async setAsset(asset: BrandingAsset, storedName: string) {
    const current = await this.get();
    const previous = asset === 'logo' ? current.logoPath : current.signaturePath;
    await this.prisma.setting.update({
      where: { id: 1 },
      data: asset === 'logo' ? { logoPath: storedName } : { signaturePath: storedName },
    });
    if (previous) removeQuietly(previous);
    return this.getPublic();
  }

  async removeAsset(asset: BrandingAsset) {
    const current = await this.get();
    const previous = asset === 'logo' ? current.logoPath : current.signaturePath;
    await this.prisma.setting.update({
      where: { id: 1 },
      data: asset === 'logo' ? { logoPath: null } : { signaturePath: null },
    });
    if (previous) removeQuietly(previous);
    return this.getPublic();
  }

  async assetPath(asset: BrandingAsset): Promise<string> {
    const s = await this.get();
    const name = asset === 'logo' ? s.logoPath : s.signaturePath;
    const full = name ? storedFilePath(BRANDING_FOLDER, name) : null;
    if (!full || !existsSync(full)) throw new NotFoundException(`No ${asset} uploaded`);
    return full;
  }

  /** Path if present, otherwise null – used by the PDF generator. */
  async optionalAssetPath(asset: BrandingAsset): Promise<string | null> {
    try {
      return await this.assetPath(asset);
    } catch {
      return null;
    }
  }
}

function removeQuietly(storedName: string) {
  try {
    unlinkSync(storedFilePath(BRANDING_FOLDER, storedName));
  } catch {
    // File already gone – nothing to clean up.
  }
}
