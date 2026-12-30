/** Runs of letters and digits. Global: use with `match` and `matchAll` only. */
export const WORDS = /[\p{L}\p{N}]+/gu;

const LETTER = /^[\p{L}\p{N}_]/u;
const LOW_SURROGATE = /[\udc00-\udfff]/;

/** Whether a letter or digit ends right before `at`. `\b` is ASCII only and wrong for Greek. */
export const letterBefore = (text: string, at: number): boolean =>
  at > 0 &&
  LETTER.test(
    text.slice(LOW_SURROGATE.test(text[at - 1]) ? at - 2 : at - 1, at)
  );

/** Whether a letter or digit starts at `at`. */
export const letterAt = (text: string, at: number): boolean =>
  LETTER.test(text.slice(at, at + 2));

export type Script = "greek" | "latin" | "other";

/** Of a folded word. One that mixes both scripts is read as Greek. */
export const scriptOf = (word: string): Script =>
  /[α-ωΐά-ώ]/i.test(word) ? "greek" : /[a-z]/i.test(word) ? "latin" : "other";
