import { FoldOptions } from "./fold";

export interface SearchOptions extends FoldOptions {
  /** Also find Greek written in Latin letters, and the other way round. Default `false`. */
  greeklish?: boolean;
  /** Also find other forms of a Greek noun, adjective or name: γιατρός, γιατροί, γιατρού. Default `false`. */
  forms?: boolean;
  /**
   * With `greeklish`: from how many letters a query may match inside a word.
   * Default `5`, at least `2`; `4` suits lists of names ("pita" in τυρόπιτα).
   * Under 5 letters, a query that sounds as only 2 ("riou" is "ri") stays
   * at the start of words.
   * The stored index does not read it: there a key is found from its start only.
   */
  insideFrom?: number;
  /** Require the match to be a whole word. Default `false`. */
  wholeWord?: boolean;
  /**
   * Read the query as words: every one has to be in the text, in any order.
   * Default `false`, which looks for the query as one phrase.
   */
  words?: boolean;
  /**
   * Groups of interchangeable terms, as plain data.
   *
   *     synonyms: [["γιατρός", "ιατρός"], ["ξενοδοχείο", "hotel"]]
   *
   * Every term is folded, so accent and case variants collapse on their own
   * and there is no escaping burden on the caller.
   */
  synonyms?: ReadonlyArray<readonly string[]>;
  /**
   * Raw regular expression fragments spliced into the pattern. With them,
   * `words`, `forms` and `greeklish` are not applied.
   *
   * @deprecated Use {@link SearchOptions.synonyms}. These strings reach the
   * `RegExp` constructor unescaped, so `[".*"]` makes every query match
   * everything.
   */
  extraConversions?: readonly string[];
  /**
   * Accepted and ignored.
   *
   * @deprecated There is nothing left to cap: leave it out.
   */
  maxKeys?: number;
}

export type LegacyCaseSensitive = boolean | null | undefined;

/**
 * Accepts both the historical positional signature and an options object, so
 * the new surface is additive rather than breaking.
 */
export function toOptions(
  caseSensitiveOrOptions?: LegacyCaseSensitive | SearchOptions,
  extraConversions?: readonly string[] | null
): SearchOptions {
  if (
    caseSensitiveOrOptions !== null &&
    typeof caseSensitiveOrOptions === "object"
  ) {
    return caseSensitiveOrOptions;
  }
  return {
    caseSensitive: caseSensitiveOrOptions ?? false,
    extraConversions: extraConversions ?? [],
  };
}
