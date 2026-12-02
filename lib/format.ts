import { formatQty, unitLabel, type Unit } from "@/lib/units";

export function usd(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function qtyUnit(qty: number, unit: Unit): string {
  return `${formatQty(qty)} ${unitLabel(unit, qty)}`;
}

export function pricePer(cents: number, unit: Unit): string {
  return `${usd(cents)}/${unitLabel(unit, 1)}`;
}

/** "Tue, Dec 1" in UTC, since listing dates are stored as UTC calendar dates. */
export function shortDate(d: Date): string {
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function dateTime(d: Date): string {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
