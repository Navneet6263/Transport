import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const MOBILE = /^[6-9][0-9]{9}$/;
const PINCODE = /^[1-9][0-9]{5}$/;
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const upper = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value);

/** Fields shared by Transporter and Customer masters. Empty strings are allowed for optional fields. */
export class PartyBaseDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @IsOptional()
  @Transform(trim)
  @ValidateIf((o: PartyBaseDto) => !!o.phone)
  @Matches(MOBILE, { message: 'Enter a valid 10-digit mobile number' })
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @ValidateIf((o: PartyBaseDto) => !!o.email)
  @IsEmail({}, { message: 'Enter a valid email' })
  email?: string;

  @IsOptional()
  @Transform(upper)
  @ValidateIf((o: PartyBaseDto) => !!o.gstin)
  @Matches(GSTIN, { message: 'GSTIN format is invalid' })
  gstin?: string;

  @IsOptional()
  @Transform(upper)
  @ValidateIf((o: PartyBaseDto) => !!o.pan)
  @Matches(PAN, { message: 'PAN format is invalid' })
  pan?: string;

  @IsOptional() @Transform(trim) @IsString() @MaxLength(300) address?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) city?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) state?: string;

  @IsOptional()
  @Transform(trim)
  @ValidateIf((o: PartyBaseDto) => !!o.pincode)
  @Matches(PINCODE, { message: 'Enter a valid 6-digit pincode' })
  pincode?: string;

  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class BankAccountDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) bankName?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) accountName?: string;
  @Transform(trim) @IsString() @MinLength(4, { message: 'Enter the account number' }) @MaxLength(30) accountNo: string;

  @IsOptional()
  @Transform(upper)
  @ValidateIf((o: BankAccountDto) => !!o.ifsc)
  @Matches(IFSC, { message: 'IFSC format is invalid' })
  ifsc?: string;
}

export class TransporterDto extends PartyBaseDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) ownerName?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10, { message: 'Up to 10 bank accounts are allowed' })
  @ValidateNested({ each: true })
  @Type(() => BankAccountDto)
  bankAccounts?: BankAccountDto[];
}

export class CustomerDto extends PartyBaseDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) contactPerson?: string;
}

export class PartyListQueryDto {
  @IsOptional() @IsString() search?: string;

  /** "true" → only active; omitted → all. */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;
}
