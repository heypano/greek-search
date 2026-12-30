// Random texts from a fixed seed: what must hold for all of them.
import {
  greekFilter,
  greekMatches,
  greekParts,
  greekSearch,
  SearchOptions,
} from "./index";

let seed = 7;
const random = (below: number) => (seed = (seed * 16807) % 2147483647) % below;
const pick = <T>(list: readonly T[]) => list[random(list.length)];

const GREEK = [..."αάβγδεέηθιίκλμνοόπρσςτυύφχψωώΑΆΒΓΔΕΗΙΚΟΠΣΤ"];
const LATIN = [..."abdeghikmnoprstuvwxyAEKOT"];
const DIGITS = [..."0348"];
const ODD = [
  "\u0301",
  "ά".normalize("NFD"),
  "ΐ".normalize("NFD"),
  "😀",
  "👩‍👩‍👧",
  "\u0384",
  "-",
  "'",
  ".",
  "/",
  "\u00ad",
  "\u200b",
  "\n",
  "\u00a0",
  "µ",
  "ϲ",
];

/** One script to a word: a word that mixes both is read as Greek as a whole. */
function word(): string {
  const letters = pick([GREEK, GREEK, LATIN]);
  let out = "";
  for (let n = 1 + random(7); n > 0; n -= 1) {
    out += pick(random(20) === 0 ? DIGITS : letters);
  }
  return out;
}

function makeText(): string {
  let out = "";
  for (let n = random(8); n >= 0; n -= 1) {
    out += word() + pick([" ", " ", " ", ...ODD]);
  }
  return out;
}

/** A piece of the text, cut between code points, or a fresh word. */
function makeQuery(text: string): string {
  const letters = Array.from(text);
  if (random(5) === 0 || letters.length === 0) return word();
  const from = random(letters.length);
  return letters.slice(from, from + 1 + random(8)).join("");
}

const CASES = Array.from({ length: 1500 }, () => {
  const text = makeText();
  return [text, makeQuery(text)] as const;
});

const SETTINGS: SearchOptions[] = [
  { greeklish: true },
  { forms: true },
  { greeklish: true, forms: true, words: true },
  { greeklish: true, forms: true, words: true, insideFrom: 2 },
  { greeklish: true, forms: true, caseSensitive: true },
  { greeklish: true, forms: true, accentSensitive: true, wholeWord: true },
];

const inside = (text: string, at: number) =>
  /^[\u0300-\u036f]/.test(text.slice(at)) ||
  (/^[\udc00-\udfff]/.test(text.slice(at)) &&
    /[\ud800-\udbff]$/.test(text.slice(0, at)));

test("forms and greeklish only ever add", () => {
  for (const [text, query] of CASES) {
    if (!greekSearch(text, query)) continue;
    for (const options of [{ greeklish: true }, { forms: true }]) {
      expect([text, query, greekSearch(text, query, options)]).toEqual([
        text,
        query,
        true,
      ]);
    }
  }
});

test("places are in order, never overlap and never cut a letter", () => {
  for (const [text, query] of CASES) {
    for (const options of SETTINGS) {
      let last = 0;
      for (const { start, end } of greekMatches(text, query, options)) {
        const good =
          start >= last &&
          end > start &&
          end <= text.length &&
          !inside(text, start) &&
          !inside(text, end);
        expect([text, query, options, start, end, good]).toEqual([
          text,
          query,
          options,
          start,
          end,
          true,
        ]);
        last = end;
      }
    }
  }
});

test("parts join back to the text", () => {
  for (const [text, query] of CASES) {
    const parts = greekParts(text, query, { greeklish: true, forms: true });
    expect(parts.map((p) => p.text).join("")).toBe(text);
  }
});

test("greekFilter agrees with greekSearch", () => {
  for (const [text, query] of CASES) {
    for (const options of [
      {},
      { greeklish: true, forms: true },
      { greeklish: true, insideFrom: 2 },
    ]) {
      const kept = greekFilter([text], query, options).length === 1;
      expect([text, query, kept]).toEqual([
        text,
        query,
        greekSearch(text, query, { words: true, ...options }),
      ]);
    }
  }
});

test("a Greek word typed letter by letter with greeklish on is never lost", () => {
  for (let i = 0; i < 300; i += 1) {
    let typed = "";
    for (let n = 2 + random(10); n > 0; n -= 1) typed += pick(GREEK);
    for (let end = 1; end <= typed.length; end += 1) {
      const query = typed.slice(0, end);
      expect([
        typed,
        query,
        greekSearch(typed, query, { greeklish: true }),
      ]).toEqual([typed, query, true]);
    }
  }
});
