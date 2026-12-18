import { z } from 'zod';

const optional = (re: RegExp, message: string) =>
  z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || re.test(v.toUpperCase()), message);

export const partySchema = z.object({
  name: z.string().trim().min(2, 'Enter the name'),
  contactPerson: z.string().trim().max(80).optional(),
  ownerName: z.string().trim().max(80).optional(),
  phone: optional(/^[6-9][0-9]{9}$/, 'Enter a valid 10-digit mobile number'),
  email: z.union([z.literal(''), z.email('Enter a valid email')]).optional(),
  gstin: optional(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'GSTIN format is invalid (15 characters)'),
  pan: optional(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN format is invalid (10 characters)'),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  pincode: optional(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit pincode'),
  bankAccounts: z
    .array(
      z.object({
        bankName: z.string().trim().max(80).optional(),
        accountName: z.string().trim().max(80).optional(),
        accountNo: z.string().trim().min(4, 'Enter the account number').max(30),
        ifsc: optional(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC format is invalid'),
      }),
    )
    .max(10, 'Up to 10 bank accounts'),
  isActive: z.boolean(),
});

export type PartyValues = z.infer<typeof partySchema>;
export type PartyKind = 'transporter' | 'customer';

export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Lakshadweep',
];

/** Strip fields that don't belong to the kind, and empty strings → omitted. */
export function toPayload(kind: PartyKind, v: PartyValues) {
  const upper = (s?: string) => s?.trim().toUpperCase() || '';
  const base = {
    name: v.name.trim(),
    phone: v.phone?.trim() || '',
    email: v.email?.trim() || '',
    gstin: upper(v.gstin),
    pan: upper(v.pan),
    address: v.address?.trim() || '',
    city: v.city?.trim() || '',
    state: v.state?.trim() || '',
    pincode: v.pincode?.trim() || '',
    isActive: v.isActive,
  };
  return kind === 'transporter'
    ? {
        ...base,
        ownerName: v.ownerName?.trim() || '',
        bankAccounts: v.bankAccounts.map((a) => ({
          bankName: a.bankName?.trim() || '',
          accountName: a.accountName?.trim() || '',
          accountNo: a.accountNo.trim(),
          ifsc: upper(a.ifsc),
        })),
      }
    : { ...base, contactPerson: v.contactPerson?.trim() || '' };
}
