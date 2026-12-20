// Older listings were saved as "naira" etc., so normalise when displaying too.
const CURRENCY_SYMBOLS: Record<string, string> = {
  ngn: '₦', naira: '₦', '₦': '₦', n: '₦',
  usd: '$', dollar: '$', dollars: '$', $: '$',
  gbp: '£', pound: '£', pounds: '£', '£': '£',
  eur: '€', euro: '€', euros: '€', '€': '€',
};

export function formatMoney(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency.trim().toLowerCase()] ?? `${currency.trim().toUpperCase()} `;
  return `${symbol}${amount.toLocaleString()}`;
}
