import { conversionsArray } from "./conversions";

export { foldGreek, foldGreekWithMap } from "./fold";
export type { FoldOptions, FoldedString } from "./fold";
export { greekSearch, greekMatches, greekSame, greekNormalize } from "./search";
export type { MatchRange } from "./search";
export type { MatchKind } from "./match";
export type { SearchOptions } from "./options";
export { greekFilter } from "./filter";
export type { FilterOptions } from "./filter";
export { greekParts } from "./parts";
export type { Part, PartsOptions } from "./parts";
export { greekStore, greekStoredQuery, greekFts5 } from "./stored";
export type { StoredText, StoredWord } from "./stored";
export { soundKey } from "./sound";
export { greekForms } from "./forms";
export { greekCompare, greekCollator } from "./sort";
export { projectHomoglyphs } from "./homoglyphs";

// Deprecated: kept with the same output.
export { greekKey, greekKeyWithMap, greeklishKeys } from "./greeklish";
export { getRegExp, getRegExpContent } from "./regex";
export { trimAround } from "./trim";

/**
 * The accent character classes.
 *
 * @deprecated Use {@link foldGreek}: it also handles decomposed input, oxia,
 * look-alike characters and letterforms, which a character class cannot.
 */
export const conversions: readonly string[] = conversionsArray;
