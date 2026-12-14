import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaymentStatus, PodStatus } from '@prisma/client';
import { ListQueryDto } from '../common/dto/list-query.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const upperNoSpace = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : value;

const Money = () => (target: object, key: string) => {
  Type(() => Number)(target, key);
  IsNumber({ maxDecimalPlaces: 2 }, { message: `${key} must be a valid amount` })(target, key);
  Min(0)(target, key);
};

const Remark = () => (target: object, key: string) => {
  IsOptional()(target, key);
  Transform(trim)(target, key);
  IsString()(target, key);
  MaxLength(200)(target, key);
};

export class ConsignmentDto {
  @Transform(upperNoSpace)
  @Matches(/^[A-Z0-9/-]{1,30}$/, { message: 'LR No. can use letters, numbers, "/" and "-"' })
  lrNo: string;

  @IsDateString({ strict: true }, { message: 'Consignment date is required' })
  consignmentDate: string;

  @Transform(trim) @IsString() @MinLength(2) @MaxLength(80) fromLocation: string;
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(80) toLocation: string;
  @Remark() actualDestination?: string;

  @Transform(trim) @IsString() @MinLength(2) @MaxLength(60) materialType: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(60) loadType: string;
  @Remark() extraRemark?: string;

  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) consignorName: string;
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) consigneeName: string;

  @IsArray()
  @ArrayMaxSize(10, { message: 'Up to 10 consignor invoice numbers are allowed' })
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  consignorInvoiceNos: string[];

  @Money() srlRate: number;
  @Remark() srlRateRemark?: string;
  @IsOptional() @Money() extraCharges?: number;
  @Remark() extraChargesRemark?: string;
  @IsOptional() @Money() detentionCharges?: number;
  @Remark() detentionRemark?: string;
  @IsOptional() @Money() changeDeliveryCharges?: number;
  @Remark() changeDeliveryRemark?: string;
  @IsOptional() @Money() unloadingCharges?: number;
  @Remark() unloadingRemark?: string;

  @IsString() @MinLength(1) customerId: string;
  @IsString() @MinLength(1) transporterId: string;

  @Transform(upperNoSpace)
  @Matches(/^[A-Z0-9]{6,12}$/, { message: 'Enter a valid vehicle number, e.g. UP32AB1234' })
  vehicleNo: string;

  @Money() freight: number;
  @IsOptional() @Money() advance?: number;
}

export class TransporterPaymentDto {
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) advance?: number;
  @IsOptional() @IsEnum(PaymentStatus) advanceStatus?: PaymentStatus;
  @IsOptional() @IsDateString({ strict: true }) advancePaidOn?: string | null;
  @IsOptional() @IsEnum(PaymentStatus) balanceStatus?: PaymentStatus;
  @IsOptional() @IsDateString({ strict: true }) balancePaidOn?: string | null;
}

export class ConsignmentListQueryDto extends ListQueryDto {
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() transporterId?: string;
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
  @IsOptional() @IsEnum(PodStatus) podStatus?: PodStatus;
  @IsOptional() @IsEnum(PaymentStatus) advanceStatus?: PaymentStatus;
  @IsOptional() @IsEnum(PaymentStatus) balanceStatus?: PaymentStatus;
  @IsOptional() @IsIn(['yes', 'no']) invoiced?: 'yes' | 'no';
}
