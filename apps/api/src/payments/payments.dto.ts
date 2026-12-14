import { Transform, Type } from 'class-transformer';
import { IsDateString, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { ListQueryDto } from '../common/dto/list-query.dto';

export const PAYMENT_MODES = ['Bank Transfer', 'NEFT', 'RTGS', 'IMPS', 'UPI', 'Cheque', 'Cash'] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreatePaymentDto {
  @IsString() @MinLength(1) invoiceId: string;

  @IsDateString({ strict: true }, { message: 'Payment date is required' })
  paymentDate: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  tdsAmount?: number;

  @IsIn(PAYMENT_MODES as unknown as string[]) mode: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(60) reference?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(300) note?: string;
}

export class PaymentListQueryDto extends ListQueryDto {
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
}
