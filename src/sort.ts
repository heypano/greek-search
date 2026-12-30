/**
 * A collator for Greek, which `Array.prototype.sort` gets wrong on its own.
 *
 *     ["Ω","Α","Ζ","ά","Β"].sort(greekCompare)  // Α, ά, Β, Ζ, Ω
 *     ["Ω","Α","Ζ","ά","Β"].sort()              // Α, Β, Ζ, Ω, ά
 */
export function greekCollator(
  options: Intl.CollatorOptions = {}
): Intl.Collator {
  return new Intl.Collator("el", options);
}

const defaultCollator = new Intl.Collator("el");

/** Compares two Greek strings for sorting. */
export function greekCompare(a: string, b: string): number {
  return defaultCollator.compare(a, b);
}
