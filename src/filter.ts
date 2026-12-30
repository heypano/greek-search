import { foldGreek } from "./fold";
import { Place, placesOf, Term, toTerms } from "./match";
import { SearchOptions } from "./options";
import { keyOf } from "./sound";
import { letterBefore, WORDS } from "./words";

export interface FilterOptions<T>
  extends Omit<SearchOptions, "words" | "extraConversions" | "maxKeys"> {
  /** What to search in an item: a text, or several with the most telling first. Default: the item itself. */
  text?: (
    item: T
  ) => string | null | undefined | ReadonlyArray<string | null | undefined>;
  /** Forgive one wrong letter or a spelling mistake, only for a word nothing else was found for. Default `false`. */
  typos?: boolean;
  /** At most this many items. */
  limit?: number;
}

/** Lower is better. Each step is two apart: the start of a word, then its middle. */
const RANK = { typed: 0, form: 2, greeklish: 4, typo: 6 } as const;

/** At most one letter wrong, missing or extra, or two swapped. */
function oneOff(a: string, b: string): boolean {
  const longer = a.length - b.length;
  if (longer > 1 || longer < -1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  if (longer === 1) return a.slice(i + 1) === b.slice(i);
  if (longer === -1) return a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}

/** Whether a word of the text could be `term` typed wrong. Numbers are never. */
function mistyped({ text: term }: Term, text: string): boolean {
  if (term.length < 4 || !/\p{L}/u.test(term)) {
    return false;
  }
  return (text.match(WORDS) ?? []).some(
    (word) =>
      (term.length >= 5 && oneOff(term, word)) || keyOf(word) === keyOf(term)
  );
}

function rank(places: readonly Place[], text: string): number {
  let best = Infinity;
  for (const { from, kind, inside } of places) {
    const middle = inside || letterBefore(text, from) ? 1 : 0;
    best = Math.min(best, RANK[kind ?? "typed"] + middle);
  }
  return best;
}

/**
 * The items a query is found in, best first: every word of the query has to be
 * there, in any order and in any of the texts. As typed comes before another
 * form, then greeklish; the start of a word before its middle; then the shorter
 * first text, then the order given. An empty query gives every item.
 */
export function greekFilter<T>(
  items: readonly T[],
  query: string,
  options: FilterOptions<T> = {}
): T[] {
  const { text = (item: T) => String(item), typos, limit = Infinity } = options;
  const groups = toTerms(query, { ...options, words: true });
  if (groups.length === 0) {
    return items.slice(0, limit);
  }
  const texts = items.map((item) => {
    const value = text(item);
    return (Array.isArray(value) ? value : [value]).map((t) =>
      foldGreek(t ?? "", options)
    );
  });
  // the rank of each query word in each item
  const ranks = groups.map((group) => {
    const list = texts.map((fields) => {
      let best = Infinity;
      fields.forEach((field, i) => {
        for (const term of group) {
          // The usual case needs no list of places.
          const r =
            !options.wholeWord && field.startsWith(term.text)
              ? RANK.typed
              : rank(placesOf(term, field, options), field);
          best = Math.min(best, r + i * 0.1); // earlier fields first
        }
      });
      return best;
    });
    if (typos && list.every((r) => r === Infinity)) {
      return texts.map((fields) =>
        fields.some((field) => group.some((term) => mistyped(term, field)))
          ? RANK.typo
          : Infinity
      );
    }
    return list;
  });
  const found: Array<{ item: T; score: number; length: number }> = [];
  items.forEach((item, i) => {
    let score = 0;
    for (const list of ranks) score += list[i];
    if (score < Infinity) {
      found.push({ item, score, length: (texts[i][0] ?? "").length });
    }
  });
  return found
    .sort((a, b) => a.score - b.score || a.length - b.length)
    .slice(0, limit)
    .map((f) => f.item);
}
