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
import { normaliseVehicle } from '../common/utils/vehicle';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const upperNoSpace = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : value;
const upperList = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.replace(/\s+/g, '').toUpperCase() : v)).filter(Boolean) : value;
/** "DD/03/U/9493", "dd 03 u 9493" and "DD03U9493" are all stored as "DD03U9493". */
const vehicle = ({ value }: { value: unknown }) => (typeof value === 'string' ? normaliseVehicle(value) : value);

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

  /** Rare case: more than one SRL LR No. on the same consignment. */
  @IsOptional()
  @Transform(upperList)
  @IsArray()
  @ArrayMaxSize(5, { message: 'Up to 5 extra LR numbers are allowed' })
  @Matches(/^[A-Z0-9/-]{1,30}$/, { each: true, message: 'LR No. can use letters, numbers, "/" and "-"' })
  extraLrNos?: string[];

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

  /** Customer's reference printed on the invoice, e.g. KION "Internal No." (Billing No.). */
  @IsOptional() @Transform(trim) @IsString() @MaxLength(40) internalNo?: string;

  /** Lines printed under this LR on the invoice, e.g. "E 30 Machine (FTL)". */
  @IsOptional() @Transform(trim) @IsString() @MaxLength(300) invoiceNote?: string;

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

  @Transform(vehicle)
  @Matches(/^[A-Z0-9]{6,12}$/, { message: 'Enter a valid vehicle number, e.g. DD/03/U/9493' })
  vehicleNo: string;

  @Money() freight: number;
  @IsOptional() @Money() transporterDetention?: number;
  @IsOptional() @Money() transporterUnloading?: number;
  @IsOptional() @Money() transporterExtraRun?: number;
  @IsOptional() @Money() advance?: number;
}

export class TransporterPaymentDto {
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) advance?: number;
  @IsOptional() @IsEnum(PaymentStatus) advanceStatus?: PaymentStatus;
  @IsOptional() @IsDateString({ strict: true }) advancePaidOn?: string | null;
  @IsOptional() @IsEnum(PaymentStatus) balanceStatus?: PaymentStatus;
  @IsOptional() @IsDateString({ strict: true }) balancePaidOn?: string | null;
  /** Original POD from the transporter. */
  @IsOptional() @IsEnum(PodStatus) podStatus?: PodStatus;
  @IsOptional() @IsEnum(PodStatus) dealerPodStatus?: PodStatus;
}

export class ConsignmentListQueryDto extends ListQueryDto {
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() transporterId?: string;
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
  @IsOptional() @IsEnum(PodStatus) podStatus?: PodStatus;
  @IsOptional() @IsEnum(PodStatus) dealerPodStatus?: PodStatus;
  @IsOptional() @IsEnum(PaymentStatus) advanceStatus?: PaymentStatus;
  @IsOptional() @IsEnum(PaymentStatus) balanceStatus?: PaymentStatus;
  @IsOptional() @IsIn(['yes', 'no']) invoiced?: 'yes' | 'no';
}
