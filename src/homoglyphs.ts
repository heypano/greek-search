/**
 * Latin and Cyrillic characters that are visually identical to Greek letters.
 *
 * This is a real corruption pattern in Greek text, not a theoretical one: a
 * scan of 69,167 tokens across 13 Greek news and finance sites found 65 mixed
 * Greek+Latin tokens (0.094%), roughly 60x the rate of stray oxia in the same
 * corpus. Almost all of them are one shape - a Latin capital opening a Greek
 * word (`Kαθώς`, `Oδύσσεια`, `Xωρίς`) - or a Latin `o` inside one (`στo`,
 * `Ισολογισμoί`). `Oδύσσεια` never matches a user typing `Οδύσσεια`.
 *
 * `Intl.Collator("el", { sensitivity: "base" })` does not help here: it folds
 * accents, case and final sigma, but not scripts.
 *
 * The table is hand-written on purpose. Unicode's `confusables.txt` is
 * disqualified twice over: Greek `σ` and `ο` share the prototype `o`, so a
 * skeleton fold would merge two distinct Greek letters, and Greek capital iota
 * is confusable with the digit `1`.
 */
/**
 * Built from parallel strings rather than written as an object literal on
 * purpose: as literal keys, Latin `A` and Cyrillic `А` are indistinguishable
 * in an editor, which is a poor way to maintain a look-alike table. The
 * Cyrillic side is spelled with escapes for the same reason.
 */
function pair(from: string, to: string): Array<[string, string]> {
  return [...from].map((character, index) => [character, to[index]]);
}

/** Latin capitals that are drawn identically to a Greek capital. */
const LATIN_CAPITALS = pair("ABEZHIKMNOPTYX", "ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ");

/**
 * Latin lowercase. Only the genuinely identical ones: `b`/`β` and `n`/`ν` are
 * not look-alikes and must not be folded.
 */
const LATIN_LOWERCASE = pair("aov", "αον");

/** Cyrillic capitals: А В Е Н І К М О Р Т У Х */
const CYRILLIC_CAPITALS = pair(
  "\u0410\u0412\u0415\u041d\u0406\u041a\u041c\u041e\u0420\u0422\u0423\u0425",
  "ΑΒΕΗΙΚΜΟΡΤΥΧ"
);

/** Cyrillic lowercase: а о */
const CYRILLIC_LOWERCASE = pair("\u0430\u043e", "αο");

const HOMOGLYPHS: Record<string, string> = Object.fromEntries([
  ...LATIN_CAPITALS,
  ...LATIN_LOWERCASE,
  ...CYRILLIC_CAPITALS,
  ...CYRILLIC_LOWERCASE,
]);

const GREEK = /[\p{Script=Greek}\u{1d6a8}-\u{1d7cb}\u00b5]/u;
const OTHER = /[\p{Script=Latin}\p{Script=Cyrillic}]/u;
/** Loose accents and characters that are there but not seen: they do not end a word. */
const LOOSE = "[\\u0300-\\u036f\\u00ad\\u200b-\\u200f\\u2060\\ufeff]";
const GREEK_LETTER =
  "(?:[\\u0370-\\u03ff\\u1f00-\\u1fff\\u00b5]|\\ud835[\\udea8-\\udfcb])";
const OTHER_LETTER = "[A-Za-z\\u00c0-\\u024f\\u0400-\\u04ff]";
/** A Greek letter right next to a Latin or Cyrillic one. */
const TOUCH = new RegExp(
  `${GREEK_LETTER}${LOOSE}*${OTHER_LETTER}|${OTHER_LETTER}${LOOSE}*${GREEK_LETTER}`
);
/**
 * Runs of letters, not everything between two spaces: the Latin word in
 * "NATO-Ρωσία" or "ταξί/TAXI" has to stay Latin, or typing it finds nothing.
 */
const RUN = /[\p{L}\p{M}\u00ad\u200b-\u200f\u2060\ufeff]+/gu;

/**
 * Projects one run of letters onto Greek if every foreign letter in it is a
 * look-alike, or returns `null` when it should stay as it is. An accent on the
 * foreign letter ("γιατρ\u00f3ς" with a Latin ó) is kept.
 */
export function project(token: string): string | null {
  if (!GREEK.test(token) || !OTHER.test(token)) {
    return null;
  }
  let out = "";
  for (const char of token) {
    if (!OTHER.test(char)) {
      out += char;
      continue;
    }
    const [base, ...marks] = char.normalize("NFD");
    const mapped = HOMOGLYPHS[base];
    const whole = mapped && (mapped + marks.join("")).normalize("NFC");
    if (!whole || whole.length !== char.length) {
      return null;
    }
    out += whole;
  }
  return out;
}

/** Applies {@link project} to every run of letters. The length never changes. */
export function projectHomoglyphs(s: string): string {
  if (!TOUCH.test(s)) {
    return s;
  }
  return s.replace(RUN, (run) => project(run) ?? run);
}
