import { foldGreek } from "./fold";

/**
 * One sound key per word, the same for Greek and for greeklish, so both can be
 * compared, and stored, as plain text: κουμπί and koumpi have the same key.
 *
 * An ordered table and nothing else, so that SQL can run it too (`sql.ts`).
 * Small letters are still to be read and CAPITALS are done, so no rule reads
 * what another one wrote.
 */
export type Rule = readonly [from: string, to: string];

const V = "aeiouyw";

const GREEK_RULES: readonly Rule[] = [
  ["αυ", "AV"],
  ["ευ", "EV"],
  ["ου", "I"],
  ["αι", "E"],
  ["[εου]ι", "I"],
  ["μπ", "V"],
  ["ν[τδ]", "D"], // greeklish has nd for both: rantevou, randevou, Alexandros
  ["γ[κγ]", "G"],
  ["τσ", "C"],
  ["τζ", "J"],
  ["α", "A"],
  ["β", "V"],
  ["γ", "G"],
  ["δ", "D"],
  ["ε", "E"],
  ["ζ", "Z"],
  ["[ηιυ]", "I"],
  ["θ", "8"],
  ["κ", "K"],
  ["λ", "L"],
  ["μ", "M"],
  ["ν", "N"],
  ["[ξχ]", "X"],
  ["[οω]", "O"],
  ["π", "P"],
  ["ρ", "R"],
  ["[σς]", "S"],
  ["τ", "T"],
  ["φ", "F"],
  ["ψ", "Y"],
];

const LATIN_RULES: readonly Rule[] = [
  // A digit is a letter only next to a Latin letter: 8a, ka8e, 3ero; never in 2008, mp3, covid19.
  ["(?<=[a-z])[890](?=[a-z])|(?<![0-9a-z])[89](?=[a-z])", "8"],
  [`(?<=[a-z])3(?=[a-z])|(?<![0-9a-z])3(?=[${V}h])`, "X"],
  [`(?<=[a-z])4(?=[a-z])|(?<![0-9a-z])4(?=[${V}h])`, "Y"],
  // h is η, χ or half of θ, by what stands around it.
  ["(?<![a-z])(s?)thn(?![a-z])", "$1TIN"],
  [`th(?=[${V}rlmnh])`, "8"],
  ["th", "TI"],
  ["ch|ks", "X"],
  ["ps", "Y"],
  ["ph(?=[aeouyiwlr])", "F"],
  [`(?<![a-z])h(?=[aeouwyir])|(?<=[${V}])h(?=[${V}])|kh(?=[${V}r])`, "X"],
  ["h", "I"],
  ["mp|mb", "V"],
  ["n[td]", "D"],
  ["g[gkh]|ng", "G"],
  ["tz", "J"],
  ["ts", "C"],
  ["a[uvfy]", "AV"],
  ["e[uvfy]", "EV"],
  ["o[uy]", "I"],
  ["ai", "E"],
  ["[eoyu]i", "I"],
  // v is the ω of a keyboard left in English where β cannot stand.
  [`(?<![${V}V])v(?![${V}rlgdzIAEO])`, "O"],
  ["v|b", "V"],
  ["w", "O"],
  ["[iyu]", "I"],
  ["[xj]", "X"],
  ["c|q", "K"],
];

/** Run on the word turned to capitals. */
const END_RULES: readonly Rule[] = [
  ["([AE])F", "$1V"], // αφ, εφ sound as αυ, ευ
  ["(?<![0-9])([A-Z8])\\1+", "$1"], // a double letter counts once
];

/** The whole table in order: the first two parts read a folded text, the last its capitals. */
export const SOUND_RULES = { GREEK_RULES, LATIN_RULES, END_RULES };

type Compiled = ReadonlyArray<readonly [RegExp, string]>;
let compiled: { greek: Compiled; latin: Compiled; end: Compiled } | undefined;

// Compiled on first use: the rules need lookbehind, which Safari before 16.4
// lacks, and there the rest of the package still has to load.
function rules() {
  const compile = (list: readonly Rule[]): Compiled =>
    list.map(([from, to]) => [new RegExp(from, "g"), to] as const);
  return (compiled ??= {
    greek: compile(GREEK_RULES),
    latin: compile(LATIN_RULES),
    end: compile(END_RULES),
  });
}

const memo = new Map<string, string>();

/** The key of an already folded word. */
export function keyOf(word: string): string {
  const known = memo.get(word);
  if (known !== undefined) {
    return known;
  }
  const { greek, latin, end } = rules();
  let s = word;
  if (/[α-ω]/.test(s)) {
    for (const [from, to] of greek) s = s.replace(from, to);
  }
  if (/[a-z]/.test(s)) {
    for (const [from, to] of latin) s = s.replace(from, to);
  }
  s = s.toUpperCase();
  for (const [from, to] of end) s = s.replace(from, to);
  const key = s.toLowerCase();
  if (memo.size > 50_000) {
    memo.clear();
  }
  memo.set(word, key);
  return key;
}

/** The sound key of a word, in Greek or in greeklish. */
export function soundKey(word: string): string {
  return keyOf(foldGreek(word));
}

/** A word that is still being typed may end in half a pair: "ko" may become "kou". */
const HALF: Record<string, string> = {
  t: "8cj",
  k: "x",
  p: "yf",
  m: "v",
  n: "dg",
  a: "e",
  e: "i",
  o: "i",
  c: "x",
};

/** The keys that a folded word, still being typed, may begin. */
export function soundStarts(word: string): string[] {
  const key = keyOf(word);
  const last = key.slice(-1);
  return [key, ...[...(HALF[last] ?? "")].map((x) => key.slice(0, -1) + x)];
}

/*
 * The Greek keyboard, letter for letter. Reads greeklish typed that way
 * ("vra"), and words typed with the wrong keyboard on, in both directions.
 * σ is on two keys (w is ς): read back, the last one, s, wins.
 */
const LATIN_KEYS = "abcdefghijklmnoprstuvwxyzs";
const GREEK_KEYS = "αβψδεφγηιξκλμνοπρστθωσχυζσ";
const swap = (from: string, to: string) => {
  const table = new Map([...from].map((c, i) => [c, to[i]] as const));
  return (word: string) => [...word].map((c) => table.get(c) ?? c).join("");
};
export const asGreek = swap(LATIN_KEYS, GREEK_KEYS);
export const asLatin = swap(GREEK_KEYS, LATIN_KEYS);
