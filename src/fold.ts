import { toLetterform } from "./letterforms";
import { projectHomoglyphs } from "./homoglyphs";

export interface FoldOptions {
  /** Keep case distinctions. Default `false`. */
  caseSensitive?: boolean;
  /** Keep tonos and dialytika distinctions. Default `false`. */
  accentSensitive?: boolean;
  /** Fold Latin/Cyrillic look-alikes onto Greek. Default `true`. */
  homoglyphs?: boolean;
  /** Fold lunate sigma, symbol letterforms and maths Greek. Default `true`. */
  letterforms?: boolean;
  /**
   * Characters to read past in both texts, such as emoji in a quote:
   * `/\p{Extended_Pictographic}/u`. Tested one letter at a time.
   */
  ignore?: RegExp;
}

/** `map[i]` is where `key[i]` came from; `map[key.length]` is the source length. */
export interface FoldedString {
  key: string;
  map: number[];
}

const ASCII = /^[\x00-\x7f]*$/;
const MATH_LETTERFORMS = /\ud835[\udea8-\udfcb]/g;
const BMP_LETTERFORMS = /[\u00b5\u03d0-\u03d6\u03f0-\u03f2\u03f4\u03f5\u03f9]/g;
export const MARKS = /[\u0300-\u036f]+/g;
/** Soft hyphen, zero width characters, byte order mark: there but not seen. */
export const INVISIBLE = /[\u00ad\u200b-\u200f\u2060\ufeff]+/g;
/** Any white space that is not exactly one plain space. */
const SPACES = /[^\S ]\s*| \s+/g;

/** One user-perceived letter: a character with the loose accents or emoji variation selectors behind it. */
const CLUSTER =
  /[^\u0300-\u036f\ufe00-\ufe0f][\u0300-\u036f\ufe00-\ufe0f]+|[\s\S]/gu;
const PLAIN = "0123456789abcdefghijklmnopqrstuvwxyz";

const isMark = (text: string, at: number) => {
  const code = text.charCodeAt(at);
  return (code >= 0x300 && code <= 0x36f) || (code >= 0xfe00 && code <= 0xfe0f);
};

/** A `g` or `y` flag would make `test` remember where it was. */
function ignoreTest(ignore: RegExp): RegExp {
  return ignore.global || ignore.sticky
    ? new RegExp(ignore.source, ignore.flags.replace(/[gy]/g, ""))
    : ignore;
}

/** The steps that never change the length: symbol letterforms, then look-alikes, which need to see Greek letters. */
function sameLength(input: string, options: FoldOptions): string {
  let s = input;
  if (options.letterforms ?? true) {
    s = s.replace(BMP_LETTERFORMS, toLetterform);
  }
  return options.homoglyphs ?? true ? projectHomoglyphs(s) : s;
}

function finish(input: string, options: FoldOptions): string {
  let s = input;
  if (!ASCII.test(s)) {
    s = s.replace(INVISIBLE, "");
    if (options.letterforms ?? true) {
      s = s.replace(MATH_LETTERFORMS, toLetterform);
    }
    s = options.accentSensitive
      ? s.normalize("NFC")
      : s.normalize("NFD").replace(MARKS, "").normalize("NFC");
  }
  if (!options.caseSensitive) {
    s = s.toLowerCase();
  }
  return s.replace(/ς/g, "σ").replace(SPACES, " ");
}

/**
 * Folds Greek text to the form that is compared: accents, case, final sigma,
 * look-alikes and runs of white space no longer count.
 */
export function foldGreek(input: string, options: FoldOptions = {}): string {
  let s = input;
  if (options.ignore) {
    const ignore = ignoreTest(options.ignore);
    s = s.replace(CLUSTER, (letter) => (ignore.test(letter) ? "" : letter));
  }
  return finish(ASCII.test(s) ? s : sameLength(s, options), options);
}

/**
 * The fold with both ends of every letter: what was read past belongs to no
 * letter. `key.slice(i, j)` comes from `input.slice(map[i], ends[j - 1])`.
 */
export function foldWithPlaces(
  input: string,
  options: FoldOptions
): FoldedString & { ends: number[] } {
  const source = sameLength(input, options);
  const ignore = options.ignore && ignoreTest(options.ignore);
  const memo = new Map<string, string>();
  let key = "";
  const map: number[] = [];
  const ends: number[] = [];
  // The letters of CLUSTER, walked by hand: `matchAll` is slow over a long text.
  for (let index = 0, end = 0; index < source.length; index = end) {
    end = index + ((source.codePointAt(index) as number) > 0xffff ? 2 : 1);
    if (!isMark(source, index)) {
      while (isMark(source, end)) end += 1;
    }
    const letter = source.slice(index, end);
    if (ignore && ignore.test(letter)) {
      continue;
    }
    let folded = PLAIN.includes(letter) ? letter : memo.get(letter);
    if (folded === undefined) {
      folded = finish(letter, options);
      memo.set(letter, folded);
    }
    if (folded === " " && key.endsWith(" ")) {
      ends[ends.length - 1] = end; // a run of white space counts as one
      continue;
    }
    for (let unit = 0; unit < folded.length; unit += 1) {
      map.push(index);
      ends.push(end);
    }
    key += folded;
  }
  map.push(source.length);
  return { key, map, ends };
}

/** The same fold as {@link foldGreek}, and where every character of it came from. */
export function foldGreekWithMap(
  input: string,
  options: FoldOptions = {}
): FoldedString {
  const { key, map } = foldWithPlaces(input, options);
  return { key, map };
}
