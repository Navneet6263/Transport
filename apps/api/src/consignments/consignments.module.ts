import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { ConsignmentsController } from './consignments.controller';
import { ConsignmentsService } from './consignments.service';

@Module({
  imports: [DocumentsModule],
  controllers: [ConsignmentsController],
  providers: [ConsignmentsService],
})
export class ConsignmentsModule {}
