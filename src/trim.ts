import { toOptionalString } from "./input";

function isRegExp(value: unknown): value is RegExp {
  // Works across realms (jsdom, vm, iframes) where `instanceof` would fail.
  return Object.prototype.toString.call(value) === "[object RegExp]";
}

/**
 * Flags for scanning `text` with `regex`: keep everything the source declared
 * so `u`, `v`, `m`, `s` and `d` still mean what they meant, always add `g`,
 * and drop `y` because a sticky expression anchors the scan at `lastIndex` and
 * stops at the first gap.
 */
function scanFlags(regex: RegExp): string {
  const flags = new Set(regex.flags.split(""));
  flags.delete("y");
  flags.add("g");
  return [...flags].join("");
}

/** Walks `count` words forward from `from`, returning the offset reached. */
function wordsAfter(text: string, from: number, count: number): number {
  let at = from;
  for (let taken = 0; taken < count; taken += 1) {
    let cursor = at;
    while (cursor < text.length && /\s/.test(text[cursor])) {
      cursor += 1;
    }
    if (cursor >= text.length || /\s/.test(text[cursor])) {
      break;
    }
    while (cursor < text.length && !/\s/.test(text[cursor])) {
      cursor += 1;
    }
    at = cursor;
  }
  return at;
}

/** Walks `count` words backward from `from`, returning the offset reached. */
function wordsBefore(text: string, from: number, count: number): number {
  let at = from;
  for (let taken = 0; taken < count; taken += 1) {
    let cursor = at;
    while (cursor > 0 && /\s/.test(text[cursor - 1])) {
      cursor -= 1;
    }
    if (cursor <= 0 || /\s/.test(text[cursor - 1])) {
      break;
    }
    while (cursor > 0 && !/\s/.test(text[cursor - 1])) {
      cursor -= 1;
    }
    at = cursor;
  }
  return at;
}

/**
 * Returns up to `numWords` words of context on either side of every match of
 * `regex` in `text`, one match per line.
 *
 * @deprecated Use {@link greekParts} with `around`, which also marks the hits
 * and needs no regular expression.
 *
 * The context is found by walking offsets rather than by wrapping the pattern
 * in `(?:\S+\s*){0,N}` on both sides. That nested quantifier was a genuine
 * ReDoS with the *documented* default of `numWords = 8` and no
 * attacker-supplied regex at all: a 34 character whitespace-free token - a
 * URL, a hash, a base64 blob - took 642 ms, and a longer one did not finish.
 */
export function trimAround(
  text?: string | null,
  regex?: RegExp | null,
  numWords = 4,
  addEllipses = true
): string {
  const safeText = toOptionalString(text, "text");
  const safeRegex = regex === undefined || regex === null ? /.*/ : regex;
  if (!isRegExp(safeRegex)) {
    throw new TypeError(
      `greek-search: expected \`regex\` to be a RegExp, received ${typeof regex}`
    );
  }
  if (!Number.isInteger(numWords) || numWords < 0) {
    throw new TypeError(
      `greek-search: expected \`numWords\` to be a non-negative integer, received ${String(
        numWords
      )}`
    );
  }

  const scanner = new RegExp(safeRegex.source, scanFlags(safeRegex));
  const snippets: string[] = [];
  let covered = -1;
  for (const hit of safeText.matchAll(scanner)) {
    // A zero width match has no content to show, and would render as a bare
    // "......" or, worse, as context around nothing.
    if (hit[0].length === 0) {
      continue;
    }
    // `matchAll` always populates `index`; the lib type is just wider.
    const start = hit.index as number;
    if (start < covered) {
      // Already inside the snippet the previous match produced. Emitting it
      // again would just repeat the same words on a second line.
      continue;
    }
    const end = start + hit[0].length;
    const from = wordsBefore(safeText, start, numWords);
    const to = wordsAfter(safeText, end, numWords);
    const snippet = safeText.slice(from, to).trim();
    if (snippet.length === 0) {
      continue;
    }
    covered = to;
    snippets.push(addEllipses ? `...${snippet}...` : safeText.slice(from, to));
  }
  return snippets.join("\n");
}
