import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentType } from '@prisma/client';
import { createReadStream } from 'fs';
import { ALLOWED_UPLOAD_MIME } from '../common/constants';
import { AuthUser, CurrentUser } from '../common/decorators/auth.decorators';
import { diskUpload } from '../common/upload/upload.util';
import { DOCUMENTS_FOLDER, DocumentsService } from './documents.service';

@Controller()
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get('consignments/:id/documents')
  list(@Param('id') id: string) {
    return this.documents.listForConsignment(id);
  }

  @Post('consignments/:id/documents')
  @UseInterceptors(FileInterceptor('file', diskUpload(DOCUMENTS_FOLDER, ALLOWED_UPLOAD_MIME)))
  upload(
    @Param('id') id: string,
    @Query('type', new ParseEnumPipe(DocumentType)) type: DocumentType,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Please choose a file');
    return this.documents.add(id, type, file, user.id);
  }

  /** Streams the file. Add ?download=1 to force a download instead of opening in the browser. */
  @Get('documents/:id/file')
  async file(@Param('id') id: string, @Query('download') download?: string) {
    const { path, doc } = await this.documents.fileFor(id);
    return new StreamableFile(createReadStream(path), {
      type: doc.mimeType,
      disposition: `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
    });
  }

  @Delete('documents/:id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.documents.remove(id);
  }
}
