import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { createReadStream } from 'fs';
import { ALLOWED_IMAGE_MIME } from '../common/constants';
import { Roles } from '../common/decorators/auth.decorators';
import { diskUpload } from '../common/upload/upload.util';
import { UpdateSettingsDto } from './settings.dto';
import { BRANDING_FOLDER, BrandingAsset, SettingsService } from './settings.service';

enum AssetParam {
  logo = 'logo',
  signature = 'signature',
}

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get() {
    return this.settings.getPublic();
  }

  @Roles(Role.ADMIN)
  @Put()
  update(@Body() dto: UpdateSettingsDto) {
    return this.settings.update(dto);
  }

  @Get('assets/:asset')
  async asset(@Param('asset', new ParseEnumPipe(AssetParam)) asset: BrandingAsset) {
    const path = await this.settings.assetPath(asset);
    const type = path.endsWith('.png') ? 'image/png' : 'image/jpeg';
    return new StreamableFile(createReadStream(path), { type, disposition: 'inline' });
  }

  @Roles(Role.ADMIN)
  @Put('assets/:asset')
  @UseInterceptors(FileInterceptor('file', diskUpload(BRANDING_FOLDER, ALLOWED_IMAGE_MIME)))
  upload(
    @Param('asset', new ParseEnumPipe(AssetParam)) asset: BrandingAsset,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Please choose a PNG or JPG image');
    return this.settings.setAsset(asset, file.filename);
  }

  @Roles(Role.ADMIN)
  @Delete('assets/:asset')
  remove(@Param('asset', new ParseEnumPipe(AssetParam)) asset: BrandingAsset) {
    return this.settings.removeAsset(asset);
  }
}
