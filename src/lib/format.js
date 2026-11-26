const money2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const CURRENCY = "$";

// $1,234.56 / -$12.00
export function money(value, { decimals = true } = {}) {
  const n = Number(value) || 0;
  const body = (decimals ? money2 : money0).format(Math.abs(n));
  return `${n < 0 ? "-" : ""}${CURRENCY}${body}`;
}

// Splits into whole and cents so the cents can be styled smaller.
export function moneyParts(value) {
  const n = Number(value) || 0;
  const [whole, cents] = money2.format(Math.abs(n)).split(".");
  return { sign: n < 0 ? "-" : "", whole, cents };
}

export function compactMoney(value) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1000) return `${CURRENCY}${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return `${CURRENCY}${Math.round(n)}`;
}

export function pct(value) {
  return `${Math.round(value)}%`;
}

export function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
