import { toOptionalString } from "./input";
import { SearchOptions } from "./options";
import { greekMatches, MatchRange } from "./search";

export interface Part {
  text: string;
  hit: boolean;
}

export interface PartsOptions extends SearchOptions {
  /** Cut the text to about this many characters around the first hit, with … where something is missing. */
  around?: number;
}

/** Whether a cut before `at` would fall inside a letter: a surrogate pair, a loose accent or a variation selector. */
const INSIDE = /^[\u0300-\u036f\ufe00-\ufe0f\udc00-\udfff]/;

/** The stretch of about `around` characters to show, in whole words where there are spaces. */
function window(
  text: string,
  first: MatchRange,
  around: number
): [number, number] {
  const before = Math.floor((around - (first.end - first.start)) / 3);
  let from = Math.max(0, Math.min(first.start - before, text.length - around));
  let to = Math.min(text.length, Math.max(from + around, first.end));
  if (from > 0) {
    const space = text.slice(from, first.start).search(/\s\S/);
    from = Math.min(first.start, from + space + 1);
    while (from > 0 && INSIDE.test(text[from])) from -= 1;
  }
  if (to < text.length) {
    const near = Math.max(first.end, to - 20);
    const space = text.slice(near, to).search(/\s\S*$/);
    if (space > 0) to = near + space;
    while (to < text.length && INSIDE.test(text[to])) to += 1;
  }
  return [from, to];
}

/**
 * A text cut into marked and unmarked pieces, ready for `<mark>`. The query is
 * read as words. Places found by other means can be given in its stead, in the
 * order of the text. Without `around`, joining the pieces gives the text back.
 */
export function greekParts(
  text: string | null | undefined,
  query: string | readonly MatchRange[],
  options: PartsOptions = {}
): Part[] {
  const whole = toOptionalString(text, "text");
  const places =
    typeof query === "string"
      ? greekMatches(whole, query, { words: true, ...options })
      : query;
  const { around = Infinity } = options;
  const [from, to] =
    whole.length > around
      ? window(whole, places[0] ?? { start: 0, end: 0 }, around)
      : [0, whole.length];
  const parts: Part[] = [];
  const add = (piece: string, hit: boolean) => {
    if (piece !== "") parts.push({ text: piece, hit });
  };
  add(from > 0 ? "…" : "", false);
  let at = from;
  for (const { start, end } of places) {
    if (start < at || end > to) continue;
    add(whole.slice(at, start), false);
    add(whole.slice(start, end), true);
    at = end;
  }
  add(whole.slice(at, to), false);
  add(to < whole.length ? "…" : "", false);
  return parts;
}
