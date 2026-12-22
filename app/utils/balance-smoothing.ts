export interface BalanceSmoothing {
  method: "off" | "median" | "mean"
  days: number
}

export function smoothBalances(balances: number[], { method, days }: BalanceSmoothing) {
  if (method === "off") return balances;

  function windowValue(values: number[]) {
    if (method === "mean") return values.reduce((total, value) => total + value, 0) / values.length;

    values.sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    return values.length % 2 === 0 ? (values[middle - 1]! + values[middle]!) / 2 : values[middle]!;
  }

  const radius = Math.floor(days / 2);
  return balances.map((balance, index) => {
    // Shrink symmetrically at both ends so the first and latest balances stay exact.
    const half = Math.min(radius, index, balances.length - 1 - index);
    if (!half) return balance;

    const start = index - half;
    const end = index + half + 1;
    if (days % 2 !== 0) return windowValue(balances.slice(start, end));

    // Even windows fall between dates. Average the windows on either side of this day.
    return (windowValue(balances.slice(start, end - 1)) + windowValue(balances.slice(start + 1, end))) / 2;
  });
}
