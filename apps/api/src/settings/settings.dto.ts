import { IsBoolean, IsEmail, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export class UpdateSettingsDto {
  @IsOptional() @IsString() @MaxLength(120) companyName?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(80) state?: string;
  @IsOptional() @IsString() @MaxLength(10) pincode?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;

  @IsOptional() @ValidateIf((o: UpdateSettingsDto) => !!o.email) @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(80) website?: string;
  @IsOptional() @IsString() @MaxLength(80) tagline?: string;

  @IsOptional()
  @ValidateIf((o: UpdateSettingsDto) => !!o.gstin)
  @Matches(GSTIN, { message: 'GSTIN format is invalid' })
  gstin?: string;

  @IsOptional()
  @ValidateIf((o: UpdateSettingsDto) => !!o.pan)
  @Matches(PAN, { message: 'PAN format is invalid' })
  pan?: string;

  @IsOptional() @IsString() @MaxLength(80) bankName?: string;
  @IsOptional() @IsString() @MaxLength(30) bankAccountNo?: string;
  @IsOptional() @IsString() @MaxLength(15) bankIfsc?: string;
  @IsOptional() @IsString() @MaxLength(80) bankBranch?: string;

  @IsOptional()
  @Matches(/^[A-Z0-9-]{1,10}$/, { message: 'Prefix can use A-Z, 0-9 and "-" (max 10)' })
  invoicePrefix?: string;

  @IsOptional() @IsIn(['SIMPLE', 'PREFIX_FY']) invoiceNumberStyle?: 'SIMPLE' | 'PREFIX_FY';
  @IsOptional() @IsInt() @Min(1) @Max(99_999_999) invoiceNextNumber?: number;

  @IsOptional() @IsString() @MaxLength(10) sacCode?: string;

  @IsOptional() @IsNumber() @Min(0) @Max(28) gstRate?: number;
  @IsOptional() @IsBoolean() gstReverseCharge?: boolean;
  @IsOptional() @IsString() @MaxLength(1500) invoiceTerms?: string;
}
