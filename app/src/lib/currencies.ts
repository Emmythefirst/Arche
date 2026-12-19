/** The currencies amounts can be shown in. Balances are always dollars; these only change how they are written. */
export interface Currency {
  code: string;
  name: string;
  symbol: string;
  /** Digits after the point when amounts are written. */
  decimals: number;
  /** The file name of its flag in /flags, without .svg. Absent when no one country owns the currency. */
  flag?: string;
}

export const CURRENCIES: Currency[] = [
  { code: "USD", name: "US Dollar", symbol: "$", decimals: 2, flag: "us" },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", decimals: 0, flag: "ng" },
  { code: "EUR", name: "Euro", symbol: "€", decimals: 2, flag: "eu" },
  { code: "GBP", name: "British Pound", symbol: "£", decimals: 2, flag: "gb" },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", decimals: 2, flag: "ca" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", decimals: 2, flag: "au" },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$", decimals: 2, flag: "nz" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF ", decimals: 2, flag: "ch" },
  { code: "SEK", name: "Swedish Krona", symbol: "kr ", decimals: 2, flag: "se" },
  { code: "NOK", name: "Norwegian Krone", symbol: "kr ", decimals: 2, flag: "no" },
  { code: "DKK", name: "Danish Krone", symbol: "kr ", decimals: 2, flag: "dk" },
  { code: "PLN", name: "Polish Zloty", symbol: "zł ", decimals: 2, flag: "pl" },
  { code: "TRY", name: "Turkish Lira", symbol: "₺", decimals: 2, flag: "tr" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh ", decimals: 2, flag: "ke" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵", decimals: 2, flag: "gh" },
  { code: "ZAR", name: "South African Rand", symbol: "R ", decimals: 2, flag: "za" },
  { code: "EGP", name: "Egyptian Pound", symbol: "E£", decimals: 2, flag: "eg" },
  { code: "MAD", name: "Moroccan Dirham", symbol: "MAD ", decimals: 2, flag: "ma" },
  { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh ", decimals: 0, flag: "tz" },
  { code: "UGX", name: "Ugandan Shilling", symbol: "USh ", decimals: 0, flag: "ug" },
  { code: "RWF", name: "Rwandan Franc", symbol: "RF ", decimals: 0, flag: "rw" },
  { code: "XOF", name: "West African CFA Franc", symbol: "CFA ", decimals: 0 },
  { code: "AED", name: "Emirati Dirham", symbol: "AED ", decimals: 2, flag: "ae" },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR ", decimals: 2, flag: "sa" },
  { code: "INR", name: "Indian Rupee", symbol: "₹", decimals: 2, flag: "in" },
  { code: "PKR", name: "Pakistani Rupee", symbol: "Rs ", decimals: 0, flag: "pk" },
  { code: "BDT", name: "Bangladeshi Taka", symbol: "৳", decimals: 0, flag: "bd" },
  { code: "PHP", name: "Philippine Peso", symbol: "₱", decimals: 2, flag: "ph" },
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp ", decimals: 0, flag: "id" },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM ", decimals: 2, flag: "my" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", decimals: 2, flag: "sg" },
  { code: "THB", name: "Thai Baht", symbol: "฿", decimals: 2, flag: "th" },
  { code: "VND", name: "Vietnamese Dong", symbol: "₫", decimals: 0, flag: "vn" },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", decimals: 2, flag: "hk" },
  { code: "CNY", name: "Chinese Yuan", symbol: "CN¥", decimals: 2, flag: "cn" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", decimals: 0, flag: "jp" },
  { code: "KRW", name: "South Korean Won", symbol: "₩", decimals: 0, flag: "kr" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$", decimals: 2, flag: "br" },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$", decimals: 2, flag: "mx" },
  { code: "ARS", name: "Argentine Peso", symbol: "AR$", decimals: 0, flag: "ar" },
  { code: "COP", name: "Colombian Peso", symbol: "COL$", decimals: 0, flag: "co" },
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
