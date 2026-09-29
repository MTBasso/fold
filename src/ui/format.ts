/**
 * Compact Credits/Shard formatting — based on the accepted prototype's fmt(), with
 * one fix: the prototype floored everything below 1e3 to a whole number, which was
 * never a problem there (it used a placeholder Tier-1 Yield of 1). The real locked
 * Yield is 0.25 Credits/Tick, so flooring showed "+0/s" for an actively-producing
 * Tier 1 — a real display bug, not a cosmetic one. Small values now keep 1 decimal.
 */
export function fmt(n: number): string {
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (Math.floor(n) / 1e3).toFixed(1) + "K";
  if (n >= 10) return String(Math.floor(n));
  return n.toFixed(1);
}
