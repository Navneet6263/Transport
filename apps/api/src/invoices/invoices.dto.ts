import { CollectionStatus, InvoiceStatus } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ListQueryDto } from '../common/dto/list-query.dto';

export class InvoiceDto {
  @IsDateString({ strict: true }, { message: 'Invoice date is required' })
  invoiceDate: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one LR' })
  @ArrayMaxSize(100)
  @IsString({ each: true })
  consignmentIds: string[];

  /** true = RCM (customer pays GST to the government), false = GST added to the bill. Defaults to the setting. */
  @IsOptional() @IsBoolean() reverseCharge?: boolean;

  /** Ticks "Cash" instead of "Credit" on the printed invoice. */
  @IsOptional() @IsBoolean() isCash?: boolean;
}

export class RejectInvoiceDto {
  @IsString()
  @MinLength(3, { message: 'Please tell the manager what to fix' })
  @MaxLength(500)
  note: string;
}

export class InvoiceListQueryDto extends ListQueryDto {
  @IsOptional() @IsEnum(InvoiceStatus) status?: InvoiceStatus;
  @IsOptional() @IsEnum(CollectionStatus) collectionStatus?: CollectionStatus;
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
}
