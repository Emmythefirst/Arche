/** The currencies amounts can be shown in. Balances are always dollars; these only change how they are written. */
export interface Currency {
  code: string;
  name: string;
  symbol: string;
  /** Digits after the point when amounts are written. */
  decimals: number;
}

export const CURRENCIES: Currency[] = [
  { code: "USD", name: "US Dollar", symbol: "$", decimals: 2 },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", decimals: 0 },
  { code: "EUR", name: "Euro", symbol: "€", decimals: 2 },
  { code: "GBP", name: "British Pound", symbol: "£", decimals: 2 },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", decimals: 2 },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", decimals: 2 },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", decimals: 2 },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF ", decimals: 2 },
  { code: "SEK", name: "Swedish Krona", symbol: "kr ", decimals: 2 },
  { code: "NOK", name: "Norwegian Krone", symbol: "kr ", decimals: 2 },
  { code: "DKK", name: "Danish Krone", symbol: "kr ", decimals: 2 },
  { code: "PLN", name: "Polish Zloty", symbol: "zł ", decimals: 2 },
  { code: "TRY", name: "Turkish Lira", symbol: "₺", decimals: 2 },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh ", decimals: 2 },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵", decimals: 2 },
  { code: "ZAR", name: "South African Rand", symbol: "R ", decimals: 2 },
  { code: "EGP", name: "Egyptian Pound", symbol: "E£", decimals: 2 },
  { code: "MAD", name: "Moroccan Dirham", symbol: "MAD ", decimals: 2 },
  { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh ", decimals: 0 },
  { code: "UGX", name: "Ugandan Shilling", symbol: "USh ", decimals: 0 },
  { code: "RWF", name: "Rwandan Franc", symbol: "RF ", decimals: 0 },
  { code: "XOF", name: "West African CFA Franc", symbol: "CFA ", decimals: 0 },
  { code: "AED", name: "Emirati Dirham", symbol: "AED ", decimals: 2 },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR ", decimals: 2 },
  { code: "INR", name: "Indian Rupee", symbol: "₹", decimals: 2 },
  { code: "PKR", name: "Pakistani Rupee", symbol: "Rs ", decimals: 0 },
  { code: "BDT", name: "Bangladeshi Taka", symbol: "৳", decimals: 0 },
  { code: "PHP", name: "Philippine Peso", symbol: "₱", decimals: 2 },
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp ", decimals: 0 },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM ", decimals: 2 },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", decimals: 2 },
  { code: "THB", name: "Thai Baht", symbol: "฿", decimals: 2 },
  { code: "VND", name: "Vietnamese Dong", symbol: "₫", decimals: 0 },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", decimals: 2 },
  { code: "CNY", name: "Chinese Yuan", symbol: "CN¥", decimals: 2 },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", decimals: 0 },
  { code: "KRW", name: "South Korean Won", symbol: "₩", decimals: 0 },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", decimals: 2 },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$", decimals: 2 },
  { code: "ARS", name: "Argentine Peso", symbol: "AR$", decimals: 0 },
  { code: "COP", name: "Colombian Peso", symbol: "COL$", decimals: 0 },
];

export const CURRENCY_CODES = CURRENCIES.map((currency) => currency.code);
export const currencyOf = (code: string): Currency => CURRENCIES.find((currency) => currency.code === code) ?? CURRENCIES[0]!;

/** An amount in dollars, written in a currency at a rate (units of it per dollar). Dollars need no rate. */
export function writeMoney(dollars: number, code: string, rate: number | undefined): string {
  const currency = currencyOf(code);
  if (currency.code === "USD" || !rate) return `$${dollars.toFixed(2)}`;
  const value = dollars * rate;
  const text = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: currency.decimals, maximumFractionDigits: currency.decimals });
  return `${value < 0 ? "-" : ""}${currency.symbol}${text}`;
}
