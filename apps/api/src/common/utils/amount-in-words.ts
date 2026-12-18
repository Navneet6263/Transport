const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowHundred(n: number): string {
  if (n < 20) return ONES[n];
  // Client style: "Fifty-Five", "Twenty-Two".
  return n % 10 ? `${TENS[Math.floor(n / 10)]}-${ONES[n % 10]}` : TENS[n / 10];
}

function belowThousand(n: number): string {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts = [];
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(belowHundred(rest));
  return parts.join(' ');
}

/** Indian numbering, client's invoice style: 150000 → "One Lac Fifty Thousand Only", 55500.5 → "Fifty-Five Thousand Five Hundred and Fifty Paise Only". */
export function amountInWords(amount: number): string {
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);

  const units: Array<[number, string]> = [
    [10_000_000, 'Crore'],
    [100_000, 'Lac'],
    [1_000, 'Thousand'],
  ];

  let remaining = rupees;
  const parts: string[] = [];
  for (const [size, label] of units) {
    const count = Math.floor(remaining / size);
    if (count) {
      parts.push(`${count >= 100 ? belowThousand(count) : belowHundred(count)} ${label}`);
      remaining %= size;
    }
  }
  if (remaining) parts.push(belowThousand(remaining));

  const rupeeWords = parts.length ? parts.join(' ') : 'Zero';
  const paiseWords = paise ? ` and ${belowHundred(paise)} Paise` : '';
  return `${rupeeWords}${paiseWords} Only`;
}
