export function formatCurrency(value: number, compact = false): string {
  if (compact) {
    const formatted = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
    // Strip a redundant trailing ".0" before the unit suffix (e.g. "$1.0M" -> "$1M")
    return formatted.replace(/\.0([KMBT])/, "$1");
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}
