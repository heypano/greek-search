import { foldGreek, foldWithPlaces } from "./fold";
import { toOptionalString } from "./input";
import { MatchKind, Place, placesOf, sameWord, Term, toTerms } from "./match";
import { LegacyCaseSensitive, SearchOptions, toOptions } from "./options";
import { buildPattern } from "./regex";
import { letterAt, letterBefore, WORDS } from "./words";

/** A match, as offsets into the original text. */
export interface MatchRange {
  start: number;
  end: number;
  /** Set when the text does not have the word as typed: another form of it, or the other script. */
  kind?: MatchKind;
}

/** The regex fragments of the deprecated `extraConversions`, checked. */
function conversionsOf(options: SearchOptions): readonly string[] {
  const value = options.extraConversions;
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new TypeError(
      `greek-search: expected \`extraConversions\` to be an array of strings, received ${typeof value}`
    );
  }
  return value;
}

/** Places that touch or overlap become one, which counts as typed if either did. */
function merge(places: Place[]): Place[] {
  const out: Place[] = [];
  for (const place of places.sort((a, b) => a.from - b.from || a.to - b.to)) {
    const last = out[out.length - 1];
    if (last && place.from <= last.to) {
      if (place.kind === undefined) delete last.kind;
      last.to = Math.max(last.to, place.to);
    } else {
      out.push({ ...place });
    }
  }
  return out;
}

/** The query with `extraConversions`: a regular expression over the folded text, without forms or greeklish. */
function legacyTerms(query: string, options: SearchOptions): Term[] {
  return toTerms(query, {
    ...options,
    words: false,
    forms: false,
    greeklish: false,
  }).flat();
}

function legacyPlaces(
  folded: string,
  terms: readonly Term[],
  options: SearchOptions,
  conversions: readonly string[]
): Place[] {
  const fragments = conversions.map((c) => foldGreek(c, options));
  const found: Place[] = [];
  for (const { text } of terms) {
    const pattern = new RegExp(buildPattern(text, fragments, false), "g");
    for (const hit of folded.matchAll(pattern)) {
      const from = hit.index as number;
      const to = from + hit[0].length;
      const whole =
        !options.wholeWord ||
        (!letterBefore(folded, from) && !letterAt(folded, to));
      if (to > from && whole) found.push({ from, to });
    }
  }
  return merge(found);
}

/**
 * Every place of `match` in `text`, as offsets into the original `text`: in
 * order, never overlapping. With `words`, the places of whichever words are
 * there.
 */
export function greekMatches(
  text?: string | null,
  match?: string | null,
  caseSensitiveOrOptions?: LegacyCaseSensitive | SearchOptions,
  extraConversions?: readonly string[] | null
): MatchRange[] {
  const safeText = toOptionalString(text, "text");
  const safeMatch = toOptionalString(match, "match");
  const options = toOptions(caseSensitiveOrOptions, extraConversions);
  const conversions = conversionsOf(options);
  const { key, map, ends } = foldWithPlaces(safeText, options);
  let places: Place[];
  if (conversions.length > 0) {
    const terms = legacyTerms(safeMatch, options);
    places = legacyPlaces(key, terms, options, conversions);
  } else {
    const terms = toTerms(safeMatch, options).flat();
    places = terms.flatMap((term) => placesOf(term, key, options));
    if (terms.length > 1) places = merge(places);
  }
  return places.map(({ from, to, kind }) => {
    const place = { start: map[from], end: ends[to - 1] };
    return kind ? { ...place, kind } : place;
  });
}

/**
 * Whether `text` contains `match`, ignoring stresses and final ς.
 */
export function greekSearch(
  text?: string | null,
  match?: string | null,
  caseSensitiveOrOptions?: LegacyCaseSensitive | SearchOptions,
  extraConversions?: readonly string[] | null
): boolean {
  const safeText = toOptionalString(text, "text");
  const safeMatch = toOptionalString(match, "match");
  const options = toOptions(caseSensitiveOrOptions, extraConversions);
  const conversions = conversionsOf(options);
  const key = foldGreek(safeText, options);
  if (conversions.length > 0) {
    const terms = legacyTerms(safeMatch, options);
    return (
      terms.length === 0 ||
      legacyPlaces(key, terms, options, conversions).length > 0
    );
  }
  return toTerms(safeMatch, options).every((group) =>
    group.some((term) => placesOf(term, key, options, 1).length > 0)
  );
}

/**
 * Whether two texts are the same but for accents, case and final ς; with
 * `greeklish`, also "Giorgos" and "Γιώργος".
 */
export function greekSame(
  a?: string | null,
  b?: string | null,
  options: { greeklish?: boolean } = {}
): boolean {
  const x = foldGreek(toOptionalString(a, "a")).trim();
  const y = foldGreek(toOptionalString(b, "b")).trim();
  if (x === y) {
    return true;
  }
  if (!options.greeklish) {
    return false;
  }
  const p = x.match(WORDS) ?? [];
  const q = y.match(WORDS) ?? [];
  return (
    p.length === q.length &&
    // with every word as written, only the signs differ, as in -5 and 5
    p.some((word, i) => word !== q[i]) &&
    p.every((word, i) => sameWord(word, q[i]))
  );
}

/**
 * Folds `value` to the canonical form used for comparison. Exposed so callers
 * can pre-fold a corpus once and compare with plain `includes`.
 */
export function greekNormalize(
  value: string,
  options: SearchOptions = {}
): string {
  return foldGreek(value, options);
}
